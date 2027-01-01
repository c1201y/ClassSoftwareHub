<template>
  <WinScrollViewer
    class="gallery-page-scroll"
    VerticalScrollBarVisibility="Auto"
    VerticalScrollMode="Auto">
    <div class="gallery-page-content download-detail-page">
      <template v-if="app">
        <div class="detail-heading">
          <div class="detail-app-icon" :class="{ 'is-loaded': isIconLoaded(app) }">
            <span class="detail-app-icon-fallback" aria-hidden="true">{{ appName(app, locale).slice(0, 1) }}</span>
            <img
              v-if="appIconUrlSafe(app)"
              :src="appIconUrlSafe(app)"
              :alt="appName(app, locale)"
              decoding="async"
              referrerpolicy="no-referrer"
              @load="markIconLoaded(app.id, appIconUrlSafe(app))"
              @error="markIconBroken(app.id, appIconUrlSafe(app))" />
          </div>
          <div class="detail-heading-text">
            <h1 class="detail-title">{{ appName(app, locale) }}</h1>
            <p class="detail-tagline">{{ appTagline(app, locale) }}</p>
            <span class="detail-category-badge">{{ categoryName(app.category, locale) }}</span>
          </div>
          <!-- 分享：网页版相对桌面版最有价值的一处 —— 发出去是一条能直接
               打开这个软件页的链接，而不是笼统的站名。桌面版做不到。 -->
          <div class="detail-heading-actions">
            <WinToggleButton
              class="detail-favorite-btn"
              :IsChecked="favorited"
              :title="t(favorited ? 'favorites.remove-named' : 'favorites.add-named', { name: appName(app, locale) })"
              :aria-label="t(favorited ? 'favorites.remove-named' : 'favorites.add-named', { name: appName(app, locale) })"
              @Click="onToggleFavorite">
              <span class="detail-favorite-icon" aria-hidden="true">{{ favorited ? '\uE735' : '\uE734' }}</span>
              <span class="detail-favorite-label">{{ favorited ? t('favorites.added') : t('favorites.action-add') }}</span>
            </WinToggleButton>
            <WinButton
              class="detail-share-btn"
              :Content="t('share.button')"
              @Click="shareOpen = !shareOpen" />
          </div>
        </div>

        <!-- 兼容性提示：用浏览器能识别的系统信息判断「这台电脑能不能装」。
             拿不准时明确说「无法确定」，不编答案 —— 浏览器读不到真实硬件。
             底色/图标/描边全部交给 WinInfoBar 的 Severity，不再自己写死绿红。 -->
        <WinInfoBar
          v-if="compat"
          class="detail-compat"
          :IsOpen="true"
          :Severity="compatSeverity"
          :IsClosable="false"
          :Title="t(compat.reasonKey, compat.reasonParams)"
          :Message="compatSupported">
          <!-- @vue-expect-error 上游 WinInfoBar 未导出插槽类型，运行时正常 -->
          <template #ActionButton>
            <span class="detail-compat-device">{{ deviceLabel }}</span>
          </template>
        </WinInfoBar>

        <!-- 分享：文案 + 链接 + 二维码 -->
        <div v-if="shareOpen" class="detail-share-panel">
          <div class="detail-share-main">
            <div class="detail-share-block">
              <span class="detail-share-label">{{ t('share.text-label') }}</span>
              <WinTextBox
                ref="shareBox"
                class="detail-share-text"
                AcceptsReturn
                IsReadOnly
                MinHeight="88"
                :IsSpellCheckEnabled="false"
                :Text="shareText"
                @GotFocus="selectAll" />
              <div class="detail-share-actions">
                <WinButton
                  Style="AccentButtonStyle"
                  :Content="shareCopied === 'text' ? t('share.copied') : t('share.copy-text')"
                  @Click="copyShare('text')" />
                <WinButton
                  :Content="shareCopied === 'link' ? t('share.copied') : t('share.copy-link')"
                  @Click="copyShare('link')" />
                <WinButton
                  :Content="t('share.open')"
                  @Click="openSharePage" />
              </div>
            </div>
            <div class="detail-share-qr">
              <span class="detail-share-label">{{ t('share.qr-label') }}</span>
              <!-- SVG 来自 qrcode-generator，内容是我们自己拼的纯文本，
                   不含用户输入之外的 HTML，v-html 在此可控。 -->
              <div class="detail-share-qr-img" v-html="shareQr"></div>
              <span class="detail-share-qr-tip">{{ t('share.qr-tip') }}</span>
            </div>
          </div>
        </div>

        <h2 class="detail-section-title">{{ t('detail.intro') }}</h2>
        <p class="detail-description">{{ appDescription(app, locale) }}</p>

        <section v-if="previewUrls.length" class="detail-previews" :aria-label="t('detail.previews')">
          <div class="detail-preview-heading">
            <h2 class="detail-section-title">{{ t('detail.previews') }}</h2>
            <span class="detail-preview-count" aria-live="polite">
              {{ t('detail.preview-count', { current: previewIndex + 1, total: previewUrls.length }) }}
            </span>
          </div>
          <div ref="previewViewport" class="detail-preview-viewport" tabindex="0" @keydown="onPreviewKeydown">
            <div class="detail-preview-track" :style="previewTrackStyle">
              <figure
                v-for="(url, index) in previewUrls"
                :key="url"
                class="detail-preview-slide"
                :aria-hidden="index < previewIndex || index >= previewIndex + previewVisible">
                <img
                  v-if="!brokenPreviews.has(url)"
                  :src="url"
                  :alt="t('detail.preview-alt', { name: appName(app, locale), current: index + 1, total: previewUrls.length })"
                  loading="lazy"
                  decoding="async"
                  referrerpolicy="no-referrer"
                  @error="brokenPreviews.add(url)" />
                <div v-else class="detail-preview-fallback" aria-hidden="true">
                  <span>{{ appName(app, locale).slice(0, 1) }}</span>
                </div>
              </figure>
            </div>
          </div>
          <div v-if="previewUrls.length > previewVisible" class="detail-preview-controls">
            <button
              type="button"
              class="detail-preview-arrow"
              :disabled="previewIndex === 0"
              :aria-label="t('detail.preview-prev')"
              @click="movePreview(-1)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" /></svg>
            </button>
            <div class="detail-preview-dots" aria-hidden="true">
              <span
                v-for="index in previewMaxIndex + 1"
                :key="index"
                class="detail-preview-dot"
                :class="{ active: index - 1 === previewIndex }" />
            </div>
            <button
              type="button"
              class="detail-preview-arrow"
              :disabled="previewIndex >= previewMaxIndex"
              :aria-label="t('detail.preview-next')"
              @click="movePreview(1)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7" /></svg>
            </button>
          </div>
        </section>

        <h2 class="detail-section-title">{{ t('detail.info') }}</h2>
        <div class="detail-info-list">
          <div class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.version') }}</span>
            <span class="detail-info-value">{{ appVersion(app, locale) || t('detail.pending') }}</span>
          </div>
          <div class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.size') }}</span>
            <span class="detail-info-value">{{ appSize(app, locale) || t('detail.pending') }}</span>
          </div>
          <div class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.system') }}</span>
            <span class="detail-info-value">{{ appSystem(app, locale) || t('detail.pending') }}</span>
          </div>
          <div v-if="app.website" class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.website') }}</span>
            <WinHyperlinkButton
              class="detail-info-link"
              :Content="app.website"
              :NavigateUri="app.website"
              TargetName="_blank" />
          </div>
          <div v-if="app.github" class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.github') }}</span>
            <WinHyperlinkButton
              class="detail-info-link detail-github-embed"
              :title="githubEmbedTitle"
              @Click="openGithubEmbed">{{ app.github }}<span class="detail-github-hint"> · {{ t('embed.accelerator-hint') }}</span></WinHyperlinkButton>
          </div>
          <!-- 开发者与开源协议：都是选填字段，投稿时由提交者自己填（见 SubmitPage.vue）。
               没有就不显示这一行 —— 大多数商业软件查不到作者，硬写「未知」反而像漏填。 -->
          <div v-if="app.author" class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.author') }}</span>
            <span class="detail-info-value">{{ appAuthor(app, locale) }}</span>
          </div>
          <div v-if="app.license" class="detail-info-row">
            <span class="detail-info-label">{{ t('detail.license') }}</span>
            <span class="detail-info-value">{{ appLicense(app, locale) }}</span>
          </div>
        </div>

        <!-- 更新提示：直链易失效的软件引导至官网/商店 -->
        <WinInfoBar
          v-if="appNotice(app, locale)"
          class="detail-notice"
          :IsOpen="true"
          :IsClosable="false"
          Severity="Informational"
          :Title="t('detail.notice-title')"
          :Message="appNotice(app, locale)" />

        <h2 class="detail-section-title">{{ t('detail.downloads') }}</h2>

        <!-- 商店入口：store 字段或 Microsoft Store 条目自动生成 -->
        <div v-if="storeLink" class="detail-store-card">
          <div class="detail-store-text">
            <div class="detail-store-title">{{ t('detail.store-title') }}</div>
            <div class="detail-store-desc">{{ t('detail.store-desc') }}</div>
          </div>
          <WinButton
            class="detail-store-button"
            :Content="t('detail.store-button')"
            Style="AccentButtonStyle"
            @click="openStore" />
        </div>

        <!-- 文件存在本站 OSS 的软件：这些文件由投稿者自己上传，不是官方渠道。
             写清来源是给下载的人看的 —— 出问题时他能判断该找谁，而不是回头找下载站。 -->
        <WinInfoBar
          v-if="hasOssDownload"
          class="detail-notice"
          :IsOpen="true"
          :IsClosable="false"
          Severity="Warning"
          :Title="t('detail.oss-title')"
          :Message="t('detail.oss-notice')" />

        <!-- 取票失败原因（额度耗尽/入口不可达） -->
        <div v-if="downloadError" class="detail-download-error">{{ downloadError }}</div>
        <!-- 直连（OSS 短时地址）每次下载均需重新换取：此处主动说明，
             避免用户下载中途失败时误认为站点故障。 -->
        <div v-if="downloadNotice" class="detail-download-notice">{{ downloadNotice }}</div>

        <div v-if="otherDownloads.length" class="detail-download-list">
          <div
            v-for="(download, index) in otherDownloads"
            :key="downloadPlatformName(download, locale) + '-' + index"
            class="detail-download-item">
            <div class="detail-download-row">
              <div class="detail-download-info">
                <div class="detail-download-platform">{{ downloadPlatformName(download, locale) }}</div>
                <div v-if="downloadNote(download, locale)" class="detail-download-note">{{ downloadNote(download, locale) }}</div>
                <div v-if="downloadSize(download, locale)" class="detail-download-size">{{ downloadSize(download, locale) }}</div>
                <!-- 非直链：网盘/官网需跳转，向用户明示目的地 -->
                <div v-if="downloadHint(download)" class="detail-download-kind">{{ downloadHint(download) }}</div>
                <!-- 校验值：仅存在 hash 时显示，点按复制完整值 -->
                <button
                  v-if="download.hash"
                  class="detail-download-hash"
                  type="button"
                  :title="hashAlgorithm(download.hash) + ' ' + download.hash"
                  @click="copyHash(download.hash)">
                  <span class="detail-download-hash-alg">{{ hashAlgorithm(download.hash) }}</span>
                  <span class="detail-download-hash-value">{{ shortHash(download.hash) }}</span>
                  <span class="detail-download-hash-action">{{ copiedHash === download.hash ? t('detail.hash-copied') : t('detail.hash-copy') }}</span>
                </button>
              </div>
              <div class="detail-download-actions">
                <WinButton
                  class="detail-download-button"
                  :Content="downloadButtonText(download)"
                  Style="AccentButtonStyle"
                  @click="openDownload(download)" />

                <WinButton
                  v-if="isMirrorableUrl(download.url)"
                  class="detail-mirror-button"
                  Style="AccentButtonStyle"
                  :disabled="accelerateBusy"
                  @click="accelerateDownload(download)">
                  <span class="detail-mirror-button-icon" aria-hidden="true">&#xE945;</span>
                  <span>{{ t('detail.mirror-button') }}</span>
                </WinButton>
              </div>
            </div>

            <!-- 加速后的兜底提示：该通道不可用（拦截 / 限速 / 节点失效）时
                 用户可自行更换 —— 无需联系维护者。点击展开镜像列表。 -->
            <p v-if="mirrorHintUrl === download.url" class="detail-mirror-hint">
              <button
                type="button"
                class="detail-mirror-hint-link"
                :aria-expanded="mirrorOpenUrl === download.url"
                @click="toggleMirror(download.url)">
                {{ t('detail.mirror-hint') }}
              </button>
            </p>

            <!-- 换个镜像：列出除刚才使用那条以外的通道（自建节点排第一时即原四个公益镜像），
                 点击哪条即走哪条，同样不跳转 -->
            <div v-if="mirrorOpenUrl === download.url" class="detail-mirror-panel">
              <p class="detail-mirror-desc">{{ t('detail.mirror-desc') }}</p>
              <div class="detail-mirror-channels">
                <a
                  v-for="channel in alternativeChannels"
                  :key="channel.id"
                  class="detail-mirror-channel"
                  :href="mirrorHref(download, channel)"
                  rel="noopener noreferrer"
                  @click.prevent="onMirrorClick(download, channel)">
                  <span class="detail-mirror-channel-name">{{ channel.name }}</span>
                </a>
              </div>
              <p class="detail-mirror-note">{{ t('detail.mirror-note') }}</p>
            </div>
          </div>
        </div>
        <p v-else-if="storeLink" class="detail-store-only-hint">{{ t('detail.store-only') }}</p>

        <!-- 软件仅有商店一个入口时：本机未安装商店会形成循环提示（商店引导安装商店），
             故补充「如何恢复商店」的说明 —— wsreset -i 是 Windows 内置的静默重装开关 -->
        <p v-if="storeLink && !otherDownloads.length" class="detail-store-nostore">{{ t('detail.store-nostore') }}</p>

        <CommentSection
          :thread="`/#/download/${app.id}`"
          :title="appName(app, locale)" />

        <GithubEmbedModal
          v-model:open="githubEmbedOpen"
          :github-url="app.github || ''"
          :app-name="app.name" />
      </template>

      <p v-else class="detail-not-found">{{ t('detail.not-found') }}</p>
    </div>
  </WinScrollViewer>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinHyperlinkButton from '../../components/WinHyperlinkButton.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import WinButton from '../../components/WinButton.vue';
