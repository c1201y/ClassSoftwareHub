<template>
  <WinGrid class="settings-page-root" RowDefinitions="Auto,*">
    <div class="settings-page-head">
      <WinTextBlock
        class="settings-page-header"
        AutomationProperties.HeadingLevel="Level1"
        FontSize="28"
        FontWeight="600"
        LineHeight="36"
        Margin="0"
        TextWrapping="NoWrap"
        :Text="$t('text.settings')" />
      <span class="settings-connection">
        <span class="settings-connection-label">{{ $t('text.connection') }}</span>
        <span class="settings-connection-value">{{ connectionText }}</span>
      </span>
    </div>
    <WinScrollViewer
      class="settings-page-scroll"
      VerticalScrollBarVisibility="Auto"
      VerticalScrollMode="Auto">
      <div class="gallery-item-page settings-page-body">
        <div class="gallery-page-content">
          <WinTextBlock class="settings-section-title" :Text="$t('text.appearance')" />
          <div class="settings-controls">
            <WinExpander
              Height="70"
              :Header="$t('text.theme')"
              :Description="$t('text.choose-your-app-color-mode')"
              HeaderIcon="">
              <WinRadioButtons :SelectedIndex="themeIndex" @SelectionChanged="onThemeSelectionChanged">
                <WinRadioButton :Content="$t('text.use-system-setting')" />
                <WinRadioButton :Content="$t('text.light')" />
                <WinRadioButton :Content="$t('text.dark')" />
              </WinRadioButtons>
            </WinExpander>
            <WinExpander
              Height="70"
              :Header="$t('text.language')"
              :Description="$t('text.language-desc')">
              <WinRadioButtons :SelectedIndex="languageIndex" @SelectionChanged="onLanguageSelectionChanged">
                <WinRadioButton :Content="$t('text.language-system')" />
                <WinRadioButton :Content="$t('text.language-zh')" />
                <WinRadioButton :Content="$t('text.language-tw')" />
                <WinRadioButton :Content="$t('text.language-en')" />
              </WinRadioButtons>
            </WinExpander>
            <WinExpander
              v-if="isHostedInUwpWebView"
              Height="70"
              :Header="$t('text.material')"
              :Description="$t('text.choose-the-app-background-material')"
              HeaderIcon="&#xE2B1;">
              <WinRadioButtons :SelectedIndex="materialIndex" @SelectionChanged="onMaterialSelectionChanged">
                <WinRadioButton :Content="$t('text.mica')" />
                <WinRadioButton :Content="$t('text.acrylic')" />
              </WinRadioButtons>
            </WinExpander>
            <!-- 节日皮肤：可选模块（holidayTheme.ts） -->
            <WinExpander
              :Header="$t('text.holiday-skin')"
              :Description="$t('text.holiday-skin-desc')"
              Height="70">
              <WinToggleSwitch
                :IsOn="holidaySkinEnabled"
                :OnContent="$t('text.on')"
                :OffContent="$t('text.off')"
                @Toggled="onHolidaySkinToggled" />
            </WinExpander>
            <!-- 版本与更新：参照 Windows 11「Windows 更新」页的写法——
                 一行状态（已是最新 / 有可用更新）+ 上次检查时间 + 操作按钮 -->
            <WinExpander
              :Header="$t('text.version-updates')"
              :Description="$t('text.version-updates-desc')"
              Height="70">
              <div class="version-update">
                <div class="version-update-row">
                  <span class="version-status" :class="`is-${updateState}`">
                    <span class="version-status-dot" aria-hidden="true"></span>
                    <span class="version-status-text">{{ updateStatusText }}</span>
                  </span>
                  <div class="cache-actions">
                    <WinButton
                      :IsEnabled="!checkingUpdate"
                      :Content="checkingUpdate ? $t('text.update-checking') : $t('text.update-check')"
                      @Click="refreshUpdate(true)" />
                    <WinButton
                      Style="AccentButtonStyle"
                      :IsEnabled="!updating"
                      :Content="updateState === 'stale' ? $t('text.update-now') : $t('text.force-update')"
                      @Click="runUpdate" />
                  </div>
                </div>
                <p class="version-update-meta">
                  {{ $t('text.update-last-check', { time: lastCheckText, build: runningBuild }) }}
                </p>
              </div>
            </WinExpander>
            <WinExpander
              v-if="installAvailable"
              :Header="$t('text.install-app')"
              :Description="$t('text.install-app-desc')"
              Height="70">
              <div class="cache-actions">
                <WinButton
                  :IsEnabled="installState !== 'accepted'"
                  :Content="installState === 'accepted' ? $t('text.install-done') : $t('text.install-now')"
                  @Click="installApp" />
              </div>
            </WinExpander>
          </div>

          <WinTextBlock class="about-section-title" :Text="$t('text.about')" />
          <div class="about-controls">
            <WinExpander
              :Header="appTitle"
              :Description="copyrightText"
              Height="70">
              <!-- @vue-expect-error 上游 WinExpander 未导出插槽类型，运行时正常 -->
              <template #HeaderControls>
                <WinButton
                  @Click="openRepository"
                  :Content="$t('text.open-code-repository')" />
                <span class="about-repo-hint">· {{ $t('embed.accelerator-hint') }}</span>
                <WinTextBlock
                  :Text="versionText"
                  FontSize="14.4"
                  Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))" />
              </template>
              <div class="about-content">
                <WinHyperlinkButton
                  :NavigateUri="t('about.author-home-url')"
                  TargetName="_blank"
                  HorizontalAlignment="Left"
                  :Content="t('about.author-home')" />
                <WinHyperlinkButton
                  :NavigateUri="t('welcome.article-url')"
                  TargetName="_blank"
                  HorizontalAlignment="Left"
                  :Content="t('welcome.article')" />
                <!-- QQ 群链接：文字设置.ts 的 about.qq-group-url -->
                <WinHyperlinkButton
                  :NavigateUri="t('about.qq-group-url')"
                  TargetName="_blank"
                  HorizontalAlignment="Left"
                  :Content="t('about.qq-group')" />
                <WinHyperlinkButton
                  :NavigateUri="t('about.reward-url')"
                  TargetName="_blank"
                  HorizontalAlignment="Left"
                  :Content="t('about.reward')" />
                <!-- UI 组件库：文案见 文字设置.ts -->
                <WinHyperlinkButton
                  :NavigateUri="t('about.ui-kernel-url')"
                  TargetName="_blank"
                  HorizontalAlignment="Left"
                  :Content="t('about.ui-kernel')" />

                <div class="legal-links">
                  <WinButton
                    v-for="doc in legalDocLinks"
                    :key="doc.key"
                    HorizontalAlignment="Left"
                    :Content="doc.label"
                    @Click="openLegal(doc.key)" />
                </div>
              </div>
            </WinExpander>

            <!-- 鸣谢：由 鸣谢文本.ts 维护（开发/赞助两组） -->
            <div class="credits-card">
              <div class="credits-card-title">{{ pick(credits.title, credits.titleEn) }}</div>
              <div class="credits-card-intro">{{ pick(credits.intro, credits.introEn) }}</div>
              <template v-if="credits.people.length > 0">
                <div v-for="group in creditGroups" :key="group.key" class="credits-group">
                  <div class="credits-group-title">{{ pick(group.title, group.titleEn) }}</div>
                  <ul class="credits-people">
                    <li v-for="person in group.people" :key="person.name" class="credits-person">
                      <!-- 有 GitHub 账号的显示官方头像，没有则只保留占位宽度对齐文字；
                           链接地址与 GitHub 账号在根目录「鸣谢文本.ts」中维护 -->
                      <img
                        v-if="person.github"
                        class="credits-person-avatar"
                        :src="`https://github.com/${person.github}.png?size=64`"
                        :alt="person.github || pick(person.name, person.nameEn)"
                        loading="lazy"
                        @error="onAvatarError" />
                      <span v-else class="credits-person-avatar credits-person-avatar-empty" aria-hidden="true"></span>
                      <span class="credits-person-body">
                        <span class="credits-person-name-row">
                          <WinHyperlinkButton
                            v-if="person.url"
                            class="credits-person-link"
                            :NavigateUri="person.url"
                            TargetName="_blank"
                            Padding="0"
                            Margin="0"
                            :Content="person.github || pick(person.name, person.nameEn)" />
                          <span v-else class="credits-person-name">{{ person.github || pick(person.name, person.nameEn) }}</span>
                        </span>
                        <span v-if="person.note" class="credits-person-note">{{ pick(person.note, person.noteEn) }}</span>
                      </span>
                    </li>
                  </ul>
                </div>
              </template>
              <div v-else class="credits-empty">{{ pick(credits.empty, credits.emptyEn) }}</div>
            </div>

            <!-- 访问量与运行时长：独立板块，置于鸣谢下方 -->
            <div class="visitor-stat-card">
              <div class="visitor-stat-title">{{ t('settings.visitor-title') }}</div>
              <VisitorCounter class="visitor-stat-counter" />
              <!-- 运行时长起点：修改 SITE_LAUNCH_DATE -->
              <div class="visitor-stat-uptime">
                <span class="visitor-stat-uptime-label">{{ t('settings.uptime-label') }}</span>
                <span class="visitor-stat-uptime-value">{{ uptimeText }}</span>
              </div>
            </div>
          </div>

          <!-- 回声洞：独立分组，可展开；右侧弹出投稿面板 -->
          <WinTextBlock class="echo-section-title" :Text="$t('echo-cave.title')" />
          <div class="echo-controls">
            <EchoCaveCard />
          </div>
        </div>
      </div>
    </WinScrollViewer>
  </WinGrid>
  <GithubEmbedModal
    v-model:open="repoEmbedOpen"
    :github-url="repositoryUrl"
    :app-name="appTitle" />
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue';
import type { Ref } from 'vue';
import WinExpander from '../../components/WinExpander.vue';
import WinRadioButton from '../../components/WinRadioButton.vue';
import WinRadioButtons from '../../components/WinRadioButtons.vue';
import WinToggleSwitch from '../../components/WinToggleSwitch.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import WinButton from '../../components/WinButton.vue';
import WinHyperlinkButton from '../../components/WinHyperlinkButton.vue';
import GithubEmbedModal from '../../components/GithubEmbedModal.vue';
import WinGrid from '../../components/WinGrid.vue';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import VisitorCounter from '../VisitorCounter.vue';
import appManifest from '../../manifest.json';
import { useI18n } from '../../components/i18n/index';
import { toTraditional } from '../zhTw';
import credits from '../../../鸣谢文本';
// 法律三件套：内容与标题均在根目录「法律文本.ts」中维护
import legalDocs from '../../../法律文本';
import { useRouter } from 'vue-router';
import EchoCaveCard from '../EchoCaveCard.vue';
import { applyUpdate, checkForUpdate, runningBuild } from '../appUpdate';
import type { UpdateCheck } from '../appUpdate';
import { onInstallAvailability, promptInstallPwa } from '../pwaInstall';
import { readLocaleChoice, writeLocaleChoice, type LocaleChoice } from '../localeSetting';

