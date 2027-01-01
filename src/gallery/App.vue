<template>
  <WinToolTipService />
  <!-- 欢迎弹窗：首次进入显示一次 -->
  <WelcomeDialog v-model:open="welcomeDialogOpen" />
  <DownloadFeedbackToast />
  <FavoriteUpdateToast />
  <!-- 搜索下拉：锚定标题栏搜索框 -->
  <GlobalSearch
    ref="searchRef"
    v-model:open="searchOpen"
    :query="searchQuery"
    :anchor="searchContainerRef" />
  <Teleport to="body">
    <div v-if="isNavigationFrozen" class="gallery-navigation-freeze" aria-hidden="true"></div>
  </Teleport>
  <WinTitleBar
    ref="titleBarRef"
    class="gallery-titlebar"
    :class="{ 'is-uwp-webview': isHostedInUwpWebView, 'is-search-open': searchOpen }"
    :Title="t('app.title')"
    PreferredHeightOption="Tall"
    :IsBackButtonVisible="canGoBack"
    IsPaneToggleButtonVisible
    TitleBarContentHorizontalAlignment="Stretch"
    :IconSource="appIcon"
    @BackRequested="onBackRequested"
    @PaneToggleRequested="onTopBarToggle">
    <!-- 搜索框：标题栏里唯一、可直接输入的真输入框，结果就地下拉
         （软件 / 内置工具 / AI 站点 / 页面），快捷键 Ctrl + K 聚焦 -->
    <!-- @vue-expect-error 上游 WinTitleBar 未导出插槽类型，运行时正常 -->
    <template #Content>
      <div
        ref="searchContainerRef"
        class="gallery-titlebar-search"
        :class="{ 'is-open': searchOpen }"
        @click="onSearchContainerClick">
        <span class="gallery-titlebar-search-icon" aria-hidden="true">&#xE721;</span>
        <input
          ref="searchInputRef"
          class="gallery-titlebar-search-input"
          type="text"
          role="searchbox"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :value="searchQuery"
          :placeholder="t('search.titlebar')"
          :aria-label="t('text.search')"
          @input="onSearchInput"
          @focus="onSearchFocus"
          @keydown="onSearchKeydown" />
        <button
          v-if="searchQuery"
          type="button"
          class="gallery-titlebar-search-clear"
          :aria-label="t('search.clear')"
          v-bind="{ 'tooltipservice.tooltip': t('search.clear') }"
          @click="clearSearch">
          <span aria-hidden="true">&#xE711;</span>
        </button>
        <span v-else class="gallery-titlebar-search-kbd" aria-hidden="true">Ctrl K</span>
      </div>
    </template>
    <!-- QQ 群入口：从首页搬到这里，与标题栏同行、各页面常驻 -->
    <!-- @vue-expect-error 上游 WinTitleBar 未导出插槽类型，运行时正常 -->
    <template #RightHeader>
      <WinHyperlinkButton
        class="gallery-titlebar-qq"
        FontSize="13"
        :Content="t('about.qq-group')"
        :NavigateUri="t('about.qq-group-url')"
        TargetName="_blank" />
    </template>
  </WinTitleBar>
  <div class="gallery-app-content" :class="{ 'has-titlebar': isHostedInUwpWebView, 'wco-titlebar': !isHostedInUwpWebView }">
    <div class="gallery-nav-host">
      <WinNavigationView
        :SelectedItem="selectedNavigationItem"
        PaneDisplayMode="Auto"
        :MenuItems="navMenuItems"
        :FooterMenuItems="footerMenuItems"
        v-model:IsPaneOpen="isPaneOpen"
        IsBackButtonVisible="Collapsed"
        :IsPaneToggleButtonVisible="false"
        :IsBackEnabled="canGoBack"
        :IsNavigationPending="isNavigationFrozen"
        @ItemInvoked="onNavigationItemInvoked"
        @BackRequested="onBackRequested">
        <router-view v-slot="{ Component }">
          <Transition
            appear
            :enter-active-class="pageTransitionEnter"
            :leave-active-class="pageTransitionLeave">
            <div v-if="Component" :key="route.fullPath" class="page-view active">
              <component :is="Component" />
            </div>
            <div v-else-if="routeResourceError" key="route-error" class="gallery-route-error" role="alert">
              <div class="gallery-route-error-title">{{ zt('页面资源加载失败') }}</div>
              <div class="gallery-route-error-desc">{{ zt('网络波动导致页面模块未能下载，请检查网络后重试。') }}</div>
              <button type="button" class="gallery-route-error-btn" @click="reloadPage">{{ zt('重新加载') }}</button>
            </div>
          </Transition>
        </router-view>
      </WinNavigationView>
    </div>
  </div>

  <!-- 数据错误提示条：单个 JSON 失败不影响其他软件 -->
  <div v-if="showDataIssueBanner && dataLoadIssues.length > 0" class="data-issue-banner" role="alert">
    <div class="data-issue-banner-body">
      <span class="data-issue-banner-title">
        {{ t('app.data-issue-title', { count: dataLoadIssues.length }) }}
      </span>
      <ul class="data-issue-banner-list">
        <li v-for="issue in dataLoadIssues" :key="issue.file + issue.message" :title="issue.detail ?? ''">
          <span class="data-issue-file">{{ issue.file }}</span>
          <template v-if="issue.line">{{ t('app.data-issue-line', { line: issue.line }) }}</template>
          {{ issue.message }}
        </li>
      </ul>
    </div>
    <button type="button" class="data-issue-banner-close" :aria-label="t('app.data-issue-close')" @click="showDataIssueBanner = false">✕</button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, watch, provide, computed, onMounted, onBeforeUnmount } from 'vue';
