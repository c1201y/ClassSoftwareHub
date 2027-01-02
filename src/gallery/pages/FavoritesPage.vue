<template>
  <WinScrollViewer
    class="gallery-page-scroll"
    VerticalScrollBarVisibility="Auto"
    VerticalScrollMode="Auto">
    <div class="gallery-page-content favorites-page">
      <header class="favorites-head">
        <div class="favorites-head-copy">
          <h1 class="favorites-title">{{ t('favorites.title') }}</h1>
          <p class="favorites-subtitle">{{ t('favorites.subtitle') }}</p>
        </div>
        <span v-if="entries.length" class="favorites-count">
          {{ t('favorites.count', { count: entries.length }) }}
        </span>
      </header>

      <!-- 更新提醒：一次性标为已读；单条可在卡片上处理 -->
      <WinInfoBar
        v-if="updateCount > 0"
        class="favorites-update-bar"
        :IsOpen="true"
        :IsClosable="false"
        Severity="Informational"
        :Title="t('favorites.updates-title', { count: updateCount })"
        :Message="t('favorites.updates-desc')">
        <!-- @vue-expect-error 上游 WinInfoBar 未导出插槽类型，运行时正常 -->
        <template #ActionButton>
          <WinButton
            Style="AccentButtonStyle"
            FontSize="13"
            Padding="12,0,12,0"
            :Content="t('favorites.mark-all-read')"
            @Click="markAllRead" />
        </template>
      </WinInfoBar>

      <template v-if="entries.length">
        <div class="favorites-toolbar">
          <div class="favorites-filters" role="tablist" :aria-label="t('favorites.title')">
            <button
              v-for="item in filters"
              :key="item.value"
              type="button"
              role="tab"
              class="favorites-filter"
              :class="{ 'is-active': filter === item.value }"
              :aria-selected="filter === item.value"
              @click="filter = item.value">
              <span>{{ item.label }}</span>
              <span class="favorites-filter-count">{{ item.count }}</span>
            </button>
          </div>
        </div>

        <div v-if="visibleEntries.length" class="favorites-grid">
          <article
            v-for="item in visibleEntries"
            :key="item.app.id"
            class="favorite-card"
            :class="{ 'has-update': !!item.update }">
            <button
              type="button"
              class="favorite-card-main"
              @mouseenter="prefetchRoute('download-detail')"
              @focus="prefetchRoute('download-detail')"
              @click="openDetail(item.app)">
              <span class="favorite-app-icon" :class="{ 'is-loaded': isIconLoaded(item.app) }">
                <span class="favorite-app-icon-fallback" aria-hidden="true">{{ appName(item.app, locale).slice(0, 1) }}</span>
                <img
                  v-if="appIconUrlSafe(item.app)"
                  :src="appIconUrlSafe(item.app)"
                  :alt="appName(item.app, locale)"
                  loading="lazy"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  @load="markIconLoaded(item.app.id, appIconUrlSafe(item.app))"
                  @error="markIconBroken(item.app.id, appIconUrlSafe(item.app))" />
              </span>
              <span class="favorite-card-text">
                <span class="favorite-card-title">{{ appName(item.app, locale) }}</span>
                <span class="favorite-card-tagline">{{ appTagline(item.app, locale) }}</span>
                <span class="favorite-card-category">{{ categoryName(item.app.category, locale) }}</span>
              </span>
            </button>
            <button
              type="button"
              class="favorite-card-star is-on"
              :title="t('favorites.remove-named', { name: appName(item.app, locale) })"
              :aria-label="t('favorites.remove-named', { name: appName(item.app, locale) })"
              aria-pressed="true"
              @click="remove(item.app.id)">
              <span aria-hidden="true">&#xE735;</span>
            </button>
            <div v-if="item.update" class="favorite-card-update">
              <span class="favorite-update-pill">{{ t('favorites.update-badge') }}</span>
              <span class="favorite-update-versions">{{ item.update.from }} → {{ item.update.to }}</span>
              <WinButton
                class="favorite-update-read"
                Style="SubtleButtonStyle"
                FontSize="12"
                Padding="8,0,8,0"
                :Content="t('favorites.mark-read')"
                @Click="markRead(item.app.id)" />
            </div>
          </article>
        </div>
        <p v-else class="favorites-filter-empty">{{ t('favorites.empty-filter') }}</p>
      </template>

      <!-- 空收藏夹 -->
      <div v-else class="favorites-empty">
        <span class="favorites-empty-icon" aria-hidden="true">&#xE734;</span>
        <h2 class="favorites-empty-title">{{ t('favorites.empty-title') }}</h2>
        <p class="favorites-empty-desc">{{ t('favorites.empty-desc') }}</p>
        <WinButton Style="AccentButtonStyle" :Content="t('favorites.browse')" @Click="goHome" />
      </div>

      <!-- 已下架的收藏：不静默删除，交给用户决定 -->
      <div v-if="missing.length" class="favorites-missing">
        <span class="favorites-missing-text">{{ t('favorites.missing', { count: missing.length }) }}</span>
        <span class="favorites-missing-ids">{{ missing.map((item) => item.id).join(', ') }}</span>
        <WinButton
          FontSize="13"
          Padding="10,0,10,0"
          :Content="t('favorites.missing-clear')"
          @Click="removeMissing" />
      </div>
    </div>
  </WinScrollViewer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import WinButton from '../../components/WinButton.vue';