const { t, locale } = useI18n();

const connectionFamily = ref<'ipv6' | 'ipv4' | 'unknown'>('unknown');
const connectionText = computed(() => {
  if (connectionFamily.value === 'ipv6') return t('text.connection-ipv6');
  if (connectionFamily.value === 'ipv4') return t('text.connection-ipv4');
  return t('text.connection-unknown');
});

const pick = (zh: string, en?: string) =>
  locale === 'en-US' && en ? en : locale === 'zh-TW' ? toTraditional(zh) : zh;
const zt = (text: string) => (locale === 'zh-TW' ? toTraditional(text) : text);

const creditGroups = computed(() =>
  credits.groupOrder
    .map((key) => ({
      key,
      title: credits.groupTitles[key],
      titleEn: credits.groupTitlesEn?.[key] ?? credits.groupTitles[key],
      people: credits.people.filter((person) => person.group === key),
    }))
    .filter((group) => group.people.length > 0),
);

// GitHub 头像加载失败（账号不存在或网络受限）时隐藏图片，保留占位框维持行对齐
const onAvatarError = (e: Event) => {
  (e.target as HTMLImageElement).style.visibility = 'hidden';
};

// App.vue 始终 provide 以下设置项（ref），这里按约定直接注入
const themeSetting = inject('themeSetting') as Ref<string>;
const materialSetting = inject('materialSetting') as Ref<string>;
const isHostedInUwpWebView = inject('isHostedInUwpWebView') as Ref<boolean>;
const holidaySkinEnabled = inject('holidaySkinEnabled') as Ref<boolean>;
const onHolidaySkinToggled = ({ IsOn }: { IsOn: boolean }) => {
  holidaySkinEnabled.value = IsOn;
};
const updateInfo = ref<UpdateCheck | null>(null);
const checkingUpdate = ref(false);
const updating = ref(false);
const lastCheckedAt = ref<Date | null>(null);

