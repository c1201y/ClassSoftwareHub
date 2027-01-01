<template>
  <ToolShell :title="pick(mirror.title, mirror.titleEn)" :subtitle="pick(mirror.subtitle, mirror.subtitleEn)">
    <!-- 免责声明：仅提供跳转，不存储、不代下载 -->
    <WinInfoBar
      class="mirror-disclaimer"
      :IsOpen="true"
      :IsClosable="false"
      Severity="Warning"
      :Message="pick(mirror.disclaimer, mirror.disclaimerEn)" />

    <!-- 站点列表：整行可点，新标签打开 -->
    <a
      v-for="site in mirror.sites"
      :key="site.url"
      class="mirror-row"
      :href="site.url"
      target="_blank"
      rel="noopener noreferrer"
      :style="rowStyle(site)">
      <span class="mirror-row-icon" aria-hidden="true">
        <img
          v-if="site.icon"
          class="mirror-row-icon-img"
          :src="site.icon"
          alt="" />
        <span v-else class="mirror-row-icon-fallback">{{ badgeOf(pick(site.name, site.nameEn)) }}</span>
      </span>
      <span class="mirror-row-text">
        <span class="mirror-row-name">{{ pick(site.name, site.nameEn) }}</span>
        <span class="mirror-row-desc">{{ pick(site.desc, site.descEn) }}</span>
      </span>
      <span class="mirror-row-host">{{ hostOf(site.url) }}</span>
      <span class="mirror-row-arrow" aria-hidden="true">&#xE8A7;</span>
    </a>

    <p class="mirror-note">{{ pick(mirror.note, mirror.noteEn) }}</p>
  </ToolShell>
</template>

<script setup lang="ts">
import ToolShell from './ToolShell.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import { useI18n } from '../../components/i18n/index';
import { toTraditional } from '../zhTw';
import mirror from './系统镜像网站';
import type { MirrorSite } from './系统镜像网站';

const { locale } = useI18n();

/** 中文原文 / 英文译文：英文界面优先取英文，缺译文回退中文 */
const pick = (zh: string, en?: string) =>
  locale === 'en-US' && en ? en : locale === 'zh-TW' ? toTraditional(zh) : zh;

/** 显示域名（去掉 https:// 和路径） */
const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
};

/** 无图标时的兜底显示：取站点名称首字 */
const badgeOf = (name: string) => name.trim().slice(0, 1).toUpperCase();

/** 首字方块染色：站点未配置 color 时不设置该变量，使 CSS 中的兜底颜色生效 */
const rowStyle = (site: MirrorSite) => (site.color ? { '--badge': site.color } : {});
</script>

<style scoped>
.mirror-disclaimer {
  display: block;
  margin-bottom: 14px;
}

/* ── 一行一个网站 ─────────────────────────────────────────── */
.mirror-row {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  column-gap: 14px;
  width: 100%;
  padding: 12px 16px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background: var(--card-bg, var(--ctrl-fill-default, rgba(255, 255, 255, 0.5)));
  color: var(--text-primary);
  text-decoration: none;
  transition: background var(--faster-duration, 83ms) linear,
    border-color var(--faster-duration, 83ms) linear;
}

.mirror-row + .mirror-row {
  margin-top: 8px;
}

.mirror-row:hover {
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.04));
  border-color: color-mix(in srgb, var(--badge, var(--accent-base, #0067c0)) 45%, transparent);
}

.mirror-row:active {
  background: var(--ctrl-fill-tertiary, rgba(0, 0, 0, 0.06));
}

.mirror-row:focus-visible {
  outline: 2px solid var(--accent-base, #0067c0);
  outline-offset: 2px;
}

.mirror-row-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--badge, var(--accent-base, #0067c0)) 20%, transparent);
  background: color-mix(in srgb, var(--badge, var(--accent-base, #0067c0)) 8%, transparent);
}

.mirror-row-icon-img {
  width: 26px;
  height: 26px;
  display: block;
  object-fit: contain;
  border-radius: 5px;
}

.mirror-row-icon-fallback {
  color: var(--text-primary);
  font-size: 16px;
  font-weight: 600;
  line-height: 1;
}

.mirror-row-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mirror-row-name {
  font-size: 15px;
  font-weight: 600;
  line-height: 21px;
}

.mirror-row-desc {
  font-size: 13px;
  line-height: 19px;
  color: var(--text-secondary);
}

.mirror-row-host {
  font-size: 12px;
  line-height: 18px;
  color: var(--text-tertiary, var(--text-secondary));
  white-space: nowrap;
}

.mirror-row-arrow {
  font-family: 'WinUIOnWebIcons';
  font-size: 13px;
  color: var(--text-tertiary, var(--text-secondary));
}

.mirror-note {
  margin: 18px 0 0;
  font-size: 12.5px;
  line-height: 18px;
  color: var(--text-secondary);
}

@media (max-width: 640px) {
  .mirror-row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    column-gap: 12px;
    padding: 10px 12px;
  }

  .mirror-row-host {
    display: none;
  }

  .mirror-row-icon {
    width: 36px;
    height: 36px;
  }

  .mirror-row-icon-img {
    width: 24px;
    height: 24px;
  }

  .mirror-row-icon-fallback {
    font-size: 15px;
  }
}
</style>
