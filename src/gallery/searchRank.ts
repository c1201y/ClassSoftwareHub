//   · 记录只在「真的点了」时 +1，不做浏览计数（避免首页滚动就把热度刷满）
// 增加一次网络请求（本项目的第一约束是国内可达性）。

const STORAGE_KEY = 'csh-search-hits';

/** 最多记多少个软件的热度（再多也没意义，且会撑大 localStorage） */
const MAX_ENTRIES = 200;

/** 单条热度上限：防止某个软件被刷到无法被超越 */
const MAX_SCORE = 50;

type HitMap = Record<string, number>;

function read(): HitMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: HitMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const n = Number(v);
      if (typeof k === 'string' && k && Number.isFinite(n) && n > 0) {
        out[k] = Math.min(MAX_SCORE, Math.round(n));
      }
    }
    return out;
  } catch {
    return {};
  }
}

function write(map: HitMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
  }
}

/** 读取某个 key 的热度（软件 id / 工具 id / 页面 key 共用） */
export function hitScore(key: string): number {
  return read()[key] ?? 0;
}

export function recordHit(key: string): void {
  if (!key) return;
  const map = read();
  map[key] = Math.min(MAX_SCORE, (map[key] ?? 0) + 1);

  const entries = Object.entries(map);
  if (entries.length > MAX_ENTRIES) {
    entries.sort((a, b) => b[1] - a[1]);
    write(Object.fromEntries(entries.slice(0, MAX_ENTRIES)));
    return;
  }
  write(map);
}

/** 清空热度记录（设置页里可能用得上） */
export function clearHits(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 忽略 */
  }
}

export function reorderByHits<T>(
  items: T[],
  scoreOf: (item: T) => number,
  keyOf: (item: T) => string
): T[] {
  if (items.length < 2) return items;

  const blocks: T[][] = [];
  let current: T[] = [];
  let currentScore = Number.NaN;

  for (const item of items) {
    const s = scoreOf(item);
    if (Number.isNaN(currentScore) || s === currentScore) {
      current.push(item);
      currentScore = s;
    } else {
      blocks.push(current);
      current = [item];
      currentScore = s;
    }
  }
  if (current.length) blocks.push(current);

  const map = read();
  const out: T[] = [];
  for (const block of blocks) {
    if (block.length < 2) {
      out.push(...block);
      continue;
    }
    const decorated = block.map((item, index) => ({
      item,
      index,
      hit: map[keyOf(item)] ?? 0
    }));
    decorated.sort((a, b) => (b.hit - a.hit) || (a.index - b.index));
    out.push(...decorated.map((d) => d.item));
  }
  return out;
}