const refreshUpdate = async (force = false) => {
  if (checkingUpdate.value) return;
  checkingUpdate.value = true;
  try {
    updateInfo.value = await checkForUpdate(force);
    lastCheckedAt.value = new Date();
  } finally {
    checkingUpdate.value = false;
  }
};

const updateState = computed(() => {
  if (checkingUpdate.value) return 'checking';
  return updateInfo.value?.state ?? 'unknown';
});

const updateStatusText = computed(() => {
  if (checkingUpdate.value) return t('text.update-checking');
  const info = updateInfo.value;
  if (!info) return t('text.update-unknown');
  if (info.state === 'stale') {
    return t('text.update-available', { latest: info.latest, running: info.running });
  }
  return info.state === 'current' ? t('text.update-current') : t('text.update-unknown');
});

const lastCheckText = computed(() =>
  lastCheckedAt.value
    ? lastCheckedAt.value.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
    : '—'
);

const runUpdate = async () => {
  if (updating.value) return;
  updating.value = true;
  await applyUpdate();
};

const installAvailable = ref(false);
const installState = ref<'idle' | 'accepted' | 'dismissed' | 'unavailable'>('idle');
let stopInstallWatch: (() => void) | undefined;
const installApp = async () => {
  installState.value = await promptInstallPwa();
};

