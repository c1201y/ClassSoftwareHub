<template>
  <!-- 提交新软件页：版式与设置页保持一致（页头 WinTextBlock + 滚动区 + .gallery-item-page 容器），
       控件全部用 WinUIonWeb 组件，文案全部走 文字设置.ts 的 submit.* 键 -->
  <WinGrid class="submit-page-root" RowDefinitions="Auto,*">
    <WinTextBlock
      class="submit-page-header"
      AutomationProperties.HeadingLevel="Level1"
      FontSize="28"
      FontWeight="600"
      LineHeight="36"
      Margin="36,24,36,12"
      TextWrapping="NoWrap"
      :Text="t('nav.submit')" />
    <WinScrollViewer
      class="submit-page-scroll"
      VerticalScrollBarVisibility="Auto"
      VerticalScrollMode="Auto">
      <div class="gallery-item-page submit-page-body">
        <div class="gallery-page-content">
          <WinTextBlock
            class="submit-subtitle"
            FontSize="14"
            Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
            TextWrapping="Wrap"
            :Text="t('submit.subtitle')" />

          <section class="submit-section submit-import">
            <WinTextBlock
              class="submit-section-title is-in-card"
              FontSize="20"
              FontWeight="600"
              Margin="0,0,0,10"
              :Text="t('submit.import-title')" />
            <WinTextBlock
              class="submit-import-desc"
              FontSize="14"
              Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
              TextWrapping="Wrap"
              :Text="t('submit.import-desc')" />

            <div class="submit-import-row">
              <WinTextBox
                :PlaceholderText="t('submit.import-placeholder')"
                v-model:Text="repoInput" />
              <WinButton
                Style="AccentButtonStyle"
                :Content="reading ? t('submit.import-reading') : t('submit.import-button')"
                :IsEnabled="!reading"
                @Click="runImport" />
            </div>

            <WinCheckBox
              class="submit-import-check"
              :Content="t('submit.import-overwrite')"
              v-model:IsChecked="overwrite" />
            <WinTextBlock
              class="submit-import-check-desc"
              FontSize="12"
              Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
              TextWrapping="Wrap"
              :Text="t('submit.import-overwrite-desc')" />
            <WinCheckBox
              class="submit-import-check"
              :Content="t('submit.import-prerelease')"
              v-model:IsChecked="includePrerelease" />

            <WinInfoBar
              v-if="importError"
              class="submit-import-result"
              :IsOpen="true"
              :IsClosable="false"
              Severity="Error"
              :Title="t('submit.import-error-title')"
              :Message="importError" />

            <template v-else-if="importSummary">
              <WinInfoBar
                class="submit-import-result"
                :IsOpen="true"
                :IsClosable="false"
                Severity="Success"
                :Title="t('submit.import-ok-title')"
                :Message="importSummary" />
              <div
                v-if="importFilled.length || importKept.length || importWarnings.length"
                class="submit-import-report">
                <div v-if="importFilled.length" class="submit-import-line">
                  <span class="submit-import-label">{{ t('submit.import-filled') }}</span>
                  <span class="submit-import-value">{{ importFilled.join('、') }}</span>
                </div>
                <div v-if="importKept.length" class="submit-import-line">
                  <span class="submit-import-label">{{ t('submit.import-kept') }}</span>
                  <span class="submit-import-value">{{ importKept.join('、') }}</span>
                </div>
                <div v-if="importWarnings.length" class="submit-import-line is-warn">
                  <span class="submit-import-label">{{ t('submit.import-warnings') }}</span>
                  <ul class="submit-import-notes">
                    <li v-for="(warning, i) in importWarnings" :key="i">{{ warning }}</li>
                  </ul>
                </div>
              </div>
            </template>
          </section>

          <section class="submit-section">
            <WinTextBlock
              class="submit-section-title is-in-card"
              FontSize="20"
              FontWeight="600"
              Margin="0,0,0,18"
              :Text="t('submit.section-basic')" />
            <div class="submit-fields">
            <WinTextBox
              :Header="t('submit.id')"
              :PlaceholderText="t('submit.id-placeholder')"
              :Description="t('submit.id-desc')"
              v-model:Text="form.id">
              <template #header>{{ t('submit.id') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
            </WinTextBox>
            <WinTextBox
              :Header="t('submit.name')"
              :PlaceholderText="t('submit.name-placeholder')"
              v-model:Text="form.name">
              <template #header>{{ t('submit.name') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
            </WinTextBox>
            <div class="submit-field-row">
              <div class="submit-icon-field">
                <WinTextBox
                  :Header="t('submit.icon')"
                  :PlaceholderText="t('submit.icon-placeholder')"
                  v-model:Text="form.icon" />
                <div class="submit-upload-row">
                  <WinButton
                    :Content="iconUploading ? uploadingText(iconUploadPct) : t('submit.icon-upload')"
                    :IsEnabled="ossReady && !iconUploading"
                    @Click="pickIcon" />
                  <span v-if="uploadError" class="submit-upload-error">{{ uploadError }}</span>
                  <span v-else-if="iconUploadWarn" class="submit-upload-warn">{{ iconUploadWarn }}</span>
                </div>
                <!-- 上传成功不等于提交成功：附件待 /api/submit 认领，超时回收 -->
                <div v-if="iconUploadTtl" class="submit-upload-hint">{{ iconUploadTtl }}</div>
                <WinTextBlock
                  class="submit-upload-note"
                  FontSize="12"
                  Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
                  TextWrapping="Wrap"
                  :Text="t('submit.icon-upload-note')" />
              </div>
              <WinComboBox
                :Header="t('submit.category')"
                RequiredMark
                :PlaceholderText="t('submit.category-placeholder')"
                :ItemsSource="categories"
                DisplayMemberPath="name"
                v-model:SelectedIndex="categoryIndex" />
            </div>
            <WinTextBox
              :Header="t('submit.tagline')"
              :PlaceholderText="t('submit.tagline-placeholder')"
              v-model:Text="form.tagline">
              <template #header>{{ t('submit.tagline') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
            </WinTextBox>
            <WinTextBox
              :Header="t('submit.description')"
              :PlaceholderText="t('submit.description-placeholder')"
              AcceptsReturn
              MinHeight="120"
              v-model:Text="form.description">
              <template #header>{{ t('submit.description') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
            </WinTextBox>
            <!-- 联系方式：age 加密后仅进审核工单（_联系方式），不随数据发布 -->
            <WinTextBox
              :Header="t('submit.contact')"
              :PlaceholderText="t('submit.contact-placeholder')"
              :Description="t('submit.contact-desc')"
              v-model:Text="form.contact">
              <template #header>{{ t('submit.contact') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
            </WinTextBox>
            </div>
          </section>

          <section class="submit-section">
            <WinTextBlock
              class="submit-section-title is-in-card"
              FontSize="20"
              FontWeight="600"
              Margin="0,0,0,18"
              :Text="t('submit.section-extra')" />
            <div class="submit-fields">
            <div class="submit-field-row">
              <WinTextBox
                :Header="t('submit.version')"
                :PlaceholderText="t('submit.version-placeholder')"
                v-model:Text="form.version" />
              <WinTextBox
                :Header="t('submit.size')"
                :PlaceholderText="t('submit.size-placeholder')"
                v-model:Text="form.size" />
            </div>
            <!-- 系统限制：多选，选项来自 软件数据/platforms.json -->
            <div class="submit-platform-field">
              <div class="submit-platform-label">
                {{ t('submit.system') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span>
              </div>
              <WinFlyout v-model:IsOpen="platformFlyoutOpen" Placement="Bottom">
                <template #trigger>
                  <WinButton
                    class="submit-platform-trigger"
                    HorizontalContentAlignment="Stretch"
                    aria-haspopup="true"
                    :aria-expanded="platformFlyoutOpen"
                    @Click="platformFlyoutOpen = !platformFlyoutOpen">
                    <span class="submit-platform-value">
                      <span
                        class="submit-platform-text"
                        :class="{ 'is-placeholder': form.platforms.length === 0 }">{{ platformSummary }}</span>
                      <span class="submit-platform-chevron" aria-hidden="true">&#xE70D;</span>
                    </span>
                  </WinButton>
                </template>
                <div ref="platformPickerRef" class="submit-platform-picker">
                  <div class="submit-platform-list" role="group" :aria-label="t('submit.system')">
                    <div
                      v-for="platform in platforms"
                      :key="platform.key"
                      class="submit-platform-row"
                      :class="{ 'is-active': detailPlatform?.key === platform.key }">
                      <WinCheckBox
                        :IsChecked="form.platforms.includes(platform.key)"
                        :aria-label="platformName(platform, locale)"
                        @update:IsChecked="togglePlatform(platform.key, $event)" />
                      <button
                        type="button"
                        class="submit-platform-name"
                        :aria-current="detailPlatform?.key === platform.key ? 'true' : undefined"
                        @click="focusPlatform(platform.key)">
                        {{ platformName(platform, locale) }}
                      </button>
                    </div>
                  </div>
                  <div v-if="detailPlatform" class="submit-platform-detail">
                    <div class="submit-platform-detail-head">
                      <span class="submit-platform-detail-title">{{ platformName(detailPlatform, locale) }}</span>
                      <span v-if="detailPlatform.versions?.length" class="submit-platform-detail-hint">
                        {{ t('submit.system-versions') }}
                      </span>
                    </div>
                    <div
                      v-if="detailPlatform.versions?.length"
                      class="submit-platform-versions"
                      role="group"
                      :aria-label="`${platformName(detailPlatform, locale)} ${t('submit.system-versions')}`">
                      <WinCheckBox
                        v-for="version in detailPlatform.versions"
                        :key="version.key"
                        class="submit-platform-version"
                        :Content="versionLabel(detailPlatform, version)"
                        :IsChecked="form.platformVersions[detailPlatform.key]?.includes(version.key) ?? false"
                        @update:IsChecked="toggleVersion(detailPlatform.key, version.key, $event)" />
                    </div>
                    <p v-else class="submit-platform-no-versions">{{ t('submit.system-no-versions') }}</p>
                  </div>
                </div>
              </WinFlyout>
              <p class="submit-platform-desc">{{ t('submit.system-desc') }}</p>
            </div>
            <WinTextBox
              :Header="t('submit.website')"
              :PlaceholderText="t('submit.website-placeholder')"
              v-model:Text="form.website" />
            <WinTextBox
              :Header="t('submit.github')"
              :PlaceholderText="t('submit.github-placeholder')"
              v-model:Text="form.github" />
            <!-- 开发者与开源协议：都选填。详情页只在有值时显示这两行，
                 所以「查不到作者」的商业软件留空即可，不用硬编一个「未知」。 -->
            <WinTextBox
              :Header="t('submit.author')"
              :PlaceholderText="t('submit.author-placeholder')"
              v-model:Text="form.author" />
            <WinTextBox
              :Header="t('submit.license')"
              :PlaceholderText="t('submit.license-placeholder')"
              v-model:Text="form.license" />
            <WinTextBox
              :Header="t('submit.notice')"
              :PlaceholderText="t('submit.notice-placeholder')"
              v-model:Text="form.notice" />
            <WinTextBox
              :Header="t('submit.store')"
              :PlaceholderText="t('submit.store-placeholder')"
              v-model:Text="form.store" />
            <WinTextBox
              :Header="t('submit.sort')"
              :PlaceholderText="t('submit.sort-placeholder')"
              InputScope="Number"
              v-model:Text="sortText" />
            </div>
          </section>

          <input type="file" ref="iconInput" accept="image/*" @change="onIconPicked" style="display:none" />
          <input
            type="file"
            ref="previewInput"
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,.png,.jpg,.jpeg,.webp,.gif,.bmp"
            multiple
            @change="onPreviewsPicked"
            style="display:none" />
          <input type="file" ref="dlFileInput" @change="onDownloadFilePicked" style="display:none" />

          <!-- ── 应用预览图 ──────────────────────────────────────── -->
          <section class="submit-section submit-previews">
            <WinTextBlock
              class="submit-section-title is-in-card"
              FontSize="20"
              FontWeight="600"
              Margin="0,32,0,10"
              :Text="t('submit.preview-title')" />
            <WinTextBlock
              class="submit-preview-desc"
              FontSize="13"
              Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
              TextWrapping="Wrap"
              :Text="t('submit.preview-desc', { count: MAX_PREVIEWS, limit: humanSize(PREVIEW_MAX_BYTES) })" />
            <div class="submit-preview-toolbar">
              <span class="submit-preview-count">
                {{ t('submit.preview-count', { current: form.previews.length, total: MAX_PREVIEWS }) }}
              </span>
              <WinButton
                :Content="previewUploading
                  ? uploadingText(previewUploadPct)
                  : t('submit.preview-upload')"
                :IsEnabled="ossReady && !previewUploading && !loading && form.previews.length < MAX_PREVIEWS"
                @Click="pickPreviews" />
            </div>
            <div v-if="!ossReady" class="submit-upload-hint">{{ t('submit.upload-notconfigured') }}</div>
            <div v-if="previewUploadError" class="submit-upload-error">{{ previewUploadError }}</div>
            <div v-if="previewUploadTtl" class="submit-upload-hint">{{ previewUploadTtl }}</div>
            <div v-if="form.previews.length || previewUploading" class="submit-preview-grid">
              <div v-for="(url, index) in form.previews" :key="url" class="submit-preview-card">
                <div class="submit-preview-image">
                  <img
                    v-if="!brokenPreviews.has(url)"
                    :src="url"
                    :alt="t('submit.preview-image-alt', { index: index + 1 })"
                    loading="lazy"
                    decoding="async"
                    referrerpolicy="no-referrer"
                    @error="brokenPreviews.add(url)" />
                  <span v-else class="submit-preview-broken">{{ t('submit.preview-load-failed') }}</span>
                  <span class="submit-preview-index">{{ index + 1 }}</span>
                </div>
                <div class="submit-preview-actions">
                  <WinButton
                    Style="SubtleButtonStyle"
                    :Content="t('submit.preview-move-up')"
                    :aria-label="t('submit.preview-move-up')"
                    :IsEnabled="!previewUploading && index > 0"
                    @Click="movePreview(index, -1)" />
                  <WinButton
                    Style="SubtleButtonStyle"
                    :Content="t('submit.preview-move-down')"
                    :aria-label="t('submit.preview-move-down')"
                    :IsEnabled="!previewUploading && index < form.previews.length - 1"
                    @Click="movePreview(index, 1)" />
                  <WinButton
                    Style="SubtleButtonStyle"
                    :Content="t('submit.download-remove')"
                    :aria-label="t('submit.preview-remove', { index: index + 1 })"
                    :IsEnabled="!previewUploading"
                    @Click="removePreview(index)" />
                </div>
              </div>
              <div v-if="previewUploading" class="submit-preview-card is-uploading">
                <div class="submit-preview-upload-icon" aria-hidden="true">↑</div>
                <div class="submit-preview-upload-name" :title="previewUploadName">{{ previewUploadName }}</div>
                <div class="submit-preview-progress" role="progressbar" :aria-valuenow="previewUploadPct >= 0 ? previewUploadPct : undefined" aria-valuemin="0" aria-valuemax="100">
                  <span :style="{ width: `${Math.max(0, previewUploadPct)}%` }"></span>
                </div>
                <div class="submit-preview-upload-status">
                  {{ previewUploadPct >= 0
                    ? uploadingText(previewUploadPct)
                    : t('submit.preview-preparing') }}
                </div>
              </div>
            </div>
            <div v-else class="submit-preview-empty">{{ t('submit.preview-empty') }}</div>
            <div v-if="form.previews.length >= MAX_PREVIEWS" class="submit-upload-hint">
              {{ t('submit.preview-limit') }}
            </div>
          </section>

          <WinTextBlock
            class="submit-section-title"
            FontSize="20"
            FontWeight="600"
            Margin="0,32,0,0"
            :Text="t('submit.section-downloads')" />
          <div v-if="ossReady" class="submit-upload-hint">{{ t('submit.upload-limit-note', { limit: humanSize(UPLOAD_MAX_BYTES) }) }}</div>
          <div class="submit-download-list">
            <div v-for="(dl, i) in form.downloads" :key="i" class="submit-download-card">
              <div class="submit-download-head">
                <span class="submit-download-index">{{ t('submit.download-index', { index: i + 1 }) }}</span>
                <WinButton
                  Style="SubtleButtonStyle"
                  :Content="t('submit.download-remove')"
                  :IsEnabled="form.downloads.length > 1"
                  @Click="removeDownload(i)" />
              </div>
              <div class="submit-fields">
                <WinTextBox
                  :Header="t('submit.download-platform')"
                  :PlaceholderText="t('submit.download-platform-placeholder')"
                  v-model:Text="dl.platform" />
                <div class="submit-field-row">
                  <WinTextBox
                    :Header="t('submit.download-size')"
                    :PlaceholderText="t('submit.size-placeholder')"
                    v-model:Text="dl.size" />
                  <WinTextBox
                    :Header="t('submit.download-note')"
                    :PlaceholderText="t('submit.download-note-placeholder')"
                    v-model:Text="dl.note" />
                </div>
                <!-- 本站上传回填的 `oss://` 键由服务端生成，界面锁定为只读：改动一个字符
                     即指向其他对象的直链，既会 404，也留下伪造引用的途径。 -->
                <WinTextBox
                  :Header="t('submit.download-url')"
                  :PlaceholderText="t('submit.download-url-placeholder')"
                  :IsReadOnly="isManagedUrl(dl.url)"
                  :Description="isManagedUrl(dl.url) ? t('submit.download-url-locked') : ''"
                  v-model:Text="dl.url">
                  <template #header>{{ t('submit.download-url') }}<span class="submit-required-star" :title="t('submit.required')" aria-hidden="true">*</span></template>
                </WinTextBox>
                <!-- 下载方式：决定直下或跳转 -->
                <WinComboBox
                  :Header="t('submit.download-kind')"
                  :PlaceholderText="t('submit.download-kind-auto')"
                  :ItemsSource="downloadKindItems"
                  DisplayMemberPath="label"
                  v-model:SelectedIndex="dl.kindIndex" />
                <div class="submit-upload-row" v-if="ossReady">
                  <WinButton
                    :Content="dlUploading[i] ? uploadingText(dlUploadPct[i] ?? -1) : t('submit.download-upload')"
                    :IsEnabled="!dlUploading[i]"
                    @Click="pickDownloadFile(i)" />
                  <span v-if="dlUploadError[i]" class="submit-upload-error">{{ dlUploadError[i] }}</span>
                  <span v-else-if="dlUploadWarn[i]" class="submit-upload-warn">{{ dlUploadWarn[i] }}</span>
                </div>
                <div class="submit-upload-hint" v-else>{{ t('submit.upload-notconfigured') }}</div>
                <div v-if="dlUploadTtl[i]" class="submit-upload-hint">{{ dlUploadTtl[i] }}</div>
                <!-- 校验值：仅十六进制，按长度推断算法 -->
                <WinTextBox
                  :Header="t('submit.download-hash')"
                  :PlaceholderText="t('submit.download-hash-placeholder')"
                  :Description="t('submit.download-hash-desc')"
                  v-model:Text="dl.hash" />
              </div>
            </div>
            <WinButton
              :Content="'+ ' + t('submit.download-add')"
              :IsEnabled="form.downloads.length < MAX_DOWNLOADS"
              @Click="addDownload" />
            <div v-if="form.downloads.length >= MAX_DOWNLOADS" class="submit-upload-hint">
              {{ t('submit.download-limit') }}
            </div>
          </div>

          <div class="submit-actions">
            <WinButton
              Style="AccentButtonStyle"
              :Content="loading ? t('submit.submitting') : t('submit.submit')"
              :IsEnabled="!loading"
              @Click="submit" />
            <WinButton
              v-if="hasDraft"
              Style="SubtleButtonStyle"
              :Content="t('submit.fallback-restore')"
              @Click="restoreDraft" />
          </div>

          <WinInfoBar
            v-if="message"
            class="submit-result"
            :IsOpen="true"
            :IsClosable="false"
            :Severity="ok ? 'Success' : 'Error'"
            :Title="messageTitle"
            :Message="message" />

          <!-- 兜底操作：重试 / 下载提交文件 / 复制 JSON / 跳 GitHub -->
          <div v-if="fallback" class="submit-fallback">
            <WinInfoBar
              :IsOpen="true"
              :IsClosable="false"
              Severity="Warning"
              :Title="t('submit.fallback-title')"
              :Message="t('submit.fallback-desc')" />
            <div class="submit-fallback-actions">
              <WinButton
                Style="AccentButtonStyle"
                :Content="loading ? t('submit.submitting') : t('submit.fallback-retry')"
                :IsEnabled="!loading"
                @Click="submit" />
              <WinButton
                :Content="t('submit.fallback-download')"
                @Click="downloadSubmission" />
              <WinButton
                :Content="copied ? t('submit.fallback-copied') : t('submit.fallback-copy')"
                @Click="copySubmission" />
              <WinButton
                :Content="t('submit.fallback-github')"
                @Click="openGithubSubmit" />
            </div>
            <WinTextBlock
              class="submit-fallback-hint"
              :Text="t('submit.fallback-github-hint')"
              TextWrapping="WrapWholeWords" />
          </div>
        </div>
      </div>
    </WinScrollViewer>
  </WinGrid>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue';
import WinGrid from '../../components/WinGrid.vue';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import WinTextBox from '../../components/WinTextBox.vue';
import WinComboBox from '../../components/WinComboBox.vue';
import WinButton from '../../components/WinButton.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import WinCheckBox from '../../components/WinCheckBox.vue';
import WinFlyout from '../../components/WinFlyout.vue';
import { useI18n } from '../../components/i18n/index';
import { apps, categories, platformName, platformVersionName, platforms } from '../data';
import type { SoftwarePlatform, SoftwarePlatformVersion } from '../data';
import { GithubImportError, importFromGithub, repoToId, toTagline } from '../githubImport';
import type { GithubImportResult } from '../githubImport';
import { SUBMIT_TIMEOUT_MS, orderedEndpoints, rememberEndpoint } from '../submitEndpoints';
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
import { CONTACT_PUBLIC_KEY } from '../feedback';
import { downloadUrlProblem } from '../downloadUrlRule';
const ICON_WARN_BYTES = 256 * 1024;
/** 提交失败后本地留存的 key（存 localStorage，刷新或过一段时间重试都不丢填写内容） */
const DRAFT_KEY = 'csh-submit-draft';
const REPO_NEW_FILE_URL = 'https://github.com/c1201y/ClassSoftwareHub/new/main/submissions';
// 联系方式公钥统一由 feedback.ts 的 CONTACT_PUBLIC_KEY 提供

const { t, locale } = useI18n();
const DOWNLOAD_KINDS = ['', 'file', 'page', 'netdisk', 'store'] as const;

interface DownloadDraft {
  platform: string;
  note: string;
  size: string;
  url: string;
  /** 校验值：纯十六进制（算法按位数识别，见 HASH_LENGTHS），选填 */
  hash: string;
  /** 下载方式索引：-1 自动 / 0 file / 1 page / 2 netdisk / 3 store（对应 DOWNLOAD_KINDS） */
  kindIndex: number;
}

const emptyDownload = (): DownloadDraft => ({ platform: '', note: '', size: '', url: '', hash: '', kindIndex: -1 });

const form = reactive({
  id: '',
  name: '',
  icon: '',
  category: '',
  tagline: '',
  description: '',
  /** 提交者联系方式：必填，本地加密后写进草稿 JSON（`_联系方式`）供审核时联系，不发布到站点 */
  contact: '',
  version: '',
  size: '',
  /** 支持的系统（platforms.json 的 key）；提交时拼出展示文本 system，并原样写入 platforms */
  platforms: [] as string[],
  /** 每个平台勾选的具体版本（platform key → version key[]），只用来拼 system 文本和恢复草稿 */
  platformVersions: {} as Record<string, string[]>,
  website: '',
  github: '',
  /** 开发者名称与开源协议：选填，详情页「详细信息」区展示（有值才显示） */
  author: '',
  license: '',
  notice: '',
  store: '',
  previews: [] as string[],
  downloads: [emptyDownload()] as DownloadDraft[]
});

/** 排序值单独用字符串接（WinTextBox 只收字符串），提交时再转数字 */
const sortText = ref('');

const loading = ref(false);
const message = ref('');
/** 结果提示条标题：成功 / 失败 / 已恢复，三种情况不一样，所以单独存 */
const messageTitle = ref('');
const ok = ref(false);

/** 提交服务连不上的兜底面板 */
const fallback = ref(false);
/** 兜底时留存的那份 payload */
const pending = ref<Record<string, unknown> | null>(null);
/** 本机是否还留着上次没提交成功的内容 */
const hasDraft = ref(false);
const copied = ref(false);

/** 分类下拉：分类列表直接取自 软件数据/categories.json，加分类不用改这里 */
const categoryIndex = ref(-1);
watch(categoryIndex, (index) => {
  form.category = index >= 0 && index < categories.length ? categories[index].key : '';
});

/** 系统多选下拉：左栏勾系统，右栏选它支持的版本；选项与顺序取自 软件数据/platforms.json */
const platformFlyoutOpen = ref(false);
const platformPickerRef = ref<HTMLElement | null>(null);
/** 右栏正在展示哪个系统的版本，点击左栏系统名或勾选时切换 */
const platformDetailKey = ref('');

const detailPlatform = computed<SoftwarePlatform | undefined>(() =>
  platforms.find((platform) => platform.key === platformDetailKey.value) ??
  platforms.find((platform) => form.platforms.includes(platform.key) && (platform.versions?.length ?? 0) > 0) ??
  platforms.find((platform) => (platform.versions?.length ?? 0) > 0) ??
  platforms[0]
);

/** 点左栏系统名：切到它的版本；还没选中的顺手勾上（取消要按左侧勾选框） */
function focusPlatform(key: string) {
  const platform = platforms.find((item) => item.key === key);
  if (!form.platforms.includes(key)) {
    const selected = new Set(form.platforms);
    selected.add(key);
    form.platforms = platforms.filter((item) => selected.has(item.key)).map((item) => item.key);
    if (platform?.versions?.length && !form.platformVersions[key]) form.platformVersions[key] = [];
  }
  if (platformDetailKey.value === key) return;
  platformDetailKey.value = key;
  // 不同系统的版本数量不一样，切换后右栏高度会变
  refreshPlatformFlyoutPosition();
}

/** 右栏单独展示版本，补上系统名，避免只看到「7」「10」不知道属于哪个系统 */
function versionLabel(platform: SoftwarePlatform, version: SoftwarePlatformVersion): string {
  const label = platformVersionName(version, locale);
  if (version.key === 'other' || !platform.versionRange) return label;
  return `${platformName(platform, locale)} ${label}`;
}
function formatPlatformRequirement(platform: (typeof platforms)[number], selectedKeys: string[]): string {
  const versions = platform.versions ?? [];
  if (!versions.length) return platform.name;

  const ordered = versions.filter((version) => version.key !== 'other');
  const picked = ordered.filter((version) => selectedKeys.includes(version.key));
  const hasOther = selectedKeys.includes('other');

  if (!picked.length) {
    return hasOther ? `${platform.name}（其他）` : t('submit.system-version-needed', { platform: platform.name });
  }

  if (!platform.versionRange) {
    return `${platform.name}（${picked.map((version) => version.name).join(' / ')}${hasOther ? ' / 其他' : ''}）`;
  }

  const start = ordered.indexOf(picked[0]);
  const isRange = picked.length >= 2 &&
    start + picked.length === ordered.length &&
    picked.every((version, index) => ordered[start + index] === version);
  const expression = isRange ? `${picked[0].name}+` : picked.map((version) => version.name).join(' / ');
  return `${platform.name} ${expression}${hasOther ? ' / 其他' : ''}`;
}
function formatPlatformRequirementDisplay(
  platform: (typeof platforms)[number],
  selectedKeys: string[]
): string {
  const versions = platform.versions ?? [];
  const name = platformName(platform, locale);
  if (!versions.length) return name;

  const ordered = versions.filter((version) => version.key !== 'other');
  const picked = ordered.filter((version) => selectedKeys.includes(version.key));
  const hasOther = selectedKeys.includes('other');
  const otherWord = t('common.other');
  const label = (version: SoftwarePlatformVersion) => platformVersionName(version, locale);
  const wrap = (inner: string) => (locale === 'en-US' ? ` (${inner})` : `（${inner}）`);

  if (!picked.length) {
    return hasOther ? `${name}${wrap(otherWord)}` : t('submit.system-version-needed', { platform: name });
  }

  if (!platform.versionRange) {
    return `${name}${wrap(picked.map(label).join(' / ') + (hasOther ? ` / ${otherWord}` : ''))}`;
  }

  const start = ordered.indexOf(picked[0]);
  const isRange = picked.length >= 2 &&
    start + picked.length === ordered.length &&
    picked.every((version, index) => ordered[start + index] === version);
  const expression = isRange ? `${label(picked[0])}+` : picked.map(label).join(' / ');
  return `${name} ${expression}${hasOther ? ` / ${otherWord}` : ''}`;
}

const selectedSystemText = computed(() =>
  platforms
    .filter((platform) => form.platforms.includes(platform.key))
    .map((platform) => formatPlatformRequirement(platform, form.platformVersions[platform.key] ?? []))
    .join(' / ')
);
const selectedSystemDisplay = computed(() =>
  platforms
    .filter((platform) => form.platforms.includes(platform.key))
    .map((platform) => formatPlatformRequirementDisplay(platform, form.platformVersions[platform.key] ?? []))
    .join(' / ')
);

const platformSummary = computed(() => selectedSystemDisplay.value || t('submit.system-placeholder'));
function clampPlatformPickerHeight() {
  const picker = platformPickerRef.value;
  const flyout = picker?.closest('.win-flyout') as HTMLElement | null;
  if (!picker || !flyout) return;
  const maxHeight = Number.parseFloat(flyout.style.maxHeight);
  // WinFlyout 固定 16px 上下内边距
  const available = Number.isFinite(maxHeight) && maxHeight > 0
    ? maxHeight - 32
    : window.innerHeight - 32;
  picker.style.maxHeight = `${Math.max(160, available)}px`;
}
function refreshPlatformFlyoutPosition() {
  if (!platformFlyoutOpen.value) return;
  nextTick(() => {
    if (!platformFlyoutOpen.value) return;
    clampPlatformPickerHeight();
    window.dispatchEvent(new Event('scroll'));
    // scroll 后 WinFlyout 异步重算高度，下一帧再按新的 max-height 收一次
    window.requestAnimationFrame(clampPlatformPickerHeight);
  });
}

// 重新打开时内容可能已经是全展开状态，也要先限高
watch(platformFlyoutOpen, (open) => {
  if (open) refreshPlatformFlyoutPosition();
});

/** 勾选平台后右栏切到它的版本；取消勾选保留已选版本，重新勾选还能接着用 */
function togglePlatform(key: string, checked: boolean) {
  const platform = platforms.find((item) => item.key === key);
  const keys = new Set(form.platforms);
  if (checked) {
    keys.add(key);
    focusPlatform(key);
    if (platform?.versions?.length && !form.platformVersions[key]) {
      form.platformVersions[key] = [];
    }
  } else {
    keys.delete(key);
  }
  form.platforms = platforms.filter((item) => keys.has(item.key)).map((item) => item.key);
}

/** 版本勾选后按 platforms.json 的顺序重排，拼出的 system 文本才稳定 */
function toggleVersion(platformKey: string, versionKey: string, checked: boolean) {
  const platform = platforms.find((item) => item.key === platformKey);
  const keys = new Set(form.platformVersions[platformKey] ?? []);
  if (checked) keys.add(versionKey);
  else keys.delete(versionKey);
  form.platformVersions[platformKey] = (platform?.versions ?? [])
    .filter((version) => keys.has(version.key))
    .map((version) => version.key);
  // 直接在右栏勾版本时顺手选中该系统，避免出现「选了版本但平台没选」的状态
  if (checked && !form.platforms.includes(platformKey)) {
    const selected = new Set(form.platforms);
    selected.add(platformKey);
    form.platforms = platforms.filter((item) => selected.has(item.key)).map((item) => item.key);
  }
}
const PLATFORM_ALIASES: Record<string, string[]> = {
  windows: ['windows'],
  macos: ['macos', 'mac os', 'osx', 'os x', 'mac'],
  linux: ['linux'],
  android: ['android'],
  ios: ['ios', 'iphone', 'ipad'],
  web: ['web', '网页']
};

function platformKeysFromText(value: string): string[] {
  const normalized = (value || '').toLowerCase();
  if (!normalized.trim()) return [];
  return platforms
    .filter((platform) => {
      const aliases = [platform.key, platform.name.toLowerCase(), ...(PLATFORM_ALIASES[platform.key] ?? [])];
      return aliases.some((alias) => alias && normalized.includes(alias));
    })
    .map((platform) => platform.key);
}
const ossReady = computed(() => hasOssUpload());

/** 下载方式下拉项（label 仅用于展示，索引对应 DOWNLOAD_KINDS） */
const downloadKindItems = [
  { label: t('submit.download-kind-auto') },
  { label: t('submit.download-kind-file') },
  { label: t('submit.download-kind-page') },
  { label: t('submit.download-kind-netdisk') },
  { label: t('submit.download-kind-store') }
];

const iconInput = ref<HTMLInputElement | null>(null);
const previewInput = ref<HTMLInputElement | null>(null);
const dlFileInput = ref<HTMLInputElement | null>(null);
const activeDlIndex = ref(-1);
const iconUploading = ref(false);
const previewUploading = ref(false);
const previewUploadName = ref('');
const previewUploadPct = ref(-1);
const previewUploadError = ref('');
const previewUploadTtl = ref('');
const brokenPreviews = ref(new Set<string>());
const dlUploading = ref<boolean[]>([]);
const uploadError = ref('');
const dlUploadError = ref<string[]>([]);
/** 大文件软提示（不阻止上传，只提醒会慢） */
const iconUploadWarn = ref('');
const dlUploadWarn = ref<string[]>([]);
/** 上传进度百分比（0-100；-1 = 尚未拿到进度，退回普通「上传中…」） */
const iconUploadPct = ref(-1);
const dlUploadPct = ref<number[]>([]);
const iconUploadTtl = ref('');
const dlUploadTtl = ref<string[]>([]);

/** 上传进度 → 百分数（0-100）；总量未知时返回 -1，由文案层回退 */
function toPercent(p: UploadProgress): number {
  if (!p.total || p.total <= 0) return -1;
  return Math.min(100, Math.max(0, (p.loaded / p.total) * 100));
}

/** 上传中按钮文案：有进度就带百分数，没有就退回普通文案 */
function uploadingText(percent: number): string {
  return percent >= 0 ? t('submit.uploading-percent', { percent: Math.round(percent) }) : t('submit.uploading');
}

/** 字节数 → 人类可读（只用于文案，取整到 MB/KB 足够） */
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

/** 大文件软提示：不阻止，只提醒会比较慢 */
function sizeWarn(file: File): string {
  return file.size > UPLOAD_WARN_BYTES
    ? t('submit.upload-large-warn', { size: humanSize(file.size) })
    : '';
}

/** 单个软件最多几个下载项（与 Worker 的 MAX_DOWNLOADS_PER_APP 同口径） */
const MAX_DOWNLOADS = 5;
/** 应用预览图最多 5 张，与服务端 MAX_PREVIEWS_PER_APP 同口径 */
const MAX_PREVIEWS = 5;
const PREVIEW_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp']);
const PREVIEW_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp']);

/** 预览图只接受本站托管的稳定读取地址，避免把任意外链或对象键写进软件数据 */
function isManagedPreviewUrl(raw: string): boolean {
  if (!raw || raw.length > 2048 || /[\u0000-\u0020\\]/.test(raw)) return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    if (url.pathname !== '/api/preview' || url.hash || url.username || url.password) return false;
    const keys = url.searchParams.getAll('k');
    if (keys.length !== 1 || Array.from(url.searchParams.keys()).some((key) => key !== 'k')) return false;
    const key = keys[0];
    const parts = key.split('/');
    if (key.length < 8 || key.length > 300 || parts.length < 3 || parts[0] !== 'preview') return false;
    if (key.includes('..') || key.includes('//') || key.includes('%')) return false;
    if (parts.some((part) => !part || part === '.' || part === '..' || !/^[a-z0-9._-]+$/i.test(part))) return false;
    if (/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069?#]/.test(key)) return false;
    return orderedEndpoints().some((base) => new URL(base).origin === url.origin);
  } catch {
    return false;
  }
}

function sanitizePreviewUrls(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw
    .filter((url): url is string => typeof url === 'string' && isManagedPreviewUrl(url.trim()))
    .map((url) => url.trim()))).slice(0, MAX_PREVIEWS);
}

