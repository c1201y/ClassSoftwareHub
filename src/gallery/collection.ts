
import type { Locale } from '../components/i18n/index';
import { toTraditional } from './zhTw';

/** 一条组合最多几个软件（URL 长度与实用性的折中） */
export const COLLECTION_MAX = 30;

/** 本地暂存「正在编辑的清单」的 key */
const DRAFT_KEY = 'csh-collection-draft';

export function encodeIds(ids: string[]): string[] {
  const clean: string[] = [];
  for (const raw of ids) {
    const id = String(raw).trim().toLowerCase();
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(id)) continue;
    if (!clean.includes(id)) clean.push(id);
    if (clean.length >= COLLECTION_MAX) break;
  }
  return clean;
}

/** 清洗后拼成 URL 参数值（逗号分隔） */
export function joinIds(ids: string[]): string {
  return encodeIds(ids).join(',');
}

/** 解析 URL 里的 ids 参数 */
export function decodeIds(value: string | null | undefined): string[] {
  if (!value) return [];
  return encodeIds(value.split(','));
}

/** 生成可分享的完整地址 */
export function buildCollectionUrl(ids: string[], origin = window.location.origin + window.location.pathname): string {
  const query = joinIds(ids);
  return `${origin}#/home?ids=${query}`;
}

/** 分享文案（粘到群里能看懂） */
export function buildCollectionText(names: string[], url: string, locale: Locale = 'zh-CN'): string {
  const tw = (text: string) => (locale === 'zh-TW' ? toTraditional(text) : text);
  const head = tw(`【软件组合】共 ${names.length} 个`);
  const list = names.slice(0, 8).map((n, i) => `${i + 1}. ${n}`).join('\n');
  const more = names.length > 8 ? tw(`\n…还有 ${names.length - 8} 个`) : '';
  return `${head}\n${list}${more}\n${tw('打开：')}${url}`;
}

/* ── 本地暂存 ─────────────────────────────────────────────────────── */

export function readDraft(): string[] {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? encodeIds(parsed.map(String)) : [];
  } catch {
    return [];
  }
}

export function saveDraft(ids: string[]): string[] {
  const clean = encodeIds(ids);
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(clean));
  } catch {
    /* 配额满 / 无痕模式：放弃保存 */
  }
  return clean;
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* 忽略 */
  }
}