import type { Ref } from 'vue';
import WinTitleBar from '../components/WinTitleBar.vue';
import WinNavigationView from '../components/WinNavigationView.vue';
import WinToolTipService from '../components/WinToolTipService.vue';
import WinHyperlinkButton from '../components/WinHyperlinkButton.vue';
import WelcomeDialog from './WelcomeDialog.vue';
import DownloadFeedbackToast from './DownloadFeedbackToast.vue';
import FavoriteUpdateToast from './FavoriteUpdateToast.vue';
import GlobalSearch from './GlobalSearch.vue';
import { syncHolidayTheme, isHolidaySeason, type HolidayTheme } from './holidayTheme';
import { appIconUrl } from './appIcons';
import { trackVisit, hasTracked } from './visitor';
import { rememberScroll, restoreScroll } from './scrollMemory';
import appIcon from '../assets/AppIcon.ico';
import { useRoute, useRouter } from 'vue-router';
import { isChunkLoadError, autoreloadForChunkError } from './router';
import { useI18n } from '../components/i18n/index';
import { toTraditional } from './zhTw';
import { apps, categories, categoryName, dataLoadIssues, appName } from './data';
import { FAVORITES_STORAGE_KEY, favoriteUpdateCount, syncFavoritesFromStorage } from './favorites';
import {
  DefaultNavigationTransitionInfo,
  NavigationTrigger_NavigatingAway,
  NavigationTrigger_NavigatingTo,
  getNavigationTransitionInfoClassName
} from '../utils/navigationTransitionInfo';

const { t, locale } = useI18n();
const zt = (text: string) => (locale === 'zh-TW' ? toTraditional(text) : text);
const showDataIssueBanner = ref(true);
const readStoredSetting = (key: string, fallback: string, allowedValues: string[]) => {
  try {
    const value = localStorage.getItem(key);
    return allowedValues.includes(value as string) ? (value as string) : fallback;
  } catch {
    // 存储不可用时返回默认值，仅当次不保留用户选择
    return fallback;
  }
};
const persistSetting = (key: string, source: Ref<string>) => {
  watch(source, (value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // 隐私模式、配额已满或存储被禁时写入失败：忽略错误，设置当次仍生效
    }
  }, { immediate: true });
};

const route = useRoute();
const router = useRouter();
const currentPage = computed(() => (typeof route.name === 'string' ? route.name : 'home'));
const welcomeDialogOpen = ref(false);
router.isReady().then(() => {
  if (currentPage.value === 'home') welcomeDialogOpen.value = true;
}).catch(() => {});

const titleBarRef = ref<{ isCompact?: boolean; isNarrow?: boolean } | null>(null);
/** 搜索下拉组件句柄：标题栏输入框的 ↑↓ / Enter 转发给它 */
const searchRef = ref<{
  moveActive: (step: number) => void;
  activateActive: () => boolean;
} | null>(null);
const searchInputRef = ref<HTMLInputElement | null>(null);
const searchContainerRef = ref<HTMLElement | null>(null);
const searchQuery = ref('');
const searchOpen = ref(false);

