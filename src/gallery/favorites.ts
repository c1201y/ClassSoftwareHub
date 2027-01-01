import { computed, ref } from 'vue';
import { apps } from './data';
import type { SoftwareApp } from './data';

/** 收藏夹只存在本机（localStorage），不上传、不跨设备同步 */
export const FAVORITES_STORAGE_KEY = 'csh-favorites';
/** 单个浏览器最多保存的收藏条数，防止异常数据撑爆存储 */
const FAVORITES_MAX = 500;

export interface FavoriteRecord {
  readonly id: string;
  /** 收藏时（或上次点「知道了」时）看到的版本；空串表示当时没有版本号 */
  readonly version: string;
  /** 首次收藏时间戳 */
  readonly addedAt: number;
}

/** 一条「收藏的软件出新版本了」的记录 */
export interface FavoriteUpdate {
  readonly app: SoftwareApp;
  readonly from: string;
  readonly to: string;
}

const ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const VERSION_MAX = 120;

const cleanRecords = (input: unknown): FavoriteRecord[] => {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: FavoriteRecord[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === 'string' ? item.id.trim().toLowerCase() : '';
    if (!ID_PATTERN.test(id) || seen.has(id)) continue;
    seen.add(id);
    const addedAt = Number(item.addedAt);
    out.push({
      id,
      version: typeof item.version === 'string' ? item.version.trim().slice(0, VERSION_MAX) : '',
      addedAt: Number.isFinite(addedAt) ? addedAt : 0
    });
    if (out.length >= FAVORITES_MAX) break;
  }
  return out;
};

const readStored = (): FavoriteRecord[] => {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return raw ? cleanRecords(JSON.parse(raw)) : [];
  } catch {
    // 隐私模式 / 数据损坏：当作空收藏，绝不让首页崩掉
    return [];
  }
};

const favorites = ref<FavoriteRecord[]>(readStored());
const appIndex = new Map(apps.map((app) => [app.id, app]));

/** 收藏夹用的版本快照：固定取基础版本字段，避免切换语言造成误报 */
const favoriteVersion = (app: SoftwareApp): string =>
  String(app.version || app.versionZh || app.versionEn || '').trim().slice(0, VERSION_MAX);

const persist = () => {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites.value));
  } catch {
    // 无痕 / 配额满：本次仍然生效，只是无法跨刷新保存
  }
};

const commit = (next: FavoriteRecord[]) => {
  favorites.value = next;
  persist();
};

/** 收藏记录（按收藏先后排序） */
export const favoriteRecords = computed<readonly FavoriteRecord[]>(() => favorites.value);

export const isFavorite = (id: string): boolean => favorites.value.some((item) => item.id === id);

/** 收藏的软件里，站内数据版本已经变化的那些（已下架的软件不计） */
export const favoriteUpdates = computed<FavoriteUpdate[]>(() => {
  const updates: FavoriteUpdate[] = [];
  for (const record of favorites.value) {
    const app = appIndex.get(record.id);
    if (!app) continue;
    const current = favoriteVersion(app);
    if (!record.version || !current || record.version === current) continue;
    updates.push({ app, from: record.version, to: current });
  }
  return updates;
});

export const favoriteUpdateCount = computed(() => favoriteUpdates.value.length);

function addFavorite(app: SoftwareApp): boolean {
  if (!ID_PATTERN.test(app.id) || isFavorite(app.id)) return false;
  if (favorites.value.length >= FAVORITES_MAX) return false;
  commit([
    ...favorites.value,
    { id: app.id, version: favoriteVersion(app), addedAt: Date.now() }
  ]);
  return true;
}

export function removeFavorite(id: string): boolean {
  if (!isFavorite(id)) return false;
  commit(favorites.value.filter((item) => item.id !== id));
  return true;
}

/** 切换收藏状态，返回切换后是否已收藏 */
export function toggleFavorite(app: SoftwareApp): boolean {
  if (isFavorite(app.id)) {
    removeFavorite(app.id);
    return false;
  }
  addFavorite(app);
  return isFavorite(app.id);
}

/** 用户已看过该软件的新版本：把快照更新到当前版本，提醒随之消失 */
export function markFavoriteSeen(id: string): boolean {
  const app = appIndex.get(id);
  if (!app) return false;
  const current = favoriteVersion(app);
  if (!current) return false;
  let changed = false;
  const next = favorites.value.map((item) => {
    if (item.id !== id || item.version === current) return item;
    changed = true;
    return { ...item, version: current };
  });
  if (changed) commit(next);
  return changed;
}

/** 把所有收藏都标为已读，返回更新的条数 */
export function markAllFavoritesSeen(): number {
  let changed = 0;
  const next = favorites.value.map((item) => {
    const app = appIndex.get(item.id);
    const current = app ? favoriteVersion(app) : '';
    if (!current || item.version === current) return item;
    changed += 1;
    return { ...item, version: current };
  });
  if (changed) commit(next);
  return changed;
}

/** 清掉站内已经找不到的收藏，返回移除条数 */
export function removeMissingFavorites(): number {
  const next = favorites.value.filter((item) => appIndex.has(item.id));
  const removed = favorites.value.length - next.length;
  if (removed > 0) commit(next);
  return removed;
}

/** 其他标签页改了收藏夹时，把本页的内存状态对齐（storage 事件用） */
export function syncFavoritesFromStorage(): void {
  favorites.value = readStored();
}
