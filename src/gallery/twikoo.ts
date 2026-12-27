/**
 * Twikoo 评论服务（`https://comment.hellocy.xyz`）的最小客户端 + 评论展示辅助函数。
 *
 * 为什么不用 Twikoo 自带的前端脚本：它只在 `el` 里渲染自己那套 Element-UI 风格的
 * DOM 与样式，和本站的 WinUIonWeb 界面完全不像。这里直接按 Twikoo 云函数的协议
 * 发请求（与 twikoo@2.0.22 客户端行为一致），界面由 `CommentSection.vue` 自己画：
 *
 *   POST <endpoint>  { event, ...params, envId }
 *   200 → JSON；可能是 `{ ... }` 或 `{ result: { ... } }`，
 *        且 `code !== 0` 表示业务错误。
 *
 * 用到的 event：GET_CONFIG / COMMENT_GET / COMMENT_SUBMIT / COMMENT_LIKE，
 * 以及可选的 CAP_CHALLENGE / CAP_REDEEM（内嵌 Cap 验证码）。
 */
import { marked } from 'marked';
import DOMPurify from 'dompurify';

/** 评论服务入口。构建时可用 VITE_CSH_TWIKOO_ENDPOINT 覆盖 */
export const TWIKOO_ENDPOINT = String(
  import.meta.env.VITE_CSH_TWIKOO_ENDPOINT ?? 'https://comment.hellocy.xyz'
).replace(/\/+$/, '');

const TWIKOO_TIMEOUT_MS = 20000;

export interface TwikooComment {
  id: string;
  nick?: string;
  avatar?: string;
  mailMd5?: string;
  link?: string;
  /** 服务端已消毒的 HTML 正文 */
  comment: string;
  created?: number;
  updated?: number;
  url?: string;
  href?: string;
  title?: string;
  ipRegion?: string;
  os?: string;
  browser?: string;
  /** 回复的目标评论 id */
  pid?: string;
  /** 评论楼（顶层评论）id */
  rid?: string;
  /** 被回复者的昵称 */
  ruser?: string;
  master?: boolean;
  top?: boolean;
  isSpam?: boolean;
  like?: number;
  liked?: boolean;
  ups?: number;
  downs?: number;
  disliked?: boolean;
  isOwner?: boolean;
  replies?: TwikooComment[];
}

export interface TwikooConfig {
  VERSION?: string;
  IS_ADMIN?: boolean;
  SITE_NAME?: string;
  MASTER_TAG?: string;
  COMMENT_PLACEHOLDER?: string;
  LIMIT_LENGTH?: string | number;
  SHOW_ORDER?: string;
  SHOW_DISLIKE?: string;
  SHOW_UA?: string;
  SHOW_REGION?: string;
  GRAVATAR_CDN?: string;
  DEFAULT_GRAVATAR?: string;
  CAPTCHA_PROVIDER?: string;
  TURNSTILE_SITE_KEY?: string;
  GEETEST_CAPTCHA_ID?: string;
  CAP_API_ENDPOINT?: string;
  CAP_BUILTIN?: string | boolean;
  CAP_WASM_URL?: string;
  [key: string]: unknown;
}

export type TwikooSort = 'newest' | 'oldest' | 'popular';

export interface TwikooCommentPage {
  data: TwikooComment[];
  more: boolean;
  count: number;
}

export type TwikooErrorKind = 'network' | 'timeout' | 'http' | 'rejected' | 'server' | 'unknown';

export class TwikooError extends Error {
  readonly kind: TwikooErrorKind;
  readonly status: number;
  constructor(kind: TwikooErrorKind, message: string, status = 0) {
    super(message);
    this.name = 'TwikooError';
    this.kind = kind;
    this.status = status;
  }
}

type ReplyEnvelope<T> = { result?: unknown; code?: number; message?: string } & T;

