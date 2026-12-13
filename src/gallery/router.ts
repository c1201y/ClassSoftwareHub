import { createRouter, createWebHashHistory } from 'vue-router';
import type { RouteRecordRaw } from 'vue-router';
import { TOOLS } from './tools';
const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/home' },
  {
    path: '/home',
    name: 'home',
    component: () => import('./pages/HomePage.vue')
  },
  {
    path: '/download/:id',
    name: 'download-detail',
    component: () => import('./pages/DownloadDetailPage.vue')
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('./pages/SettingsPage.vue')
  },
  {
    // 条款页（用户协议 / 隐私政策 / 免责声明）：内容在根目录「法律文本.ts」，
    path: '/agreement',
    name: 'agreement',
    component: () => import('./pages/LegalPage.vue')
  },
  {
    path: '/echo-cave',
    name: 'echo-cave',
    component: () => import('./pages/EchoCavePage.vue')
  },
  {
    path: '/submit',
    name: 'submit',
    component: () => import('./pages/SubmitPage.vue')
  },
  {
    path: '/feedback',
    name: 'feedback',
    component: () => import('./pages/FeedbackPage.vue')
  },
  {
    path: '/ai',
    name: 'ai',
    component: () => import('./pages/AiNavPage.vue')
  },
  {
    path: '/desktop',
    name: 'desktop',
    component: () => import('./pages/DesktopPage.vue')
  },
  {
    path: '/tools',
    name: 'tools',
    component: () => import('./tools/ToolsPage.vue')
  },
  ...TOOLS.map<RouteRecordRaw>((tool) => ({
    path: `/tools/${tool.id}`,
    name: `tool-${tool.id}`,
    component: tool.load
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