import { useI18n } from '../../components/i18n/index';
import { apps, categoryName, appName, appTagline } from '../data';
import type { SoftwareApp } from '../data';
import { appIconUrlSafe, isIconLoaded, markIconBroken, markIconLoaded } from '../appIcons';
import { prefetchRoute } from '../router';
import {
  favoriteRecords,
  favoriteUpdates,
  markAllFavoritesSeen,
  markFavoriteSeen,
  removeFavorite,
  removeMissingFavorites
} from '../favorites';
import type { FavoriteRecord, FavoriteUpdate } from '../favorites';

const { t, locale } = useI18n();
const router = useRouter();

type FilterValue = 'all' | 'updates';

interface FavoriteView {
  app: SoftwareApp;
  record: FavoriteRecord;
  update?: FavoriteUpdate;
}

const filter = ref<FilterValue>('all');
const knownIds = new Set(apps.map((app) => app.id));

/** id → 当前软件对象（收藏夹里只存 id，软件名称等以站点最新数据为准） */
const appById = new Map(apps.map((app) => [app.id, app]));

const updateById = computed(() => new Map(favoriteUpdates.value.map((item) => [item.app.id, item])));

const entries = computed<FavoriteView[]>(() =>
  favoriteRecords.value
    .map((record) => {
      const app = appById.get(record.id);
      if (!app) return null;
      const update = updateById.value.get(app.id);
      const view: FavoriteView = { app, record };
      if (update) view.update = update;
      return view;
    })
    .filter((item): item is FavoriteView => item !== null)
    .sort((a, b) => b.record.addedAt - a.record.addedAt)
);

const missing = computed(() => favoriteRecords.value.filter((record) => !knownIds.has(record.id)));

const updateCount = computed(() => favoriteUpdates.value.length);

const filters = computed<{ value: FilterValue; label: string; count: number }[]>(() => [
  { value: 'all', label: t('favorites.filter-all'), count: entries.value.length },
  { value: 'updates', label: t('favorites.filter-updates'), count: updateCount.value }
]);

const visibleEntries = computed(() =>
  filter.value === 'updates' ? entries.value.filter((item) => item.update) : entries.value
);

const openDetail = (app: SoftwareApp) => {
  void router.push({ name: 'download-detail', params: { id: app.id } });
};

const goHome = () => {
  void router.push({ name: 'home' });
};

const remove = (id: string) => {
  removeFavorite(id);
};

const markRead = (id: string) => {
  markFavoriteSeen(id);
};

const markAllRead = () => {
  markAllFavoritesSeen();
};

const removeMissing = () => {
  removeMissingFavorites();
};
</script>

<style scoped>
.favorites-page {
  padding: 28px 36px 48px;
  box-sizing: border-box;
}

.favorites-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.favorites-title {
  margin: 0;
  color: var(--text-primary);
  font-size: 32px;
  font-weight: 600;
  line-height: 40px;
}

.favorites-subtitle {
  max-width: 680px;
  margin: 6px 0 0;
  color: var(--text-secondary);
  font-size: 14px;
  line-height: 20px;
}

.favorites-count {
  padding-bottom: 5px;
  color: var(--text-secondary);
  font-size: 12.5px;
  white-space: nowrap;
}

.favorites-update-bar {
  margin: 0 0 16px;
}

.favorites-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.favorites-filters {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
}

.favorites-filter {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--ctrl-border, rgba(0, 0, 0, 0.08));
  border-radius: 16px;
  background: var(--ctrl-fill-default, transparent);
  color: var(--text-primary);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}

.favorites-filter:hover {
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.04));
}

