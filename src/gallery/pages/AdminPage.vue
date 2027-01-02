<template>
  <WinGrid class="admin-root" RowDefinitions="Auto,*">
    <!-- WinTextBlock 是多根组件，父级 scoped 样式够不到它的根节点，定位类必须包在 div 上 -->
    <div class="admin-page-header">
      <WinTextBlock AutomationProperties.HeadingLevel="Level1" FontSize="28" FontWeight="600"
        LineHeight="36" :Text="t('nav.admin')" />
    </div>
    <WinScrollViewer class="admin-scroll" VerticalScrollBarVisibility="Auto" VerticalScrollMode="Auto">
      <div class="gallery-item-page admin-body">
        <div class="gallery-page-content admin-content">
          <section class="admin-hero">
            <div class="admin-eyebrow">{{ t('admin.eyebrow') }}</div>
            <h2>{{ t('admin.title') }}</h2>
            <p>{{ t('admin.intro') }}</p>
          </section>

          <section class="admin-card">
            <h3>{{ t('admin.account') }}</h3>
            <p v-if="checking" role="status">{{ t('admin.checking') }}</p>
            <template v-else-if="login">
              <p>{{ t('admin.signed-in', { login }) }}</p>
              <WinButton :Content="t('admin.logout')" :IsEnabled="!busy" @Click="signOut" />
            </template>
            <template v-else>
              <p>{{ t(apiAvailable ? 'admin.sign-in-note' : 'admin.manual-note') }}</p>
              <WinButton v-if="apiAvailable" Style="AccentButtonStyle" :Content="t('admin.sign-in')" @Click="signIn" />
            </template>
          </section>

          <section class="admin-card admin-picker-card" :aria-busy="loading">
            <h3>{{ t('admin.select-title') }}</h3>
            <div class="admin-picker">
              <label class="admin-picker-label" for="admin-app-picker">{{ t('admin.app') }}</label>
              <WinButton id="admin-app-picker" class="admin-picker-trigger" Style="SubtleButtonStyle" :IsEnabled="!busy"
                :Content="selectedAppLabel" @Click="pickerOpen = !pickerOpen" />
              <div v-if="pickerOpen" class="admin-picker-panel">
                <input type="search" class="admin-picker-search" :placeholder="t('admin.search-app')"
                  :value="appQuery" @input="onAppQuery" autocomplete="off" />
                <div class="admin-picker-list" role="listbox">
                  <button type="button" v-for="app in filteredApps" :key="app.id"
                    class="admin-picker-option" :class="{ 'is-selected': app.id === id }"
                    @click="chooseAppId(app.id)">
                    <span class="admin-picker-name">{{ app.label }}</span>
                    <span class="admin-picker-id">{{ app.id }}</span>
                  </button>
                  <p v-if="!filteredApps.length" class="admin-picker-empty">{{ t('admin.no-match') }}</p>
                </div>
              </div>
            </div>
            <p v-if="loading" role="status">{{ t('admin.loading') }}</p>
            <a v-if="id" :href="githubAppEditor(id)" target="_blank" rel="noopener noreferrer">{{ t('admin.manual') }} ↗</a>
            <p v-if="id && !login && !checking">{{ t('admin.manual-steps') }}</p>
            <WinButton v-if="login && id && !loading && !file" :Content="t('admin.retry')" :IsEnabled="!busy" @Click="loadFile" />
          </section>

          <template v-if="file">
            <section class="submit-section">
              <WinTextBlock class="submit-section-title is-in-card" FontSize="20" FontWeight="600"
                Margin="0,0,0,14" :Text="t('admin.edit-title')" />
              <div class="submit-fields">
                <WinTextBox :Header="t('submit.id')" :Description="t('submit.id-desc')" IsReadOnly v-model:Text="form.id" />
                <WinTextBox :Header="t('submit.name')" :PlaceholderText="t('submit.name-placeholder')" v-model:Text="form.name">
                  <template #header>{{ t('submit.name') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
                </WinTextBox>
                <div class="submit-field-row">
                  <div class="submit-icon-field">
                    <WinTextBox :Header="t('submit.icon')" :PlaceholderText="t('submit.icon-placeholder')" v-model:Text="form.icon" />
                    <div class="submit-upload-row">
                      <WinButton :Content="iconUploading ? uploadingText(iconUploadPct) : t('submit.icon-upload')"
                        :IsEnabled="ossReady && !iconUploading && !busy" @Click="pickIcon" />
                      <span v-if="uploadError" class="submit-upload-error">{{ uploadError }}</span>
                      <span v-else-if="iconUploadWarn" class="submit-upload-warn">{{ iconUploadWarn }}</span>
                    </div>
                    <div v-if="iconUploadTtl" class="submit-upload-hint">{{ iconUploadTtl }}</div>
                    <WinTextBlock class="submit-upload-note" FontSize="12"
                      Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
                      TextWrapping="Wrap" :Text="t('submit.icon-upload-note')" />
                  </div>
                  <WinComboBox :Header="t('submit.category')" RequiredMark
                    :PlaceholderText="t('submit.category-placeholder')" :ItemsSource="categories"
                    DisplayMemberPath="name" v-model:SelectedIndex="categoryIndex" />
                </div>
                <WinTextBox :Header="t('submit.tagline')" :PlaceholderText="t('submit.tagline-placeholder')" v-model:Text="form.tagline">
                  <template #header>{{ t('submit.tagline') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
                </WinTextBox>
                <WinTextBox :Header="t('submit.description')" :PlaceholderText="t('submit.description-placeholder')"
                  AcceptsReturn MinHeight="120" v-model:Text="form.description">
                  <template #header>{{ t('submit.description') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
                </WinTextBox>
              </div>
            </section>

            <section class="submit-section">
              <WinTextBlock class="submit-section-title is-in-card" FontSize="20" FontWeight="600"
                Margin="0,0,0,14" :Text="t('submit.section-extra')" />
              <div class="submit-fields">
                <div class="submit-field-row">
                  <WinTextBox :Header="t('submit.version')" :PlaceholderText="t('submit.version-placeholder')" v-model:Text="form.version" />
                  <WinTextBox :Header="t('submit.size')" :PlaceholderText="t('submit.size-placeholder')" v-model:Text="form.size" />
                </div>
                <div class="admin-platform-field">
                  <div class="submit-platform-label">{{ t('submit.system') }}</div>
                  <div class="admin-platform-list" role="group" :aria-label="t('submit.system')">
                    <WinCheckBox v-for="platform in platforms" :key="platform.key"
                      :Content="platformName(platform, locale)"
                      :IsChecked="form.platforms.includes(platform.key)"
                      @update:IsChecked="togglePlatform(platform.key, $event)" />
                  </div>
                  <p class="submit-platform-desc">{{ t('submit.system-desc') }}</p>
                </div>
                <WinTextBox :Header="t('submit.system')" :PlaceholderText="t('submit.system-placeholder')" v-model:Text="form.system" />
                <div class="submit-field-row">
                  <WinTextBox :Header="t('submit.website')" :PlaceholderText="t('submit.website-placeholder')" v-model:Text="form.website" />
                  <WinTextBox :Header="t('submit.github')" :PlaceholderText="t('submit.github-placeholder')" v-model:Text="form.github" />
                </div>
                <div class="submit-field-row">
                  <WinTextBox :Header="t('submit.author')" :PlaceholderText="t('submit.author-placeholder')" v-model:Text="form.author" />
                  <WinTextBox :Header="t('submit.license')" :PlaceholderText="t('submit.license-placeholder')" v-model:Text="form.license" />
                </div>
                <WinTextBox :Header="t('submit.notice')" :PlaceholderText="t('submit.notice-placeholder')" v-model:Text="form.notice" />
                <div class="submit-field-row">
                  <WinTextBox :Header="t('submit.store')" :PlaceholderText="t('submit.store-placeholder')" v-model:Text="form.store" />
                  <WinTextBox :Header="t('submit.sort')" :PlaceholderText="t('submit.sort-placeholder')"
                    InputScope="Number" v-model:Text="sortText" />
                </div>
              </div>
            </section>

            <input type="file" ref="iconInput" accept="image/*" @change="onIconPicked" style="display:none" />
            <input type="file" ref="previewInput"
              accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.png,.jpg,.jpeg,.webp,.gif,.bmp"
              multiple @change="onPreviewsPicked" style="display:none" />
            <input type="file" ref="dlFileInput" @change="onDownloadFilePicked" style="display:none" />

            <section class="submit-section submit-previews">
              <WinTextBlock class="submit-section-title is-in-card" FontSize="20" FontWeight="600"
                Margin="0,0,0,10" :Text="t('submit.preview-title')" />
              <WinTextBlock class="submit-preview-desc" FontSize="13"
                Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))" TextWrapping="Wrap"
                :Text="t('submit.preview-desc', { count: MAX_PREVIEWS, limit: humanSize(PREVIEW_MAX_BYTES) })" />
              <div class="submit-preview-toolbar">
                <span class="submit-preview-count">{{ t('submit.preview-count', { current: form.previews.length, total: MAX_PREVIEWS }) }}</span>
                <WinButton :Content="previewUploading ? uploadingText(previewUploadPct) : t('submit.preview-upload')"
                  :IsEnabled="ossReady && !previewUploading && !busy && form.previews.length < MAX_PREVIEWS" @Click="pickPreviews" />
              </div>
              <div v-if="previewUploadError" class="submit-upload-error">{{ previewUploadError }}</div>
              <div v-if="previewUploadTtl" class="submit-upload-hint">{{ previewUploadTtl }}</div>
              <div v-if="form.previews.length || previewUploading" class="submit-preview-grid">
                <div v-for="(url, index) in form.previews" :key="url" class="submit-preview-card">
                  <div class="submit-preview-image">
                    <img v-if="!brokenPreviews.has(url)" :src="url"
                      :alt="t('submit.preview-image-alt', { index: index + 1 })" loading="lazy" decoding="async"
                      referrerpolicy="no-referrer" @error="brokenPreviews.add(url)" />
                    <span v-else class="submit-preview-broken">{{ t('submit.preview-load-failed') }}</span>
                    <span class="submit-preview-index">{{ index + 1 }}</span>
                  </div>
                  <div class="submit-preview-actions">
                    <WinButton Style="SubtleButtonStyle" :Content="t('submit.preview-move-up')"
                      :aria-label="t('submit.preview-move-up')" :IsEnabled="!previewUploading && index > 0" @Click="movePreview(index, -1)" />
                    <WinButton Style="SubtleButtonStyle" :Content="t('submit.preview-move-down')"
                      :aria-label="t('submit.preview-move-down')" :IsEnabled="!previewUploading && index < form.previews.length - 1" @Click="movePreview(index, 1)" />
                    <WinButton Style="SubtleButtonStyle" :Content="t('submit.download-remove')"
                      :aria-label="t('submit.preview-remove', { index: index + 1 })" :IsEnabled="!previewUploading" @Click="removePreview(index)" />
                  </div>
                </div>
                <div v-if="previewUploading" class="submit-preview-card is-uploading">
                  <div class="submit-preview-upload-icon" aria-hidden="true">↑</div>
                  <div class="submit-preview-upload-name" :title="previewUploadName">{{ previewUploadName }}</div>
                  <div class="submit-preview-progress" role="progressbar"
                    :aria-valuenow="previewUploadPct >= 0 ? previewUploadPct : undefined" aria-valuemin="0" aria-valuemax="100">
                    <span :style="{ width: `${Math.max(0, previewUploadPct)}%` }"></span>
                  </div>
                  <div class="submit-preview-upload-status">
                    {{ previewUploadPct >= 0 ? uploadingText(previewUploadPct) : t('submit.preview-preparing') }}
                  </div>
                </div>
              </div>
              <div v-else class="submit-preview-empty">{{ t('submit.preview-empty') }}</div>
              <div v-if="form.previews.length >= MAX_PREVIEWS" class="submit-upload-hint">{{ t('submit.preview-limit') }}</div>
            </section>

            <section class="submit-section">
              <WinTextBlock class="submit-section-title is-in-card" FontSize="20" FontWeight="600"
                Margin="0,0,0,10" :Text="t('submit.section-downloads')" />
              <div v-if="ossReady" class="submit-upload-hint">{{ t('submit.upload-limit-note', { limit: humanSize(UPLOAD_MAX_BYTES) }) }}</div>
              <div class="submit-download-list">
                <div v-for="(dl, i) in form.downloads" :key="i" class="submit-download-card">
                  <div class="submit-download-head">
                    <span class="submit-download-index">{{ t('submit.download-index', { index: i + 1 }) }}</span>
                    <WinButton Style="SubtleButtonStyle" :Content="t('submit.download-remove')"
                      :IsEnabled="form.downloads.length > 1 && !busy" @Click="removeDownload(i)" />
                  </div>
                  <div class="submit-fields">
                    <WinTextBox :Header="t('submit.download-platform')" :PlaceholderText="t('submit.download-platform-placeholder')" v-model:Text="dl.platform" />
                    <div class="submit-field-row">
                      <WinTextBox :Header="t('submit.download-size')" :PlaceholderText="t('submit.size-placeholder')" v-model:Text="dl.size" />
                      <WinTextBox :Header="t('submit.download-note')" :PlaceholderText="t('submit.download-note-placeholder')" v-model:Text="dl.note" />
                    </div>
                    <WinTextBox :Header="t('submit.download-url')" :PlaceholderText="t('submit.download-url-placeholder')"
                      :IsReadOnly="isManagedUrl(dl.url)" :Description="isManagedUrl(dl.url) ? t('submit.download-url-locked') : ''" v-model:Text="dl.url">
                      <template #header>{{ t('submit.download-url') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
                    </WinTextBox>
                    <WinComboBox :Header="t('submit.download-kind')" :PlaceholderText="t('submit.download-kind-auto')"
                      :ItemsSource="downloadKindItems" DisplayMemberPath="label" v-model:SelectedIndex="dl.kindIndex" />
                    <div class="submit-upload-row" v-if="ossReady">
                      <WinButton :Content="dlUploading[i] ? uploadingText(dlUploadPct[i] ?? -1) : t('submit.download-upload')"
                        :IsEnabled="!dlUploading[i] && !busy" @Click="pickDownloadFile(i)" />
                      <span v-if="dlUploadError[i]" class="submit-upload-error">{{ dlUploadError[i] }}</span>
                      <span v-else-if="dlUploadWarn[i]" class="submit-upload-warn">{{ dlUploadWarn[i] }}</span>
                    </div>
                    <div class="submit-upload-hint" v-else>{{ t('submit.upload-notconfigured') }}</div>
                    <div v-if="dlUploadTtl[i]" class="submit-upload-hint">{{ dlUploadTtl[i] }}</div>
                    <WinTextBox :Header="t('submit.download-hash')" :PlaceholderText="t('submit.download-hash-placeholder')"
                      :Description="t('submit.download-hash-desc')" v-model:Text="dl.hash" />
                  </div>
                </div>
                <WinButton :Content="'+ ' + t('submit.download-add')" :IsEnabled="form.downloads.length < MAX_DOWNLOADS && !busy" @Click="addDownload" />
                <div v-if="form.downloads.length >= MAX_DOWNLOADS" class="submit-upload-hint">{{ t('submit.download-limit') }}</div>
              </div>
            </section>

            <section class="submit-section" :aria-busy="busy">
              <WinTextBlock class="submit-section-title is-in-card" FontSize="20" FontWeight="600"
                Margin="0,0,0,10" :Text="t('admin.submit-title')" />
              <p class="admin-public-note">{{ t('admin.public-note') }}</p>
              <div class="submit-fields">
                <WinTextBox :Header="t('admin.reason')" :PlaceholderText="t('admin.reason-example')"
                  AcceptsReturn MinHeight="88" :MaxLength="500" v-model:Text="reason" />
              </div>
              <details v-if="dirty && changedFields.length">
                <summary>{{ t('admin.preview', { count: changedFields.length }) }}</summary>
                <ul>
                  <li v-for="field in changedFields" :key="field.name">
                    <strong>{{ field.name }}</strong>
                    <div class="admin-diff">
                      <div>{{ t('admin.before') }}<pre>{{ field.before }}</pre></div>
                      <div>{{ t('admin.after') }}<pre>{{ field.after }}</pre></div>
                    </div>
                  </li>
                </ul>
              </details>
              <div class="submit-actions">
                <WinButton :Content="t('admin.reset')" :IsEnabled="dirty && !busy" @Click="resetFile" />
                <WinButton :Content="t('admin.copy-json')" :IsEnabled="!busy" @Click="copyJson" />
                <WinButton v-if="login" Style="AccentButtonStyle" :Content="t(busy ? 'admin.submitting' : 'admin.submit')"
                  :IsEnabled="dirty && !busy" @Click="submit" />
              </div>
            </section>
          </template>

          <div v-if="notice || prUrl" ref="feedback" class="admin-feedback" tabindex="-1" aria-live="polite">
            <WinInfoBar :IsOpen="true" :IsClosable="false" :Severity="noticeError ? 'Error' : 'Success'"
              :Message="t(prUrl ? 'admin.success' : notice)" />
            <a v-if="prUrl" :href="prUrl" target="_blank" rel="noopener noreferrer">{{ t('admin.view-pr') }} ↗</a>
            <WinButton v-if="notice === 'admin.error-stale'" :Content="t('admin.reload')" :IsEnabled="!busy" @Click="reloadFile" />
          </div>
        </div>
      </div>
    </WinScrollViewer>
  </WinGrid>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import WinGrid from '../../components/WinGrid.vue';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import WinButton from '../../components/WinButton.vue';
