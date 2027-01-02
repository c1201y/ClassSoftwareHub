<template>
  <ToolShell :title="t('tool.hash.name')" :subtitle="t('tool.hash.subtitle')">
    <!-- 桌面 HashCheckWindow 是单列 StackPanel：输入源 → 校验值 → 四种哈希结果 -->
    <div class="desk-single">
      <!-- 输入源 + 主操作 -->
      <div class="hash-source">
        <WinToggleButton
          class="hash-mode"
          FontSize="13"
          :IsChecked="mode === 'text'"
          :Content="t('hash.mode-text')"
          @Click="mode = 'text'" />
        <WinToggleButton
          class="hash-mode"
          FontSize="13"
          :IsChecked="mode === 'file'"
          :Content="t('hash.mode-file')"
          @Click="mode = 'file'" />

        <template v-if="mode === 'text'">
          <WinTextBox
            v-model:Text="text"
            :AcceptsReturn="true"
            TextWrapping="Wrap"
            :IsSpellCheckEnabled="false"
            :PlaceholderText="t('hash.text-placeholder')"
            class="hash-textarea"
            FontFamily="Consolas, 'Courier New', monospace" />
        </template>

        <template v-else>
          <div
            class="hash-drop"
            :class="{ dragging }"
            role="button"
            tabindex="0"
            @click="pickFile"
            @keydown.enter.prevent="pickFile"
            @dragover.prevent="dragging = true"
            @dragleave.prevent="dragging = false"
            @drop.prevent="onDrop">
            <span class="hash-drop-icon" aria-hidden="true">&#xE8B7;</span>
            <span class="hash-drop-main">{{ fileName || t('hash.drop') }}</span>
            <span class="tool-hint">{{ t('hash.drop-hint') }}</span>
          </div>
          <input ref="fileInput" type="file" hidden @change="onPick" />
          <div v-if="fileSize" class="tool-hint">{{ fileSizeText }}</div>
        </template>

        <div v-if="error" class="hash-error">{{ error }}</div>

        <div class="desk-main-action">
          <WinButton
            Style="AccentButtonStyle"
            FontSize="13"
            :Content="busy ? t('hash.calculating') : t('hash.recalc')"
            :IsEnabled="!busy"
            @Click="computeNow" />
          <WinButton FontSize="13" :Content="t('hash.clear')" @Click="resetAll" />
        </div>
      </div>

      <!-- 校验值 + 结果 -->
        <WinSettingsCard :Header="t('hash.expect')" :Description="t('hash.expect-hint')">
          <WinTextBox
            v-model:Text="expected"
            :PlaceholderText="t('hash.expect-placeholder')"
            FontFamily="Consolas, 'Courier New', monospace" />
        </WinSettingsCard>

        <WinTextBlock class="tool-section-title" :Text="t('hash.result')" FontSize="14" FontWeight="600" />
        <div class="hash-list">
          <div v-for="row in rows" :key="row.key" class="hash-row" :class="{ 'is-match': row.status === 'match', 'is-miss': row.status === 'miss' }">
            <span class="hash-algo">{{ row.label }}</span>
            <span class="hash-value mono" :title="row.value || ''">{{ row.value || '—' }}</span>
            <span v-if="row.status" class="hash-chip" :class="row.status">
              {{ row.status === 'match' ? t('hash.match') : t('hash.mismatch') }}
            </span>
            <WinButton FontSize="13" Padding="10,0,10,0" :Content="t('common.copy')" :IsEnabled="!!row.value" @Click="copy(row.value, row.label)" />
          </div>
        </div>

        <WinInfoBar
          v-if="toast"
          class="tool-toast-inline"
          :IsOpen="true"
          :IsClosable="false"
          Severity="Success"
          :Message="toast" />
    </div>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import ToolShell from './ToolShell.vue';
import { md5 } from './md5';
import { useCopy } from './useCopy';
import WinButton from '../../components/WinButton.vue';
import WinTextBox from '../../components/WinTextBox.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import WinToggleButton from '../../components/WinToggleButton.vue';
import WinInfoBar from '../../components/WinInfoBar.vue';
import WinSettingsCard from '../../components/WinSettingsCard.vue';
import { useI18n } from '../../components/i18n/index';

const { t } = useI18n();
const { copy, toast } = useCopy();

const MAX_FILE = 256 * 1024 * 1024;
const encoder = new TextEncoder();

const mode = ref<'text' | 'file'>('text');
const text = ref('');
const expected = ref('');
const busy = ref(false);
const error = ref('');
const dragging = ref(false);

const fileInput = ref<HTMLInputElement | null>(null);
const fileName = ref('');
const fileSize = ref(0);
const lastFile = ref<File | null>(null);

const results = reactive<Record<string, string>>({ md5: '', sha1: '', sha256: '', sha512: '' });

const fileSizeText = computed(() => t('hash.file-size', { name: fileName.value, size: fmtSize(fileSize.value) }));

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(2)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function digest(algo: 'SHA-1' | 'SHA-256' | 'SHA-512', data: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest(algo, data as unknown as BufferSource);
  return toHex(buf);
}