/** 发一次 Twikoo 云函数调用，并拆掉 `{ result }` 外壳 / 检查 `code` */
async function request<T>(event: string, params: Record<string, unknown> = {}): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TWIKOO_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(TWIKOO_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, ...params, envId: TWIKOO_ENDPOINT }),
      signal: controller.signal
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new TwikooError('timeout', '请求超时');
    }
    throw new TwikooError('network', '无法连接到评论服务');
  } finally {
    window.clearTimeout(timer);
  }

  const text = await response.text();
  if (response.status !== 200) {
    const kind: TwikooErrorKind =
      response.status === 429 ? 'rejected' : response.status >= 500 ? 'server' : 'http';
    throw new TwikooError(kind, `HTTP ${response.status}`, response.status);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new TwikooError('unknown', '评论服务返回了无法解析的内容');
  }

  const envelope = parsed as { result?: unknown; code?: number; message?: string };
  const inner =
    envelope && typeof envelope === 'object' && envelope.result !== undefined
      ? envelope.result
      : parsed;
  const payload = inner as ReplyEnvelope<T>;
  if (typeof payload.code === 'number' && payload.code !== 0) {
    throw new TwikooError('rejected', payload.message || `错误码 ${payload.code}`);
  }
  return payload as unknown as T;
}

/** GET_CONFIG 失败不致命：评论列表/提交照常发，界面用默认值兜底 */
export async function fetchCommentsConfig(): Promise<TwikooConfig> {
  try {
    const reply = await request<{ config?: TwikooConfig }>('GET_CONFIG');
    return reply && typeof reply.config === 'object' && reply.config ? reply.config : {};
  } catch {
    return {};
  }
}

export interface CommentsQuery {
  /** 评论串标识（Twikoo 的 url 字段） */
  url: string;
  sort?: TwikooSort;
  keyword?: string;
  /** 翻页：上一页最后一条（最旧）非置顶评论的 created */
  before?: number;
  page?: number;
}

export async function fetchComments(query: CommentsQuery): Promise<TwikooCommentPage> {
  const reply = await request<{ data?: TwikooComment[]; more?: boolean; count?: number; message?: string }>(
    'COMMENT_GET',
    { ...query }
  );
  // 老版本云函数失败时不带 code，只在 message 里说事
  if (typeof reply.message === 'string' && reply.message) {
    throw new TwikooError('rejected', reply.message);
  }
  const data = Array.isArray(reply.data) ? reply.data : [];
  return {
    data,
    more: reply.more === true,
    count: typeof reply.count === 'number' ? reply.count : data.length
  };
}

export interface CommentSubmitPayload {
  nick: string;
  mail: string;
  link: string;
  ua: string;
  url: string;
  href: string;
  title: string;
  /** 服务端可直接渲染的 HTML */
  comment: string;
  /** 原始 Markdown（新版 Twikoo 会额外存一份） */
  markdown?: string;
  /** 回复的目标评论 id（顶层评论为空串） */
  pid: string;
  /** 评论楼（顶层评论）id（顶层评论为空串） */
  rid: string;
  [key: string]: unknown;
}

export async function submitComment(payload: CommentSubmitPayload): Promise<string> {
  const reply = await request<{ id?: string; message?: string }>('COMMENT_SUBMIT', payload);
  if (typeof reply.id === 'string' && reply.id) return reply.id;
  throw new TwikooError('rejected', reply.message || '评论提交失败');
}

/** 赞 / 踩；与 Twikoo 客户端一样是开关语义（再次点击取消） */
export async function voteComment(id: string, type: 'up' | 'down'): Promise<void> {
  await request<Record<string, unknown>>('COMMENT_LIKE', { id, type });
}

/* ────────────────────────────── 正文渲染 ────────────────────────────── */

/** 与 Twikoo 客户端一致的二次消毒（服务端已消毒过一次） */
export function sanitizeCommentHtml(raw: unknown): string {
  const html = typeof raw === 'string' ? raw : '';
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ['style'],
    FORBID_ATTR: ['style']
  });
}

