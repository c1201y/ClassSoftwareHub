import { reactive } from 'vue';

const localIconFiles = import.meta.glob('../assets/icons/*.{png,webp,svg,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>;

/** 软件 id → 本地图标地址 */
const localIcons: Record<string, string> = {};
for (const [path, url] of Object.entries(localIconFiles)) {
  const file = path.split('/').pop() ?? '';
  const id = file.replace(/\.[^.]+$/, '');
  if (id) localIcons[id] = url;
}

type IconApp = { id: string; icon?: string; iconMirror?: string };

const API_ICON_HOSTS = new Set([
  'api.classsoftwarehub.cn',
  'submit.132614.xyz',
  'cshapi.132614.xyz',
  'classsoftwarehub.cn',
  'www.classsoftwarehub.cn',
]);

/**
 * 图标有两套来源：原站记录（icon）与 OSS 镜像接口（iconMirror / /api/icon?k=）。
 * 同站的 /api/icon 统一改写成相对路径，避免某些网络只通主站、不通 API 子域时整批图标空白。
 */
const normalizeIconUrl = (raw?: string): string => {
  const url = String(raw ?? '').trim();
  if (!url) return '';
  if (url.startsWith('/api/icon')) return url;
  if (/^oss:\/\//i.test(url)) {
    const key = url.replace(/^oss:\/\//i, '').replace(/^\/+/, '').split(/[?#]/)[0];
    return key ? `/api/icon?k=${encodeURIComponent(key)}` : '';
  }
  try {
    const u = new URL(url, window.location.origin);
    if (u.pathname === '/api/icon' && (API_ICON_HOSTS.has(u.hostname) || u.origin === window.location.origin)) {
      const k = u.searchParams.get('k') || '';
      return k ? `/api/icon?k=${encodeURIComponent(k)}` : '';
    }
  } catch {
    // 非法地址原样交给 <img>，由加载失败事件走兜底
  }
  return url;
};

export const appIconCandidates = (app: IconApp): string[] => {
  const out: string[] = [];
  const add = (raw?: string) => {
    const url = normalizeIconUrl(raw);
    if (url && !out.includes(url)) out.push(url);
  };
  if (localIcons[app.id]) out.push(localIcons[app.id]);
  add(app.iconMirror);
  add(app.icon);
  return out;
};

const failedIcons = reactive(new Set<string>());
const loadedIcons = reactive(new Set<string>());
const failedApps = reactive(new Set<string>());

const keyOf = (appId: string, url: string) => `${appId}|${url}`;

/** 当前应加载的图标地址（按顺序跳过已失败的候选） */
export const appIconUrlSafe = (app: IconApp): string => {
  if (failedApps.has(app.id)) return '';
  return appIconCandidates(app).find((url) => !failedIcons.has(keyOf(app.id, url))) ?? '';
};

/** 兼容旧调用：默认返回第一个候选地址 */
export const appIconUrl = (app: IconApp): string => appIconCandidates(app)[0] ?? '';

/** 当前候选是否已经成功加载（用于隐藏首字兜底） */
export const isIconLoaded = (app: IconApp): boolean => {
  const url = appIconUrlSafe(app);
  return !!url && loadedIcons.has(keyOf(app.id, url));
};

export const markIconLoaded = (appId: string, src?: string): void => {
  if (src) loadedIcons.add(keyOf(appId, src));
};

/**
 * 某个候选地址加载失败：只淘汰这一条，自动切到下一套图标接口；
 * 传 src 时可用于双接口回退，不传则视为该软件没有可用图标。
 */
export const markIconBroken = (appId: string, src?: string): void => {
  if (src) {
    failedIcons.add(keyOf(appId, src));
    loadedIcons.delete(keyOf(appId, src));
    return;
  }
  failedApps.add(appId);
};
