<template>
  <WinGrid class="admin-root" RowDefinitions="Auto,*">
    <WinTextBlock AutomationProperties.HeadingLevel="Level1" FontSize="28" FontWeight="600"
      LineHeight="36" Margin="36,24,36,12" :Text="t('nav.admin')" />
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
              <WinButton :Content="t('admin.logout')" :IsEnabled="!busy" @click="signOut" />
            </template>
            <template v-else>
              <p>{{ t(apiAvailable ? 'admin.sign-in-note' : 'admin.manual-note') }}</p>
              <WinButton v-if="apiAvailable" Style="AccentButtonStyle" :Content="t('admin.sign-in')" @click="signIn" />
            </template>
          </section>

          <section class="admin-card" :aria-busy="loading">
            <h3>{{ t('admin.select-title') }}</h3>
            <label for="admin-app">{{ t('admin.app') }}</label>
            <select id="admin-app" :value="id" :disabled="busy" @change="chooseApp">
              <option value="">{{ t('admin.pick-app') }}</option>
              <option v-for="app in options" :key="app.id" :value="app.id">{{ app.label }}</option>
            </select>
            <p v-if="loading" role="status">{{ t('admin.loading') }}</p>
            <a v-if="id" :href="githubAppEditor(id)" target="_blank" rel="noopener noreferrer">{{ t('admin.manual') }} ↗</a>
            <p v-if="id && !login && !checking">{{ t('admin.manual-steps') }}</p>
            <WinButton v-if="login && id && !loading && !file" :Content="t('admin.retry')" :IsEnabled="!busy" @click="loadFile" />
          </section>

          <template v-if="file">
            <section class="admin-card">
              <div class="admin-row">
                <h3>{{ t('admin.edit-title') }}</h3>
                <label class="admin-toggle"><input v-model="advanced" type="checkbox" :disabled="busy" /> {{ t('admin.advanced') }}</label>
              </div>
              <template v-if="!advanced && parsed">
                <div class="admin-fields">
                  <label v-for="field in editableFields" :key="field">
                    {{ t(`admin.field-${field}`) }}
                    <textarea v-if="field === 'description'" :value="asText(parsed[field])" rows="3"
                      :disabled="busy" @input="changeField(field, $event)" />
                    <input v-else :value="asText(parsed[field])" :disabled="busy" @input="changeField(field, $event)" />
                  </label>
                </div>
                <h4>{{ t('admin.downloads') }}</h4>
                <p>{{ t('admin.download-note') }}</p>
                <div v-for="(download, index) in downloadItems" :key="index" class="admin-download">
                  <label>{{ t('admin.download-platform') }}
                    <input :value="asText(download.platform)" :disabled="busy" @input="changeDownload(index, 'platform', $event)" />
                  </label>
                  <label>{{ t('admin.download-url') }}
                    <input :value="asText(download.url)" :disabled="busy" @input="changeDownload(index, 'url', $event)" />
                  </label>
                </div>
                <WinButton :Content="t('admin.add-download')" :IsEnabled="!busy" @click="addDownload" />
              </template>
              <label v-else>
                {{ t('admin.json') }}
                <textarea v-model="text" class="admin-json" rows="14" spellcheck="false" :disabled="busy" />
              </label>
              <div class="admin-actions">
                <WinButton :Content="t('admin.reset')" :IsEnabled="dirty && !busy" @click="resetFile" />
                <WinButton :Content="t('admin.copy-json')" :IsEnabled="!busy" @click="copyJson" />
              </div>
            </section>

            <section class="admin-card" :aria-busy="busy">
              <h3>{{ t('admin.submit-title') }}</h3>
              <p>{{ t('admin.public-note') }}</p>
              <label>
                {{ t('admin.reason') }}
                <textarea v-model="reason" rows="3" maxlength="500" :disabled="busy" :placeholder="t('admin.reason-example')" />
              </label>
              <details v-if="changedFields.length">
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
              <WinButton v-if="login" Style="AccentButtonStyle" :Content="t(busy ? 'admin.submitting' : 'admin.submit')"
                :IsEnabled="dirty && !busy" @click="submit" />
            </section>
          </template>

          <div v-if="notice || prUrl" ref="feedback" class="admin-feedback" tabindex="-1" aria-live="polite">
            <WinInfoBar :IsOpen="true" :IsClosable="false" :Severity="noticeError ? 'Error' : 'Success'"
              :Message="t(prUrl ? 'admin.success' : notice)" />
            <a v-if="prUrl" :href="prUrl" target="_blank" rel="noopener noreferrer">{{ t('admin.view-pr') }} ↗</a>
            <WinButton v-if="notice === 'admin.error-stale'" :Content="t('admin.reload')" :IsEnabled="!busy" @click="reloadFile" />
          </div>
        </div>
      </div>
    </WinScrollViewer>
  </WinGrid>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