/** Markdown → 消毒后的 HTML（提交与预览共用） */
export function renderCommentMarkdown(markdown: string): string {
  try {
    const html = marked.parse(markdown, { async: false }) as string;
    return sanitizeCommentHtml(html);
  } catch {
    return '';
  }
}

/* ────────────────────────────── 字段换算 ────────────────────────────── */

export function commentLikeCount(comment: TwikooComment): number {
  return Number(comment.ups ?? comment.like ?? 0) || 0;
}

export function commentDislikeCount(comment: TwikooComment): number {
  return Number(comment.downs ?? 0) || 0;
}

/** 头像地址：优先服务端给的 avatar，其次按 Twikoo 的 Gravatar 规则拼 */
export function commentAvatar(comment: TwikooComment, config: TwikooConfig): string {
  if (typeof comment.avatar === 'string' && comment.avatar) return comment.avatar;
  if (!comment.mailMd5) return '';
  const cdn = (typeof config.GRAVATAR_CDN === 'string' && config.GRAVATAR_CDN) || 'weavatar.com';
  const fallback =
    (typeof config.DEFAULT_GRAVATAR === 'string' && config.DEFAULT_GRAVATAR) ||
    `initials&name=${encodeURIComponent(comment.nick ?? '')}`;
  return `https://${cdn}/avatar/${comment.mailMd5}?d=${fallback}`;
}

/** 评论长度上限；返回 0 表示不限制 */
export function commentLimitLength(config: TwikooConfig): number {
  const parsed = parseInt(String(config.LIMIT_LENGTH ?? ''), 10);
  if (Number.isNaN(parsed)) return 500;
  return parsed > 0 ? parsed : 0;
}

/** 2.x 云函数才有的能力（排序 / 点踩），1.x 忽略这些参数 */
export function isTwikoo2(config: TwikooConfig): boolean {
  const major = parseInt(String(config.VERSION ?? '').split('.')[0] ?? '', 10);
  return Number.isFinite(major) && major >= 2;
}

/* ────────────────────────────── 本地草稿 ────────────────────────────── */

const DRAFT_KEY = 'csh-comment-draft';
const META_KEY = 'csh-comment-meta';

export interface CommentMeta {
  nick: string;
  mail: string;
  link: string;
}

export function emptyCommentMeta(): CommentMeta {
  return { nick: '', mail: '', link: '' };
}

/** 草稿按评论串分开存：换一个软件页不会把上一个页面的草稿带过来 */
export function readCommentDraft(thread: string): string {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { thread?: unknown; text?: unknown };
    if (parsed && parsed.thread === thread && typeof parsed.text === 'string') return parsed.text;
  } catch {
    // 旧版 / 损坏的数据直接忽略
  }
  return '';
}

export function saveCommentDraft(thread: string, text: string): void {
  try {
    if (!text) {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { thread?: unknown };
        if (!parsed || parsed.thread === thread) window.localStorage.removeItem(DRAFT_KEY);
      }
      return;
    }
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ thread, text }));
  } catch {
    // 隐私模式等场景写不进去，忽略
  }
}

export function readCommentMeta(): CommentMeta {
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return emptyCommentMeta();
    const parsed = JSON.parse(raw) as Partial<CommentMeta>;
    return {
      nick: typeof parsed.nick === 'string' ? parsed.nick : '',
      mail: typeof parsed.mail === 'string' ? parsed.mail : '',
      link: typeof parsed.link === 'string' ? parsed.link : ''
    };
  } catch {
    return emptyCommentMeta();
  }
}

export function saveCommentMeta(meta: CommentMeta): void {
  try {
    window.localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // 隐私模式等场景写不进去，忽略
  }
}

/* ────────────────────────────── 人机验证 ────────────────────────────── */

export type CaptchaProvider = '' | 'Turnstile' | 'Geetest' | 'Cap';