const themeOptions = ['system', 'light', 'dark'];const materialOptions = ['mica', 'acrylic'];
const themeIndex = computed(() => themeOptions.indexOf(themeSetting.value));
const materialIndex = computed(() => materialOptions.indexOf(materialSetting.value));
const onThemeSelectionChanged = ({ SelectedIndex }: { SelectedIndex: number }) => {
  themeSetting.value = themeOptions[SelectedIndex];
};
const onMaterialSelectionChanged = ({ SelectedIndex }: { SelectedIndex: number }) => {
  materialSetting.value = materialOptions[SelectedIndex];
};

const languageOptions: LocaleChoice[] = ['system', 'zh-CN', 'zh-TW', 'en-US'];
const languageChoice = ref<LocaleChoice>(readLocaleChoice());
const languageIndex = computed(() => Math.max(0, languageOptions.indexOf(languageChoice.value)));
const onLanguageSelectionChanged = ({ SelectedIndex }: { SelectedIndex: number }) => {
  const choice = languageOptions[SelectedIndex] ?? 'system';
  if (choice === languageChoice.value) return;
  languageChoice.value = choice;
  writeLocaleChoice(choice);
  window.location.reload();
};
const appTitle = t('app.title');
const currentYear = new Date().getFullYear();
const copyrightText = computed(() =>
  t('text.about-copyright', {
    year: currentYear,
    author: t(appManifest.author ?? 'app.author'),
    rights: t('text.all-rights-reserved')
  })
);
const versionText = t(appManifest.version ?? 'app.version');
const repoEmbedOpen = ref(false);
const repositoryUrl = computed(() => String(t('about.repository-url') || ''));
const openRepository = () => {
  if (!repositoryUrl.value) return;
  repoEmbedOpen.value = true;
};