import WinTextBox from '../../components/WinTextBox.vue';
import WinComboBox from '../../components/WinComboBox.vue';
import WinCheckBox from '../../components/WinCheckBox.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import { useI18n } from '../../components/i18n/index';
import { apps, appName, categories, platforms, platformName } from '../data';
import { copyText } from '../feedback';
import { adminLoginUrl, AdminApiError, createAdminPullRequest, getAdminSession, githubAppEditor, loadAdminFile, logoutAdmin } from '../adminApi';
import type { AdminFile } from '../adminApi';
import { ADMIN_DATA_LIMIT, isAdminAppId, validateAdminApp } from '../adminValidation.mjs';
import {
  uploadToOss,
  hasOssUpload,
  UPLOAD_MAX_BYTES,
  UPLOAD_WARN_BYTES,
  PREVIEW_MAX_BYTES,
  OssUploadError
} from '../ossUpload';
import type { UploadProgress } from '../ossUpload';
import { shrinkIcon, ICON_INPUT_MAX_BYTES } from '../iconResize';
import { downloadUrlProblem } from '../downloadUrlRule';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

const ICON_WARN_BYTES = 256 * 1024;
const MAX_DOWNLOADS = 5;
const MAX_PREVIEWS = 5;
const DOWNLOAD_KINDS = ['', 'file', 'page', 'netdisk', 'store'] as const;
const HASH_LENGTHS = [32, 40, 56, 64, 96, 128];
const PREVIEW_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp']);
const PREVIEW_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp']);