/** 与 Twikoo 客户端相同的推断顺序：显式 CAPTCHA_PROVIDER 优先，否则看旧字段 */
export function detectCaptchaProvider(config: TwikooConfig): CaptchaProvider {
  if (config.CAPTCHA_PROVIDER !== undefined) {
    const declared = String(config.CAPTCHA_PROVIDER);
    return declared === 'Turnstile' || declared === 'Geetest' || declared === 'Cap' ? declared : '';
  }
  if (config.TURNSTILE_SITE_KEY) return 'Turnstile';
  if (config.GEETEST_CAPTCHA_ID) return 'Geetest';
  if (config.CAP_API_ENDPOINT || config.CAP_BUILTIN) return 'Cap';
  return '';
}

/** 该验证方式在当前配置下是否真的能跑（缺站点密钥时按无验证处理，同官方客户端） */
export function captchaAvailable(provider: CaptchaProvider, config: TwikooConfig): boolean {
  if (provider === 'Turnstile') return !!config.TURNSTILE_SITE_KEY;
  if (provider === 'Geetest') return !!config.GEETEST_CAPTCHA_ID;
  if (provider === 'Cap') return !!(config.CAP_API_ENDPOINT || config.CAP_BUILTIN);
  return false;
}

const scriptCache = new Map<string, Promise<void>>();

function loadScript(src: string, doc: Document = document): Promise<void> {
  if (doc === document) {
    const cached = scriptCache.get(src);
    if (cached) return cached;
  }
  const loaded = new Promise<void>((resolve, reject) => {
    const el = doc.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      scriptCache.delete(src);
      reject(new TwikooError('network', '验证码脚本加载失败'));
    };
    doc.head.appendChild(el);
  });
  if (doc === document) scriptCache.set(src, loaded);
  return loaded;
}

