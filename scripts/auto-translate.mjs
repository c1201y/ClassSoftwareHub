#!/usr/bin/env node
/**
 * 自动三语互译（简体 / 英文：DeepSeek；繁中：OpenCC s2twp 派生）。
 *
 * 目标：新软件入库 / 体检更新 / 人工修改数据后，自动把缺失的中文或英文字段补齐：
 *   · 中文原文缺 En 字段 → 翻成英文写入 *En
 *   · 英文原文缺 Zh 字段 → 翻成中文写入 *Zh
 *   · 已有的人工翻译绝不覆盖；源文本身无需翻译（品牌名 / 版本号 / 文件名等）跳过不写
 *   · 繁中（台湾）派生字段 *Tw：用与站点相同的 OpenCC s2twp 转换器
 *     （scripts/lib/zhTw.mjs）把中文显示字段转成繁體并写入 nameTw / taglineTw / …，
 *     前端繁中界面优先读 *Tw、缺失时再回退运行期转换；简体字段变了会自动重算，过期/冗余的 *Tw 会被清理
 *   · 批处理健壮性：失败批次自动拆半重试、模型漏返或校验未通过的字段单独补译一轮、
 *     429 遵守 Retry-After、输出被截断（finish_reason=length）立即拆批
 *
 * API Key 只从环境变量 `DEEPSEEK_API_KEY` 读取（GitHub Actions Secret），
 * 不写入源码、JSON、状态文件或日志。没有 Key、限流、超时、返回非 JSON / 字段校验失败时
 * 一律回退：不写对应软件字段、不阻塞构建，并把失败明细写进 docs/software-ops-status.json，
 * 留给观测台展示、下次每日巡检或周五体检自动重试。
 *
 * 用法：node scripts/auto-translate.mjs [--dry-run] [--limit=N] [--only=id1,id2] [--status=docs/software-ops-status.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { toTraditional } from './lib/zhTw.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APPS_DIR = path.join(ROOT, '软件数据', 'apps')
const STATUS_FLAG = process.argv.find((a) => a.startsWith('--status='))
const STATUS_PATH = STATUS_FLAG ? path.resolve(ROOT, STATUS_FLAG.slice('--status='.length)) : path.join(ROOT, 'docs', 'software-ops-status.json')
const API_KEY = String(process.env.DEEPSEEK_API_KEY || '').trim()
const API_BASE = String(process.env.DEEPSEEK_API_BASE || 'https://api.deepseek.com').trim().replace(/\/+$/, '')
const MODEL = String(process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim()
const TIMEOUT_MS = Math.max(10000, Number(process.env.DEEPSEEK_TIMEOUT_MS || 90000) || 90000)
const MAX_ATTEMPTS = Math.max(1, Math.min(5, Number(process.env.DEEPSEEK_MAX_ATTEMPTS || 3) || 3))
const BATCH_APPS = Math.max(1, Math.min(20, Number(process.env.DEEPSEEK_BATCH_APPS || 8) || 8))
const BATCH_CHARS = Math.max(1500, Number(process.env.DEEPSEEK_BATCH_CHARS || 9000) || 9000)
const DRY = process.argv.includes('--dry-run') || process.env.AUTO_TRANSLATE_DRY === '1'
const LIMIT_ARGS = process.argv.find((a) => a.startsWith('--limit='))
const LIMIT = Math.max(0, Number(LIMIT_ARGS ? LIMIT_ARGS.slice('--limit='.length) : 0) || 0)
const ONLY_ARGS = process.argv.find((a) => a.startsWith('--only='))
const ONLY = new Set(String(ONLY_ARGS ? ONLY_ARGS.slice('--only='.length) : '').split(',').map((s) => s.trim()).filter(Boolean))

const CJK_RE = /[\u3400-\u9fff]/
const HAS_LETTER_RE = /[A-Za-z]/

const line = (s) => console.log(s)
const warn = (s) => console.log(`::warning::${s}`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const nowIso = () => new Date().toISOString()
const str = (v) => (typeof v === 'string' ? v : '')
const hasCJK = (v) => CJK_RE.test(str(v))
const isBlank = (v) => !str(v).trim()

function summary(md) {
  const f = process.env.GITHUB_STEP_SUMMARY
  if (!f) return
  try { fs.appendFileSync(f, md + '\n') } catch { /* ignore */ }
}

function runContext() {
  const server = process.env.GITHUB_SERVER_URL || ''
  const repo = process.env.GITHUB_REPOSITORY || ''
  const runId = process.env.GITHUB_RUN_ID || ''
  const runUrl = server && repo && runId ? `${server}/${repo}/actions/runs/${runId}` : ''
  return {
    runId: runId || `local-${Date.now()}`,
    workflow: process.env.GITHUB_WORKFLOW || 'local',
    trigger: process.env.GITHUB_EVENT_NAME || 'manual',
    sha: (process.env.GITHUB_SHA || '').slice(0, 7),
    runUrl,
  }
}

