import { createRouter, createWebHashHistory } from 'vue-router';
import type { RouteRecordRaw } from 'vue-router';
import { TOOLS } from './tools';
const lazyRoute = <T extends () => Promise<unknown>>(loader: T): T => {
  return (async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await loader();
      } catch (error) {
        lastError = error;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
    throw lastError;
  }) as T;
};

/** 动态导入的页面 chunk 加载失败（哈希失效 / 网络失败 / 旧外壳引用了已下线的 chunk） */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk .+ failed|ChunkLoadError|Unable to preload CSS/i.test(message);
}

const CHUNK_RELOAD_KEY = 'csh-chunk-autoreload-at';
/** 模块加载失败时自动刷新一次以拿到最新 index.html；15 秒内不重复，避免死循环 */
export function autoreloadForChunkError(): boolean {
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (now - last < 15000) return false;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/home' },
  {
    path: '/home',
    name: 'home',
    component: lazyRoute(() => import('./pages/HomePage.vue'))
  },
  {
    path: '/favorites',
    name: 'favorites',
    component: lazyRoute(() => import('./pages/FavoritesPage.vue'))
  },
  {
    path: '/download/:id',
    name: 'download-detail',
    component: lazyRoute(() => import('./pages/DownloadDetailPage.vue'))
  },
  {
    path: '/settings',
    name: 'settings',
    component: lazyRoute(() => import('./pages/SettingsPage.vue'))
  },
  {
    // 条款页（用户协议 / 隐私政策 / 免责声明）：内容在根目录「法律文本.ts」，
    path: '/agreement',
    name: 'agreement',
    component: lazyRoute(() => import('./pages/LegalPage.vue'))
  },
  {
    path: '/echo-cave',
    name: 'echo-cave',
    component: lazyRoute(() => import('./pages/EchoCavePage.vue'))
  },
  {
    path: '/submit',
    name: 'submit',
    component: lazyRoute(() => import('./pages/SubmitPage.vue'))
  },
  {
    path: '/admin',
    name: 'admin',
    component: lazyRoute(() => import('./pages/AdminPage.vue'))
  },
  {
    path: '/feedback',
    name: 'feedback',
    component: lazyRoute(() => import('./pages/FeedbackPage.vue'))
  },
  {
    // AI 导航已并入内置工具（/tools/ai-nav）；旧链接保留重定向，避免外部收藏失效
    path: '/ai',
    redirect: { name: 'tool-ai-nav' }
  },
  {
    path: '/desktop',
    name: 'desktop',
    component: lazyRoute(() => import('./pages/DesktopPage.vue'))
  },
  {
    path: '/tools',
    name: 'tools',
    component: lazyRoute(() => import('./tools/ToolsPage.vue'))
  },
  ...TOOLS.map<RouteRecordRaw>((tool) => ({
    path: `/tools/${tool.id}`,
    name: `tool-${tool.id}`,
    component: lazyRoute(tool.load)
  })),
  { path: '/:pathMatch(.*)*', redirect: '/home' }
];

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes
});

/** 已预取的路由名（避免 hover 反复触发） */
const prefetchedRoutes = new Set<string>();
export function prefetchRoute(name: string): void {
  if (prefetchedRoutes.has(name)) return;
  const record = router.getRoutes().find((item) => item.name === name);
  const loader = record?.components?.default as unknown as (() => Promise<unknown>) | undefined;
  if (typeof loader !== 'function') return;
  prefetchedRoutes.add(name);
  void Promise.resolve(loader()).catch(() => prefetchedRoutes.delete(name));
}

export default router;