// ── 法律三件套（#/agreement）：带 ?doc= 让条款页直接定位到对应文档 ──
const router = useRouter();
const legalDocLinks = computed(() =>
  legalDocs.map((doc) => ({
    key: doc.key,
    label: locale === 'en-US' ? doc.en.title : zt(doc.zh.title)
  }))
);
const openLegal = (key: string) => {
  router.push({ path: '/agreement', query: { doc: key } });
};
const SITE_LAUNCH_DATE = new Date(2026, 7, 29, 0, 0, 0); // 月份 0 起算，7 = 8 月
const nowTick = ref(Date.now());
let uptimeTimer: number | undefined;

const uptimeText = computed(() => {
  const diffMs = Math.max(0, nowTick.value - SITE_LAUNCH_DATE.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (locale === 'en-US') {
    if (days > 0) return `${days}d ${hours}h ${minutes}m ${seconds}s`;
    if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
    return `${minutes}m ${seconds}s`;
  }
  if (days > 0) return zt(`${days} 天 ${hours} 小时 ${minutes} 分 ${seconds} 秒`);
  if (hours > 0) return zt(`${hours} 小时 ${minutes} 分 ${seconds} 秒`);
  return zt(`${minutes} 分 ${seconds} 秒`);
});

onMounted(() => {
  nowTick.value = Date.now();
  uptimeTimer = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 1000);
  fetch('/api/conn', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const f = d && d.family;
      if (f === 'ipv6' || f === 'ipv4') connectionFamily.value = f;
    })
    .catch(() => {});
  void refreshUpdate();
  stopInstallWatch = onInstallAvailability((available) => {
    installAvailable.value = available;
  });
});

onBeforeUnmount(() => {
  if (uptimeTimer !== undefined) window.clearInterval(uptimeTimer);
  stopInstallWatch?.();
});
</script>

<style scoped>
.settings-page-root {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.settings-page-header {
  max-width: 1064px;
  margin: 0;
}

.settings-page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  width: min(100%, 1064px);
  margin-inline: auto;
  padding: 24px 36px 30px;
}

.settings-connection {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  color: var(--TextFillColorSecondaryBrush, var(--text-secondary));
  background: var(--ControlFillColorSecondaryBrush, rgba(128, 128, 128, 0.1));
}

.settings-connection-value {
  font-weight: 600;
  color: var(--TextFillColorPrimaryBrush, var(--text-primary));
}

@media (max-width: 640px) {
  .settings-page-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 20px 20px 24px;
  }
}

.settings-page-scroll {
  grid-row: 2;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.settings-page-body {
  padding-top: 0;
  /* 与页头同列（1064 含左右 36 内边距），卡片左边缘对齐页头文字 */
  max-width: 1064px;
}

.settings-section-title {
  font-size: 14px;
  font-weight: 600;
}

.settings-controls {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
  margin-bottom: 32px;
}

.settings-controls :deep(.win-expander),
.settings-controls :deep(.win-settings-card) {
  margin-bottom: 4px;
}

.cache-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.version-update {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.version-update-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.version-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-secondary);
}
.version-status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
  background: var(--text-secondary);
}
.version-status.is-current {
  color: #0f7b0f;
}
.version-status.is-current .version-status-dot {
  background: #0f7b0f;
}
.version-status.is-stale {
  color: var(--accent-base);
}
.version-status.is-stale .version-status-dot {
  background: var(--accent-base);
}
.version-status.is-checking .version-status-dot,
.version-status.is-unknown .version-status-dot {
  background: var(--text-secondary);
}
.version-update-meta {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}
:global(html.theme-dark) .version-status.is-current {
  color: #6ccb5f;
}
:global(html.theme-dark) .version-status.is-current .version-status-dot {
  background: #6ccb5f;
}

.cache-result-ok {
  color: #0f7b0f;
}

.cache-result-fail {
  color: #c42b1c;
}

:global(html.theme-dark) .cache-result-ok {
  color: #6ccb5f;
}

.about-section-title {
  font-size: 14px;
  font-weight: 600;
  margin-top: 32px;
}

.about-controls {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
}