import WinGrid from '../../components/WinGrid.vue';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import WinButton from '../../components/WinButton.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import { useI18n } from '../../components/i18n/index';
import { apps, appName, categories, platforms } from '../data';
import { copyText } from '../feedback';
import { adminLoginUrl, AdminApiError, createAdminPullRequest, getAdminSession, githubAppEditor, loadAdminFile, logoutAdmin } from '../adminApi';
import type { AdminFile } from '../adminApi';
import { ADMIN_DATA_LIMIT, isAdminAppId, validateAdminApp } from '../adminValidation.mjs';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const editableFields = ['name', 'version', 'size', 'website', 'tagline', 'description'] as const;
const options = apps.filter((app) => isAdminAppId(app.id)).map((app) => ({ id: app.id, label: appName(app, locale) }))
  .sort((a, b) => a.label.localeCompare(b.label, locale));
const categoryKeys = new Set(categories.map(({ key }) => key));
const platformKeys = new Set(platforms.map(({ key }) => key));
const isOption = (value: unknown): value is string => options.some(({ id }) => id === value);
const draftKey = 'csh-admin-relogin-draft';
const selectionKey = 'csh-admin-selection';
const id = ref(isOption(route.query.app) ? route.query.app : '');
const login = ref('');
const checking = ref(!!adminLoginUrl);
const apiAvailable = ref(!!adminLoginUrl);
const loading = ref(false);
const busy = ref(false);
const file = ref<AdminFile | null>(null);
const text = ref('');
const reason = ref('');
const advanced = ref(false);
const prUrl = ref('');
const submittedText = ref('');
const notice = ref('');
const noticeError = ref(false);
const feedback = ref<HTMLElement>();
let loadSequence = 0;

function parse(value: string): Record<string, unknown> | null {
  try {
    const result = JSON.parse(value.replace(/^\uFEFF/, ''));
    return result && typeof result === 'object' && !Array.isArray(result) ? result : null;
  } catch { return null; }
}
const parsed = computed(() => parse(text.value));
const original = computed(() => parse(file.value?.text ?? ''));
const dirty = computed(() => !!file.value && text.value !== file.value.text && text.value !== submittedText.value && (
  !parsed.value || JSON.stringify(parsed.value) !== JSON.stringify(original.value)
));
const downloadItems = computed<Record<string, unknown>[]>(() => {
  const items = parsed.value?.downloads;
  return Array.isArray(items) && items.every((item) => item && typeof item === 'object' && !Array.isArray(item)) ? items : [];
});
const changedFields = computed(() => {
  if (!parsed.value || !original.value) return [];
  return [...new Set([...Object.keys(original.value), ...Object.keys(parsed.value)])].flatMap((name) => {
    const before = JSON.stringify(original.value?.[name], null, 2);
    const after = JSON.stringify(parsed.value?.[name], null, 2);
    return before === after ? [] : [{ name, before: before ?? '—', after: after ?? '—' }];
  });
});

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
    file.value = result;
    text.value = result.text;
    submittedText.value = '';
    advanced.value = !parse(text.value);
  } catch (error) {
    if (seq === loadSequence) showApiError(error);
  } finally {
    if (seq === loadSequence) loading.value = false;
  }
}

function chooseApp(event: Event) {
  const select = event.target as HTMLSelectElement;
  if (dirty.value && !window.confirm(t('admin.discard'))) {
    select.value = id.value;
    return;
  }
  ++loadSequence;
  id.value = select.value;
  loading.value = false;
  file.value = null;
  text.value = '';
  reason.value = '';
  prUrl.value = '';
  submittedText.value = '';
  notice.value = '';
  void loadFile();
}

async function reloadFile() {
  if (dirty.value && !window.confirm(t('admin.discard'))) return;
  file.value = null;
  text.value = '';
  await loadFile();
}

function resetFile() {
  if (!file.value || !window.confirm(t('admin.discard'))) return;
  text.value = file.value.text;
  advanced.value = !parse(text.value);
  notice.value = '';
}

const asText = (value: unknown) => typeof value === 'string' ? value : '';
const inputValue = (event: Event) => (event.target as HTMLInputElement).value;