.favorites-filter.is-active {
  border-color: var(--accent-base, #0067c0);
  background: var(--accent-base, #0067c0);
  color: var(--accent-text, #fff);
}

.favorites-filter:focus-visible {
  outline: 2px solid var(--accent-base, #0067c0);
  outline-offset: 2px;
}

.favorites-filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: color-mix(in srgb, currentColor 14%, transparent);
  font-size: 11.5px;
  line-height: 1;
}

.favorites-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.favorite-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.1)));
  border-radius: 8px;
  background: var(--card-bg, var(--CardBackgroundFillColorDefaultBrush, #fff));
}

.favorite-card.has-update {
  border-color: color-mix(in srgb, var(--accent-base, #0067c0) 45%, var(--card-stroke, transparent));
  box-shadow: inset 3px 0 0 var(--accent-base, #0067c0);
}

.favorite-card-main {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 14px;
  width: 100%;
  min-width: 0;
  padding: 12px 46px 12px 12px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.favorite-card-main:hover {
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.03));
}

.favorite-card-main:active {
  background: var(--ctrl-fill-tertiary, rgba(0, 0, 0, 0.05));
}

.favorite-card-main:focus-visible {
  outline: 2px solid var(--accent-base, #0067c0);
  outline-offset: -2px;
  border-radius: 8px;
}

.favorite-app-icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border: 1px solid var(--ctrl-border, rgba(0, 0, 0, 0.08));
  border-radius: 10px;
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.03));
}

.favorite-app-icon img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity 0.12s ease;
}

.favorite-app-icon.is-loaded img {
  opacity: 1;
}

.favorite-app-icon-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: color-mix(in srgb, var(--accent-base, #0067c0) 14%, transparent);
  color: var(--accent-base, #0067c0);
  font-size: 18px;
  font-weight: 600;
  transition: opacity 0.12s ease;
}

.favorite-app-icon.is-loaded .favorite-app-icon-fallback {
  opacity: 0;
}

.favorite-card-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.favorite-card-title {
  overflow: hidden;
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.favorite-card-tagline {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.favorite-card-category {
  align-self: flex-start;
  margin-top: 3px;
  padding: 1px 8px;
  border: 1px solid color-mix(in srgb, var(--accent-base, #0067c0) 25%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--accent-base, #0067c0) 12%, transparent);
  color: var(--accent-base, #0067c0);
  font-size: 10.5px;
  line-height: 16px;
}

:global(html.theme-dark) .favorite-card-category {
  color: #79d2ff;
}

.favorite-card-star {
  position: absolute;
  top: 8px;
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text-secondary);
  font-family: 'WinUIOnWebIcons';
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.favorite-card-star.is-on {
  color: var(--accent-base, #0067c0);
}

.favorite-card-star:hover {
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.04));
}

.favorite-card-star:focus-visible {
  outline: 2px solid var(--accent-base, #0067c0);
  outline-offset: 1px;
}

.favorite-card-update {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-top: 1px solid color-mix(in srgb, var(--accent-base, #0067c0) 18%, transparent);
  background: color-mix(in srgb, var(--accent-base, #0067c0) 7%, transparent);
}

.favorite-update-pill {
  flex: none;
  padding: 1px 8px;
  border-radius: 9px;
  background: var(--accent-base, #0067c0);
  color: #fff;
  font-size: 11px;
  line-height: 18px;
}

.favorite-update-versions {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.favorite-update-read {
  flex: none;
  margin-left: auto;
}

.favorites-filter-empty {
  margin: 26px 0 30px;
  color: var(--text-secondary);
  font-size: 14px;
  text-align: center;
}

.favorites-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 20px 56px;
  border: 1px dashed var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.14)));
  border-radius: 12px;
  background: var(--card-bg, var(--CardBackgroundFillColorDefaultBrush, transparent));
  text-align: center;
}

.favorites-empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border: 1px solid color-mix(in srgb, var(--accent-base, #0067c0) 25%, transparent);
  border-radius: 16px;
  background: color-mix(in srgb, var(--accent-base, #0067c0) 12%, transparent);
  color: var(--accent-base, #0067c0);
  font-family: 'WinUIOnWebIcons';
  font-size: 34px;
  line-height: 1;
}

.favorites-empty-title {
  margin: 8px 0 0;
  color: var(--text-primary);
  font-size: 18px;
  font-weight: 600;
}

.favorites-empty-desc {
  max-width: 440px;
  margin: 0 0 6px;
  color: var(--text-secondary);
  font-size: 13.5px;
  line-height: 1.7;
}

.favorites-missing {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 20px;
  padding: 10px 14px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.1)));
  border-radius: 8px;
  background: var(--card-bg, var(--CardBackgroundFillColorDefaultBrush, transparent));
  color: var(--text-secondary);
  font-size: 12.5px;
  line-height: 1.5;
}

.favorites-missing-text {
  color: var(--text-primary);
}

.favorites-missing-ids {
  flex: 1 1 200px;
  min-width: 0;
  font-family: Consolas, 'Courier New', monospace;
  overflow-wrap: anywhere;
  opacity: 0.75;
}

@media (max-width: 640px) {
  .favorites-page {
    padding: 16px;
  }

  .favorites-title {
    font-size: 26px;
    line-height: 34px;
  }

  .favorites-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .favorite-card-main {
    padding-right: 44px;
  }
}
</style>
