
import { ref } from 'vue';

/** 分发仓库（与本站主仓库不是同一个） */
const OWNER = '2501_93857730';
const REPO = 'ClassSoftwareHub';
const API_BASE = `https://api.atomgit.com/api/v5/repos/${OWNER}/${REPO}`;

/**
 * 三端产物放在同一个分发仓库里，靠前缀隔离命名空间，避免各端 tag 撞名
 */
const TAG_PREFIX: Record<string, string> = {
  'c1201y/ClassSoftwareHub-Desktop': 'desktop-',
  'c1201y/ClassSoftwareHub-windows7': 'win7-',
  'c1201y/ClassSoftwareHub-Android': 'android-'
};

/** 接口超时：取不到就按「有镜像」处理，不让用户等 */
const REQUEST_TIMEOUT = 8000;

/** 一次请求取多少条（AtomGit 的 per_page 上限是 100） */
const PER_PAGE = 100;

const MAX_PAGES = 10;

/** 版本清单小时级变化，缓存 30 分钟，减少对接口的调用（接口有全局限流） */
const CACHE_KEY = 'csh-atomgit-index';
const CACHE_TTL = 30 * 60 * 1000;

/** AtomGit 通道在下载线路下拉框里的标识 */
export const ATOM_GIT_CHANNEL_ID = 'atomgit';

/** 一个 release 的可下载附件（文件名 → 直链） */
export type AtomGitIndex = Record<string, Record<string, string>>;

/** 索引状态：仅用于「已知缺版本」的判断与调试 */
export type AtomGitState = 'idle' | 'loading' | 'ready' | 'failed';

export type AtomGitAvailability = 'yes' | 'no' | 'unknown';

let memoryIndex: AtomGitIndex | null = null;
let state: AtomGitState = 'idle';
let inFlight: Promise<AtomGitIndex | null> | null = null;

const indexRevision = ref(0);

/** 清单版本号（响应式）：在 computed 里读一下就会随清单更新而重算 */
export function atomgitRevision(): number {
  return indexRevision.value;
}

interface RawAsset {
  name?: string;
  browser_download_url?: string;
  /** AtomGit 把源码包也列在 assets 里，标记为 source */
  type?: string;
}

interface RawRelease {
  tag_name?: string;
  draft?: boolean;
  assets?: RawAsset[];
}

/** GitHub 的一个版本对应到 AtomGit 的 tag；不认识的仓库返回 null */
export function atomgitTagOf(repo: string | undefined, tag: string): string | null {
  if (!repo || !tag) return null;
  const prefix = TAG_PREFIX[repo];
  if (!prefix) return null;
  return prefix + tag;
}

/** 拼出 AtomGit 直链（不等接口，立刻可用） */
export function atomgitDownloadUrl(
  repo: string | undefined,
  tag: string,
  name: string
): string | null {
  const atomgitTag = atomgitTagOf(repo, tag);
  if (!atomgitTag || !name) return null;
  return (
    `https://atomgit.com/${OWNER}/${REPO}/releases/download/` +
    `${encodeURIComponent(atomgitTag)}/${encodeURIComponent(name)}`
  );
}

/** 某个 release 在 AtomGit 的页面 */
export function atomgitReleaseUrl(atomgitTag: string): string {
  return `https://atomgit.com/${OWNER}/${REPO}/releases/tag/${encodeURIComponent(atomgitTag)}`;
}

function parseIndex(data: unknown): AtomGitIndex {
  const index: AtomGitIndex = {};
  if (!Array.isArray(data)) return index;
  for (const item of data as RawRelease[]) {
    const tag = item.tag_name;
    if (!tag || item.draft) continue;
    const assets: Record<string, string> = {};
    for (const asset of item.assets ?? []) {
      if (asset.type === 'source') continue;
      if (!asset.name || !asset.browser_download_url) continue;
      assets[asset.name] = asset.browser_download_url;
    }
    if (Object.keys(assets).length) index[tag] = assets;
  }
  return index;
}

function readCache(): AtomGitIndex | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; index?: AtomGitIndex };
    if (!parsed.index || typeof parsed.at !== 'number') return null;
    if (Date.now() - parsed.at > CACHE_TTL) return null;
    return parsed.index;
  } catch {
    /* 无痕模式等读不到 localStorage，忽略即可 */
    return null;
  }
}

function writeCache(index: AtomGitIndex): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), index }));
  } catch {
    /* 忽略 */
  }
}

/** 打接口取一次版本清单；失败返回 null 并记下状态 */
async function loadIndex(): Promise<AtomGitIndex | null> {
  state = 'loading';
  try {
    const merged: AtomGitIndex = {};
    for (let page = 1; page <= MAX_PAGES; page++) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
      try {
        const response = await fetch(`${API_BASE}/releases?per_page=${PER_PAGE}&page=${page}`, {
          cache: 'no-store',
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const batch = await response.json();
        if (!Array.isArray(batch) || !batch.length) break;
        Object.assign(merged, parseIndex(batch));
        if (batch.length < PER_PAGE) break;
      } finally {
        window.clearTimeout(timer);
      }
    }
    if (!Object.keys(merged).length) throw new Error('清单为空');
    writeCache(merged);
    memoryIndex = merged;
    state = 'ready';
    indexRevision.value += 1;
    return merged;
  } catch {
    state = 'failed';
    memoryIndex = null;
    return null;
  }
}

/**
 *
 * ⚠️ inFlight 用完必须清空。曾经写成 `inFlight ??= loadIndex()` 之后不再置 null，
 */
export function ensureAtomGitIndex(): Promise<AtomGitIndex | null> {
  if (memoryIndex) return Promise.resolve(memoryIndex);
  const cached = readCache();
  if (cached) {
    memoryIndex = cached;
    state = 'ready';
    indexRevision.value += 1;
    return Promise.resolve(cached);
  }
  if (!inFlight) {
    inFlight = loadIndex().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

export function atomgitIndexState(): AtomGitState {
  return state;
}

export function atomgitAvailability(
  repo: string | undefined,
  tag: string,
  name: string
): AtomGitAvailability {
  void indexRevision.value;
  const atomgitTag = atomgitTagOf(repo, tag);
  if (!atomgitTag) return 'no';
  if (!memoryIndex) return 'unknown';
  return memoryIndex[atomgitTag]?.[name] ? 'yes' : 'no';
}