const openSearch = () => {
  searchOpen.value = true;
};
const onSearchFocus = () => openSearch();
const onSearchContainerClick = () => searchInputRef.value?.focus();
const onSearchInput = (event: Event) => {
  searchQuery.value = (event.target as HTMLInputElement).value;
  searchOpen.value = true;
};
const clearSearch = () => {
  searchQuery.value = '';
  searchInputRef.value?.focus();
  openSearch();
};
const onSearchKeydown = (event: KeyboardEvent) => {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      searchRef.value?.moveActive(1);
      break;
    case 'ArrowUp':
      event.preventDefault();
      searchRef.value?.moveActive(-1);
      break;
    case 'Enter':
      if (searchRef.value?.activateActive()) event.preventDefault();
      break;
    case 'Escape':
      event.preventDefault();
      searchOpen.value = false;
      searchInputRef.value?.blur();
      break;
    default:
      break;
  }
};
watch(searchOpen, (open) => {
  if (open) return;
  if (searchQuery.value) searchQuery.value = '';
  searchInputRef.value?.blur();
});
const onWindowKeydown = (event: KeyboardEvent) => {
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && (key === 'k' || key === 'f')) {
    event.preventDefault();
    searchInputRef.value?.focus();
    searchInputRef.value?.select();
    openSearch();
    return;
  }
  if (key === 'escape' && searchOpen.value) {
    searchOpen.value = false;
  }
};
const isPaneOpen = ref(true);
const themeSetting = ref(readStoredSetting('winui-theme-setting', 'system', ['system', 'light', 'dark']));
const materialSetting = ref(readStoredSetting('winui-material-setting', 'mica', ['mica', 'acrylic']));
const storedHolidaySkin = (() => {
  try {
    return localStorage.getItem('winui-holiday-skin');
  } catch {
    return null;
  }
})();
const holidaySkinEnabled = ref(storedHolidaySkin ? storedHolidaySkin === 'on' : isHolidaySeason());
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
const systemDark = ref(systemThemeQuery.matches);
const isDarkMode = computed(() => {
  const setting = themeSetting.value;
  if (setting === 'dark') return true;
  if (setting === 'light') return false;
  return systemDark.value;
});
const activeHoliday = ref<HolidayTheme | null>(null);
const refreshActiveHoliday = () => {
  activeHoliday.value = syncHolidayTheme(holidaySkinEnabled.value, isDarkMode.value);
};
watch(isDarkMode, refreshActiveHoliday);
watch(holidaySkinEnabled, (enabled) => {
  refreshActiveHoliday();
  try {
    localStorage.setItem('winui-holiday-skin', enabled ? 'on' : 'off');
  } catch {
  }
});
refreshActiveHoliday();
provide('holidaySkinEnabled', holidaySkinEnabled);
provide('activeHoliday', activeHoliday);

const navigationTransitionInfo = DefaultNavigationTransitionInfo;
const pageTransitionEnter = ref(getNavigationTransitionInfoClassName(navigationTransitionInfo, NavigationTrigger_NavigatingTo));
const pageTransitionLeave = ref(getNavigationTransitionInfoClassName(navigationTransitionInfo, NavigationTrigger_NavigatingAway));
const isHostedInUwpWebView = ref(
  typeof window !== 'undefined' && Boolean((window as unknown as { __WINUI_ON_WEB_UWP_APP__?: boolean }).__WINUI_ON_WEB_UWP_APP__)
);
const canGoBack = ref(Boolean(router.options.history.state?.back));
const isNavigationFrozen = ref(false);
const routeResourceError = ref(false);
const reloadPage = () => window.location.reload();
let navigationReleaseSequence = 0;
let navigationReleaseFrame: number | null = null;

