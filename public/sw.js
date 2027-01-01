// ClassSoftwareHub 浏览器缓存 Service Worker（scope = 站点根）
//
// 缓存范围：
//   · 页面外壳（index.html）与构建产物里**全部**哈希资源（precache.json 清单）
//     —— 安装时预缓存（有时间预算，慢网也不阻塞激活），之后 /assets/* 用后即缓存
//   · /api/icon、/api/preview 图标与预览图 —— stale-while-revalidate
//   · 跨域图片（原站图标 / 外部预览图 / 截图）—— 同样进入浏览器缓存，避免每次重新下载
//   · /legal.json —— stale-while-revalidate；/offline.html —— 导航失败兜底
// 不缓存：/version.json 与 /precache.json（必须实时）、/api/ 其它接口、以及非图片跨域请求。
const VERSION = 'csh-sw-v7';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const ICONS = `${VERSION}-icons`;
const IMAGES = `${VERSION}-images`;
const OFFLINE = `${VERSION}-offline`;
const CACHE_PREFIX = 'csh-sw-';

// 扩大浏览器缓存项容量：图标、预览图和哈希资源都留足空间
const ICON_LIMIT = 3000;
const IMAGE_LIMIT = 2000;
const ASSET_LIMIT = 2500;
const NAV_TIMEOUT = 4000;
const PRECACHE_PARALLEL = 3;
// 预缓存最多占用安装阶段这么久；超出预算的文件等页面访问时再 cacheFirst 补上，避免慢网把 SW 激活拖到几十秒
const PRECACHE_BUDGET_MS = 4000;

/** 站点根（兼容子目录部署） */
const SCOPE = self.registration.scope;
let shellHtmlFallback = '';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        await cacheShell();
      } catch {
        /* 外壳缓存失败也允许继续，后续导航再填充 */
      }
      await self.skipWaiting();
      // 剩余哈希资源在时间预算内尽力预缓存；不阻塞激活
      try {
        await Promise.race([
          precacheAssets().catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, PRECACHE_BUDGET_MS)),
        ]);
      } catch {
        /* 忽略预缓存异常 */
      }
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && !key.startsWith(VERSION)).map((key) => caches.delete(key))
      );
      // 导航预加载：SW 启动的同时就发出网络请求，减少一次往返
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable().catch(() => {});
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'skip-waiting') self.skipWaiting();
  if (type === 'clear') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX)).map((key) => caches.delete(key)));
      })()
    );
  }
});

const abs = (name) => new URL(name, SCOPE).href;

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 带重试的 fetch：429 / 5xx / 网络抖动时退避重试，避免单次失败导致路由模块加载失败 */
async function fetchWithRetry(request, attempts = 3) {
  let lastError = null;
  let lastResponse = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(request);
      if (response.ok) return response;
      lastResponse = response;
      if (response.status >= 400 && response.status < 500 && response.status !== 429 && response.status !== 408) {
        return response;
      }
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await waitMs(300 * (attempt + 1));
  }
  if (lastResponse) return lastResponse;
  throw lastError || new Error('fetch failed');
}


async function mapLimit(items, limit, fn) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) || 0 }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await fn(items[index]);
    }
  });
  await Promise.all(workers);
}

/** 先缓存页面外壳与离线页（只发 2 个请求，确保 SW 能很快激活接管） */
async function cacheShell() {
  const shellCache = await caches.open(SHELL);
  try {
    const response = await fetchWithRetry(new Request(SCOPE, { cache: 'reload' }));
    if (response.ok) {
      shellHtmlFallback = await response.clone().text();
      await shellCache.put(new Request(SCOPE), response);
    }
  } catch {
    /* ignore */
  }
  const offlineCache = await caches.open(OFFLINE);
  try {
    const offline = await fetch(new Request(abs('offline.html'), { cache: 'reload' }));
    if (offline.ok) await offlineCache.put(abs('offline.html'), offline);
  } catch {
    /* ignore */
  }
}