import WinToggleButton from '../../components/WinToggleButton.vue';
import WinTextBox from '../../components/WinTextBox.vue';
import GithubEmbedModal from '../../components/GithubEmbedModal.vue';
import CommentSection from '../CommentSection.vue';
import { useI18n } from '../../components/i18n/index';
import { toTraditional } from '../zhTw';
import {
  findAppById,
  categoryName,
  appName,
  appTagline,
  appDescription,
  appSystem,
  appVersion,
  appSize,
  appAuthor,
  appLicense,
  appNotice,
  downloadPlatformName,
  downloadNote,
  downloadSize
} from '../data';
import type { DownloadItem } from '../data';
import { appIconUrlSafe, isIconLoaded, markIconBroken, markIconLoaded } from '../appIcons';
import { checkCompat, detectDevice, platformNames, type CompatResult, type DeviceProfile } from '../compatibility';
import { isSafeNavigateUrl, kindOf, triggerDownload } from '../downloadLink';
import { OssDownloadError, ossKeyOf, resolveDownloadDetail } from '../ossDownload';
import {
  fetchSelfSignedUrl,
  isMirrorableUrl,
  mirrorUrl,
  orderedChannels,
  preferredChannelId,
  rememberChannel,
  usableChannels
} from '../githubMirror';
import type { MirrorChannel } from '../githubMirror';
import { noteAcceleratedDownload } from '../downloadFeedback';
import '../styles/download-detail-page.css';
import { buildShareText, buildShareUrl, buildQrSvg, isShareableUrl } from '../share';
import { isFavorite, markFavoriteSeen, toggleFavorite } from '../favorites';

