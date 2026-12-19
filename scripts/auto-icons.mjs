#!/usr/bin/env node
/**
 * 自动维护软件图标的两套接口：
 *   1. `icon`       —— 原站/原始图标地址（旧版桌面端读取这个字段，永远不覆盖成 OSS）
 *   2. `iconMirror` —— OSS 镜像接口（https://api.classsoftwarehub.cn/api/icon?k=…）
 *
 * 每次站点构建/每日巡检都会运行：
 *   · 把 github.com/…/blob/… 的原始图标地址修正成 raw 地址；
 *   · 已有 OSS 地址但缺 iconMirror 的，自动补齐；
 *   · 新软件只有外链图标时，下载并通过 Cloudflare Worker 的 /api/oss-sign 上传到 OSS（icon/ 前缀），
 *     成功后在 JSON 里补上 iconMirror，原 icon 字段保持不变；
 *   · 下载/上传失败只输出 warning，不阻塞站点构建；下次巡检会自动重试。
 *
 * 用法：node scripts/auto-icons.mjs [--dry-run]
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const APPS_DIR = path.join('软件数据', 'apps')
const MIRROR_API = 'https://api.classsoftwarehub.cn'
const SIGN_BASE = (process.env.CSH_ICON_SIGN_BASE || 'https://submit.132614.xyz').replace(/\/+$/, '')
const MAX_ICON_BYTES = 1024 * 1024
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
const DRY = process.argv.includes('--dry-run') || process.env.AUTO_ICONS_DRY === '1'

const line = (s) => console.log(s)
const warn = (s) => console.log(`::warning::${s}`)
function summary(md) {
  const f = process.env.GITHUB_STEP_SUMMARY
  if (!f) return
  try { fs.appendFileSync(f, md + '\n') } catch { /* ignore */ }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const STATUS_FLAG = process.argv.find((a) => a.startsWith('--status='))
const STATUS_PATH = STATUS_FLAG ? path.resolve(process.cwd(), STATUS_FLAG.slice('--status='.length)) : path.resolve(process.cwd(), 'docs', 'software-ops-status.json')

function runContext() {
  const server = process.env.GITHUB_SERVER_URL || ''
  const repo = process.env.GITHUB_REPOSITORY || ''
  const runId = process.env.GITHUB_RUN_ID || ''
  return {
    runId: runId || `local-${Date.now()}`,
    workflow: process.env.GITHUB_WORKFLOW || 'local',
    trigger: process.env.GITHUB_EVENT_NAME || 'manual',
    sha: (process.env.GITHUB_SHA || '').slice(0, 7),
    runUrl: server && repo && runId ? `${server}/${repo}/actions/runs/${runId}` : '',
  }
}

function writeIconStatus(run) {
  let prev = {}
  try {
    if (fs.existsSync(STATUS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STATUS_PATH, 'utf8'))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) prev = parsed
    }
  } catch { /* ignore broken status */ }
  const next = { version: 1, ...prev, iconSync: run, updatedAt: new Date().toISOString() }
  fs.mkdirSync(path.dirname(STATUS_PATH), { recursive: true })
  fs.writeFileSync(STATUS_PATH, `${JSON.stringify(next, null, 2)}\n`)
}

function serializeLike(raw, app) {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  return `${JSON.stringify(app, null, 2).replace(/\n/g, eol)}${eol}`
}