// ── 页面切换期间冻结导航（防止连点）──────────────────────────────────
const freezeNavigation = () => {
  navigationReleaseSequence += 1;
  if (navigationReleaseFrame) cancelAnimationFrame(navigationReleaseFrame);
  navigationReleaseFrame = null;
  isNavigationFrozen.value = true;
};
const releaseNavigation = () => {
  const sequence = ++navigationReleaseSequence;
  if (navigationReleaseFrame) cancelAnimationFrame(navigationReleaseFrame);
  void nextTick(() => {
    navigationReleaseFrame = requestAnimationFrame(() => {
      if (sequence === navigationReleaseSequence) {
        isNavigationFrozen.value = false;
        navigationReleaseFrame = null;
      }
    });
  });
};
const syncNavigationFreezeState = (frozen: boolean) => {
  const appRoot = document.getElementById('app');
  if (!appRoot) return;
  appRoot.toggleAttribute('inert', frozen);
  if (frozen) appRoot.setAttribute('aria-busy', 'true');
  else appRoot.removeAttribute('aria-busy');
};
watch(isNavigationFrozen, syncNavigationFreezeState, { flush: 'post' });
const removeNavigationBeforeEach = router.beforeEach((to, from) => {
  routeResourceError.value = false;
  freezeNavigation();
  rememberScroll(from);
});
const removeNavigationAfterEach = router.afterEach((to, from, failure) => {
  if (failure) {
    releaseNavigation();
    return;
  }
  routeResourceError.value = false;
  const historyState = router.options.history.state;
  canGoBack.value = Boolean(historyState?.back);
  releaseNavigation();
  restoreScroll(to);
});
const removeNavigationErrorHandler = router.onError((error) => {
  console.error('Route navigation failed.', error);
  // 部署后旧页面引用的哈希 chunk 已不存在（或下载失败）：自动刷新拿到新外壳
  if (isChunkLoadError(error) && autoreloadForChunkError()) return;
  routeResourceError.value = true;
  releaseNavigation();
});
const visitKey = (r: { name?: unknown; params?: unknown }) => {
  const name = typeof r.name === 'string' ? r.name : '';
  const params = (r.params ?? {}) as Record<string, unknown>;
  const id = String(params.id ?? '');
  return id ? `${name}:${id}` : name;
};
const removeVisitTrackingAfterEach = router.afterEach((to, _from, failure) => {
  if (!failure) trackVisit(visitKey(to), to.fullPath);
});

provide('themeSetting', themeSetting);
provide('materialSetting', materialSetting);
provide('currentPage', currentPage);
provide('isHostedInUwpWebView', isHostedInUwpWebView);

interface NavItem {
  Tag: string;
  Content: string;
  Icon?: string;
  SelectsOnInvoked?: boolean;
  /** WinNavigationView 的信息徽标（收藏夹用来显示待读的更新数量） */
  InfoBadge?: { Value?: number } | null;
  MenuItems?: NavItem[];
}

const pageTags = new Set(['home', 'favorites', 'settings', 'submit', 'tools', 'ai', 'feedback']);
const footerMenuItems = computed<NavItem[]>(() => [
  { Tag: 'ai', Icon: '\uE99A', Content: t('nav.ai') },
  { Tag: 'tools', Icon: '\uEC7A', Content: t('nav.tools') },
  { Tag: 'submit', Icon: '\uE11C', Content: t('nav.submit') },
  // 图标 E7BA(警告三角)：反馈中心。SEGOEICONS-ui.TTF 是重映射过的子集，
  // 码点与标准 Segoe MDL2 不同，E7BA 实测对应警告三角（见 src/gallery/feedback.ts）
  { Tag: 'feedback', Icon: '\uE7BA', Content: t('nav.feedback') }
]);

const navMenuItems = computed<NavItem[]>(() => [
  { Tag: 'home', Icon: '\uE80F', Content: t('nav.home') },
  {
    Tag: 'favorites',
    Icon: '\uE734',
    Content: t('nav.favorites'),
    InfoBadge: favoriteUpdateCount.value > 0 ? { Value: favoriteUpdateCount.value } : null
  },
  ...categories.map((category) => ({
    Tag: `category:${category.key}`,
    Icon: category.icon,
    Content: categoryName(category.key, locale),
    SelectsOnInvoked: false,
    MenuItems: apps
      .filter((app) => app.category === category.key)
      .map((app) => ({ Tag: `app:${app.id}`, Content: appName(app, locale), Icon: appIconUrl(app) }))
  }))
]);

const selectedNavigationItem = computed<NavItem | null>({
  get: () => {
    if (currentPage.value === 'settings') {
      return { Tag: 'settings', Content: t('text.settings'), Icon: '\uE713' };
    }
    if (currentPage.value === 'download-detail') {
      const appId = String(route.params.id ?? '');
      for (const item of navMenuItems.value) {
        const child = item.MenuItems?.find((entry) => entry.Tag === `app:${appId}`);
        if (child) return child;
      }
    }
    if (currentPage.value === 'home') return navMenuItems.value[0] ?? null;
    if (currentPage.value === 'favorites') {
      return navMenuItems.value.find((item) => item.Tag === 'favorites') ?? null;
    }
    if (currentPage.value === 'tools' || (currentPage.value ?? '').startsWith('tool-')) {
      return footerMenuItems.value.find((item) => item.Tag === 'tools') ?? null;
    }
    if (currentPage.value === 'ai') return footerMenuItems.value.find((item) => item.Tag === 'ai') ?? null;
    if (currentPage.value === 'submit') return footerMenuItems.value.find((item) => item.Tag === 'submit') ?? null;
    if (currentPage.value === 'feedback') return footerMenuItems.value.find((item) => item.Tag === 'feedback') ?? null;
    return null;
  },
  set: (item) => {
    if (item?.Tag) void navigate(item.Tag);
  }
});