const { t, locale } = useI18n();

const githubEmbedTitle = computed(() => {
  if (locale === 'en-US') return 'Open this GitHub page inside the site';
  const zh = '在本站内嵌打开该 GitHub 页面';
  return locale === 'zh-TW' ? toTraditional(zh) : zh;
});
const route = useRoute();
const githubEmbedOpen = ref(false);

function openGithubEmbed() {
  const url = String(app.value?.github || '');
  if (!/^https:\/\/(?:www\.)?github\.com\/[^/]+\/[^/]+/i.test(url)) {
    if (isSafeNavigateUrl(url)) window.open(url, '_blank', 'noopener');
    return;
  }
  githubEmbedOpen.value = true;
}

/** 网址 #/download/<id> 里的 id 对应的软件 */
const app = computed(() => findAppById(String(route.params.id ?? '')));

/** 收藏夹状态：这个软件是否已收藏；进入详情页视为已看过新版本 */
const favorited = computed(() => (app.value ? isFavorite(app.value.id) : false));
const onToggleFavorite = () => {
  if (app.value) toggleFavorite(app.value);
};
watch(
  () => app.value?.id,
  (id) => {
    if (id) markFavoriteSeen(id);
  },
  { immediate: true }
);

const previewUrls = computed(() =>
  Array.isArray(app.value?.previews)
    ? Array.from(new Set(app.value.previews.filter((url): url is string =>
      typeof url === 'string' && /^https?:\/\//i.test(url)
    ))).slice(0, 5)
    : []
);
const previewViewport = ref<HTMLElement | null>(null);
const previewWidth = ref(0);
const previewIndex = ref(0);
const brokenPreviews = ref(new Set<string>());
const previewGap = 12;
const previewVisible = computed(() => previewWidth.value >= 960 ? 3 : previewWidth.value >= 640 ? 2 : 1);
const previewMaxIndex = computed(() => Math.max(0, previewUrls.value.length - previewVisible.value));
const previewTrackStyle = computed(() => {
  const slideWidth = (previewWidth.value - previewGap * (previewVisible.value - 1)) / previewVisible.value;
  return {
    '--preview-visible': previewVisible.value,
    '--preview-gap': `${previewGap}px`,
    transform: `translate3d(${-previewIndex.value * (slideWidth + previewGap)}px, 0, 0)`
  };
});
let previewObserver: ResizeObserver | null = null;