function format(data: unknown) {
  const originalText = file.value?.text ?? '';
  const indent = originalText.match(/^([ \t]+)"/m)?.[1] ?? '  ';
  const lines = originalText.includes('\r\n') ? '\r\n' : '\n';
  return (originalText.startsWith('\uFEFF') ? '\uFEFF' : '')
    + JSON.stringify(data, null, indent).replace(/\n/g, lines) + (originalText.endsWith('\n') ? lines : '');
}

function changeField(field: typeof editableFields[number], event: Event) {
  if (parsed.value) text.value = format({ ...parsed.value, [field]: inputValue(event) });
}

function changeDownload(index: number, field: 'platform' | 'url', event: Event) {
  const current = downloadItems.value[index];
  if (!parsed.value || !current) return;
  const value = inputValue(event);
  const edited = { ...current, [field]: value };
  // A checksum belongs to the previous artifact and must not follow a new URL.
  if (field === 'url' && value !== current.url) {
    const previous = Array.isArray(original.value?.downloads) ? original.value.downloads[index] : undefined;
    if (previous?.url === value && typeof previous.hash === 'string') edited.hash = previous.hash;
    else delete edited.hash;
  }
  text.value = format({ ...parsed.value, downloads: downloadItems.value.map((item, i) => i === index ? edited : item) });
}

function addDownload() {
  if (!parsed.value) return;
  text.value = format({ ...parsed.value, downloads: [...downloadItems.value, { platform: '', url: '' }] });
}

async function copyJson() {
  showNotice(await copyText(text.value) ? 'admin.copied' : 'admin.copy-failed', false, false);
}

function signIn() {
  if (!adminLoginUrl) return;
  try { sessionStorage.setItem(selectionKey, id.value); } catch { /* Selection is optional. */ }
  if (file.value && dirty.value) {
    if (new TextEncoder().encode(text.value).length > ADMIN_DATA_LIMIT) { showNotice('admin.validation-too-large'); return; }
    try { sessionStorage.setItem(draftKey, JSON.stringify({ id: id.value, file: file.value, text: text.value, reason: reason.value })); }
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
    text.value = '';
    reason.value = '';
    prUrl.value = '';
    submittedText.value = '';
    notice.value = '';
  } catch (error) { showApiError(error); }
  finally { busy.value = false; }
}

async function submit() {
  if (!login.value || !file.value || !dirty.value || busy.value) return;
  let data: Record<string, unknown>;
  try { data = validateAdminApp(text.value, id.value, categoryKeys, platformKeys); }
  catch (error) { showNotice(`admin.validation-${(error as Error).message}`); return; }
  const explanation = reason.value.trim();
  if (Array.from(explanation).length < 2) { showNotice('admin.reason-required'); return; }
  const proposed = format(data);
  if (new TextEncoder().encode(proposed).length > ADMIN_DATA_LIMIT) { showNotice('admin.validation-too-large'); return; }
  busy.value = true;
  notice.value = '';
  try {
    prUrl.value = await createAdminPullRequest({ id: id.value, sha: file.value.sha, text: proposed, reason: explanation });
    submittedText.value = proposed;
    text.value = proposed;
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
          text.value = draft.text;
          reason.value = asText(draft.reason);
          advanced.value = !parsed.value;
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
.admin-card h3, .admin-card h4, .admin-card p, .admin-hero p { margin: 0; }
.admin-card p, .admin-hero p { color: var(--text-secondary); line-height: 1.6; }
.admin-card h3 { font-size: 17px; font-weight: 600; }
.admin-row, .admin-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.admin-row { width: 100%; justify-content: space-between; }
.admin-toggle { display: flex; align-items: center; gap: 6px; }
.admin-card a, .admin-feedback a { color: var(--AccentTextFillColorPrimaryBrush, var(--text-primary)); text-decoration: underline; }
.admin-card label:not(.admin-toggle) { display: grid; width: 100%; gap: 6px; font-size: 14px; }
.admin-card select, .admin-card textarea, .admin-card input:not([type='checkbox']) {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 7px 10px;
  color: var(--text-primary);
  background: var(--ctrl-fill-default, var(--card-bg));
  border: 1px solid var(--ctrl-border, #8888);
  border-bottom-color: var(--ControlStrongStrokeColorDefaultBrush, #888);
  border-radius: 4px;
  font: inherit;
}
.admin-card select { max-width: 440px; }
.admin-card textarea { resize: vertical; }
.admin-card textarea.admin-json, .admin-diff pre { font-family: Consolas, monospace; font-size: 13px; }
.admin-fields, .admin-download { display: grid; width: 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 14px; }
.admin-download { grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); }
.admin-card details { width: 100%; }
.admin-card summary { cursor: pointer; }
.admin-card ul { margin-bottom: 0; padding-inline-start: 20px; }
.admin-diff { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-block: 6px 12px; }
.admin-diff > div { padding: 8px; border-radius: 4px; background: var(--card-bg-secondary, #8881); }
.admin-diff pre { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 20em; overflow: auto; }
@media (max-width: 640px) {
  .admin-hero, .admin-card, .admin-feedback { padding: 16px; }
  .admin-fields, .admin-download, .admin-diff { grid-template-columns: 1fr; }
}
</style>
