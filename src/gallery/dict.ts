
/** 一个词条 */
export interface DictEntry {
  /** 词头（英文） */
  word: string;
  /** 音标，如 /əˈbʌv/，可能为空 */
  phonetic: string;
  /** 释义（多个义项用 ; 分隔） */
  sense: string;
}

/** 数据的基址：public/dict/ 下的文件。用相对路径，适配任意部署深度。 */
const BASE = './dict/';

/** 已加载的分块（按首字母）。key 是小写字母或 '#'。 */
const cache = new Map<string, DictEntry[]>();

/** 正在加载的分块，避免同一块并发请求两次 */
const loading = new Map<string, Promise<DictEntry[]>>();

/** 取首字母分块 key */
export function blockKeyOf(word: string): string {
  const ch = word.trim().charAt(0).toLowerCase();
  return /[a-z]/.test(ch) ? ch : '#';
}

/** 分块文件名 */
const fileNameOf = (key: string): string => (key === '#' ? '_' : key);

async function gunzip(buffer: ArrayBuffer): Promise<string | null> {
  const Ctor = (globalThis as { DecompressionStream?: typeof DecompressionStream }).DecompressionStream;
  if (!Ctor) return null;
  try {
    const stream = new Blob([buffer]).stream().pipeThrough(new Ctor('gzip'));
    return await new Response(stream).text();
  } catch {
    return null;
  }
}

/** 把一块纯文本解析成词条数组 */
function parseBlock(text: string): DictEntry[] {
  const out: DictEntry[] = [];
  for (const line of text.split('\n')) {
    if (!line) continue;
    const parts = line.split('\t');
    if (parts.length < 3) continue;
    out.push({ word: parts[0], phonetic: parts[1], sense: parts[2] });
  }
  return out;
}

export function loadBlock(key: string): Promise<DictEntry[]> {
  const cached = cache.get(key);
  if (cached) return Promise.resolve(cached);

  const inFlight = loading.get(key);
  if (inFlight) return inFlight;

  const task = (async (): Promise<DictEntry[]> => {
    const name = fileNameOf(key);

    try {
      const res = await fetch(`${BASE}${name}.txt.gz`);
      if (res.ok) {
        const text = await gunzip(await res.arrayBuffer());
        if (text) {
          const entries = parseBlock(text);
          cache.set(key, entries);
          return entries;
        }
      }
    } catch {
    }

    // ② 明文分块（老浏览器 / gzip 不可用时的兜底）
    try {
      const res = await fetch(`${BASE}${name}.txt`);
      if (res.ok) {
        const entries = parseBlock(await res.text());
        cache.set(key, entries);
        return entries;
      }
    } catch {
    }

    cache.set(key, []);
    return [];
  })().finally(() => {
    loading.delete(key);
  });

  loading.set(key, task);
  return task;
}

export async function lookup(raw: string): Promise<{ exact: DictEntry | null; prefix: DictEntry[] }> {
  const query = raw.trim().toLowerCase();
  if (!query) return { exact: null, prefix: [] };

  const entries = await loadBlock(blockKeyOf(query));

  const exact = entries.find((e) => e.word.toLowerCase() === query) ?? null;
  if (exact) return { exact, prefix: [] };

  if (!/^[a-z][a-z\s'-]*$/.test(query)) return { exact: null, prefix: [] };
  const prefix = entries
    .filter((e) => e.word.toLowerCase().startsWith(query))
    .slice(0, 8);
  return { exact: null, prefix };
}

/** 已加载的块数（调试 / 状态显示用） */
export const loadedBlocks = (): string[] => [...cache.keys()].sort();