function previewValidationError(): string {
  if (previewUploading.value) return t('submit.preview-error-uploading');
  if (form.previews.length > MAX_PREVIEWS) return t('submit.preview-limit');
  if (sanitizePreviewUrls(form.previews).length !== form.previews.length) {
    return t('submit.preview-error-invalid-url');
  }
  return '';
}

function isManagedUrl(url: string): boolean {
  return /^oss:\/\//i.test((url || '').trim());
}
function ttlText(minutes?: number): string {
  const n = Number(minutes);
  return Number.isFinite(n) && n > 0 ? t('submit.upload-ttl-warn', { minutes: n }) : '';
}

/** 上传失败 → 本地化文案；OSS 返回英文 / XML 原始报错，统一转换为可读文案后展示 */
function uploadErrorText(error: unknown, limitBytes = UPLOAD_MAX_BYTES): string {
  if (error instanceof OssUploadError) {
    if (error.code === 'too-large') {
      return t('submit.upload-server-limit', { limit: humanSize(limitBytes) });
    }
    if (error.code === 'sign-failed') {
      return t('submit.upload-sign-failed');
    }
    if (error.code === 'network' || error.code === 'aborted' || error.code === 'unreachable') {
      return t('submit.upload-network-error');
    }
    if (error.code === 'http') {
      return t('submit.upload-rejected', { detail: error.message });
    }
  }
  return t('submit.upload-failed', { message: error instanceof Error ? error.message : String(error) });
}

