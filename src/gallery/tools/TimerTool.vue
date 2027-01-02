<template>
  <ToolShell
    :title="t('tool.timer.name')"
    :subtitle="t('tool.timer.subtitle')">
    <div class="desk-split">
      <!-- 左：大字号计时（含毫秒）+ 底部居中主操作，对应 TimerToolPage.xaml DisplayHost -->
      <div class="desk-stage timer-stage">
        <div class="desk-stage-center">
          <div class="timer-readout" :class="{ done: finished }">
            <span class="timer-display">{{ display }}</span>
            <span class="timer-ms">.{{ msText }}</span>
          </div>
          <div v-if="mode === 'countdown'" class="timer-bar"><span :style="{ width: progress + '%' }"></span></div>
        </div>

        <div class="desk-main-action timer-actions">
          <WinButton
            class="timer-start"
            Style="AccentButtonStyle"
            :Content="running ? t('timer.pause') : (finished ? t('timer.restart') : t('timer.start'))"
            @Click="toggle" />
          <WinButton class="timer-reset" :Content="t('timer.reset')" @Click="reset" />
        </div>
      </div>

      <!-- 右：原生设置行，顺序 1:1 对应 TimerToolPage.xaml SettingsScroll -->
      <div class="desk-settings">
        <WinSelectorBar
          class="timer-modes"
          :Items="MODE_ITEMS"
          :SelectedItem="MODE_ITEMS[mode === 'countdown' ? 0 : 1]"
          @SelectionChanged="onModeChanged" />

        <template v-if="mode === 'countdown'">
          <div class="tool-hint timer-set-title">{{ t('timer.set-duration') }}</div>
          <WinSettingsCard :Header="t('timer.minute-field')">
            <WinNumberBox :Width="200" :Minimum="0" :Maximum="999" :SmallChange="1" :IsEnabled="!running" v-model:Value="min" />
          </WinSettingsCard>
          <WinSettingsCard :Header="t('timer.second-field')">
            <WinNumberBox :Width="200" :Minimum="0" :Maximum="59" :SmallChange="1" :IsEnabled="!running" v-model:Value="sec" />
          </WinSettingsCard>
          <WinSettingsCard :Header="t('timer.quick-duration')">
            <div class="timer-presets">
              <WinButton v-for="p in presets" :key="p" :Content="t('timer.minutes', { count: p })" :IsEnabled="!running" @Click="applyPreset(p)" />
            </div>
          </WinSettingsCard>
        </template>
      </div>
    </div>

    <div v-if="toast" class="tool-toast" role="status">{{ toast }}</div>
  </ToolShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import ToolShell from './ToolShell.vue';
import { useCopy } from './useCopy';
import WinButton from '../../components/WinButton.vue';
import WinNumberBox from '../../components/WinNumberBox.vue';
import WinSelectorBar from '../../components/WinSelectorBar.vue';
import WinSettingsCard from '../../components/WinSettingsCard.vue';
import { useI18n } from '../../components/i18n/index';

const { t } = useI18n();

const MODE_ITEMS = computed(() => [
  { Text: t('timer.countdown'), Tag: 'countdown' },
  { Text: t('timer.stopwatch'), Tag: 'stopwatch' }
]);
const onModeChanged = (sender: { SelectedItem?: { Tag?: string } } | null) => {
  const tag = sender?.SelectedItem?.Tag;
  if (tag === 'countdown' || tag === 'stopwatch') setMode(tag);
};
const { toast } = useCopy();

const mode = ref<'countdown' | 'stopwatch'>('countdown');
const presets = [1, 3, 5, 10, 15];

const min = ref(5);
const sec = ref(0);
const totalMs = ref(5 * 60 * 1000);
const remainingMs = ref(totalMs.value);
const elapsedMs = ref(0);
const running = ref(false);
const finished = ref(false);

let raf = 0;
let endAt = 0;
let startAt = 0;
let baseElapsed = 0;

const msText = computed(() => {
  const ms = mode.value === 'countdown' ? remainingMs.value : elapsedMs.value;
  return String(Math.max(0, Math.floor(ms % 1000))).padStart(3, '0');
});

const display = computed(() => {
  const ms = mode.value === 'countdown' ? remainingMs.value : elapsedMs.value;
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
});