/** 从 oss:// 或 /api/icon?k= 地址里取出对象键 */
function iconKeyOfUrl(raw) {
  const url = String(raw ?? '').trim()
  if (!url) return ''
  const m = /^oss:\/\/(.+)$/i.exec(url)
  if (m) {
    try { return decodeURIComponent(m[1].split(/[?#]/)[0].replace(/^\/+/, '')) } catch { return '' }
  }
  try {
    const u = new URL(url)
    if (u.pathname === '/api/icon') return u.searchParams.get('k') || ''
  } catch { /* not a url */ }
  return ''
}

function normalizeMirror(raw) {
  const key = iconKeyOfUrl(raw)
  return key ? `${MIRROR_API}/api/icon?k=${encodeURIComponent(key)}` : ''
}

function fixOriginalIcon(raw) {
  const url = String(raw ?? '').trim()
  const m = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/i.exec(url)
  if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`
  return url
}

function sniffImage(buf) {
  if (!buf || buf.length < 4) return ''
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png'
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif'
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) return 'image/x-icon'
  if (buf[0] === 0x42 && buf[1] === 0x4d) return 'image/bmp'
  // 不少软件官网只给 SVG 图标；按文本头部识别，避免被当成无效图片回退首字
  if (buf.length <= 512 * 1024) {
    const head = buf.subarray(0, Math.min(buf.length, 600)).toString('utf8').replace(/^\uFEFF/, '').trimStart()
    if (/^(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head)) return 'image/svg+xml'
  }
  return ''
}

function extForMime(mime) {
  return ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp', 'image/x-icon': '.ico', 'image/bmp': '.bmp', 'image/svg+xml': '.svg' })[mime] || '.img'
}

async function fetchIcon(url) {
  const candidates = [url]
  if (/^https?:\/\/(raw\.githubusercontent\.com|github\.com|www\.github\.com|objects\.githubusercontent\.com)\//i.test(url)) {
    // GitHub 系地址在部分网络/CI 环境会超时，顺带试两个公益镜像
    candidates.push(`https://ghfast.top/${url}`, `https://gh-proxy.com/${url}`)
  }
  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate, {
        headers: { 'User-Agent': UA, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) continue
      const ab = await res.arrayBuffer()
      const buf = Buffer.from(ab)
      if (!buf.length || buf.length > MAX_ICON_BYTES) continue
      const mime = sniffImage(buf)
      if (!mime) continue
      return { buf, mime }
    } catch { /* try next */ }
  }
  return null
}

async function uploadIcon(buf, mime, name) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const sr = await fetch(`${SIGN_BASE}/api/oss-sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, size: buf.length, contentType: mime, purpose: 'icon', fp: 'csh-auto-icon-workflow-v1' }),
        signal: AbortSignal.timeout(20000),
      })
      const sj = await sr.json().catch(() => null)
      if (sr.status === 429 || (sj && /频繁|limit|too many/i.test(String(sj.error || '')))) {
        await sleep(1500 * (attempt + 1))
        continue
      }
      if (!sj || !sj.success || !sj.url) return { error: (sj && sj.error) || `sign HTTP ${sr.status}` }
      const put = await fetch(sj.url, {
        method: 'PUT',
        headers: { 'Content-Type': sj.contentType || mime },
        body: buf,
        signal: AbortSignal.timeout(30000),
      })
      if (!put.ok) return { error: `PUT HTTP ${put.status} ${(await put.text().catch(() => '')).slice(0, 80)}` }
      return { key: sj.key }
    } catch (e) {
      if (attempt === 3) return { error: e.message || String(e) }
      await sleep(1000 * (attempt + 1))
    }
  }
  return { error: '签名接口持续限流' }
}

async function main() {
  const startedAt = new Date()
  const t0 = Date.now()
  if (!fs.existsSync(APPS_DIR)) {
    warn(`未找到 ${APPS_DIR}，跳过图标镜像同步`)
    if (!DRY) {
      try {
        writeIconStatus({ ...runContext(), startedAt: startedAt.toISOString(), finishedAt: new Date().toISOString(), durationMs: Date.now() - t0, ok: false, scanned: 0, changed: 0, uploaded: 0, normalized: 0, warningCount: 1, warningMessages: [`未找到 ${APPS_DIR}`], items: [] })
      } catch { /* ignore */ }
    }
    return
  }
  const files = fs.readdirSync(APPS_DIR).filter((f) => f.endsWith('.json')).sort()
  let changedFiles = 0
  let uploaded = 0
  let normalized = 0
  let failed = 0
  let skippedSvg = 0
  const details = []
  const items = []
  const warningMessages = []
  const noteWarning = (s) => { warningMessages.push(s); warn(s) }
  const item = (app, action, key) => {
    const row = { app, action }
    if (key) row.key = key
    items.push(row)
    details.push(`| ${app} | ${action}${key ? `：${key}` : ''} |`)
  }
  let scanned = 0

  for (const file of files) {
    if (file.startsWith('_')) continue
    const full = path.join(APPS_DIR, file)
    let raw = ''
    let app
    try {
      raw = fs.readFileSync(full, 'utf8')
      app = JSON.parse(raw)
    } catch (e) {
      noteWarning(`解析失败 ${file}：${e.message}`)
      failed++
      continue
    }
    if (!app || typeof app !== 'object' || Array.isArray(app)) continue
    if (String(app.id || '').startsWith('_')) continue
    scanned++
    const appId = app.id || file.replace(/\.json$/i, '')

    let dirty = false
    let icon = typeof app.icon === 'string' ? app.icon.trim() : ''
    const fixedIcon = fixOriginalIcon(icon)
    if (fixedIcon !== icon) {
      icon = fixedIcon
      app.icon = fixedIcon
      dirty = true
      normalized++
      item(appId, '修正原始图标地址（blob → raw）')
    }
    let mirror = normalizeMirror(app.iconMirror || '')
    if (app.iconMirror && mirror !== app.iconMirror) {
      app.iconMirror = mirror
      dirty = true
    }

    const iconKey = iconKeyOfUrl(icon)
    if (iconKey) {
      // 图标本身就是 OSS 地址（没有独立外链原图）：两套字段指向同一对象
      const m = normalizeMirror(icon)
      if (!mirror) {
        mirror = m
        app.iconMirror = m
        dirty = true
        normalized++
        item(appId, '补齐 iconMirror', iconKey)
      }
    } else if (icon) {
      // 有外链原图：旧版桌面端继续读 icon；新版网页/客户端优先读 iconMirror
      if (!mirror) {
        if (DRY) {
          line(`[plan] ${appId} 需要镜像外链图标：${icon}`)
        } else {
          const got = await fetchIcon(icon)
          if (got) {
            if (got.mime === 'image/svg+xml') {
              // 图标中继只收 PNG / JPEG / GIF / WebP / BMP / ICO，SVG 保留原始外链，不生成坏镜像
              skippedSvg++
              line(`[skip] ${appId} 图标是 SVG（中继只收位图），保留原始外链：${icon}`)
            } else {
              const res = await uploadIcon(got.buf, got.mime, `${appId}${extForMime(got.mime)}`)
              if (res.key) {
                mirror = normalizeMirror(`oss://${res.key}`)
                app.iconMirror = mirror
                dirty = true
                uploaded++
                item(appId, '已上传 OSS 镜像', res.key)
                line(`[mirror] ${appId} -> ${res.key}`)
              } else {
                failed++
                noteWarning(`${appId} 图标上传失败：${res.error}`)
              }
            }
          } else {
            failed++
            noteWarning(`${appId} 外链图标无法下载（保持首字兜底）：${icon}`)
          }
        }
      }
    }

    if (dirty) {
      changedFiles++
      if (!DRY) fs.writeFileSync(full, serializeLike(raw, app))
    }
  }

  line(`auto-icons: files=${scanned} changed=${changedFiles} uploaded=${uploaded} normalized=${normalized} skippedSvg=${skippedSvg} warnings=${failed}${DRY ? ' (dry-run)' : ''}`)
  const rows = details.length ? details.join('\n') : '| - | 无需变更 |'
  summary(`### 图标双接口自动同步\n\n- 扫描软件：${scanned}\n- 修改文件：${changedFiles}\n- 新上传 OSS 镜像：${uploaded}\n- 归一化/补齐字段：${normalized}\n- 警告：${failed}\n\n| 软件 | 处理 |\n| --- | --- |\n${rows.slice(0, 40)}`)
  if (!DRY) {
    try {
      writeIconStatus({
        ...runContext(),
        startedAt: startedAt.toISOString(),
        finishedAt: new Date().toISOString(),
        durationMs: Date.now() - t0,
        ok: failed === 0,
        scanned,
        changed: changedFiles,
        uploaded,
        normalized,
        skippedSvg,
        warningCount: failed,
        warningMessages: warningMessages.slice(0, 30),
        items: items.slice(0, 80),
      })
    } catch (e) {
      warn(`图标运行状态写入失败：${e.message}`)
    }
  }
}

main().catch((e) => {
  warn(`auto-icons 异常：${e && e.stack ? e.stack : e}`)
  try {
    if (!DRY) {
      writeIconStatus({ ...runContext(), startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), durationMs: 0, ok: false, scanned: 0, changed: 0, uploaded: 0, normalized: 0, warningCount: 1, warningMessages: [`auto-icons 异常：${e && e.message ? e.message : e}`], items: [] })
    }
  } catch { /* ignore */ }
  process.exitCode = 0
})