/* 回声洞：独立分组标题 + 展开项容器（与「关于」区的排法一致） */
.echo-section-title {
  font-size: 14px;
  font-weight: 600;
  margin-top: 32px;
}

.echo-controls {
  display: flex;
  flex-direction: column;
  margin-top: 6px;
}

.echo-controls :deep(.win-expander) {
  margin-bottom: 4px;
}

.about-controls :deep(.win-expander-header-controls .win-btn) {
  white-space: nowrap;
}

/* 法律三件套链接行：三个按钮横排，窄屏自动换行 */
.legal-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.about-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 鸣谢卡片（文字在根目录「鸣谢文本.ts」） */
.credits-card {
  box-sizing: border-box;
  border: 1px solid var(--CardStrokeColorDefaultBrush, var(--card-stroke, rgba(128, 128, 128, 0.4)));
  border-radius: 8px;
  background: var(--CardBackgroundFillColorDefaultBrush, var(--card-bg, transparent));
  margin-top: 4px;
  padding: 12px 16px 14px;
}

.credits-card-title {
  color: var(--TextFillColorPrimaryBrush, var(--text-primary));
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.credits-card-intro {
  color: var(--TextFillColorSecondaryBrush, var(--text-secondary));
  font-size: 12px;
  line-height: 18px;
  margin-top: 2px;
}

.credits-people {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.credits-person {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 0;
}

/* GitHub 头像 36px 圆形；无账号的人只留同宽占位，让文字列对齐 */
.credits-person-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  flex: 0 0 auto;
}

.credits-person-avatar-empty {
  background: transparent;
}

.credits-person-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.credits-person-name-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.credits-person-name {
  color: var(--TextFillColorPrimaryBrush, var(--text-primary));
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
}

.credits-person .credits-person-link {
  padding: 0;
  min-height: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
  justify-content: flex-start;
}

.credits-person-note {
  color: var(--TextFillColorSecondaryBrush, var(--text-secondary));
  font-size: 13px;
  line-height: 20px;
}

.credits-empty {
  color: var(--TextFillColorSecondaryBrush, var(--text-secondary));
  font-size: 12px;
  margin-top: 8px;
}

/* 鸣谢分组：组标题 + 细分割线，行距与颜色沿用原有变量，深浅色主题自适应 */
.credits-group {
  margin-top: 10px;
}

.credits-group + .credits-group {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--CardStrokeColorDefaultBrush, var(--card-stroke, rgba(128, 128, 128, 0.28)));
}

.credits-group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--TextFillColorPrimaryBrush, var(--text-primary));
  font-size: 12.5px;
  font-weight: 600;
  line-height: 18px;
}

.credits-group-title::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--CardStrokeColorDefaultBrush, var(--card-stroke, rgba(128, 128, 128, 0.28)));
  opacity: 0.6;
}

.credits-group .credits-people {
  margin-top: 8px;
}

/* 关于页·鸣谢下方的访问量与运行时长板块：独立卡片，文字颜色跟随主题 */
.visitor-stat-card {
  margin-top: 6px;
  padding: 12px 16px;
  border: 1px solid var(--CardStrokeColorDefaultBrush, var(--card-stroke, rgba(128, 128, 128, 0.4)));
  border-radius: 8px;
  background: var(--CardBackgroundFillColorDefaultBrush, var(--card-bg, rgba(255, 255, 255, 0.04)));
  color: var(--TextFillColorPrimaryBrush, var(--text-primary, #1f1f1f));
}
.visitor-stat-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
  color: var(--TextFillColorPrimaryBrush, var(--text-primary, #1f1f1f));
}

/* 运行时长：与上面访问量用一条细分隔线隔开，同卡片内 */
.visitor-stat-uptime {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--CardStrokeColorDefaultBrush, var(--card-stroke, rgba(128, 128, 128, 0.25)));
  font-size: 13px;
  color: var(--TextFillColorPrimaryBrush, var(--text-primary, #1f1f1f));
}
.visitor-stat-uptime-label {
  opacity: 0.85;
}
.visitor-stat-uptime-value {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.about-repo-hint { font-size: 11px; color: var(--text-secondary, #666); margin-left: 6px; }
</style>