const progress = computed(() => {
  if (mode.value === 'stopwatch') return 0;
  if (!totalMs.value) return 0;
  return Math.max(0, Math.min(100, (remainingMs.value / totalMs.value) * 100));
});

watch([min, sec], () => {
  const m = Math.max(0, min.value || 0);
  const s = Math.max(0, Math.min(59, sec.value || 0));
  totalMs.value = (m * 60 + s) * 1000;
  if (!running.value) {
    remainingMs.value = totalMs.value;
    finished.value = false;
  }
});

const applyPreset = (minutes: number) => {
  min.value = minutes;
  sec.value = 0;
  setMode('countdown');
};

const setMode = (m: 'countdown' | 'stopwatch') => {
  stopLoop();
  mode.value = m;
  running.value = false;
  finished.value = false;
  remainingMs.value = totalMs.value;
  elapsedMs.value = 0;
  baseElapsed = 0;
};

const tick = () => {
  const now = performance.now();
  if (mode.value === 'countdown') {
    remainingMs.value = Math.max(0, endAt - now);
    if (remainingMs.value <= 0) {
      finish();
      return;
    }
  } else {
    elapsedMs.value = baseElapsed + (now - startAt);
  }
  raf = requestAnimationFrame(tick);
};

const startLoop = () => {
  running.value = true;
  finished.value = false;
  const now = performance.now();
  if (mode.value === 'countdown') {
    endAt = now + remainingMs.value;
  } else {
    startAt = now;
  }
  raf = requestAnimationFrame(tick);
};

const stopLoop = () => {
  running.value = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
};

const toggle = () => {
  if (running.value) {
    const now = performance.now();
    if (mode.value === 'countdown') remainingMs.value = Math.max(0, endAt - now);
    else baseElapsed = elapsedMs.value;
    stopLoop();
    return;
  }
  if (finished.value) {
    remainingMs.value = totalMs.value;
    elapsedMs.value = 0;
    baseElapsed = 0;
    finished.value = false;
  }
  if (mode.value === 'countdown' && remainingMs.value <= 0) remainingMs.value = totalMs.value;
  startLoop();
};

const reset = () => {
  stopLoop();
  finished.value = false;
  remainingMs.value = totalMs.value;
  elapsedMs.value = 0;
  baseElapsed = 0;
};

const finish = () => {
  stopLoop();
  finished.value = true;
  remainingMs.value = 0;
  beep();
};

/** 用 Web Audio 现场合成提示音，不依赖任何音频文件 */
const beep = () => {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const now = ctx.currentTime;
    [0, 0.35, 0.7].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.3);
    });
    window.setTimeout(() => { void ctx.close(); }, 1600);
  } catch {
    /* 音频不可用时静默忽略 */
  }
};

onBeforeUnmount(stopLoop);
</script>

<style scoped>
.timer-modes {
  margin-bottom: 8px;
}

.timer-stage {
  padding: 28px 16px;
  min-height: 320px;
}

.timer-readout {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
  color: var(--text-primary);
}

.timer-display {
  font-size: 104px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  font-family: Consolas, 'Courier New', monospace;
}

.timer-ms {
  font-size: 44px;
  font-weight: 600;
  line-height: 1;
  margin-bottom: 10px;
  font-variant-numeric: tabular-nums;
  font-family: Consolas, 'Courier New', monospace;
}

.timer-readout.done {
  color: var(--accent-base, #0067C0);
  animation: timer-blink 0.9s steps(2, start) infinite;
}

@keyframes timer-blink {
  50% { opacity: 0.35; }
}

.timer-bar {
  width: 100%;
  max-width: 520px;
  height: 6px;
  border-radius: 3px;
  background: var(--ctrl-fill-secondary, rgba(0, 0, 0, 0.08));
  overflow: hidden;
}

.timer-bar span {
  display: block;
  height: 100%;
  background: var(--accent-base, #0067C0);
  transition: width 0.12s linear;
}

.timer-set-title {
  margin: 4px 0 2px;
}

/* 桌面 TimerToolPage.xaml：开始 220/52/26，重置 92/52 */
.timer-actions > .timer-start {
  min-width: 220px;
  height: 52px;
  border-radius: 26px;
}

.timer-actions > .timer-reset {
  min-width: 92px;
  height: 52px;
}

.timer-presets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  min-width: 300px;
}

@media (max-width: 640px) {
  .timer-display { font-size: 64px; }
  .timer-ms { font-size: 28px; }
}
</style>