async function run(bytes: Uint8Array | null): Promise<void> {
  if (!bytes) {
    for (const k of Object.keys(results)) results[k] = '';
    return;
  }
  if (!crypto.subtle) {
    error.value = t('hash.no-crypto');
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    results.md5 = md5(bytes);
    results.sha1 = await digest('SHA-1', bytes);
    results.sha256 = await digest('SHA-256', bytes);
    results.sha512 = await digest('SHA-512', bytes);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    busy.value = false;
  }
}

let timer: number | null = null;
function schedule(): void {
  if (timer) window.clearTimeout(timer);
  if (mode.value !== 'text') return;
  timer = window.setTimeout(() => {
    timer = null;
    void run(text.value ? encoder.encode(text.value) : null);
  }, 220);
}

watch(text, schedule);
watch(mode, () => {
  error.value = '';
  if (mode.value === 'text') schedule();
  else void run(null);
});

function pickFile(): void {
  fileInput.value?.click();
}

async function handleFile(file: File): Promise<void> {
  error.value = '';
  if (file.size > MAX_FILE) {
    error.value = t('hash.too-large', { size: fmtSize(MAX_FILE) });
    return;
  }
  fileName.value = file.name;
  fileSize.value = file.size;
  lastFile.value = file;
  busy.value = true;
  try {
    const buf = await file.arrayBuffer();
    await run(new Uint8Array(buf));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    busy.value = false;
  }
}

function onPick(ev: Event): void {
  const f = (ev.target as HTMLInputElement).files?.[0];
  if (f) void handleFile(f);
  (ev.target as HTMLInputElement).value = '';
}

function onDrop(ev: DragEvent): void {
  dragging.value = false;
  const f = ev.dataTransfer?.files?.[0];
  if (f) void handleFile(f);
}

function computeNow(): void {
  if (mode.value === 'text') void run(text.value ? encoder.encode(text.value) : null);
  else if (lastFile.value) void handleFile(lastFile.value);
}

function resetAll(): void {
  text.value = '';
  expected.value = '';
  fileName.value = '';
  fileSize.value = 0;
  lastFile.value = null;
  error.value = '';
  for (const k of Object.keys(results)) results[k] = '';
}

const EXPECT_LEN: Record<number, string> = { 32: 'md5', 40: 'sha1', 64: 'sha256', 128: 'sha512' };

const rows = computed(() => {
  const exp = expected.value.trim().toLowerCase().replace(/[^0-9a-f]/g, '');
  const hintKey = exp ? EXPECT_LEN[exp.length] : '';
  return [
    { key: 'md5', label: 'MD5', value: results.md5 },
    { key: 'sha1', label: 'SHA-1', value: results.sha1 },
    { key: 'sha256', label: 'SHA-256', value: results.sha256 },
    { key: 'sha512', label: 'SHA-512', value: results.sha512 },
  ].map((r) => {
    let status = '';
    if (exp && r.value) {
      if (hintKey && hintKey === r.key) status = r.value.toLowerCase() === exp ? 'match' : 'miss';
      else if (!hintKey && r.value.toLowerCase() === exp) status = 'match';
    }
    return { ...r, status };
  });
});

onBeforeUnmount(() => {
  if (timer) window.clearTimeout(timer);
});
</script>

<style scoped>
.hash-mode-row {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}

.hash-mode {
  min-width: 0;
}

.hash-textarea {
  min-height: 150px;
}

.hash-drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 150px;
  padding: 16px;
  border: 1px dashed var(--ControlStrokeColorDefaultBrush, rgba(0, 0, 0, 0.14));
  border-radius: 8px;
  cursor: pointer;
  text-align: center;
  transition: border-color 0.15s, background 0.15s;
}

.hash-drop.dragging,
.hash-drop:hover {
  border-color: var(--AccentFillColorDefaultBrush, #0067c0);
  background: var(--SubtleFillColorSecondaryBrush, rgba(0, 0, 0, 0.03));
}

.hash-drop-icon {
  font-family: 'SegoeFluentIcons', 'Segoe Fluent Icons';
  font-size: 26px;
  opacity: 0.7;
}

.hash-drop-main {
  font-weight: 600;
  word-break: break-all;
}

.hash-list {
  display: grid;
  gap: 6px;
}

.hash-row {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--SubtleFillColorSecondaryBrush, rgba(0, 0, 0, 0.02));
}

.hash-row.is-match {
  background: rgba(15, 123, 15, 0.08);
}

.hash-row.is-miss {
  background: rgba(196, 43, 28, 0.08);
}

.hash-algo {
  font-size: 12px;
  font-weight: 600;
  color: var(--TextFillColorSecondaryBrush, var(--muted));
}

.hash-value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
}

.hash-chip {
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.hash-chip.match {
  color: var(--SystemFillColorSuccessBrush, #0f7b0f);
  background: var(--SystemFillColorSuccessBackgroundBrush, rgba(15, 123, 15, 0.12));
}

.hash-chip.miss {
  color: var(--SystemFillColorCriticalBrush, #c42b1c);
  background: var(--SystemFillColorCriticalBackgroundBrush, rgba(196, 43, 28, 0.12));
}

.hash-expect {
  display: grid;
  gap: 6px;
  margin-top: 14px;
}

.hash-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.hash-error {
  margin-top: 10px;
  color: var(--SystemFillColorCriticalBrush, #c42b1c);
  font-size: 12.5px;
}

.tool-toast-inline {
  margin-top: 10px;
}
</style>