interface DownloadDraft {
  platform: string;
  note: string;
  size: string;
  url: string;
  hash: string;
  kindIndex: number;
}
const emptyDownload = (): DownloadDraft => ({ platform: '', note: '', size: '', url: '', hash: '', kindIndex: -1 });

const options = apps.filter((app) => isAdminAppId(app.id)).map((app) => ({ id: app.id, label: appName(app, locale) }))
  .sort((a, b) => a.label.localeCompare(b.label, locale));
const categoryKeys = new Set(categories.map(({ key }) => key));
const platformKeys = new Set(platforms.map(({ key }) => key));
const isOption = (value: unknown): value is string => options.some(({ id }) => id === value);
const draftKey = 'csh-admin-relogin-draft';
const selectionKey = 'csh-admin-selection';

const id = ref(isOption(route.query.app) ? route.query.app : '');
const pickerOpen = ref(false);
const appQuery = ref('');
const filteredApps = computed(() => {
  const q = appQuery.value.trim().toLowerCase();
  if (!q) return options;
  return options.filter((app) => app.id.toLowerCase().includes(q) || app.label.toLowerCase().includes(q));
});
const selectedAppLabel = computed(() => {
  const app = options.find((item) => item.id === id.value);
  return app ? `${app.label}（${app.id}）` : t('admin.pick-app');
});

const login = ref('');
const checking = ref(!!adminLoginUrl);
const apiAvailable = ref(!!adminLoginUrl);
const loading = ref(false);
const busy = ref(false);
const file = ref<AdminFile | null>(null);
const reason = ref('');
const prUrl = ref('');
const notice = ref('');
const noticeError = ref(false);
const feedback = ref<HTMLElement>();
let loadSequence = 0;

const form = reactive({
  id: '',
  name: '',
  icon: '',
  category: '',
  tagline: '',
  description: '',
  version: '',
  size: '',
  system: '',
  platforms: [] as string[],
  website: '',
  github: '',
  author: '',
  license: '',
  notice: '',
  store: '',
  previews: [] as string[],
  downloads: [emptyDownload()] as DownloadDraft[]
});
const sortText = ref('');
const categoryIndex = ref(-1);
watch(categoryIndex, (index) => {
  form.category = index >= 0 && index < categories.length ? categories[index].key : '';
});