function sanitizeError(e) {
  let msg = e && typeof e === 'object' ? `${e.name || 'Error'}: ${e.message || e}` : String(e)
  if (API_KEY) msg = msg.split(API_KEY).join('***')
  msg = msg.replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***')
  return msg.replace(/\s+/g, ' ').trim().slice(0, 360)
}

/** 设置对象的键，并尽量把 *En / *Zh 放在原字段旁边，保持数据文件字段顺序稳定 */
function setOrdered(obj, key, value, anchors) {
  if (Object.prototype.hasOwnProperty.call(obj, key)) {
    obj[key] = value
    return obj
  }
  const keys = Object.keys(obj)
  let insertAt = keys.length
  for (const anchor of anchors) {
    const idx = keys.indexOf(anchor)
    if (idx >= 0) {
      insertAt = idx + 1
      break
    }
  }
  const next = {}
  for (let i = 0; i < keys.length; i++) {
    if (i === insertAt) next[key] = value
    next[keys[i]] = obj[keys[i]]
  }
  if (insertAt >= keys.length) next[key] = value
  return next
}

// 只有带这些常见英文词（安装版 / 便携版 / 离线包 等）的平台标签才值得翻成中文；
// “Linux x64”“Android ARM64（APK）”之类保持原样，不制造无意义字段也不反复调用 API。
const PLATFORM_TRANSLATE_RE = /\b(installer|portable|offline|online|official|disk image|self[- ]?contained|store|setup|universal|enterprise|community|professional|pro|lite|full|standard|enhanced|preview|beta|stable|package|archive|runtime|web|download|direct|source|build)\b/i
const FILE_EXT_RE = /\.(exe|msi|msix|appx|zip|7z|rar|apk|dmg|deb|rpm|iso|tar\.gz|tgz|cmd|bat|ps1|adm|reg|json|txt|pdf|docx|xlsx)\b/i
const URL_RE = /https?:\/\/|www\./i