const navigateToRoute = async (location: Parameters<typeof router.push>[0], prepareTransition: (() => void) | null = null) => {
  if (isNavigationFrozen.value) return false;
  let target;
  try {
    target = router.resolve(location);
  } catch (error) {
    console.error('Unable to resolve navigation target.', error);
    return false;
  }
  if (target.fullPath === route.fullPath) return false;

  const previousTransition = {
    enter: pageTransitionEnter.value,
    leave: pageTransitionLeave.value
  };
  prepareTransition?.();
  freezeNavigation();
  try {
    const failure = await router.push(location);
    if (failure) {
      pageTransitionEnter.value = previousTransition.enter;
      pageTransitionLeave.value = previousTransition.leave;
      return false;
    }
    return true;
  } catch (error) {
    pageTransitionEnter.value = previousTransition.enter;
    pageTransitionLeave.value = previousTransition.leave;
    console.error('Navigation failed.', error);
    return false;
  } finally {
    releaseNavigation();
  }
};

/** tag 约定：home / settings / submit = 页面；app:<id> = 软件详情 */
const navigate = async (tag: string) => {
  if (!tag) return false;
  if (pageTags.has(tag)) {
    if (tag === currentPage.value) return false;
    return navigateToRoute({ name: tag });
  }
  if (tag.startsWith('app:')) {
    const id = tag.slice(4);
    if (currentPage.value === 'download-detail' && String(route.params.id ?? '') === id) return false;
    return navigateToRoute({ name: 'download-detail', params: { id } });
  }
  return false;
};
provide('navigate', navigate);

const onNavigationItemInvoked = (args: { InvokedItemContainer?: NavItem | null }) => {
  const item = args?.InvokedItemContainer;
  if (!item || item.SelectsOnInvoked === false) return;
  if (item.Tag) void navigate(item.Tag);
};
const onBackRequested = () => {
  if (!canGoBack.value || isNavigationFrozen.value) return;
  freezeNavigation();
  router.back();
};
const onTopBarToggle = () => {
  isPaneOpen.value = !isPaneOpen.value;
};

/** 另一个标签页改了收藏夹（收藏 / 取消 / 已读）时，本页的徽标角标跟着刷新 */
const onFavoritesStorage = (event: StorageEvent) => {
  if (event.key === FAVORITES_STORAGE_KEY || event.key === null) syncFavoritesFromStorage();
};

function applyTheme(mode: string) {
  const html = document.documentElement;
  html.classList.remove('theme-light', 'theme-dark');
  if (mode === 'light') html.classList.add('theme-light');
  else if (mode === 'dark') html.classList.add('theme-dark');
}
watch(themeSetting, (val) => applyTheme(val), { immediate: true });
persistSetting('winui-theme-setting', themeSetting);
persistSetting('winui-material-setting', materialSetting);

const updateThemeColor = () => {
  const color = isDarkMode.value ? '#202020' : '#f3f3f3';
  let meta: HTMLMetaElement | null = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', color);
};
const onSystemThemeChange = () => {
  systemDark.value = systemThemeQuery.matches;
};
watch(isDarkMode, () => updateThemeColor(), { immediate: true });
systemThemeQuery.addEventListener('change', onSystemThemeChange);

function postUwpSetting(key: string, value: string) {
  if (!isHostedInUwpWebView.value) return;
  const chromeWebView = (window as unknown as { chrome?: { webview?: { postMessage?: (msg: unknown) => void } } }).chrome?.webview;
  if (!chromeWebView?.postMessage) return;
  chromeWebView.postMessage({
    source: 'WinUIonWeb',
    type: 'appSettingChanged',
    key,
    value
  });
}

onMounted(() => {
  isHostedInUwpWebView.value = Boolean(
    (window as unknown as { __WINUI_ON_WEB_UWP_APP__?: boolean }).__WINUI_ON_WEB_UWP_APP__
  );
  window.setTimeout(() => {
    if (hasTracked()) return;
    const current = router.currentRoute.value;
    trackVisit(visitKey(current), current.fullPath);
  }, 300);
  syncNavigationFreezeState(isNavigationFrozen.value);
  postUwpSetting('theme', themeSetting.value);
  postUwpSetting('material', materialSetting.value);
  window.addEventListener('keydown', onWindowKeydown);
  window.addEventListener('storage', onFavoritesStorage);
});