function pickIcon() {
  iconInput.value?.click();
}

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
  // 图标体积不应达数十 MB：解码本身会阻塞页面，且该体量的图片在 44 px 磁贴中毫无意义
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
    // 图标在站内仅以 44 / 72 px 显示，先在本地缩至 128 px 再上传：
    // 上传更快、存储更省、访客等待更短（详见 iconResize.ts）
    const file = await shrinkIcon(picked);
    if (file.size > ICON_WARN_BYTES) {
      iconUploadWarn.value = t('submit.upload-large-warn', { size: humanSize(file.size) });
    }
    // 图标使用 icon/ 前缀：小图，读取走公开的 /api/icon，不经过下载闸门
    const { url, orphanMinutes } = await uploadToOss(file, (p) => { iconUploadPct.value = toPercent(p); }, 'icon');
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

function pickPreviews() {
  previewInput.value?.click();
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
  if (!files.length || previewUploading.value || loading.value) return;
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
      if (!isManagedPreviewUrl(url)) {
        throw new Error(t('submit.preview-error-invalid-url'));
      }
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
  const file = input.files?.[0];
  input.value = '';
  const index = activeDlIndex.value;
  if (!file || index < 0) return;
  dlUploadError.value[index] = '';
  dlUploadWarn.value[index] = '';
  const blocked = sizeGuard(file);
  if (blocked) {
    dlUploadError.value[index] = blocked;
    return;
  }
  dlUploadWarn.value[index] = sizeWarn(file);
  dlUploading.value[index] = true;
  dlUploadPct.value[index] = -1;
  try {
    // 软件包走 upload/ 前缀：私有对象，回填的是 `oss://对象键`，
    // 详情页点下载时由 ossDownload.ts 换一张 15 分钟票据再取流。
    const { url, orphanMinutes } = await uploadToOss(file, (p) => { dlUploadPct.value[index] = toPercent(p); }, 'file');
    form.downloads[index].url = url;
    form.downloads[index].kindIndex = 1; // 本站直链 → 显式按「文件」处理（点击后在当前页直接下载，不跳转）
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

const addDownload = () => {
  // 按钮 UI 已禁用超限操作，此处再次校验：上限属于数据约定，不应仅依赖 UI 拦截
  if (form.downloads.length >= MAX_DOWNLOADS) return;
  form.downloads.push(emptyDownload());
};

const removeDownload = (index: number) => {
  if (form.downloads.length <= 1) return;
  form.downloads.splice(index, 1);
  // 并行状态数组必须同步删除，否则后续各项的上传中/进度/错误状态会整体错位
  dlUploading.value.splice(index, 1);
  dlUploadPct.value.splice(index, 1);
  dlUploadError.value.splice(index, 1);
  dlUploadWarn.value.splice(index, 1);
  dlUploadTtl.value.splice(index, 1);
};
const repoInput = ref('');
const reading = ref(false);
/** 默认只填空白字段；勾上后连已填内容一起覆盖 */
const overwrite = ref(false);
/** 默认取最新正式版；勾上后优先取最新的预发布版本（Beta / Alpha） */
const includePrerelease = ref(false);

const importError = ref('');
const importSummary = ref('');
const importFilled = ref<string[]>([]);
const importKept = ref<string[]>([]);
const importWarnings = ref<string[]>([]);

/** 上一次「一键读取」往各字段里写了什么：用来区分「用户手写的」和「上次自动填的」 */
let lastFilled: Record<string, string> = {};
/** 上一次「一键读取」填进去的下载链接（换行拼接） */
let lastDownloadUrls = '';

const resetImportReport = () => {
  importError.value = '';
  importSummary.value = '';
  importFilled.value = [];
  importKept.value = [];
  importWarnings.value = [];
};

/** 错误类型 → 文案 key（其余错误统一使用「网络错误」文案） */
const IMPORT_ERROR_KEY: Record<string, string> = {
  invalid: 'submit.import-error-invalid',
  'not-found': 'submit.import-error-notfound',
  'rate-limit': 'submit.import-error-ratelimit'
};

async function runImport() {
  if (reading.value) return;
  resetImportReport();

  if (!repoInput.value.trim()) {
    importError.value = t('submit.import-error-empty');
    return;
  }

  reading.value = true;
  try {
    applyImport(
      await importFromGithub(repoInput.value, {
        includePrerelease: includePrerelease.value,
        maxDownloads: 12
      })
    );
  } catch (error) {
    if (error instanceof GithubImportError && IMPORT_ERROR_KEY[error.kind]) {
      importError.value = t(IMPORT_ERROR_KEY[error.kind]);
    } else {
      importError.value = t('submit.import-error-network', {
        message: error instanceof Error ? error.message : String(error)
      });
    }
  } finally {
    reading.value = false;
  }
}

/** 把读取结果填进表单，并整理出一份「已填 / 已保留 / 需注意」的报告 */
function applyImport(result: GithubImportResult) {
  const { repo, release, downloads, system, facts, via } = result;
  const filled: string[] = [];
  const kept: string[] = [];
  const warnings: string[] = [];
  const put = (label: string, current: string, value: string, assign: (text: string) => void) => {
    const next = (value || '').trim();
    if (!next) return;
    const shown = current.trim();
    if (shown === next) {
      lastFilled[label] = next;
      kept.push(label);
      return;
    }
    const editedByUser = shown !== '' && shown !== lastFilled[label];
    if (editedByUser && !overwrite.value) {
      kept.push(label);
      return;
    }
    assign(next);
    lastFilled[label] = next;
    filled.push(label);
  };

  /** 上一次「一键读取」写进下载项的链接，用于判断当前下载项是否由用户手动填写 */
  const currentUrls = form.downloads.map((item) => item.url.trim()).filter(Boolean).join('\n');
  const downloadsEditedByUser = currentUrls !== '' && currentUrls !== lastDownloadUrls;

  // ── 软件 ID：由仓库名生成；与站内已有软件冲突时自动追加序号 ──────
  const takenIds = new Set(apps.map((app) => app.id));
  let suggestedId = repoToId(repo.repo);
  if (suggestedId && takenIds.has(suggestedId)) {
    let suffix = 2;
    while (takenIds.has(`${suggestedId}-${suffix}`) && suffix < 100) suffix += 1;
    const corrected = `${suggestedId}-${suffix}`;
    warnings.push(t('submit.import-id-taken', { id: suggestedId, newId: corrected }));
    suggestedId = corrected;
  }
  put(t('submit.id'), form.id, suggestedId, (text) => { form.id = text; });
  if (form.id.trim() && takenIds.has(form.id.trim())) {
    warnings.push(t('submit.import-id-duplicate', { id: form.id.trim() }));
  }

  // ── 文本字段 ──────────────────────────────────────────────────
  put(t('submit.name'), form.name, repo.repo, (text) => { form.name = text; });
  put(t('submit.tagline'), form.tagline, toTagline(repo.description), (text) => { form.tagline = text; });
  put(t('submit.description'), form.description, repo.description, (text) => { form.description = text; });
  put(t('submit.version'), form.version, release ? release.tagName : '', (text) => { form.version = text; });
  put(t('submit.system'), selectedSystemText.value, system, (text) => {
    const keys = platformKeysFromText(text);
    if (!keys.length) return;
    form.platforms = keys;
    form.platformVersions = {};
    let needsVersions = false;
    for (const key of keys) {
      const platform = platforms.find((item) => item.key === key);
      if (!platform?.versions?.length) continue;
      form.platformVersions[key] = [];
      needsVersions = true;
    }
    platformDetailKey.value = keys.find((key) =>
      (platforms.find((platform) => platform.key === key)?.versions?.length ?? 0) > 0
    ) ?? keys[0] ?? '';
    // GitHub 只能看出「支持哪些系统」，看不出具体版本，交给投稿人补选
    if (needsVersions) warnings.push(t('submit.import-warn-system-versions'));
  });
  put(t('submit.website'), form.website, repo.homepage, (text) => { form.website = text; });
  put(t('submit.github'), form.github, repo.htmlUrl, (text) => { form.github = text; });
  put(t('submit.license'), form.license, repo.license, (text) => { form.license = text; });
  put(t('submit.author'), form.author, repo.owner, (text) => { form.author = text; });
  if (filled.includes(t('submit.author'))) {
    warnings.push(t('submit.import-warn-author-owner', { owner: repo.owner }));
  }
  // 仓库主页为微软商店链接时，同时填写「商店下载」字段
  if (repo.homepage.includes('apps.microsoft.com')) {
    put(t('submit.store'), form.store, repo.homepage, (text) => { form.store = text; });
  }
  // 使用预发布版本时写入 notice，详情页会在下载区上方提示
  if (facts.usedPrerelease && release) {
    put(t('submit.notice'), form.notice, t('submit.import-notice-prerelease', { tag: release.tagName }), (text) => { form.notice = text; });
  }

  // ── 图标：GitHub 接口不提供软件图标，先以仓库所有者头像代替 ──
  const iconLabel = t('submit.icon');
  if (repo.ownerAvatar && form.icon.trim() !== repo.ownerAvatar &&
      (!form.icon.trim() || lastFilled[iconLabel] === form.icon.trim() || overwrite.value)) {
    form.icon = repo.ownerAvatar;
    lastFilled[iconLabel] = repo.ownerAvatar;
    filled.push(iconLabel);
    warnings.push(t('submit.import-warn-icon', { owner: repo.owner }));
  } else if (form.icon.trim()) {
    kept.push(iconLabel);
  }

  // ── 下载项 ────────────────────────────────────────────────────
  if (downloads.length > 0) {
    if (downloadsEditedByUser && !overwrite.value) {
      kept.push(t('submit.section-downloads'));
      warnings.push(t('submit.import-warn-downloads-kept'));
    } else {
      // 重新「一键读取」时保留表单中已填的校验值：同一链接的校验值原样带入（手动填写的哈希通常仍然有效）
      const hashByUrl = new Map(
        form.downloads.filter((item) => item.hash.trim()).map((item) => [item.url.trim(), item.hash.trim()])
      );
      form.downloads = downloads.map((item) => ({ ...item, hash: hashByUrl.get(item.url.trim()) ?? '', kindIndex: -1 }));
      lastDownloadUrls = form.downloads.map((item) => item.url.trim()).join('\n');
      filled.push(`${t('submit.section-downloads')}（${downloads.length}）`);
    }
  } else if (!facts.releaseFailed) {
    // 没有附件（没发过 Release，或 Release 里只有源码）→ 填 Release 页面链接
    const url = release ? release.htmlUrl : `${repo.htmlUrl}/releases/latest`;
    if (downloadsEditedByUser && !overwrite.value) {
      kept.push(t('submit.section-downloads'));
    } else {
      form.downloads = [{
        platform: t('submit.import-latest-platform'),
        note: t('submit.import-latest-note'),
        size: t('submit.import-web'),
        url,
        hash: '',
        kindIndex: -1
      }];
      lastDownloadUrls = url;
      filled.push(t('submit.section-downloads'));
    }
  }

  // ── 需要留意的地方 ────────────────────────────────────────────
  if (facts.releaseFailed) warnings.push(t('submit.import-warn-release-failed'));
  if (facts.noRelease) warnings.push(t('submit.import-warn-no-release'));
  if (facts.noAsset) warnings.push(t('submit.import-warn-no-asset'));
  if (facts.assetSkipped > 0) warnings.push(t('submit.import-warn-skipped', { count: facts.assetSkipped }));
  if (facts.truncated) warnings.push(t('submit.import-warn-truncated', { count: downloads.length }));
  if (facts.usedPrerelease && release) warnings.push(t('submit.import-warn-prerelease', { tag: release.tagName }));
  if (facts.newerPrereleaseTag) warnings.push(t('submit.import-warn-newer-prerelease', { tag: facts.newerPrereleaseTag }));
  if (repo.archived) warnings.push(t('submit.import-warn-archived'));

  // 地址栏统一成规范写法，方便用户核对
  repoInput.value = repo.htmlUrl;

  let summary = t('submit.import-summary', {
    repo: repo.fullName,
    version: release ? release.tagName : '—',
    count: downloads.length,
    via
  });
  if (repo.license) summary += ` ${t('submit.import-info-license', { license: repo.license })}`;

  importSummary.value = summary;
  importFilled.value = filled;
  importKept.value = kept;
  importWarnings.value = warnings;
}
function normalizeHash(raw: string): string {
  return raw
    .trim()
    .replace(/^(md5|sha-?1|sha-?224|sha-?256|sha-?384|sha-?512)\s*[:=]?\s*/i, '')
    .replace(/^0x/i, '')
    .replace(/[\s:]/g, '');
}
const HASH_LENGTHS = [32, 40, 56, 64, 96, 128];

function isHashLike(value: string): boolean {
  return /^[0-9a-f]+$/i.test(value) && HASH_LENGTHS.includes(value.length);
}
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
async function encryptContact(): Promise<string | null> {
  const contact = form.contact.trim();
  if (!contact) return null;
  try {
    const age = await import('age-encryption');
    const encrypter = new age.Encrypter();
    encrypter.addRecipient(CONTACT_PUBLIC_KEY);
    const ciphertext = await encrypter.encrypt(contact);
    return age.armor.encode(ciphertext);
  } catch {
    return ''; // 加密失败：由 buildPayload 给出专门提示
  }
}

async function buildPayload(): Promise<{ payload: Record<string, unknown> | null; error: string }> {
  const previewError = previewValidationError();
  if (previewError) return { payload: null, error: previewError };
  const contactField = await encryptContact();
  const payload: Record<string, unknown> = {
    id: form.id.trim(),
    name: form.name.trim(),
    icon: form.icon.trim(),
    category: form.category,
    tagline: form.tagline.trim(),
    description: form.description.trim(),
    version: form.version.trim(),
    size: form.size.trim(),
    // system 是详情页展示用的文本，由平台 + 版本拼出；platforms 是首页筛选用 key 数组
    system: selectedSystemText.value,
    platforms: [...form.platforms],
    website: form.website.trim(),
    github: form.github.trim(),
    author: form.author.trim(),
    license: form.license.trim(),
    notice: form.notice.trim(),
    store: form.store.trim(),
    sort: sortText.value.trim() === '' ? undefined : Number(sortText.value),
    downloads: form.downloads
      .filter((item) => item.url.trim())
      .map((item) => {
        const entry: Record<string, unknown> = {
          platform: item.platform.trim(),
          note: item.note.trim(),
          size: item.size.trim(),
          url: item.url.trim()
        };
        // 下载方式：用户显式选了（kindIndex >= 1，索引 0 是「自动」）才写 kind，
        // 否则交给详情页按链接自动推断
        const kind = DOWNLOAD_KINDS[item.kindIndex];
        if (kind) entry.kind = kind;
        // 校验值选填：归一化后为空则不写入该键，避免生成多余的 `"hash": ""`
        const hash = normalizeHash(item.hash);
        if (hash) entry.hash = hash;
        return entry;
      }),
    _系统版本: Object.fromEntries(
      form.platforms
        .filter((key) => (form.platformVersions[key]?.length ?? 0) > 0)
        .map((key) => [key, [...form.platformVersions[key]]])
    ),
    _联系方式: contactField
  };
  if (form.previews.length) payload.previews = [...form.previews];
  if (contactField === '') {
    return { payload: null, error: t('submit.error-encrypt') };
  }
  if (form.platforms.length === 0) {
    platformFlyoutOpen.value = true;
    return { payload: null, error: t('submit.error-system') };
  }
  // 平台有版本选项时必须至少选一个版本（不确定就选「其他」），否则「精细一点」就落空了
  const missingVersion = platforms.find((platform) =>
    form.platforms.includes(platform.key) &&
    (platform.versions?.length ?? 0) > 0 &&
    (form.platformVersions[platform.key]?.length ?? 0) === 0
  );
  if (missingVersion) {
    focusPlatform(missingVersion.key);
    platformFlyoutOpen.value = true;
    return { payload: null, error: t('submit.error-system-version', { platform: missingVersion.name }) };
  }
  const missing =
    !payload.id || !payload.name || !payload.category ||
    !payload.tagline || !payload.description || !payload._联系方式 ||
    !payload.system ||
    (payload.downloads as unknown[]).length === 0;
  if (missing) return { payload: null, error: '' };

  // 软件 ID 字符集：说明文字（submit.id-desc）已声明规则，但该值会被 CI 拼成写入路径，
  // 必须在此处校验（理由见 ID_PATTERN 的注释）。
  if (!ID_PATTERN.test(String(payload.id))) {
    return { payload: null, error: t('submit.error-id') };
  }
  if (payload.sort !== undefined && !Number.isFinite(payload.sort as number)) {
    return { payload: null, error: t('submit.error-sort') };
  }

  // 链接校验规则见 downloadUrlRule.ts（可独立跑用例）
  const downloadUrls = (payload.downloads as { url?: string }[]).map((item) => String(item.url || ''));
  if (downloadUrls.some((url) => downloadUrlProblem(url) === 'scheme')) {
    return { payload: null, error: t('submit.error-url-scheme') };
  }
  if (downloadUrls.some((url) => downloadUrlProblem(url) === 'invalid')) {
    return { payload: null, error: t('submit.error-url-invalid') };
  }

  // 校验值格式检查：填了就必须是合法写法 —— 写错的哈希比不写更糟（用户会照着核对下载文件）
  const downloadItems = payload.downloads as { hash?: string }[];
  const badHashIndex = downloadItems.findIndex((item) => item.hash && !isHashLike(item.hash));
  if (badHashIndex >= 0) {
    return { payload: null, error: t('submit.error-hash', { index: badHashIndex + 1 }) };
  }

  if (payload.sort === undefined) delete payload.sort;
  return { payload, error: '' };
}

/** 后端返回的结构化校验结果：按字段给出原因，以及「合法值有哪些」 */
interface SubmissionIssue {
  field?: string;
  level?: 'error' | 'warn';
  message?: string;
  hint?: string;
}
interface SubmissionReply {
  success?: boolean;
  message?: string;
  error?: string;
  /** 哪一栏不对（field 对应表单字段名），用于把提示写得更具体 */
  details?: SubmissionIssue[];
  /** 不阻断提交的提示，例如用了旧版分类 */
  warnings?: SubmissionIssue[];
}
async function postSubmission(base: string, payload: Record<string, unknown>): Promise<SubmissionReply> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/api/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const data = (await res.json()) as SubmissionReply;
    // 提交接口成功时返回 success、校验失败时返回 error，两者均缺失表示响应并非来自提交接口
    if (data?.success !== true && typeof data?.error !== 'string') {
      throw new Error(t('submit.error-unexpected'));
    }
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

/** 后端给的逐条提示拼成一段可读文本：先 error 消息，再逐条 field/hint */
function issueLines(list?: SubmissionIssue[]): string[] {
  // 后端理论上只会给数组，但一份坏掉的响应不该把整次提交变成「网络错误」，
  // 所以先收窄类型再 map（见 submit() 里 details 的处理）。
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => {
      const message = String(item?.message ?? '').trim();
      if (!message) return '';
      const hint = String(item?.hint ?? '').trim();
      return hint ? `· ${message}（${hint}）` : `· ${message}`;
    })
    .filter(Boolean);
}

/**
 * 提交失败时展示的文字。
 *
 * 后端的 `error` 只是把所有 details 用「；」拼起来的摘要，所以「摘要 + 逐条」
 * 等于同一段话贴两遍（多字段报错时尤其难读）。有 details 就按条显示：
 * 一条一行，短、能扫。没有 details（旧版接口）才退回那个 error 串。
 */
function formatReply(data: SubmissionReply): string {
  const lines = issueLines(
    Array.isArray(data.details) ? data.details.filter((item) => item?.level !== 'warn') : undefined
  );
  if (lines.length) return lines.join('\n');
  return String(data.error || '').trim() || t('submit.result-error');
}

/** 成功但带提示（例如旧版分类会在审核时被归入现行分类） */
function warningText(data: SubmissionReply): string {
  const lines = issueLines(data.warnings);
  return lines.length ? [t('submit.result-warnings-title'), ...lines].join('\n') : '';
}

/**
 * 把服务端的字段级错误落回表单状态：分类不对就清掉下拉选择，
 * 用户下次点提交前一定会重新选一次，而不是带着旧值反复撞同一个错误。
 */
function applyServerIssues(data: SubmissionReply) {
  if (!Array.isArray(data.details)) return;
  const bad = new Set(
    data.details
      .filter((item) => item?.level !== 'warn')
      .map((item) => String(item?.field ?? '').trim())
  );
  if (bad.has('category')) {
    categoryIndex.value = -1;
    form.category = '';
  }
}

function saveDraft(payload: Record<string, unknown>) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    hasDraft.value = true;
  } catch {
    // 隐私模式等场景写不进去，忽略
  }
}