function togglePlatform(key: string, checked: boolean) {
  const keys = new Set(form.platforms);
  if (checked) keys.add(key);
  else keys.delete(key);
  form.platforms = platforms.filter((item) => keys.has(item.key)).map((item) => item.key);
}

function parse(value: string): Record<string, unknown> | null {
  try {
    const result = JSON.parse(value.replace(/^\uFEFF/, ''));
    return result && typeof result === 'object' && !Array.isArray(result) ? result : null;
  } catch { return null; }
}
const baseData = computed(() => parse(file.value?.text ?? ''));

function buildData(): Record<string, unknown> {
  const base = baseData.value ?? {};
  const data: Record<string, unknown> = { ...base };
  data.id = id.value;
  data.name = form.name.trim();
  data.icon = form.icon.trim();
  data.category = form.category;
  data.tagline = form.tagline.trim();
  data.description = form.description.trim();
  data.version = form.version.trim();
  data.size = form.size.trim();
  data.system = form.system.trim();
  if (form.platforms.length) data.platforms = [...form.platforms];
  else delete data.platforms;
  const optionalStrings = {
    website: form.website,
    github: form.github,
    author: form.author,
    license: form.license,
    notice: form.notice,
    store: form.store
  };
  for (const [key, value] of Object.entries(optionalStrings)) {
    const next = value.trim();
    if (next || Object.hasOwn(base, key)) data[key] = next;
    else delete data[key];
  }
  if (sortText.value.trim() === '') delete data.sort;
  else data.sort = Number(sortText.value);
  if (form.previews.length) data.previews = [...form.previews];
  else delete data.previews;
  data.downloads = form.downloads
    .filter((item) => item.url.trim())
    .map((item) => {
      const entry: Record<string, unknown> = {
        platform: item.platform.trim(),
        note: item.note.trim(),
        size: item.size.trim(),
        url: item.url.trim()
      };
      const kind = DOWNLOAD_KINDS[item.kindIndex];
      if (kind) entry.kind = kind;
      const hash = normalizeHash(item.hash);
      if (hash) entry.hash = hash;
      return entry;
    });
  return data;
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const object = value as Record<string, unknown>;
  return '{' + Object.keys(object).sort().map((key) => JSON.stringify(key) + ':' + canonical(object[key])).join(',') + '}';
}

const proposedData = computed<Record<string, unknown> | null>(() => {
  if (!file.value || !baseData.value) return null;
  return buildData();
});
const stateSnapshot = ref('');
function stateString(): string {
  return JSON.stringify({
    name: form.name,
    icon: form.icon,
    category: form.category,
    tagline: form.tagline,
    description: form.description,
    version: form.version,
    size: form.size,
    system: form.system,
    platforms: [...form.platforms],
    website: form.website,
    github: form.github,
    author: form.author,
    license: form.license,
    notice: form.notice,
    store: form.store,
    sort: sortText.value,
    previews: [...form.previews],
    downloads: form.downloads.map((dl) => ({
      platform: dl.platform,
      note: dl.note,
      size: dl.size,
      url: dl.url,
      hash: dl.hash,
      kindIndex: dl.kindIndex
    }))
  });
}
const dirty = computed(() => !!file.value && stateString() !== stateSnapshot.value);
const changedFields = computed(() => {
  if (!baseData.value || !proposedData.value) return [];
  const base = baseData.value;
  const after = proposedData.value;
  return [...new Set([...Object.keys(base), ...Object.keys(after)])].flatMap((key) => {
    const beforeValue = base[key];
    const afterValue = after[key];
    if (sameValue(beforeValue, afterValue)) return [];
    const before = beforeValue === undefined ? '—' : JSON.stringify(beforeValue, null, 2);
    const shown = afterValue === undefined ? '—' : JSON.stringify(afterValue, null, 2);
    return [{ name: key, before, after: shown }];
  });
});
function sameValue(a: unknown, b: unknown): boolean {
  return canonical(a) === canonical(b);
}

const ossReady = computed(() => hasOssUpload());
const iconInput = ref<HTMLInputElement | null>(null);
const previewInput = ref<HTMLInputElement | null>(null);
const dlFileInput = ref<HTMLInputElement | null>(null);
const activeDlIndex = ref(-1);
const iconUploading = ref(false);
const iconUploadPct = ref(-1);
const iconUploadWarn = ref('');
const iconUploadTtl = ref('');
const uploadError = ref('');
const previewUploading = ref(false);
const previewUploadPct = ref(-1);
const previewUploadName = ref('');
const previewUploadError = ref('');
const previewUploadTtl = ref('');
const brokenPreviews = ref(new Set<string>());
const dlUploading = ref<boolean[]>([]);
const dlUploadPct = ref<number[]>([]);
const dlUploadError = ref<string[]>([]);
const dlUploadWarn = ref<string[]>([]);
const dlUploadTtl = ref<string[]>([]);
const downloadKindItems = [
  { label: t('submit.download-kind-auto') },
  { label: t('submit.download-kind-file') },
  { label: t('submit.download-kind-page') },
  { label: t('submit.download-kind-netdisk') },
  { label: t('submit.download-kind-store') }
];

function toPercent(p: UploadProgress): number {
  if (!p.total || p.total <= 0) return -1;
  return Math.min(100, Math.max(0, (p.loaded / p.total) * 100));
}
function uploadingText(percent: number): string {
  return percent >= 0 ? t('submit.uploading-percent', { percent: Math.round(percent) }) : t('submit.uploading');
}
function humanSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
function sizeGuard(file: File): string {
  return file.size > UPLOAD_MAX_BYTES
    ? t('submit.upload-too-large', { size: humanSize(file.size), limit: humanSize(UPLOAD_MAX_BYTES) })
    : '';
}
function sizeWarn(file: File): string {
  return file.size > UPLOAD_WARN_BYTES
    ? t('submit.upload-large-warn', { size: humanSize(file.size) })
    : '';
}
function ttlText(minutes?: number): string {
  const n = Number(minutes);
  return Number.isFinite(n) && n > 0 ? t('submit.upload-ttl-warn', { minutes: n }) : '';
}
function uploadErrorText(error: unknown, limitBytes = UPLOAD_MAX_BYTES): string {
  if (error instanceof OssUploadError) {
    if (error.code === 'too-large') {
      return t('submit.upload-server-limit', { limit: humanSize(limitBytes) });
    }
    if (error.code === 'sign-failed') return t('submit.upload-sign-failed');
    if (error.code === 'network' || error.code === 'aborted' || error.code === 'unreachable') {
      return t('submit.upload-network-error');
    }
    if (error.code === 'http') return t('submit.upload-rejected', { detail: error.message });
  }
  return t('submit.upload-failed', { message: error instanceof Error ? error.message : String(error) });
}
function isManagedUrl(url: string): boolean {
  return /^oss:\/\//i.test((url || '').trim());
}

function pickIcon() { iconInput.value?.click(); }
function pickPreviews() { previewInput.value?.click(); }
function pickDownloadFile(index: number) {
  activeDlIndex.value = index;
  dlFileInput.value?.click();
}