function looksLikeTranslatableName(v) {
  const s = str(v).trim()
  if (!s) return false
  const tokens = s.split(/\s+/).filter(Boolean)
  // 单个 token（7-Zip / Python / azusa-player-mobile / BBPlayer）视为品牌或 ID，不翻中文名
  if (tokens.length < 2) return false
  if (URL_RE.test(s) || /[\\/]/.test(s) || FILE_EXT_RE.test(s)) return false
  return tokens.some((t) => /^[A-Za-z][A-Za-z0-9'&+.-]{2,}$/.test(t))
}

function looksLikeProseNote(v) {
  const s = str(v).trim()
  if (!s) return false
  if (URL_RE.test(s) || /[\\/]/.test(s)) return false
  if (/^[0-9a-f]{16,}$/i.test(s)) return false
  // 文件名 / 哈希 / 路径不翻；像一句话的说明才翻
  if (FILE_EXT_RE.test(s)) return false
  const tokens = s.split(/\s+/).filter(Boolean)
  const words = s.match(/[A-Za-z][A-Za-z'+-]*/g) || []
  if (s.length > 160) return words.length >= 3
  return tokens.length >= 3 && words.length >= 3
}

/**
 * 收集单个软件缺失的翻译任务。
 * 只处理自然语言字段：name / tagline / description / notice + 下载项的 platform / note；
 * system / author / license 只在原文含中文且缺 En 时翻译（避免给纯英文品牌/许可证制造噪音）。
 * 纯技术性的名称 / 平台标签 / 文件名不进入任务，也不计入待补全。
 */
function tasksForApp(app) {
  const tasks = []
  const add = (fieldPath, targetField, target, source) => {
    if (isBlank(source)) return
    tasks.push({ fieldPath, targetField, target, source: source.trim() })
  }
  for (const base of ['name', 'tagline', 'description', 'notice']) {
    const val = str(app[base])
    if (isBlank(val)) continue
    const target = hasCJK(val) ? 'en' : 'zh'
    const key = base + (target === 'en' ? 'En' : 'Zh')
    if (!isBlank(app[key])) continue
    if (base === 'name' && target === 'zh' && !looksLikeTranslatableName(val)) continue
    add(base, key, target, val)
  }
  for (const base of ['system', 'author', 'license']) {
    const val = str(app[base])
    if (isBlank(val) || !hasCJK(val)) continue
    const key = base + 'En'
    if (isBlank(app[key])) add(base, key, 'en', val)
  }
  const downloads = Array.isArray(app.downloads) ? app.downloads : []
  for (let i = 0; i < downloads.length; i++) {
    const dl = downloads[i]
    if (!dl || typeof dl !== 'object') continue
    for (const base of ['platform', 'note']) {
      const val = str(dl[base])
      if (isBlank(val)) continue
      const target = hasCJK(val) ? 'en' : 'zh'
      const key = base + (target === 'en' ? 'En' : 'Zh')
      if (!isBlank(dl[key])) continue
      if (target === 'zh') {
        if (base === 'platform' && !PLATFORM_TRANSLATE_RE.test(val)) continue
        if (base === 'note' && !looksLikeProseNote(val)) continue
      }
      add(`downloads.${i}.${base}`, key, target, val)
    }
  }
  return tasks
}

function anchorsFor(targetField) {
  const m = /^(.*?)(En|Zh|Tw)$/.exec(targetField)
  if (!m) return [targetField]
  const base = m[1]
  if (m[2] === 'Tw') return [base + 'Zh', base + 'En', base]
  return [base + (m[2] === 'En' ? 'Zh' : 'En'), base]
}

function setAppField(app, fieldPath, targetField, value) {
  const parts = fieldPath.split('.')
  if (parts[0] === 'downloads' && parts.length === 3) {
    const i = Number(parts[1])
    const dl = Array.isArray(app.downloads) ? app.downloads[i] : null
    if (!dl || typeof dl !== 'object') return false
    if (!isBlank(dl[targetField])) return false
    app.downloads[i] = setOrdered(dl, targetField, value, anchorsFor(targetField))
    return true
  }
  if (parts.length !== 1) return false
  if (!isBlank(app[targetField])) return false
  const updated = setOrdered(app, targetField, value, anchorsFor(targetField))
  for (const k of Object.keys(app)) delete app[k]
  Object.assign(app, updated)
  return true
}

// ── 繁中（台湾）派生字段 (*Tw) ─────────────────────────────────────
// 中文显示字段 = <base>Zh（数据原文是英文时的中文覆盖）|| <base>；
// 转成繁體（s2twp：台湾正体 + 台湾用词）后与原文不同才写 *Tw（纯英文/数字/品牌名不写，避免噪音）。
const TW_TOP_BASES = ['name', 'tagline', 'description', 'notice', 'system', 'author', 'license', 'version', 'size']
const TW_DL_BASES = ['platform', 'note', 'size']

function twDesiredFor(source) {
  const src = str(source)
  if (!src.trim() || !hasCJK(src)) return ''
  const tw = toTraditional(src)
  return tw !== src ? tw : ''
}

function replaceKeys(obj, next) {
  const copy = { ...next }
  for (const k of Object.keys(obj)) delete obj[k]
  Object.assign(obj, copy)
}

function setOrderedTop(app, key, value) {
  replaceKeys(app, setOrdered(app, key, value, anchorsFor(key)))
}

function deleteTopField(app, key) {
  const next = {}
  for (const k of Object.keys(app)) if (k !== key) next[k] = app[k]
  replaceKeys(app, next)
}

/** 增量同步单个软件的 *Tw 字段；返回本次实际改动的字段路径（清理操作带 '-' 前缀） */
function syncTwForApp(app) {
  const changed = []
  for (const base of TW_TOP_BASES) {
    const src = str(app[base + 'Zh']) || str(app[base])
    const desired = twDesiredFor(src)
    const key = base + 'Tw'
    const existing = str(app[key])
    if (desired) {
      if (existing !== desired) {
        setOrderedTop(app, key, desired)
        changed.push(key)
      }
    } else if (existing) {
      deleteTopField(app, key)
      changed.push(`-${key}`)
    }
  }
  const downloads = Array.isArray(app.downloads) ? app.downloads : []
  for (let i = 0; i < downloads.length; i++) {
    let dl = downloads[i]
    if (!dl || typeof dl !== 'object') continue
    for (const base of TW_DL_BASES) {
      const src = str(dl[base + 'Zh']) || str(dl[base])
      const desired = twDesiredFor(src)
      const key = base + 'Tw'
      const existing = str(dl[key])
      if (desired) {
        if (existing !== desired) {
          downloads[i] = setOrdered(dl, key, desired, anchorsFor(key))
          dl = downloads[i]
          changed.push(`downloads.${i}.${key}`)
        }
      } else if (existing) {
        const next = {}
        for (const k of Object.keys(dl)) if (k !== key) next[k] = dl[k]
        downloads[i] = next
        dl = downloads[i]
        changed.push(`-downloads.${i}.${key}`)
      }
    }
  }
  return changed
}

function serializeLike(raw, app) {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  let out = JSON.stringify(app, null, 2).replace(/\n/g, eol)
  out += eol
  return out
}

function readStatus() {
  try {
    if (!fs.existsSync(STATUS_PATH)) return {}
    const parsed = JSON.parse(fs.readFileSync(STATUS_PATH, 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeStatus(patch) {
  const prev = readStatus()
  const next = { version: 1, ...prev, ...patch, updatedAt: nowIso() }
  fs.mkdirSync(path.dirname(STATUS_PATH), { recursive: true })
  fs.writeFileSync(STATUS_PATH, `${JSON.stringify(next, null, 2)}\n`)
}

const SYSTEM_PROMPT = `你是 ClassSoftwareHub 软件下载站的专业中英互译编辑，负责把软件条目翻译成目标语言。
必须严格遵守以下规则：
1. 只输出一个严格合法的 JSON 对象，不要 Markdown 代码块、不要注释、不要任何解释文字。
2. 输出结构固定为：{"translations":{"<appId>":{"<field>":"<译文>"}}}。
3. 只能返回输入里给出的 appId 和 field；不得新增、删除、改名或返回未请求的字段。
4. 忠实、简洁、自然地翻译，不编造原文没有的功能、版本或承诺；保留原文的换行和段落结构。
5. 软件名优先使用常见译名；没有通用译名时保留原名。品牌名、版本号、URL、路径、命令行、文件名、哈希、许可证 SPDX 标识（如 GPL-3.0、MIT）和数字格式保持不变。
6. 平台/下载项按中文软件站习惯翻译：Installer→安装版，Portable→便携版，Offline installer→离线安装包，Online installer→在线安装包，64-bit/32-bit→64位/32位，Self-contained→含运行时，.NET runtime→.NET 运行时，Official→官方。
7. 如果原文本身无需翻译（品牌名、纯版本号、纯文件名、纯 URL、或已经是目标语言），原样返回原文。
8. 所有译文必须是字符串；原文中的双引号请转义为 \\"。`

function buildUserPrompt(target, payload) {
  const targetName = target === 'en' ? 'English (en)' : '简体中文 (zh-CN)'
  return `目标语言：${targetName}\n待翻译数据（JSON，键为 appId，值为需要翻译的字段）：\n${JSON.stringify(payload)}\n\n请只返回 JSON 对象：{"translations":{...}}`
}

function parseModelJson(text) {
  let s = String(text ?? '').trim()
  if (!s) throw new Error('模型返回空内容')
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  try {
    return JSON.parse(s)
  } catch {
    const start = s.indexOf('{')
    const end = s.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1))
    throw new Error('模型返回的不是合法 JSON')
  }
}

async function callModel(target, payload, stats) {
  const body = {
    model: MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildUserPrompt(target, payload) },
    ],
    temperature: 0.2,
    response_format: { type: 'json_object' },
    stream: false,
    max_tokens: 8192,
  }
  let lastErr = null
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    stats.api.requests++
    if (attempt > 1) stats.api.retries++
    try {
      const res = await fetch(`${API_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      const text = await res.text()
      let json = null
      try { json = JSON.parse(text) } catch { /* handled below */ }
      if (!res.ok) {
        const detail = (json && json.error && (json.error.message || json.error.type)) || text.slice(0, 240)
        const err = new Error(`HTTP ${res.status}: ${String(detail || '').replace(/\s+/g, ' ').trim()}`)
        err.status = res.status
        err.retryable = res.status === 429 || res.status >= 500
        // 4xx（429 除外）重试也会失败：不拆批；401/402/403/404 属于服务级配置/余额故障，直接中止整轮
        err.noSplit = res.status >= 400 && res.status < 500 && res.status !== 429
        err.fatal = res.status === 401 || res.status === 402 || res.status === 403 || res.status === 404
        const retryAfter = Number(res.headers.get('retry-after'))
        if (res.status === 429 && Number.isFinite(retryAfter) && retryAfter > 0) {
          err.retryAfterMs = Math.min(60000, retryAfter * 1000)
        }
        throw err
      }
      if (!json) throw Object.assign(new Error('API 返回非 JSON 响应'), { retryable: true })
      const choice = json.choices && json.choices[0]
      const content = choice && choice.message && choice.message.content
      const finishReason = choice && choice.finish_reason
      const usage = json.usage || {}
      stats.api.promptTokens += Number(usage.prompt_tokens) || 0
      stats.api.completionTokens += Number(usage.completion_tokens) || 0
      stats.api.totalTokens += Number(usage.total_tokens) || 0
      // 输出被截断：重试同一批次大概率仍会截断，直接交给上层拆半重试
      if (finishReason === 'length') {
        throw Object.assign(new Error('模型输出被截断（finish_reason=length）'), { retryable: false, truncated: true })
      }
      const parsed = parseModelJson(content)
      if (!parsed || typeof parsed !== 'object' || !parsed.translations || typeof parsed.translations !== 'object') {
        throw Object.assign(new Error('模型输出缺少 translations 对象'), { retryable: true })
      }
      stats.api.succeeded++
      return parsed.translations
    } catch (e) {
      lastErr = e
      const retryable = e && e.retryable !== false
      const isLast = attempt >= MAX_ATTEMPTS
      if (!retryable || isLast) break
      const baseMs = e && e.retryAfterMs ? e.retryAfterMs : 1500 * attempt
      await sleep(Math.min(60000, baseMs) + Math.floor(Math.random() * 400))
    }
  }
  if (lastErr && lastErr.truncated) stats.api.truncations++
  else stats.api.failures++
  throw lastErr || new Error('API 调用失败')
}

function validateTranslation(target, source, value) {
  if (typeof value !== 'string') return { ok: false, reason: '返回值不是字符串' }
  const val = value.trim()
  if (!val) return { ok: false, reason: '返回空译文' }
  const src = str(source).trim()
  if (val === src) return { ok: true, value: val, same: true }
  if (val.length > Math.max(12000, src.length * 8)) return { ok: false, reason: '译文长度异常' }
  if (target === 'en') {
    if (CJK_RE.test(val)) return { ok: false, reason: '英文译文仍包含中文字符' }
    if (CJK_RE.test(src) && !HAS_LETTER_RE.test(val)) return { ok: false, reason: '英文译文缺少有效内容' }
  } else {
    if (!CJK_RE.test(val) && HAS_LETTER_RE.test(src)) return { ok: false, reason: '中文译文不含中文字符' }
  }
  return { ok: true, value: val, same: false }
}

function planBatches(tasksByApp) {
  const byTarget = { en: [], zh: [] }
  for (const [appId, tasks] of tasksByApp) {
    for (const t of tasks) byTarget[t.target].push({ appId, ...t })
  }
  const batches = []
  for (const target of ['en', 'zh']) {
    let cur = []
    let curChars = 0
    const appsInCur = new Set()
    const flush = () => {
      if (cur.length) batches.push({ target, items: cur })
      cur = []
      curChars = 0
      appsInCur.clear()
    }
    for (const t of byTarget[target]) {
      const addChars = t.fieldPath.length + t.source.length + 12
      if (cur.length && (appsInCur.size >= BATCH_APPS || (curChars + addChars > BATCH_CHARS && !appsInCur.has(t.appId)))) flush()
      cur.push(t)
      curChars += addChars
      appsInCur.add(t.appId)
    }
    flush()
  }
  return batches
}

async function main() {
  const startedAt = new Date()
  const t0 = Date.now()
  const ctx = runContext()
  const stats = {
    api: { requests: 0, succeeded: 0, failures: 0, truncations: 0, retries: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    scannedApps: 0,
    neededApps: 0,
    neededFields: 0,
    updatedApps: 0,
    updatedFields: 0,
    sameFields: 0,
    failedFields: 0,
    skippedFields: 0,
    batches: 0,
    splitBatches: 0,
    failedBatches: 0,
    twUpdatedFields: 0,
    twRemovedFields: 0,
  }

  if (!fs.existsSync(APPS_DIR)) {
    warn(`未找到 ${APPS_DIR}，跳过自动互译`)
    return
  }

  const files = fs.readdirSync(APPS_DIR).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort()
  const apps = new Map()
  const tasksByApp = new Map()
  for (const file of files) {
    const id = file.replace(/\.json$/i, '')
    if (ONLY.size && !ONLY.has(id)) continue
    const full = path.join(APPS_DIR, file)
    let raw = ''
    let app = null
    try {
      raw = fs.readFileSync(full, 'utf8')
      app = JSON.parse(raw)
    } catch (e) {
      warn(`解析失败 ${file}：${e.message}`)
      stats.failedFields++
      continue
    }
    if (!app || typeof app !== 'object' || Array.isArray(app)) continue
    if (String(app.id || '').startsWith('_')) continue
    stats.scannedApps++
    const tasks = tasksForApp(app)
    if (LIMIT && apps.size >= LIMIT) continue
    apps.set(id, { id, file, full, raw, app, tasks })
    if (tasks.length) {
      tasksByApp.set(id, tasks)
      stats.neededApps++
      stats.neededFields += tasks.length
    }
  }

  const batches = planBatches(tasksByApp)

  line(`auto-translate: apps=${stats.scannedApps} neededApps=${stats.neededApps} neededFields=${stats.neededFields} batches=${batches.length} model=${MODEL} key=${API_KEY ? 'configured' : 'missing'}`)

  const resultByApp = new Map()
  const touchResult = (appId) => {
    if (!resultByApp.has(appId)) {
      resultByApp.set(appId, { app: appId, updated: [], skipped: [], failed: [], nochange: [], errors: [] })
    }
    return resultByApp.get(appId)
  }

  // 服务级致命错误（401/402/403/404，如 DeepSeek 余额不足/Key 失效）：立即中止所有后续请求，不再拆批重试
  let fatalErr = null
  let missingKeySkipped = false
  if (stats.neededFields > 0 && !API_KEY) {
    missingKeySkipped = true
    warn('DEEPSEEK_API_KEY 未配置：本次不翻译，保留缺失字段，下次巡检重试；请在仓库 Secrets 中添加 DEEPSEEK_API_KEY')
    for (const [appId, tasks] of tasksByApp) {
      const r = touchResult(appId)
      for (const t of tasks) {
        r.skipped.push(t.targetField)
        stats.skippedFields++
      }
      r.errors.push('DEEPSEEK_API_KEY 未配置')
    }
  } else if (!DRY) {
    // 主轮里模型漏返 / 校验未通过的字段，攒起来单独补译一轮
    const repairByApp = new Map()
    const queueRepair = (appId, task, reason) => {
      if (!repairByApp.has(appId)) repairByApp.set(appId, [])
      repairByApp.get(appId).push({ ...task, appId, repairReason: reason })
    }

    const applyItem = (t, translations, onMissing) => {
      const entry = apps.get(t.appId)
      if (!entry) return
      const r = touchResult(t.appId)
      const rawVal = translations[t.appId] && translations[t.appId][t.fieldPath]
      if (rawVal === undefined) {
        onMissing('模型未返回该字段')
        return
      }
      const check = validateTranslation(t.target, t.source, rawVal)
      if (!check.ok) {
        onMissing(check.reason)
        return
      }
      // 模型判断源文无需翻译（品牌名等）时也把原值写入目标字段：
      // 既标记“这项已处理”，避免每天重复调用 API，也和现有 nameEn=name 的数据约定一致。
      const ok = setAppField(entry.app, t.fieldPath, t.targetField, check.value)
      if (ok) {
        if (check.same) {
          r.nochange.push(t.targetField)
          stats.sameFields++
        }
        r.updated.push(t.targetField)
        stats.updatedFields++
      } else {
        r.skipped.push(t.targetField)
        stats.skippedFields++
      }
    }

    const failTasks = (tasks, appIds, msg) => {
      for (const appId of appIds) {
        const r = touchResult(appId)
        r.errors.push(msg)
        for (const t of tasks.filter((x) => x.appId === appId)) {
          r.failed.push(t.targetField)
          stats.failedFields++
        }
      }
    }

    const splitBatch = (batch) => {
      const items = batch.items
      if (items.length <= 1) return null
      const appIds = [...new Set(items.map((x) => x.appId))]
      if (appIds.length > 1) {
        const half = Math.ceil(appIds.length / 2)
        const leftIds = new Set(appIds.slice(0, half))
        return [
          { target: batch.target, items: items.filter((x) => leftIds.has(x.appId)) },
          { target: batch.target, items: items.filter((x) => !leftIds.has(x.appId)) }
        ]
      }
      const half = Math.ceil(items.length / 2)
      return [
        { target: batch.target, items: items.slice(0, half) },
        { target: batch.target, items: items.slice(half) }
      ]
    }

    const runBatch = async (batch, depth = 0) => {
      const payload = {}
      for (const t of batch.items) {
        if (!payload[t.appId]) payload[t.appId] = {}
        payload[t.appId][t.fieldPath] = t.source
      }
      const batchApps = Object.keys(payload)
      try {
        const translations = await callModel(batch.target, payload, stats)
        stats.batches++
        const seen = new Set()
        for (const t of batch.items) {
          const sourceKey = `${t.appId}|${t.fieldPath}`
          if (seen.has(sourceKey)) continue
          seen.add(sourceKey)
          applyItem(t, translations, (reason) => queueRepair(t.appId, t, reason))
        }
        line(`[batch ${stats.batches}] target=${batch.target} apps=${batchApps.length} fields=${batch.items.length} ok${depth ? ` (split×${depth})` : ''}`)
      } catch (e) {
        if (e && e.fatal) {
          if (!fatalErr) fatalErr = e
          stats.failedBatches++
          const msg = sanitizeError(e)
          warn(`互译服务级错误，中止后续请求（target=${batch.target}）：${msg}`)
          failTasks(batch.items, batchApps, msg)
          return
        }
        if (e && e.noSplit) {
          stats.failedBatches++
          const msg = sanitizeError(e)
          warn(`互译批次失败（不可重试，不拆批）（target=${batch.target} apps=${batchApps.join(',')}）：${msg}`)
          failTasks(batch.items, batchApps, msg)
          return
        }
        const halves = splitBatch(batch)
        if (halves) {
          stats.splitBatches++
          warn(`互译批次失败，拆成两批重试（target=${batch.target} apps=${batchApps.join(',')}）：${sanitizeError(e)}`)
          for (const half of halves) await runBatch(half, depth + 1)
          return
        }
        stats.failedBatches++
        const msg = sanitizeError(e)
        warn(`互译批次失败（target=${batch.target} apps=${batchApps.join(',')}）：${msg}`)
        failTasks(batch.items, batchApps, msg)
      }
    }

    for (const batch of batches) {
      if (fatalErr) {
        const batchApps = [...new Set(batch.items.map((x) => x.appId))]
        stats.failedBatches++
        failTasks(batch.items, batchApps, sanitizeError(fatalErr))
        continue
      }
      await runBatch(batch)
    }

    // 补译一轮：漏返 / 校验失败的字段单独再请求一次，仍失败的记为跳过并留错误信息
    if (fatalErr) {
      const msg = sanitizeError(fatalErr)
      for (const [appId, arr] of repairByApp) {
        const r = touchResult(appId)
        r.errors.push(msg)
        for (const t of arr) {
          r.failed.push(t.targetField)
          stats.failedFields++
        }
      }
      repairByApp.clear()
    } else if (repairByApp.size) {
      const repairBatches = planBatches(repairByApp)
      const repairCount = [...repairByApp.values()].reduce((n, arr) => n + arr.length, 0)
      line(`auto-translate: 补译 ${repairByApp.size} 个软件 / ${repairCount} 字段（${repairBatches.length} 批）`)
      repairByApp.clear()
      for (const rb of repairBatches) {
        const payload = {}
        for (const t of rb.items) {
          if (!payload[t.appId]) payload[t.appId] = {}
          payload[t.appId][t.fieldPath] = t.source
        }
        const batchApps = Object.keys(payload)
        try {
          const translations = await callModel(rb.target, payload, stats)
          stats.batches++
          const seen = new Set()
          for (const t of rb.items) {
            const key = `${t.appId}|${t.fieldPath}`
            if (seen.has(key)) continue
            seen.add(key)
            applyItem(t, translations, (reason) => {
              const r = touchResult(t.appId)
              r.skipped.push(t.targetField)
              stats.skippedFields++
              r.errors.push(`${t.targetField}: ${reason}`)
            })
          }
        } catch (e) {
          if (e && e.fatal && !fatalErr) fatalErr = e
          const msg = sanitizeError(e)
          failTasks(rb.items, batchApps, msg)
        }
      }
    }
  }

  // ── 繁中派生字段（*Tw）：每次运行都对全部已加载软件增量同步 ──
  // DRY 模式只在内存里统计改动，不写文件。
  const twChangedIds = new Set()
  for (const [appId, entry] of apps) {
    const changed = syncTwForApp(entry.app)
    if (!changed.length) continue
    twChangedIds.add(appId)
    const r = touchResult(appId)
    for (const f of changed) {
      if (f.startsWith('-')) {
        stats.twRemovedFields++
        r.updated.push(f.slice(1))
      } else {
        stats.twUpdatedFields++
        r.updated.push(f)
      }
    }
  }

  // 回写数据文件（只有实际新增/更新了字段的软件才写）
  const updatedAppIds = new Set()
  if (!DRY) {
    for (const [appId, r] of resultByApp) {
      if (r.updated.length || twChangedIds.has(appId)) updatedAppIds.add(appId)
    }
    for (const appId of updatedAppIds) {
      const entry = apps.get(appId)
      if (!entry) continue
      try {
        fs.writeFileSync(entry.full, serializeLike(entry.raw, entry.app))
        line(`[translate] ${appId}: ${resultByApp.get(appId).updated.join(', ')}`)
      } catch (e) {
        warn(`写入失败 ${entry.file}：${e.message}`)
        resultByApp.get(appId).errors.push(`写入失败：${e.message}`)
      }
    }
  }
  stats.updatedApps = updatedAppIds.size

  // 重新计算剩余待补全（含本次回退/跳过的全部软件）
  const remainingTasks = new Map()
  let pendingApps = 0
  let pendingFields = 0
  for (const [appId, entry] of apps) {
    const tasks = tasksForApp(entry.app)
    if (tasks.length) {
      remainingTasks.set(appId, tasks.map((t) => t.fieldPath))
      pendingApps++
      pendingFields += tasks.length
    }
  }
  const pendingSample = [...remainingTasks.entries()].slice(0, 25).map(([app, fields]) => ({ app, fields: fields.slice(0, 6), more: Math.max(0, fields.length - 6) }))

  let status = 'ok'
  let reason = ''
  if (missingKeySkipped) {
    status = 'skipped'
    reason = '未配置 DEEPSEEK_API_KEY，已回退跳过，配置后下次巡检自动补全'
  } else if (fatalErr) {
    status = stats.updatedFields > 0 || stats.sameFields > 0 ? 'partial' : 'failed'
    reason = `翻译服务不可用，已中止后续请求：${sanitizeError(fatalErr)}`
  } else if (stats.failedFields > 0 || stats.skippedFields > 0 || stats.failedBatches > 0) {
    status = stats.updatedFields > 0 || stats.sameFields > 0 ? 'partial' : (stats.neededFields > 0 ? 'failed' : 'ok')
    reason = stats.updatedFields > 0 ? '部分字段调用或校验失败，已回退保留原字段' : 'API 调用或校验失败，已回退未修改数据'
  } else if (stats.neededFields === 0) {
    reason = '全部软件三语字段已齐全（简体/英文/繁中），无需调用 API'
  } else if (stats.updatedFields === 0 && stats.sameFields > 0) {
    reason = '模型判断源文无需翻译（品牌名/技术标识等），未产生新字段'
  } else {
    reason = '三语处理已自动完成（中英互译 + 繁中派生）'
  }

  const finishedAt = new Date()
  const items = [...resultByApp.values()].map((r) => ({
    app: r.app,
    status: r.failed.length ? (r.updated.length ? 'partial' : 'failed') : (r.updated.length ? 'updated' : (r.skipped.length ? 'skipped' : 'nochange')),
    updated: r.updated,
    skipped: r.skipped,
    failed: r.failed,
    nochange: r.nochange,
    error: r.errors.length ? [...new Set(r.errors)].slice(0, 4).join('；') : '',
  }))

  const run = {
    ...ctx,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: Date.now() - t0,
    status,
    ok: status === 'ok',
    reason,
    model: MODEL,
    apiBase: API_BASE,
    api: {
      configured: !!API_KEY,
      ...stats.api,
      batches: stats.batches,
      splitBatches: stats.splitBatches,
      failedBatches: stats.failedBatches,
      fatal: fatalErr ? sanitizeError(fatalErr) : '',
    },
    scannedApps: stats.scannedApps,
    neededApps: stats.neededApps,
    neededFields: stats.neededFields,
    updatedApps: stats.updatedApps,
    updatedFields: stats.updatedFields,
    sameFields: stats.sameFields,
    skippedFields: stats.skippedFields,
    failedFields: stats.failedFields,
    twUpdatedApps: twChangedIds.size,
    twUpdatedFields: stats.twUpdatedFields,
    twRemovedFields: stats.twRemovedFields,
    pendingApps,
    pendingFields,
    pendingSample,
    items,
    dryRun: DRY,
  }

  const prevStatus = readStatus()
  const prevHistory = prevStatus.translate && Array.isArray(prevStatus.translate.history) ? prevStatus.translate.history : []
  const historyEntry = {
    runId: run.runId,
    workflow: run.workflow,
    trigger: run.trigger,
    sha: run.sha,
    runUrl: run.runUrl,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    durationMs: run.durationMs,
    status: run.status,
    ok: run.ok,
    reason: run.reason,
    scannedApps: run.scannedApps,
    neededApps: run.neededApps,
    neededFields: run.neededFields,
    updatedApps: run.updatedApps,
    updatedFields: run.updatedFields,
    failedFields: run.failedFields,
    skippedFields: run.skippedFields,
    twUpdatedFields: run.twUpdatedFields,
    twRemovedFields: run.twRemovedFields,
    pendingApps: run.pendingApps,
    pendingFields: run.pendingFields,
    apiRequests: run.api.requests,
    apiFailures: run.api.failures,
    apiRetries: run.api.retries,
    totalTokens: run.api.totalTokens,
  }
  if (!DRY) {
    try {
      writeStatus({ translate: { ...run, history: [historyEntry, ...prevHistory.filter((h) => !(h && h.runId === run.runId && h.startedAt === run.startedAt))].slice(0, 12) } })
    } catch (e) {
      warn(`运行状态写入失败：${e.message}`)
    }
  }

  line(`auto-translate: status=${status} updatedApps=${stats.updatedApps} updatedFields=${stats.updatedFields} twUpdatedApps=${twChangedIds.size} twUpdatedFields=${stats.twUpdatedFields} twRemovedFields=${stats.twRemovedFields} same=${stats.sameFields} skipped=${stats.skippedFields} failed=${stats.failedFields} apiRequests=${stats.api.requests} apiFailures=${stats.api.failures} splitBatches=${stats.splitBatches} pendingApps=${pendingApps} pendingFields=${pendingFields}${DRY ? ' (dry-run)' : ''}`)
  if (DRY) {
    for (const b of batches) {
      line(`[plan] target=${b.target} apps=${new Set(b.items.map((x) => x.appId)).size} fields=${b.items.length}: ${[...new Set(b.items.map((x) => x.appId))].join(', ')}`)
    }
  }
  summary(`### 自动三语互译（中/英/繁：DeepSeek + OpenCC）\n\n- 状态：${status}${run.reason ? `（${run.reason}）` : ''}\n- 模型：\`${MODEL}\` · Key：${API_KEY ? '已配置' : '未配置'}\n- 扫描软件：${stats.scannedApps} · 需翻译：${stats.neededApps} 个软件 / ${stats.neededFields} 字段\n- 已写入：${stats.updatedApps} 个软件 / ${stats.updatedFields} 字段 · 无需变更：${stats.sameFields} · 跳过：${stats.skippedFields} · 失败：${stats.failedFields}\n- 繁中派生字段（*Tw，OpenCC s2twp）：${twChangedIds.size} 个软件 · 更新 ${stats.twUpdatedFields} 字段 · 清理 ${stats.twRemovedFields} 字段\n- API 请求：${stats.api.requests} 次（成功 ${stats.api.succeeded}，失败 ${stats.api.failures}，截断 ${stats.api.truncations}，重试 ${stats.api.retries}，拆批 ${stats.splitBatches}，tokens ${stats.api.totalTokens}）\n- 剩余待补全：${pendingApps} 个软件 / ${pendingFields} 字段\n\n| 软件 | 结果 | 更新字段 | 备注 |\n| --- | --- | --- | --- |\n${(items.length ? items : [{ app: '-', status: '无需变更', updated: [], error: '' }]).slice(0, 60).map((it) => `| ${it.app} | ${it.status} | ${(it.updated || []).join(', ') || '-'} | ${String(it.error || '').replace(/\|/g, '/').slice(0, 120) || '-'} |`).join('\n')}`)
}

main().catch((e) => {
  // 任何异常都不阻塞构建：状态文件里留痕，工作流以警告结束
  try {
    warn(`auto-translate 异常：${sanitizeError(e)}`)
    if (!DRY) {
      const ctx = runContext()
      const prev = readStatus()
      const t = (prev.translate && typeof prev.translate === 'object') ? prev.translate : {}
      writeStatus({
        translate: {
          ...t,
          ...ctx,
          startedAt: nowIso(),
          finishedAt: nowIso(),
          status: 'failed',
          ok: false,
          reason: sanitizeError(e),
          apiBase: API_BASE,
          model: MODEL,
          api: { configured: !!API_KEY, requests: 0, succeeded: 0, failures: 1, truncations: 0, retries: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0, batches: 0, splitBatches: 0, failedBatches: 0 },
          items: [],
          history: Array.isArray(t.history) ? t.history : [],
        },
      })
    }
  } catch { /* ignore */ }
  process.exitCode = 0
})