onBeforeUnmount(() => {
  if (navigationReleaseFrame) cancelAnimationFrame(navigationReleaseFrame);
  removeNavigationBeforeEach();
  removeNavigationAfterEach();
  removeNavigationErrorHandler();
  removeVisitTrackingAfterEach();
  document.getElementById('app')?.removeAttribute('inert');
  document.getElementById('app')?.removeAttribute('aria-busy');
  systemThemeQuery.removeEventListener('change', onSystemThemeChange);
  window.removeEventListener('keydown', onWindowKeydown);
  window.removeEventListener('storage', onFavoritesStorage);
});

watch(themeSetting, (value) => postUwpSetting('theme', value));
watch(materialSetting, (value) => postUwpSetting('material', value));
</script>

<style>
  @import '../styles/theme.css';
  @import '../styles/animations.css';
  /* 节日皮肤主题色（补丁样式，须排在 theme.css 之后） */
  @import '../styles/holiday.css';

  /* 路由模块加载失败时的兜底面板（避免右侧空白） */
  .gallery-route-error {
    flex: 1 1 auto;
    width: 100%;
    min-height: 50vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 32px;
    box-sizing: border-box;
    text-align: center;
    color: var(--text-primary, inherit);
  }

  .gallery-route-error-title {
    font-size: 18px;
    font-weight: 600;
  }

  .gallery-route-error-desc {
    font-size: 13px;
    opacity: 0.72;
  }

  .gallery-route-error-btn {
    margin-top: 4px;
    padding: 8px 20px;
    border-radius: 6px;
    border: 1px solid var(--accent-border, #0f6cbd);
    background: var(--accent-fill, #0f6cbd);
    color: #fff;
    font-size: 13px;
    cursor: pointer;
  }

  /* 页面切换期间的全屏“忙”遮罩，防止连点 */
  .gallery-navigation-freeze {
    position: fixed;
    inset: 0;
    z-index: 2147483646;
    cursor: progress;
    touch-action: none;
  }

  .gallery-app-content {
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .gallery-nav-host {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    display: flex;
  }

  .gallery-nav-host > .win-nav-shell {
    width: 100%;
    height: 100%;
  }

  .gallery-app-content.has-titlebar {
    /* WebView2 宿主：标题栏由原生窗口提供 */
    --gallery-titlebar-height: max(env(titlebar-area-height, 0px), 46px);
    height: calc(100% - var(--gallery-titlebar-height));
    margin-top: var(--gallery-titlebar-height);
  }

  .gallery-app-content.wco-titlebar {
    box-sizing: border-box;
    padding-top: max(env(titlebar-area-height, 0px), 48px);
  }

  /* UWP WebView 宿主不暴露标题栏右侧按钮内边距，保留标准 138px */
  .gallery-titlebar.is-uwp-webview {
    --TitleBarRightPaddingWidth: 138px;
  }

  /* ── 标题栏搜索框（可直接输入，结果就地弹出下拉；窄标题栏收成放大镜）────── */
  .gallery-titlebar-search {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 auto;
    width: 100%;
    max-width: 350px;
    min-width: 0;
    height: 30px;
    margin: 0 8px 0 0;
    padding: 0 8px 0 10px;
    border: 1px solid var(--ctrl-border, rgba(0, 0, 0, 0.06));
    border-bottom-color: var(--ctrl-strong-stroke, rgba(0, 0, 0, 0.45));
    border-radius: var(--ControlCornerRadius, 4px);
    background: var(--ctrl-fill-default, rgba(255, 255, 255, 0.7));
    color: var(--text-primary);
    font-family: inherit;
    font-size: 13px;
    cursor: text;
    transition: background var(--fast-duration, 150ms) linear,
      border-color var(--fast-duration, 150ms) linear,
      width var(--normal-duration, 200ms) var(--fast-out-slow-in, cubic-bezier(0, 0, 0, 1)),
      height var(--normal-duration, 200ms) var(--fast-out-slow-in, cubic-bezier(0, 0, 0, 1)),
      max-width var(--normal-duration, 200ms) var(--fast-out-slow-in, cubic-bezier(0, 0, 0, 1)),
      margin var(--normal-duration, 200ms) var(--fast-out-slow-in, cubic-bezier(0, 0, 0, 1)),
      padding var(--normal-duration, 200ms) var(--fast-out-slow-in, cubic-bezier(0, 0, 0, 1));
  }

  .gallery-titlebar-search:hover {
    background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.04));
  }

  /* 聚焦 / 下拉打开时用强调色描边，明确“正在搜索” */
  .gallery-titlebar-search.is-open {
    border-color: var(--accent-base, #0067C0);
    border-bottom-color: var(--accent-base, #0067C0);
  }

  .gallery-titlebar-search-icon {
    flex: 0 0 auto;
    font-family: var(--SymbolThemeFontFamily, 'WinUIOnWebIcons');
    font-size: 13px;
    line-height: 1;
    color: var(--text-secondary);
  }

  /* 输入框：铺满剩余空间，去除浏览器默认外观 */
  .gallery-titlebar-search-input {
    flex: 1 1 auto;
    min-width: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: 13px;
    cursor: text;
  }

  .gallery-titlebar-search-input::placeholder {
    color: var(--text-secondary);
  }

  /* 有内容时的“清空”按钮 */
  .gallery-titlebar-search-clear {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--text-secondary);
    font-family: var(--SymbolThemeFontFamily, 'WinUIOnWebIcons');
    font-size: 11px;
    cursor: pointer;
  }

  .gallery-titlebar-search-clear:hover {
    background: var(--subtle-secondary);
    color: var(--text-primary);
  }

  /* 快捷键提示标签 */
  .gallery-titlebar-search-kbd {
    flex: 0 0 auto;
    padding: 1px 5px;
    border: 1px solid var(--ctrl-border, rgba(0, 0, 0, 0.12));
    border-radius: 4px;
    background: var(--subtle-secondary);
    color: var(--text-tertiary, var(--text-secondary));
    font-size: 10px;
    line-height: 14px;
  }

  /* QQ 群入口：标题栏右侧，观感交给 WinHyperlinkButton，这里只压行高、防换行 */
  .gallery-titlebar-qq {
    min-height: 0;
    white-space: nowrap;
  }

  .gallery-titlebar.is-narrow .gallery-titlebar-search,
  .gallery-titlebar.is-compact .gallery-titlebar-search {
    position: relative;
    flex: 0 0 40px !important;
    width: 40px;
    max-width: 40px;
    height: 40px;
    margin: 2px;
    padding: 0;
    justify-content: center;
    border-color: transparent;
    background: var(--TitleBarBackButtonBackground, transparent);
  }

  /* 收成图标时：输入框透明铺满整块，点击任意位置均可聚焦 */
  .gallery-titlebar.is-narrow .gallery-titlebar-search-input,
  .gallery-titlebar.is-compact .gallery-titlebar-search-input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    transition: opacity var(--faster-duration, 83ms) linear;
  }

  .gallery-titlebar.is-narrow .gallery-titlebar-search-kbd,
  .gallery-titlebar.is-compact .gallery-titlebar-search-kbd,
  .gallery-titlebar.is-narrow .gallery-titlebar-search-clear,
  .gallery-titlebar.is-compact .gallery-titlebar-search-clear,
  .gallery-titlebar.is-narrow .gallery-titlebar-qq,
  .gallery-titlebar.is-compact .gallery-titlebar-qq {
    display: none;
  }

  .gallery-titlebar.is-narrow .gallery-titlebar-search:hover,
  .gallery-titlebar.is-compact .gallery-titlebar-search:hover {
    background: var(--TitleBarBackButtonBackgroundPointerOver, var(--subtle-secondary));
  }

  /* 聚焦 / 打开后，图标态展开回正常搜索框 */
  .gallery-titlebar.is-narrow .gallery-titlebar-search.is-open,
  .gallery-titlebar.is-compact .gallery-titlebar-search.is-open {
    position: absolute;
    top: 50%;
    right: 12px;
    transform: translateY(-50%);
    width: calc(100% - 24px);
    max-width: none;
    flex: none !important;
    height: 40px;
    margin: 0;
    padding: 0 8px 0 12px;
    justify-content: flex-start;
    border-color: var(--accent-base, #0067C0);
    background: var(--flyout-bg, rgba(252, 252, 252, 0.92));
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    z-index: 10;
    transition: width 250ms var(--fast-out-slow-in, cubic-bezier(0, 0, 0, 1)),
      background var(--fast-duration, 150ms) linear,
      border-color var(--fast-duration, 150ms) linear;
  }

  /* 展开后恢复清空按钮（图标态被隐藏）；kbd 快捷键提示在触屏无意义，保持隐藏 */
  .gallery-titlebar.is-narrow .gallery-titlebar-search.is-open .gallery-titlebar-search-clear,
  .gallery-titlebar.is-compact .gallery-titlebar-search.is-open .gallery-titlebar-search-clear {
    display: flex;
  }

  .gallery-titlebar.is-narrow .gallery-titlebar-search.is-open .gallery-titlebar-search-input,
  .gallery-titlebar.is-compact .gallery-titlebar-search.is-open .gallery-titlebar-search-input {
    position: static;
    opacity: 1;
    cursor: text;
    transition: opacity var(--fast-duration, 150ms) linear 100ms;
  }

  /* 展开时隐藏标题文字：窄标题栏下标题会挤占搜索框宽度，导致输入区只剩一小条 */
  .gallery-titlebar.is-search-open.is-narrow .win-titlebar-title,
  .gallery-titlebar.is-search-open.is-compact .win-titlebar-title {
    display: none;
  }

  /* 窄标题栏时内容列左对齐，让搜索按钮紧跟标题 */
  .gallery-titlebar.is-narrow .win-titlebar-content,
  .gallery-titlebar.is-compact .win-titlebar-content {
    justify-content: flex-start;
    padding: var(--TitleBarCompactContentMargin, 0 16px 0 0);
  }

  @font-face {
    font-family: 'WinUIOnWebIcons';
    src: url('../assets/Fonts/SEGOEICONS-ui.woff2') format('woff2'),
       url('../assets/Fonts/SEGOEICONS-ui.TTF') format('truetype');
    font-display: block;
  }

  body .icon,
  body .icon-btn,
  body .ptr-icon-wrapper,
  body .symbol-icon,
  body .win-symbol-icon,
  body .win-asb-icon,
  body .picker-icon,
  body .checkbox-glyph,
  body .win-combo-chevron,
  body .win-cbf-icon,
  body .win-cbf-overflow-icon,
  body .win-expander-header-icon,
  body .win-expander-arrow,
  body .infobadge-icon,
  body .close-icon,
  body .win-menu-flyout-icon,
  body .win-menu-flyout-check,
  body .win-menu-flyout-check-placeholder,
  body .win-menu-flyout-chevron,
  body .win-number-spin-button span,
  body .win-number-compact-indicator span,
  body .win-number-popup-button span,
  body .win-password-reveal span,
  body .win-rating-glyph,
  body .scrollbar-button,
  body .win-settings-card-icon,
  body .win-settings-card-action-icon,
  body .win-teaching-tip-icon,
  body .win-teaching-tip-close,
  body .win-textbox-delete-glyph,
  body .font-icon,
  body .icon-glyph,
  body .icon-preview-glyph,
  body .group-icon,
  body .tree-icon {
    font-family: 'WinUIOnWebIcons';
  }

  .page-view {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    flex: 1 1 auto;
    overflow: hidden;
  }

  .page-view.active {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    gap: 4px;
  }

  .page-view.active > .gallery-page-scroll,
  .page-view.active > .gallery-home-scroll {
    flex: 1 1 auto;
    min-height: 0;
  }

  .win-nav-content-inner {
    position: relative;
  }

  /* ── 数据文件出错提示条（某软件 JSON 写坏时置顶显示）────────────── */
  .data-issue-banner {
    position: fixed;
    top: calc(var(--gallery-titlebar-height, 46px) + 8px);
    left: 12px;
    right: 12px;
    z-index: 99;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 8px;
    background: #c42b1c;
    color: #fff;
    font-size: 13px;
    line-height: 1.5;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
    max-height: 46vh;
    overflow: auto;
  }
  .data-issue-banner-body {
    flex: 1 1 auto;
    min-width: 0;
  }
  .data-issue-banner-title {
    font-weight: 600;
  }
  .data-issue-banner-list {
    margin: 6px 0 0;
    padding-left: 18px;
  }
  .data-issue-banner-list li {
    margin: 2px 0;
    word-break: break-all;
  }
  .data-issue-file {
    font-family: Consolas, 'Courier New', monospace;
    font-weight: 600;
    background: rgba(255, 255, 255, 0.22);
    border-radius: 4px;
    padding: 0 5px;
    margin-right: 4px;
  }
  .data-issue-banner-close {
    flex: 0 0 auto;
    border: none;
    background: transparent;
    color: #fff;
    font-size: 14px;
    line-height: 1;
    padding: 4px 6px;
    border-radius: 4px;
    cursor: pointer;
  }
  .data-issue-banner-close:hover {
    background: rgba(255, 255, 255, 0.25);
  }
</style>