async function onIconPicked(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const picked = input.files?.[0];
  input.value = '';
  if (!picked) return;
  uploadError.value = '';
  iconUploadWarn.value = '';
  if (picked.size > ICON_INPUT_MAX_BYTES) {
    uploadError.value = t('submit.icon-too-large', {
      size: humanSize(picked.size),
      limit: humanSize(ICON_INPUT_MAX_BYTES)
    });
    return;
  }
  iconUploading.value = true;
  iconUploadPct.value = -1;
  try {
    const shrinked = await shrinkIcon(picked);
    if (shrinked.size > ICON_WARN_BYTES) {
      iconUploadWarn.value = t('submit.upload-large-warn', { size: humanSize(shrinked.size) });
    }
    const { url, orphanMinutes } = await uploadToOss(shrinked, (p) => { iconUploadPct.value = toPercent(p); }, 'icon');
    form.icon = url;
    iconUploadTtl.value = ttlText(orphanMinutes);
  } catch (error) {
    uploadError.value = uploadErrorText(error);
    iconUploadWarn.value = '';
  } finally {
    iconUploading.value = false;
    iconUploadPct.value = -1;
  }
}

function previewFileError(file: File): string {
  if (file.size > PREVIEW_MAX_BYTES) {
    return t('submit.preview-error-too-large', { size: humanSize(file.size), limit: humanSize(PREVIEW_MAX_BYTES) });
  }
  const mime = (file.type || '').split(';')[0].trim().toLowerCase();
  const extension = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() ?? '' : '';
  if (file.size === 0 || (mime ? !PREVIEW_MIME_TYPES.has(mime) : !PREVIEW_EXTENSIONS.has(extension))) {
    return t('submit.preview-error-type');
  }
  return '';
}

async function onPreviewsPicked(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length || previewUploading.value || busy.value) return;
  previewUploadError.value = '';
  if (!ossReady.value) {
    previewUploadError.value = t('submit.upload-notconfigured');
    return;
  }
  if (form.previews.length + files.length > MAX_PREVIEWS) {
    previewUploadError.value = t('submit.preview-error-count', {
      count: files.length,
      remaining: Math.max(0, MAX_PREVIEWS - form.previews.length)
    });
    return;
  }
  const invalid = files.find((file) => previewFileError(file));
  if (invalid) {
    previewUploadError.value = previewFileError(invalid);
    return;
  }
  previewUploading.value = true;
  previewUploadPct.value = -1;
  try {
    for (const file of files) {
      previewUploadName.value = file.name;
      previewUploadPct.value = -1;
      const { url, orphanMinutes } = await uploadToOss(
        file,
        (progress) => { previewUploadPct.value = toPercent(progress); },
        'preview'
      );
      form.previews.push(url);
      previewUploadTtl.value = ttlText(orphanMinutes);
    }
  } catch (error) {
    previewUploadError.value = uploadErrorText(error, PREVIEW_MAX_BYTES);
  } finally {
    previewUploading.value = false;
    previewUploadName.value = '';
    previewUploadPct.value = -1;
  }
}

function movePreview(index: number, direction: -1 | 1) {
  if (previewUploading.value) return;
  const target = index + direction;
  if (index < 0 || target < 0 || target >= form.previews.length) return;
  [form.previews[index], form.previews[target]] = [form.previews[target], form.previews[index]];
}
function removePreview(index: number) {
  if (previewUploading.value || index < 0 || index >= form.previews.length) return;
  const [url] = form.previews.splice(index, 1);
  brokenPreviews.value.delete(url);
}

async function onDownloadFilePicked(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const picked = input.files?.[0];
  input.value = '';
  const index = activeDlIndex.value;
  if (!picked || index < 0) return;
  dlUploadError.value[index] = '';
  dlUploadWarn.value[index] = '';
  const blocked = sizeGuard(picked);
  if (blocked) {
    dlUploadError.value[index] = blocked;
    return;
  }
  dlUploadWarn.value[index] = sizeWarn(picked);
  dlUploading.value[index] = true;
  dlUploadPct.value[index] = -1;
  try {
    const { url, orphanMinutes } = await uploadToOss(picked, (p) => { dlUploadPct.value[index] = toPercent(p); }, 'file');
    form.downloads[index].url = url;
    form.downloads[index].kindIndex = 1;
    dlUploadWarn.value[index] = '';
    dlUploadTtl.value[index] = ttlText(orphanMinutes);
  } catch (error) {
    dlUploadError.value[index] = uploadErrorText(error);
    dlUploadWarn.value[index] = '';
  } finally {
    dlUploading.value[index] = false;
    dlUploadPct.value[index] = -1;
  }
}

function addDownload() {
  if (form.downloads.length >= MAX_DOWNLOADS) return;
  form.downloads.push(emptyDownload());
  dlUploading.value.push(false);
  dlUploadPct.value.push(-1);
  dlUploadError.value.push('');
  dlUploadWarn.value.push('');
  dlUploadTtl.value.push('');
}
function removeDownload(index: number) {
  if (form.downloads.length <= 1) return;
  form.downloads.splice(index, 1);
  dlUploading.value.splice(index, 1);
  dlUploadPct.value.splice(index, 1);
  dlUploadError.value.splice(index, 1);
  dlUploadWarn.value.splice(index, 1);
  dlUploadTtl.value.splice(index, 1);
}

function resetUploadArrays() {
  const n = form.downloads.length;
  dlUploading.value = Array.from({ length: n }, () => false);
  dlUploadPct.value = Array.from({ length: n }, () => -1);
  dlUploadError.value = Array.from({ length: n }, () => '');
  dlUploadWarn.value = Array.from({ length: n }, () => '');
  dlUploadTtl.value = Array.from({ length: n }, () => '');
}

function applyPayload(data: Record<string, unknown>) {
  const textOf = (key: string) => typeof data[key] === 'string' ? data[key] as string : '';
  form.id = textOf('id');
  form.name = textOf('name');
  form.icon = textOf('icon');
  form.tagline = textOf('tagline');
  form.description = textOf('description');
  form.version = textOf('version');
  form.size = textOf('size');
  form.system = textOf('system');
  form.website = textOf('website');
  form.github = textOf('github');
  form.author = textOf('author');
  form.license = textOf('license');
  form.notice = textOf('notice');
  form.store = textOf('store');
  const savedPlatforms = Array.isArray(data.platforms) ? data.platforms.map((key) => String(key)) : [];
  form.platforms = platforms.filter((platform) => savedPlatforms.includes(platform.key)).map((platform) => platform.key);
  sortText.value = data.sort === undefined || data.sort === null ? '' : String(data.sort);
  form.previews = Array.isArray(data.previews)
    ? (data.previews as unknown[]).filter((url): url is string => typeof url === 'string')
    : [];
  brokenPreviews.value.clear();
  previewUploadError.value = '';
  previewUploadTtl.value = '';
  uploadError.value = '';
  iconUploadWarn.value = '';
  iconUploadTtl.value = '';

  const downloads = Array.isArray(data.downloads) ? (data.downloads as Record<string, unknown>[]) : [];
  form.downloads = downloads.length
    ? downloads.map((item) => ({
        platform: String(item.platform ?? ''),
        note: String(item.note ?? ''),
        size: String(item.size ?? ''),
        url: String(item.url ?? ''),
        hash: String(item.hash ?? ''),
        kindIndex: DOWNLOAD_KINDS.indexOf(String(item.kind ?? '') as (typeof DOWNLOAD_KINDS)[number])
      }))
    : [emptyDownload()];
  resetUploadArrays();

  const key = textOf('category');
  const pos = categories.findIndex((item) => item.key === key);
  categoryIndex.value = pos;
  form.category = pos >= 0 ? key : '';
  nextTick(() => { form.category = pos >= 0 ? key : ''; });
}