function measurePreviews() {
  previewWidth.value = previewViewport.value?.clientWidth || 0;
  previewIndex.value = Math.min(previewIndex.value, previewMaxIndex.value);
}

function movePreview(direction: number) {
  previewIndex.value = Math.max(0, Math.min(previewMaxIndex.value, previewIndex.value + direction));
}

function onPreviewKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    movePreview(event.key === 'ArrowLeft' ? -1 : 1);
  }
}

onMounted(() => {
  measurePreviews();
  if (typeof ResizeObserver !== 'undefined' && previewViewport.value) {
    previewObserver = new ResizeObserver(measurePreviews);
    previewObserver.observe(previewViewport.value);
  }
});

watch(() => route.params.id, async () => {
  previewIndex.value = 0;
  brokenPreviews.value.clear();
  await nextTick();
  measurePreviews();
});

watch(previewMaxIndex, (maximum) => {
  previewIndex.value = Math.min(previewIndex.value, maximum);
});

onBeforeUnmount(() => previewObserver?.disconnect());

/** 商店入口：优先用 store 字段；没有就把 downloads 里指向商店的那条自动提上来 */
const storeLink = computed(() => {
  const value = app.value;
  if (!value) return '';
  if (value.store) return value.store;
  const matched = (value.downloads || []).find((item) => kindOf(item) === 'store');
  return matched ? matched.url || '' : '';
});