/** 按 precache.json 清单补全哈希资源（已缓存的跳过，使用 HTTP 缓存加速） */
async function precacheAssets() {
  const assets = await caches.open(ASSETS);
  let files = [];
  try {
    const manifest = await fetch(new Request(abs('precache.json'), { cache: 'reload' }));
    if (manifest.ok) {
      const data = await manifest.json();
      if (Array.isArray(data.files)) {
        files = data.files.filter((name) => typeof name === 'string' && name);
      }
    }
  } catch {
    /* 清单缺失：退回解析 index.html */
  }

  if (!files.length && shellHtmlFallback) {
    for (const match of shellHtmlFallback.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)) {
      try {
        files.push(new URL(match[1], SCOPE).pathname.replace(/^\//, ''));
      } catch {
        /* 忽略畸形地址 */
      }
    }
  }

  await mapLimit(files, PRECACHE_PARALLEL, async (name) => {
    const url = abs(name);
    try {
      if (name.endsWith('offline.html')) return;
      const hit = await assets.match(url);
      if (hit) return;
      const res = await fetchWithRetry(url);
      if (!res.ok) return;
      await assets.put(url, res);
    } catch {
      /* 单个文件失败不影响其他资源 */
    }
  });
  void trim(ASSETS, ASSET_LIMIT);
}

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  await Promise.all(keys.slice(0, keys.length - limit).map((key) => cache.delete(key)));
}

async function cacheFirst(request, cacheName, limit = ASSET_LIMIT) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetchWithRetry(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    void trim(cacheName, limit);
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName, limit, allowOpaque = false) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      const cacheable = response && (response.ok || (allowOpaque && response.type === 'opaque'));
      if (cacheable) {
        try {
          await cache.put(request, response.clone());
          void trim(cacheName, limit);
        } catch {
          /* 跨域不透明响应个别情况下不可写，忽略 */
        }
      }
      return response;
    })
    .catch(() => null);
  if (hit) {
    void network;
    return hit;
  }
  const response = await network;
  if (response) return response;
  return new Response('', { status: 504, statusText: 'Gateway Timeout' });
}

function fetchWithTimeout(request, ms, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(request, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function networkFirstNavigation(event) {
  const cache = await caches.open(SHELL);
  try {
    // navigationPreload 已启用时直接用预发的请求，省一次等待
    let response = null;
    try {
      response = await event.preloadResponse;
    } catch {
      response = null;
    }
    if (!response) {
      try {
        response = await fetchWithTimeout(event.request, NAV_TIMEOUT, { cache: 'no-store' });
      } catch {
        response = await fetchWithTimeout(event.request, NAV_TIMEOUT, { cache: 'no-store' });
      }
    }
    if (response.ok) {
      await cache.put(new Request(SCOPE), response.clone());
    }
    if (response) return response;
  } catch {
    /* 网络失败时回退到离线外壳 */
  }
  const hit = await cache.match(SCOPE);
  if (hit) return hit;
  const offline = await caches.open(OFFLINE);
  const page = await offline.match(new URL('offline.html', SCOPE).href);
  if (page) return page;
  return new Response('offline', {
    status: 503,
    statusText: 'Offline',
    headers: { 'content-type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // 跨域图片（原站图标 / 外部预览图 / 截图）也走浏览器缓存
  if (url.origin !== self.location.origin) {
    if (request.destination === 'image') {
      event.respondWith(staleWhileRevalidate(request, IMAGES, IMAGE_LIMIT, true));
    }
    return;
  }

  if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('/version.json') || url.pathname.endsWith('/precache.json')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(event));
    return;
  }
  if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(request, ASSETS, ASSET_LIMIT));
    return;
  }
  if (url.pathname === '/api/icon' || url.pathname === '/api/preview') {
    event.respondWith(staleWhileRevalidate(request, ICONS, ICON_LIMIT));
    return;
  }
  if (url.pathname.endsWith('/legal.json')) {
    event.respondWith(staleWhileRevalidate(request, ASSETS, ASSET_LIMIT));
    return;
  }
  if (url.pathname.endsWith('/offline.html')) {
    event.respondWith(cacheFirst(request, OFFLINE, 8));
    return;
  }
  const name = url.pathname.split('/').pop() || '';
  if (/^(favicon\.ico|apple-touch-icon\.png|og-cover\.png|BingSiteAuth\.xml|da15f3394d7ab9b0701c2e8f4db9cc40\.txt)$/.test(name)) {
    event.respondWith(cacheFirst(request, ASSETS, ASSET_LIMIT));
  }
});