function normalizeHash(raw: string): string {
  return raw
    .trim()
    .replace(/^(md5|sha-?1|sha-?224|sha-?256|sha-?384|sha-?512)\s*[:=]?\s*/i, '')
    .replace(/^0x/i, '')
    .replace(/[\s:]/g, '');
}
function isHashLike(value: string): boolean {
  return /^[0-9a-f]+$/i.test(value) && HASH_LENGTHS.includes(value.length);
}

function format(data: unknown): string {
  const originalText = file.value?.text ?? '';
  const indent = originalText.match(/^([ \t]+)"/m)?.[1] ?? '  ';
  const lines = originalText.includes('\r\n') ? '\r\n' : '\n';
  return (originalText.startsWith('\uFEFF') ? '\uFEFF' : '')
    + JSON.stringify(data, null, indent).replace(/\n/g, lines) + (originalText.endsWith('\n') ? lines : '');
}

function showNotice(key: string, error = true, focus = true) {
  notice.value = key;
  noticeError.value = error;
  if (focus) void nextTick(() => feedback.value?.focus());
}

const apiErrorKeys = ['stale', 'fork-pending', 'fork-conflict', 'unauthenticated', 'invalid', 'permission', 'rate-limit', 'github', 'network', 'unavailable', 'not-found', 'unchanged'];
function showApiError(error: unknown, focus = true) {
  const code = error instanceof AdminApiError && apiErrorKeys.includes(error.code) ? error.code : 'github';
  if (code === 'unauthenticated') login.value = '';
  showNotice(`admin.error-${code}`, true, focus);
}

async function loadFile() {
  if (!login.value || !id.value) return;
  const seq = ++loadSequence;
  loading.value = true;
  notice.value = '';
  try {
    const result = await loadAdminFile(id.value);
    if (seq !== loadSequence) return;
    const data = parse(result.text);
    if (!data) {
      showNotice('admin.validation-invalid-json');
      return;
    }
    file.value = result;
    applyPayload(data);
    stateSnapshot.value = stateString();
  } catch (error) {
    if (seq === loadSequence) showApiError(error);
  } finally {
    if (seq === loadSequence) loading.value = false;
  }
}

function onAppQuery(ev: Event) {
  appQuery.value = (ev.target as HTMLInputElement).value;
}

function chooseAppId(next: string) {
  pickerOpen.value = false;
  appQuery.value = '';
  if (next === id.value) return;
  if (dirty.value && !window.confirm(t('admin.discard'))) return;
  ++loadSequence;
  id.value = next;
  loading.value = false;
  file.value = null;
  reason.value = '';
  prUrl.value = '';
  notice.value = '';
  void loadFile();
}

async function reloadFile() {
  if (dirty.value && !window.confirm(t('admin.discard'))) return;
  file.value = null;
  await loadFile();
}

function resetFile() {
  if (!baseData.value || !window.confirm(t('admin.discard'))) return;
  applyPayload(baseData.value);
  stateSnapshot.value = stateString();
  notice.value = '';
}

async function copyJson() {
  if (!proposedData.value) return;
  showNotice(await copyText(format(proposedData.value)) ? 'admin.copied' : 'admin.copy-failed', false, false);
}

function signIn() {
  if (!adminLoginUrl) return;
  try { sessionStorage.setItem(selectionKey, id.value); } catch { /* Selection is optional. */ }
  if (file.value && dirty.value && baseData.value) {
    const text = format(buildData());
    if (new TextEncoder().encode(text).length > ADMIN_DATA_LIMIT) { showNotice('admin.validation-too-large'); return; }
    try { sessionStorage.setItem(draftKey, JSON.stringify({ id: id.value, file: file.value, text, reason: reason.value })); }
    catch { showNotice('admin.error-save'); return; }
  }
  location.assign(adminLoginUrl);
}

async function signOut() {
  if (dirty.value && !window.confirm(t('admin.discard'))) return;
  busy.value = true;
  try {
    await logoutAdmin();
    ++loadSequence;
    login.value = '';
    loading.value = false;
    file.value = null;
    reason.value = '';
    prUrl.value = '';
    notice.value = '';
  } catch (error) { showApiError(error); }
  finally { busy.value = false; }
}

async function submit() {
  if (!login.value || !file.value || !dirty.value || busy.value || !proposedData.value) return;
  const explanation = reason.value.trim();
  if (Array.from(explanation).length < 2) { showNotice('admin.reason-required'); return; }
  const proposed = format(proposedData.value);
  let data: Record<string, unknown>;
  try { data = validateAdminApp(proposed, id.value, categoryKeys, platformKeys); }
  catch (error) { showNotice(`admin.validation-${(error as Error).message}`); return; }
  const canonicalText = format(data);
  if (new TextEncoder().encode(canonicalText).length > ADMIN_DATA_LIMIT) { showNotice('admin.validation-too-large'); return; }
  const downloadUrls = (data.downloads as { url?: string }[] | undefined ?? []).map((item) => String(item.url || ''));
  if (downloadUrls.some((url) => downloadUrlProblem(url) === 'scheme')) { showNotice('admin.validation-invalid-url'); return; }
  if (downloadUrls.some((url) => downloadUrlProblem(url) === 'invalid')) { showNotice('admin.validation-invalid-url'); return; }
  const downloadItems = (data.downloads as { hash?: string }[] | undefined ?? []);
  const badHashIndex = downloadItems.findIndex((item) => !!item.hash && !isHashLike(item.hash));
  if (badHashIndex >= 0) { showNotice('admin.validation-invalid-hash'); return; }
  busy.value = true;
  notice.value = '';
  try {
    prUrl.value = await createAdminPullRequest({ id: id.value, sha: file.value.sha, text: canonicalText, reason: explanation });
    file.value = { sha: file.value.sha, text: canonicalText };
    stateSnapshot.value = stateString();
    showNotice('admin.success', false);
  } catch (error) { showApiError(error); }
  finally { busy.value = false; }
}

onBeforeRouteLeave(() => !busy.value && (!dirty.value || window.confirm(t('admin.discard'))));

onMounted(async () => {
  if (!adminLoginUrl) return;
  const loginFailed = route.query.login === 'failed';
  if (loginFailed) await router.replace({ name: 'admin', query: id.value ? { app: id.value } : {} });
  try {
    login.value = (await getAdminSession()).login;
    try {
      const selection = sessionStorage.getItem(selectionKey);
      sessionStorage.removeItem(selectionKey);
      if (!id.value && isOption(selection)) id.value = selection;
      const saved = sessionStorage.getItem(draftKey);
      sessionStorage.removeItem(draftKey);
      if (saved) {
        const draft = JSON.parse(saved);
        if (isOption(draft.id) && typeof draft.file?.sha === 'string' && typeof draft.file.text === 'string' && typeof draft.text === 'string') {
          id.value = draft.id;
          file.value = draft.file;
          reason.value = typeof draft.reason === 'string' ? draft.reason : '';
          const base = parse(draft.file.text);
          if (base) {
            applyPayload(base);
            stateSnapshot.value = stateString();
          }
          const data = parse(draft.text);
          if (data) applyPayload(data);
        }
      }
    } catch { /* Editing still works with browser storage disabled. */ }
    if (!file.value) await loadFile();
  } catch (error) {
    if (!(error instanceof AdminApiError && error.code === 'unauthenticated')) {
      // API 还没上线（404）或未配置环境（503）：降级到「GitHub 网页编辑」
      apiAvailable.value = false;
      showApiError(error, false);
    }
  } finally { checking.value = false; }
  if (loginFailed) showNotice('admin.error-login', true, false);
});
</script>

<style scoped>
.submit-page-root {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.admin-page-header {
  width: min(100%, 1064px);
  margin: 24px auto 12px;
  padding: 0 36px;
}

.submit-page-scroll {
  grid-row: 2;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.submit-page-body {
  padding-top: 0;
  max-width: 1064px;
}

.submit-subtitle {
  margin-bottom: 4px;
}

.submit-section {
  margin-top: 24px;
  padding: 18px 20px 22px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background: var(--card-bg, var(--ctrl-fill-default, rgba(255, 255, 255, 0.5)));
}

/* 卡片内的标题：与下方字段再拉开一点（间距靠 WinTextBlock 的 Margin 参数） */
.submit-section-title.is-in-card {
  display: block;
}

/* 字段标签后的必填星号：用 WinUI 的 Critical 色，深浅色下都清晰 */
.submit-required-star {
  margin-left: 4px;
  color: var(--SystemFillColorCriticalBrush, #c42b1c);
  font-weight: 600;
}

.submit-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 6px;
}

.submit-fields :deep(.win-textbox),
.submit-fields :deep(.win-combo-box) {
  width: 100%;
}

.submit-field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

/* 系统多选：标签与输入框的分区对齐 WinTextBox，触发器外观对齐 WinComboBox */
.submit-platform-field {
  display: flex;
  flex-direction: column;
}

.submit-platform-label {
  margin-bottom: 8px;
  color: var(--text-primary);
  font-size: 14px;
  line-height: 20px;
}

.submit-platform-trigger {
  width: 100%;
  min-height: 32px;
  justify-content: flex-start;
  padding: 5px 11px 6px 12px;
  text-align: left;
}

.submit-platform-value {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.submit-platform-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.submit-platform-text.is-placeholder {
  color: var(--text-secondary);
}

.submit-platform-chevron {
  flex: none;
  font-family: 'WinUIOnWebIcons';
  font-size: 12px;
  line-height: 1;
}

/* 左栏选系统、右栏选该系统版本；两栏共用浮出层的宽度 */
.submit-platform-picker {
  display: flex;
  gap: 16px;
  min-width: 0;
  overflow: hidden;
}

.submit-platform-list {
  display: flex;
  flex: 0 0 200px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding-right: 12px;
  border-right: 1px solid var(--stroke-divider, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  overflow-y: auto;
  overscroll-behavior: contain;
}

.submit-platform-detail {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.submit-platform-detail-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.submit-platform-detail-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.submit-platform-detail-hint {
  font-size: 12px;
  color: var(--text-secondary);
}

.submit-platform-no-versions {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-secondary);
}

/* 原生滚动条太宽还带箭头，按 WinUI 收缩态的样式画成细圆角条 */
.submit-platform-list::-webkit-scrollbar,
.submit-platform-detail::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.submit-platform-list::-webkit-scrollbar-track,
.submit-platform-detail::-webkit-scrollbar-track {
  background: transparent;
}

.submit-platform-list::-webkit-scrollbar-thumb,
.submit-platform-detail::-webkit-scrollbar-thumb {
  background: var(--ScrollBarThumbBackground, rgba(128, 128, 128, 0.55));
  border-radius: 3px;
}

.submit-platform-list::-webkit-scrollbar-button,
.submit-platform-detail::-webkit-scrollbar-button {
  display: none;
}

@supports not selector(::-webkit-scrollbar) {
  .submit-platform-list,
  .submit-platform-detail {
    scrollbar-width: thin;
    scrollbar-color: var(--ScrollBarThumbBackground, rgba(128, 128, 128, 0.55)) transparent;
  }
}

.submit-platform-row {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 32px;
  padding: 0 4px;
  border-radius: 4px;
}

.submit-platform-row.is-active {
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.05));
}

.submit-platform-row > :first-child {
  flex: none;
}

.submit-platform-name {
  flex: 1 1 auto;
  min-width: 0;
  padding: 4px 2px;
  overflow: hidden;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: 13px;
  text-align: left;
  white-space: nowrap;
  text-overflow: ellipsis;
  cursor: pointer;
}

.submit-platform-name:focus-visible {
  outline: 2px solid var(--focus-stroke-outer, var(--text-primary));
  outline-offset: 1px;
}

.submit-platform-versions {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 4px 24px;
}

.submit-platform-version {
  min-height: 28px;
}

.submit-platform-desc {
  margin: 4px 0 0;
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 16px;
}

.submit-preview-desc {
  max-width: 820px;
}

.submit-preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}

.submit-preview-count {
  color: var(--text-secondary);
  font-size: 13px;
}

.submit-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.submit-preview-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.03));
}