/** 除商店外的普通下载项 */
const otherDownloads = computed(() =>
  ((app.value?.downloads) || []).filter((item) => kindOf(item) !== 'store')
);
const hasOssDownload = computed(() =>
  (app.value?.downloads || []).some((item) => /^oss:\/\//i.test(String(item.url || '')))
);

const downloadPreparing = ref('');
const downloadError = ref('');
/** 直连通道的额外说明（有效期短，中断了要重新点）—— 与错误提示分开显示 */
const downloadNotice = ref('');

const downloadErrorText = (error: unknown) => {
  if (error instanceof OssDownloadError && error.code === 'quota') return t('detail.download-quota');
  return t('detail.download-failed');
};

const openDownload = async (download: DownloadItem) => {
  const url = download.url;
  if (!url) return;
  if (kindOf(download) !== 'file') {
    // 白名单兜底：数据里混进 javascript: 这类串时不开新窗口（kindOf 已把它归为 page）
    if (isSafeNavigateUrl(url)) window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  downloadError.value = '';
  downloadNotice.value = '';
  if (!ossKeyOf(url)) {
    triggerDownload(url);
    return;
  }
  downloadPreparing.value = url;
  try {
    const detail = await resolveDownloadDetail(url);
    triggerDownload(detail.url);
    if (detail.mode === 'direct') downloadNotice.value = t('detail.download-expired');
  } catch (error) {
    downloadError.value = downloadErrorText(error);
  } finally {
    downloadPreparing.value = '';
  }
};

/** 主按钮文案：可直下时显示「下载」，需跳转时说明去向 */
const downloadButtonText = (download: DownloadItem) => {
  if (downloadPreparing.value && downloadPreparing.value === download.url) {
    return t('detail.download-preparing');
  }
  const kind = kindOf(download);
  if (kind === 'netdisk') return t('detail.open-netdisk');
  if (kind === 'page') return t('detail.open-page');
  return t('detail.download');
};

/** 跳转项的说明；文件直链返回空串（不显示这一行） */
const downloadHint = (download: DownloadItem) => {
  const kind = kindOf(download);
  if (kind === 'netdisk') return t('detail.hint-netdisk');
  if (kind === 'page') return t('detail.hint-page');
  return '';
};

/** 打开应用商店页面（新标签页） */
const openStore = () => {
  const target = storeLink.value;
  // 商店链接也过一遍白名单（ms-windows-store: 协议在名单里，不受影响）
  if (target && isSafeNavigateUrl(target)) {
    window.open(target, '_blank', 'noopener,noreferrer');
  }
};

/** 长度 → 算法名（32=MD5 / 40=SHA-1 / 56=SHA-224 / 64=SHA-256 / 96=SHA-384 / 128=SHA-512） */
const HASH_ALGORITHMS: Record<number, string> = {
  32: 'MD5',
  40: 'SHA-1',
  56: 'SHA-224',
  64: 'SHA-256',
  96: 'SHA-384',
  128: 'SHA-512'
};

const hashAlgorithm = (hash: string) => HASH_ALGORITHMS[hash.length] || t('detail.hash-checksum');

const shortHash = (hash: string) => (hash.length > 16 ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : hash);

/** 刚复制了哪一条（2 秒后按钮文字变回「复制」） */
const copiedHash = ref('');
let copiedHashTimer = 0;

const copyHash = async (hash: string) => {
  try {
    await navigator.clipboard.writeText(hash);
  } catch {
    return; // 剪贴板不可用时什么都不做：完整值在 title 里，用户还能手选
  }
  copiedHash.value = hash;
  window.clearTimeout(copiedHashTimer);
  copiedHashTimer = window.setTimeout(() => {
    copiedHash.value = '';
  }, 2000);
};

/** 点过加速下载的那条链接；空串表示还没点过 */
const mirrorHintUrl = ref('');
/** 当前展开着「换个镜像」面板的那条链接；空串表示都没展开 */
const mirrorOpenUrl = ref('');

watch(
  () => route.params.id,
  () => {
    mirrorHintUrl.value = '';
    mirrorOpenUrl.value = '';
    copiedHash.value = '';
  }
);

/** 上次用过的通道排到最前 —— 常用的话能少点一下 */
const preferredId = ref(preferredChannelId());
const channels = computed(() => orderedChannels(preferredId.value));
const accelerateChannel = computed<MirrorChannel | null>(() => {
  const usable = usableChannels();
  return usable.find((channel) => channel.self) || usable[0] || null;
});
const alternativeChannels = computed(() =>
  channels.value.filter((channel) => channel.id !== accelerateChannel.value?.id)
);

/** 拼出该下载项在某个通道下的链接（url 为可选字段，此处兜底空值） */
const mirrorHref = (download: DownloadItem, channel: MirrorChannel) =>
  download.url ? mirrorUrl(download.url, channel) : '';

const accelerateBusy = ref(false);
const accelerateDownload = async (download: DownloadItem) => {
  if (!download.url || accelerateBusy.value) return;
  const channel = accelerateChannel.value;
  if (!channel) return;
  accelerateBusy.value = true;
  try {
    let href = '';
    if (channel.self) {
      const signed = await fetchSelfSignedUrl(download.url);
      if (signed) {
        href = signed;
        noteAcceleratedDownload({ app: app.value ? appName(app.value, locale) : undefined, target: download.url });
      } else {
        const fallback = usableChannels().find((item) => !item.self);
        if (fallback) href = mirrorUrl(download.url, fallback);
      }
    } else {
      href = mirrorUrl(download.url, channel);
    }
    if (!href) return;
    triggerDownload(href);
    preferredId.value = channel.id;
    rememberChannel(channel.id);
    mirrorHintUrl.value = download.url;
    mirrorOpenUrl.value = '';
  } finally {
    accelerateBusy.value = false;
  }
};

const toggleMirror = (url?: string) => {
  if (!url) return;
  mirrorOpenUrl.value = mirrorOpenUrl.value === url ? '' : url;
};

/** 更换镜像：同样在本页触发下载，不跳转；点击后收起面板作为操作反馈 */
const onMirrorClick = (download: DownloadItem, channel: MirrorChannel) => {
  const href = mirrorHref(download, channel);
  if (href) triggerDownload(href);
  preferredId.value = channel.id;
  rememberChannel(channel.id);
  mirrorOpenUrl.value = '';
};


const device: DeviceProfile = detectDevice();

const deviceLabel = computed(() => {
  if (!device.label) return '';
  return device.arch && device.family === 'windows'
    ? `${device.label} · ${device.arch === 'arm64' ? 'ARM64' : 'x64'}`
    : device.label;
});

const compat = computed<CompatResult | null>(() => {
  const value = app.value;
  if (!value) return null;
  return checkCompat(value.platforms, device);
});

const supportedNames = computed(() => platformNames(app.value?.platforms));

/** 三档结论直接映射到 InfoBar 的 Severity，底色与图标由组件按主题给 */
const compatSeverity = computed(() => {
  switch (compat.value?.verdict) {
    case 'ok': return 'Success';
    case 'no': return 'Error';
    default: return 'Informational';
  }
});

/** 不能装 / 拿不准时补一行「支持哪些系统」，能装就不多说 */
const compatSupported = computed(() => {
  if (compat.value?.verdict === 'ok' || supportedNames.value.length === 0) return '';
  return t('compat.supported', { list: supportedNames.value.join(' / ') });
});

/* ── 分享（逻辑在 src/gallery/share.ts，这里只管交互状态）────────── */

const shareOpen = ref(false);
/** 刚复制了哪一块（'text' | 'link' | ''），2 秒后复位 */
const shareCopied = ref('');

const shareTarget = computed(() => {
  const value = app.value;
  if (!value) return null;
  return {
    id: value.id,
    name: appName(value, locale),
    tagline: appTagline(value, locale),
    version: appVersion(value, locale),
    size: appSize(value, locale),
    system: appSystem(value, locale)
  };
});

const shareText = computed(() => (shareTarget.value ? buildShareText(shareTarget.value, locale) : ''));
const shareUrl = computed(() => (app.value ? buildShareUrl(app.value.id) : ''));
const shareQr = computed(() => (shareUrl.value ? buildQrSvg(shareUrl.value) : ''));

const copyShare = async (kind: 'text' | 'link') => {
  const value = kind === 'text' ? shareText.value : shareUrl.value;
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    shareCopied.value = kind;
    window.setTimeout(() => {
      if (shareCopied.value === kind) shareCopied.value = '';
    }, 2000);
  } catch {
    // 剪贴板不可用（http / 权限被拒）：textarea 只读但可选中，
  }
};

/** 在新标签页打开分享地址（预览别人点开后的效果） */
const openSharePage = () => {
  if (shareUrl.value && isShareableUrl(shareUrl.value)) {
    window.open(shareUrl.value, '_blank', 'noopener,noreferrer');
  }
};

/** 点一下 textarea 全选，方便 Ctrl+C */
const shareBox = ref<InstanceType<typeof WinTextBox> | null>(null);
const selectAll = () => {
  shareBox.value?.SelectAll();
};

watch(
  () => route.params.id,
  () => {
    shareOpen.value = false;
    shareCopied.value = '';
  }
);
</script>