function readDraft(): Record<string, unknown> | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // 清理失败可安全忽略：草稿残留不影响提交流程
  }
  hasDraft.value = false;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** 提交文件名：submissions/<id>-<本地时间戳>.json，和后台生成的草稿放在同一目录 */
function submissionFileName(id: string) {
  const now = new Date();
  return `${id}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
    + `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.json`;
}
function buildSubmissionFile(): { name: string; text: string } | null {
  const data = pending.value ?? readDraft();
  if (!data) return null;
  const id = String(data.id ?? 'submission');
  const now = new Date();
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} `
    + `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const body = {
    ...data,
    _提交时间: stamp,
    _原始ID冲突: apps.some((item) => item.id === id) || undefined
  };
  return { name: submissionFileName(id), text: JSON.stringify(body, null, 2) };
}

function downloadSubmission() {
  const file = buildSubmissionFile();
  if (!file) return;
  const blob = new Blob([file.text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copySubmission() {
  const file = buildSubmissionFile();
  if (!file) return;
  try {
    await navigator.clipboard.writeText(file.text);
    copied.value = true;
    window.setTimeout(() => { copied.value = false; }, 2000);
  } catch {
    copied.value = false;
  }
}

/** 打开 GitHub 新建文件页：没写权限时 GitHub 会引导 fork + 提 PR */
function openGithubSubmit() {
  const file = buildSubmissionFile();
  const url = file
    ? `${REPO_NEW_FILE_URL}?filename=${encodeURIComponent(file.name)}`
    : REPO_NEW_FILE_URL;
  window.open(url, '_blank', 'noopener');
}

/** 把一份 payload 填回表单（用于恢复上次没提交成功的内容） */
function applyPayload(data: Record<string, unknown>) {
  const text = (key: string) => String(data[key] ?? '');
  form.id = text('id');
  form.name = text('name');
  form.icon = text('icon');
  form.tagline = text('tagline');
  form.description = text('description');
  // 联系方式已加密提交，浏览器端无法解密回填；旧版明文草稿仍按原样恢复
  const contact = text('_联系方式');
  form.contact = contact.startsWith('-----BEGIN AGE') ? '' : contact;
  form.version = text('version');
  form.size = text('size');
  // 新草稿直接带 platforms；旧草稿只有 system 文本，按平台名反推后填回多选
  const savedPlatforms = Array.isArray(data.platforms)
    ? data.platforms.map((key) => String(key))
    : platformKeysFromText(text('system'));
  form.platforms = platforms
    .filter((platform) => savedPlatforms.includes(platform.key))
    .map((platform) => platform.key);

  // 版本勾选存在 `_系统版本`（审核用元数据）；旧草稿没有这一项，恢复后提示补选
  form.platformVersions = {};
  const savedVersions = data._系统版本 && typeof data._系统版本 === 'object' && !Array.isArray(data._系统版本)
    ? data._系统版本 as Record<string, unknown>
    : {};
  for (const platform of platforms) {
    if (!form.platforms.includes(platform.key) || !platform.versions?.length) continue;
    const saved = savedVersions[platform.key];
    const raw = Array.isArray(saved) ? saved.map((key) => String(key)) : [];
    form.platformVersions[platform.key] = platform.versions
      .filter((version) => raw.includes(version.key))
      .map((version) => version.key);
  }
  platformDetailKey.value = form.platforms.find((key) =>
    (platforms.find((platform) => platform.key === key)?.versions?.length ?? 0) > 0
  ) ?? form.platforms[0] ?? '';
  form.website = text('website');
  form.github = text('github');
  form.author = text('author');
  form.license = text('license');
  form.notice = text('notice');
  form.store = text('store');
  form.previews = sanitizePreviewUrls(data.previews);
  brokenPreviews.value.clear();
  previewUploadError.value = '';
  previewUploadTtl.value = '';
  sortText.value = data.sort === undefined || data.sort === null ? '' : String(data.sort);

  const downloads = Array.isArray(data.downloads) ? (data.downloads as Record<string, unknown>[]) : [];
  form.downloads = downloads.length
    ? downloads.map((item) => ({
        platform: String(item.platform ?? ''),
        note: String(item.note ?? ''),
        size: String(item.size ?? ''),
        url: String(item.url ?? ''),
        hash: String(item.hash ?? ''),
        kindIndex: DOWNLOAD_KINDS.indexOf((String(item.kind ?? '')) as (typeof DOWNLOAD_KINDS)[number])
      }))
    : [emptyDownload()];

  // 下拉 watch 会覆写 form.category，分类写入需在其后
  const key = text('category');
  categoryIndex.value = categories.findIndex((item) => item.key === key);
  form.category = key;
  nextTick(() => { form.category = key; });
}

/** 恢复上次没提交成功的内容 */
function restoreDraft() {
  const data = readDraft();
  if (!data) return;
  applyPayload(data);
  fallback.value = false;
  pending.value = null;
  ok.value = true;
  messageTitle.value = t('submit.fallback-restore-title');
  message.value = t('submit.fallback-restored');
}

async function submit() {
  if (loading.value) return;

  const built = await buildPayload();
  if (!built.payload) {
    ok.value = false;
    messageTitle.value = t('submit.result-error-title');
    message.value = built.error || t('submit.error-required');
    return;
  }
  const payload = built.payload;

  loading.value = true;
  message.value = '';
  messageTitle.value = '';
  fallback.value = false;

  let data: SubmissionReply | null = null;
  let failure = '';

  // 按顺序试每个入口：拿到提交接口的 JSON 就停手（成功或业务校验失败都算拿到了），
  // 只有这个入口不可用（连不上 / 超时 / 不是提交接口的响应）才换下一个。
  for (const base of orderedEndpoints()) {
    try {
      data = await postSubmission(base, payload);
      rememberEndpoint(base);
      break;
    } catch (error) {
      failure = error instanceof Error
        ? (error.name === 'AbortError'
            ? t('submit.error-timeout', { seconds: Math.round(SUBMIT_TIMEOUT_MS / 1000) })
            : error.message)
        : String(error);
    }
  }

  try {
    if (!data) throw new Error(failure || 'network');
    if (data.success) {
      ok.value = true;
      messageTitle.value = t('submit.result-success-title');
      // 旧版分类这类「放行但提示」的内容挂在成功消息后面，别让它悄悄消失
      message.value = [data.message || t('submit.result-success'), warningText(data)]
        .filter(Boolean)
        .join('\n');
      clearDraft();
      pending.value = null;
    } else {
      ok.value = false;
      messageTitle.value = t('submit.result-error-title');
      // 后端把「哪一栏不对 + 合法值有哪些」放在 details 里；拼到提示下面，
      // 省的投稿人对着「分类不合法」四个字猜（这张提示就是本次报修的起因）
      message.value = formatReply(data);
      applyServerIssues(data);
    }
  } catch (error) {
    // 连不上：提示 + 兜底（内容存本地，可重试，也可带去 GitHub 提交）
    ok.value = false;
    messageTitle.value = t('submit.result-error-title');
    message.value = t('submit.error-network', {
      message: error instanceof Error ? error.message : String(error)
    });
    fallback.value = true;
    pending.value = payload;
    saveDraft(payload);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.submit-page-root {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.submit-page-header {
  max-width: 1064px;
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

/* 分区卡片：把「基本信息 / 补充信息」各自圈成一张卡（与下载项卡片同风格），
   否则各分区输入框连成一片，难以区分归属 */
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
   而 WinTextBlock / .win-infobar-message 的基础样式是 white-space: normal，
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
</style>