.submit-preview-image {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background-color: var(--ctrl-fill-default, rgba(255, 255, 255, 0.5));
  background-image:
    linear-gradient(45deg, rgba(128, 128, 128, 0.07) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(128, 128, 128, 0.07) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(128, 128, 128, 0.07) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(128, 128, 128, 0.07) 75%);
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
  background-size: 16px 16px;
}

.submit-preview-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.submit-preview-index {
  position: absolute;
  top: 8px;
  left: 8px;
  min-width: 24px;
  padding: 2px 7px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.66);
  color: #fff;
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}

.submit-preview-broken {
  display: grid;
  width: 100%;
  height: 100%;
  padding: 16px;
  place-items: center;
  color: var(--text-secondary);
  font-size: 13px;
  text-align: center;
}

.submit-preview-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 4px;
}

.submit-preview-card.is-uploading {
  justify-content: center;
  gap: 10px;
  min-height: 170px;
  padding: 18px;
}

.submit-preview-upload-icon {
  color: var(--accent-fill-rest, var(--text-primary));
  font-size: 28px;
  line-height: 1;
  text-align: center;
}

.submit-preview-upload-name {
  overflow: hidden;
  color: var(--text-primary);
  font-size: 13px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.submit-preview-progress {
  width: 100%;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--ctrl-fill-tertiary, rgba(128, 128, 128, 0.25));
}

.submit-preview-progress span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent-fill-rest, var(--text-primary));
  transition: width 160ms ease-out;
}

.submit-preview-upload-status {
  color: var(--text-secondary);
  font-size: 12px;
  text-align: center;
}

.submit-preview-empty {
  margin-top: 12px;
  padding: 22px;
  border: 1px dashed var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  color: var(--text-secondary);
  font-size: 13px;
  text-align: center;
}

.submit-download-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 6px;
}

.submit-download-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background: var(--card-bg, var(--ctrl-fill-default, rgba(255, 255, 255, 0.5)));
}

