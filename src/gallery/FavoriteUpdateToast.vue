<template>
  <!-- 收藏更新提醒：首次发现收藏的软件有新版本时出现在右下角，可稍后或直接去收藏夹 -->
  <Teleport to="body">
    <Transition name="favorite-toast">
      <aside
        v-if="open"
        class="favorite-toast"
        role="status"
        aria-live="polite"
        :aria-label="t('favorites.toast-title')">
        <header class="favorite-toast-head">
          <span class="favorite-toast-icon" aria-hidden="true">&#xE735;</span>
          <span class="favorite-toast-title">{{ t('favorites.toast-title') }}</span>
          <button
            type="button"
            class="favorite-toast-close"
            :aria-label="t('favorites.toast-close')"
            :title="t('favorites.toast-close')"
            @click="dismiss">✕</button>
        </header>
        <p class="favorite-toast-text">{{ t('favorites.toast-text', { count: updateCount }) }}</p>
        <p class="favorite-toast-names">{{ toastNames }}</p>
        <div class="favorite-toast-actions">
          <WinButton
            Style="AccentButtonStyle"
            FontSize="13"
            Padding="12,0,12,0"
            :Content="t('favorites.toast-view')"
            @Click="view" />
          <WinButton
            FontSize="13"
            Padding="10,0,10,0"
            :Content="t('favorites.toast-later')"
            @Click="dismiss" />
        </div>
      </aside>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import WinButton from '../components/WinButton.vue';
import { useI18n } from '../components/i18n/index';
import { appName } from './data';
import { favoriteUpdates, favoriteUpdateCount } from './favorites';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

const DISMISS_KEY = 'csh-favorite-update-dismissed';

const readDismissed = (): string => {
  try {
    return localStorage.getItem(DISMISS_KEY) || '';
  } catch {
    return '';
  }
};

/** 本次打开的提醒指纹：同一批更新只提醒一次，新版本出现后会重新提醒 */
const dismissed = ref(readDismissed());
/** 本次会话里已经处理过（查看 / 稍后 / 关闭），避免标记已读时又弹出来 */
const hidden = ref(false);

const fingerprint = computed(() =>
  favoriteUpdates.value
    .map((item) => `${item.app.id}@${item.to}`)
    .sort()
    .join('|')
);

const updateCount = computed(() => favoriteUpdateCount.value);

/** 收藏夹页自己有更新提示条，里面再弹一个同内容的提醒反而吵 */
const onFavoritesPage = computed(() => route.name === 'favorites');

const open = computed(
  () =>
    !hidden.value &&
    !onFavoritesPage.value &&
    updateCount.value > 0 &&
    fingerprint.value !== dismissed.value
);

const toastNames = computed(() => {
  const list = favoriteUpdates.value;
  const separator = locale === 'en-US' ? ', ' : '、';
  const names = list.slice(0, 3).map((item) => appName(item.app, locale));
  const head = names.join(separator);
  const more = list.length - names.length;
  return more > 0 ? `${head} ${t('favorites.toast-more', { count: more })}` : head;
});

const rememberDismissed = () => {
  hidden.value = true;
  dismissed.value = fingerprint.value;
  try {
    localStorage.setItem(DISMISS_KEY, dismissed.value);
  } catch {
    // 无痕模式写不进去：本次会话不再弹出即可
  }
};

const dismiss = () => {
  rememberDismissed();
};

const view = () => {
  dismiss();
  void router.push({ name: 'favorites' });
};

// 直接打开 / 经过收藏夹页时，更新提示条已经接管提醒；记下这一批，离开后不再补弹
watch(
  [onFavoritesPage, updateCount, fingerprint],
  () => {
    if (onFavoritesPage.value && updateCount.value > 0 && fingerprint.value !== dismissed.value) {
      rememberDismissed();
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.favorite-toast {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 1210;
  width: 320px;
  max-width: calc(100vw - 24px);
  padding: 12px 14px 14px;
  border: 1px solid var(--flyout-border);
  border-radius: 8px;
  background: var(--dialog-content-bg);
  color: var(--text-primary);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.16);
  font-size: 13px;
  line-height: 1.45;
  backdrop-filter: blur(18px) saturate(1.4);
}

.favorite-toast-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.favorite-toast-icon {
  color: var(--accent-base, #0067c0);
  font-family: 'WinUIOnWebIcons';
  font-size: 14px;
  line-height: 1;
}

.favorite-toast-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
}

.favorite-toast-close {
  flex: none;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}

.favorite-toast-close:hover {
  background: var(--subtle-secondary);
  color: var(--text-primary);
}

.favorite-toast-text {
  margin: 0;
  color: var(--text-primary);
}

.favorite-toast-names {
  margin: 4px 0 10px;
  color: var(--text-secondary);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.favorite-toast-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.favorite-toast-enter-active,
.favorite-toast-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.favorite-toast-enter-from,
.favorite-toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