type TurnstileApi = {
  render: (target: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
};

async function turnstileToken(config: TwikooConfig, container: HTMLElement): Promise<string> {
  await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
  const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
  if (!api) throw new TwikooError('unknown', '验证码组件尚未就绪，请重试');
  return new Promise<string>((resolve, reject) => {
    const widgetId = api.render(container, {
      sitekey: String(config.TURNSTILE_SITE_KEY ?? ''),
      callback: (token: string) => {
        resolve(token);
        window.setTimeout(() => {
          try {
            api.remove(widgetId);
          } catch {
            // 已经销毁也无妨
          }
        }, 1000);
      },
      'error-callback': () => reject(new TwikooError('rejected', '验证码校验失败，请重试')),
      'expired-callback': () => reject(new TwikooError('rejected', '验证码已过期，请重试')),
      'timeout-callback': () => reject(new TwikooError('rejected', '验证码超时，请重试'))
    });
  });
}

type GeetestCaptcha = {
  onReady: (fn: () => void) => void;
  showCaptcha: () => void;
  onSuccess: (fn: () => void) => void;
  onError: (fn: (err: unknown) => void) => void;
  onClose: (fn: () => void) => void;
  getValidate: () => Record<string, string>;
};

type GeetestInit = (options: Record<string, unknown>, callback: (captcha: GeetestCaptcha) => void) => void;

async function geetestPayload(config: TwikooConfig): Promise<Record<string, string>> {
  await loadScript('https://static.geetest.com/v4/gt4.js');
  const init = (window as unknown as { initGeetest4?: GeetestInit }).initGeetest4;
  if (!init) throw new TwikooError('unknown', '验证码组件尚未就绪，请重试');
  return new Promise<Record<string, string>>((resolve, reject) => {
    init({ captchaId: String(config.GEETEST_CAPTCHA_ID ?? ''), product: 'bind', language: 'zho' }, (captcha) => {
      captcha.onReady(() => {
        captcha.showCaptcha();
      });
      captcha.onSuccess(() => {
        const validate = captcha.getValidate();
        resolve({
          geeTestLotNumber: validate.lot_number ?? '',
          geeTestCaptchaOutput: validate.captcha_output ?? '',
          geeTestPassToken: validate.pass_token ?? '',
          geeTestGenTime: validate.gen_time ?? ''
        });
      });
      captcha.onError(() => reject(new TwikooError('rejected', '验证码校验失败，请重试')));
      captcha.onClose(() => reject(new TwikooError('rejected', '验证已取消')));
    });
  });
}

/** 内嵌 Cap 的 `CAP_CUSTOM_FETCH` 桥接：把 widget 的 challenge/redeem 转给 Twikoo 云函数 */
async function capFetch(url: string, init: { body?: string } = {}) {
  try {
    if (url.includes('challenge')) {
      const data = await request<{ challenge?: unknown; token?: unknown; expires?: unknown }>('CAP_CHALLENGE');
      return {
        ok: true,
        json: async () => ({ challenge: data.challenge, token: data.token, expires: data.expires })
      };
    }
    if (url.includes('redeem')) {
      const body = init.body ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      const data = await request<{
        success?: unknown;
        token?: unknown;
        expires?: unknown;
        message?: string;
        error?: string;
      }>('CAP_REDEEM', body);
      return {
        ok: true,
        json: async () => ({
          success: data.success,
          token: data.token,
          expires: data.expires,
          message: data.message,
          error: data.error ?? data.message
        })
      };
    }
    return { ok: false, json: async () => ({ error: 'unknown_cap_path' }) };
  } catch (err) {
    return {
      ok: false,
      json: async () => ({ error: err instanceof Error ? err.message : 'cap_fetch_failed' })
    };
  }
}

type CapWidget = HTMLElement & { solve?: () => Promise<{ success?: boolean; token?: string }> };

async function capPayload(config: TwikooConfig, container: HTMLElement): Promise<Record<string, string>> {
  const wasmUrl = typeof config.CAP_WASM_URL === 'string' ? config.CAP_WASM_URL : '';
  const builtin = String(config.CAP_BUILTIN) === 'true' || config.CAP_BUILTIN === true;
  let frame: HTMLIFrameElement | null = null;
  let doc: Document = document;
  let targetWindow: Window & typeof globalThis = window;
  if (wasmUrl) {
    frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Captcha';
    container.appendChild(frame);
    const inner = frame.contentWindow;
    if (!inner) {
      frame.remove();
      throw new TwikooError('unknown', '验证码初始化失败');
    }
    targetWindow = inner as Window & typeof globalThis;
    (targetWindow as unknown as Record<string, unknown>).CAP_CUSTOM_WASM_URL = wasmUrl;
    doc = inner.document;
  }
  if (builtin) {
    // Twikoo 官方客户端也是把桥接函数挂在 window 上，由 cap-widget 读取
    (targetWindow as unknown as Record<string, unknown>).CAP_CUSTOM_FETCH = capFetch;
  }
  await loadScript('https://cdn.jsdmirror.com/npm/@cap.js/widget', doc);
  const widget = doc.createElement('cap-widget') as CapWidget;
  widget.setAttribute('data-cap-api-endpoint', config.CAP_API_ENDPOINT ? String(config.CAP_API_ENDPOINT) : '/');
  (doc.body ?? container).appendChild(widget);
  try {
    if (typeof widget.solve !== 'function') {
      throw new TwikooError('unknown', '验证码组件尚未就绪，请重试');
    }
    const result = await widget.solve();
    if (!result || result.success !== true || typeof result.token !== 'string' || !result.token) {
      throw new TwikooError('rejected', '验证码校验失败，请重试');
    }
    return { capToken: result.token };
  } finally {
    widget.remove();
    frame?.remove();
  }
}

/** 取一次验证码凭证，返回要合并进 COMMENT_SUBMIT 的字段 */
export async function acquireCaptchaPayload(
  provider: CaptchaProvider,
  config: TwikooConfig,
  container: HTMLElement
): Promise<Record<string, string>> {
  if (!captchaAvailable(provider, config)) return {};
  if (provider === 'Turnstile') return { turnstileToken: await turnstileToken(config, container) };
  if (provider === 'Geetest') return geetestPayload(config);
  if (provider === 'Cap') return capPayload(config, container);
  return {};
}