.submit-download-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

/* 卡片标题“下载项 1”：与分区标题区分开，稍小但仍醒目 */
.submit-download-index {
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  color: var(--text-primary);
}

.submit-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
}

.submit-result {
  margin-top: 16px;
}

/* 结果栏要显示多行内容（摘要一行 + 逐条「· 原因（怎么办）」，兜底提示里也有换行），
   换行会被压成空格 —— 多字段报错时会连成一大坨看不清。这里改回按换行断行。
   只作用于本页的结果栏，不去改 WinUIonWeb 组件本身。 */
.submit-result :deep(.win-infobar-message),
.submit-fallback :deep(.win-infobar-message) {
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* ── 提交服务连不上时的兜底 ─────────────────────────────────────── */
.submit-fallback {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
}

.submit-fallback-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.submit-fallback-hint {
  max-width: 760px;
  color: var(--text-secondary);
}

/* ── 从 GitHub 一键读取 ─────────────────────────────────────────── */
.submit-import {
  margin-top: 20px;
}

.submit-import-desc {
  max-width: 760px;
}

.submit-import-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  margin-top: 16px;
}

.submit-import-row :deep(.win-textbox) {
  flex: 1 1 auto;
  width: auto;
  min-width: 0;
}

.submit-import-check {
  margin-top: 12px;
}

/* 说明文字跟复选框的方框对齐（方框 20px + 间距 8px = 28px） */
.submit-import-check-desc {
  margin: 2px 0 0 28px;
}

.submit-import-result {
  margin-top: 14px;
}

.submit-import-report {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
  padding: 12px 14px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.02));
}

.submit-import-line {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: 10px;
  font-size: 13px;
  line-height: 20px;
}

.submit-import-label {
  color: var(--text-secondary);
}

.submit-import-value {
  color: var(--text-primary);
  word-break: break-word;
}

.submit-import-notes {
  margin: 0;
  padding-left: 16px;
  color: var(--SystemFillColorCautionBrush, #9d5d00);
}

.submit-import-notes li {
  margin: 0 0 2px;
}

/* ── 上传到本站 OSS（图标 / 下载文件）──────────────────────── */
.submit-icon-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.submit-upload-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
}

.submit-upload-error {
  font-size: 12px;
  color: var(--SystemFillColorCriticalBrush, #c42b1c);
  word-break: break-word;
}

.submit-upload-warn {
  font-size: 12px;
  color: var(--SystemFillColorCautionBrush, #9d5d00);
  word-break: break-word;
}

.submit-upload-note {
  margin-top: 2px;
}

.submit-upload-hint {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 2px;
}

@media (max-width: 640px) {
  .submit-field-row {
    grid-template-columns: 1fr;
  }

  .submit-import-row {
    flex-direction: column;
    align-items: stretch;
  }

  .submit-import-line {
    grid-template-columns: 1fr;
    gap: 2px;
  }

  .submit-preview-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .submit-platform-picker {
    gap: 10px;
  }

  .submit-platform-list {
    flex-basis: 132px;
    padding-right: 8px;
  }

  .submit-platform-versions {
    gap: 2px 12px;
  }
}

.admin-root, .admin-scroll { height: 100%; min-width: 0; min-height: 0; }
.admin-scroll { grid-row: 2; }
.admin-body { max-width: 1064px; padding-top: 0; }
.admin-content { display: grid; gap: 16px; }
.admin-hero, .admin-card, .admin-feedback {
  border: 1px solid var(--card-stroke, var(--ctrl-border, #8885));
  border-radius: 8px;
  background: var(--card-bg, var(--ctrl-fill-default));
}
.admin-hero {
  padding: 30px 28px;
  background: linear-gradient(105deg, var(--accent-fill-rest, #005fb821), var(--card-bg-secondary, transparent) 60%, var(--card-bg, transparent));
}
.admin-eyebrow { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
.admin-hero h2 { margin: 6px 0 10px; font-size: clamp(24px, 4vw, 38px); font-weight: 600; }
.admin-hero p { max-width: 66ch; }
.admin-card, .admin-feedback { padding: 18px 22px; display: grid; gap: 12px; justify-items: start; }
.admin-card > *, .admin-feedback > * { min-width: 0; }
.admin-card h3, .admin-hero h2, .admin-hero p, .admin-card p { margin: 0; }
.admin-card p, .admin-hero p { color: var(--text-secondary); line-height: 1.6; }
.admin-card h3 { font-size: 17px; font-weight: 600; }
.admin-card a, .admin-feedback a { color: var(--AccentTextFillColorPrimaryBrush, var(--text-primary)); text-decoration: underline; }
.admin-row, .admin-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; width: 100%; }
.admin-card details { width: 100%; }
.admin-card summary { cursor: pointer; }
.admin-card ul { margin-bottom: 0; padding-inline-start: 20px; }
.admin-diff { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-block: 6px 12px; }
.admin-diff > div { padding: 8px; border-radius: 4px; background: var(--card-bg-secondary, #8881); }
.admin-diff pre { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 20em; overflow: auto; font-family: Consolas, monospace; font-size: 13px; }
.admin-public-note { color: var(--text-secondary); font-size: 13px; line-height: 1.6; margin: 0 0 4px; }

.admin-picker { position: relative; width: 100%; max-width: 620px; }
.admin-picker-label { display: block; margin-bottom: 6px; color: var(--text-primary); font-size: 14px; }
.admin-picker-trigger { width: 100%; justify-content: flex-start; text-align: left; }
.admin-picker-panel {
  position: absolute;
  z-index: 100;
  left: 0;
  right: 0;
  top: calc(100% + 26px);
  margin-top: 6px;
  padding: 10px;
  border: 1px solid var(--ControlStrongStrokeColorDefaultBrush, var(--ctrl-border, rgba(128,128,128,.6)));
  border-radius: 8px;
  background: var(--SolidBackgroundFillColorBase, var(--card-bg, #ffffff));
  color: var(--text-primary, #1a1a1a);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28);
  opacity: 1;
  isolation: isolate;
}
.admin-picker-search {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  color: var(--text-primary);
  background: var(--ctrl-fill-default, var(--card-bg));
  border: 1px solid var(--ctrl-border, #8888);
  border-radius: 4px;
  font: inherit;
  font-size: 14px;
}
.admin-picker-list { max-height: 300px; overflow-y: auto; margin-top: 8px; display: flex; flex-direction: column; gap: 2px; background: var(--SolidBackgroundFillColorBase, var(--card-bg, #ffffff)); }
.admin-picker-option {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.admin-picker-option:hover, .admin-picker-option.is-selected { background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.06)); }
.admin-picker-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.admin-picker-id { flex: none; color: var(--text-secondary); font-size: 12px; font-family: Consolas, monospace; }
.admin-picker-empty { margin: 8px 4px; color: var(--text-secondary); font-size: 13px; }

.admin-platform-field { display: flex; flex-direction: column; }
.admin-platform-list { display: flex; flex-wrap: wrap; gap: 4px 22px; margin-top: 4px; }

@media (max-width: 640px) {
  .admin-hero, .admin-card, .admin-feedback { padding: 16px; }
  .admin-diff { grid-template-columns: 1fr; }
}

</style>
