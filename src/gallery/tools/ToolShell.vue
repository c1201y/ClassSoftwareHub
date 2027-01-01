<template>
  <!-- 所有内置工具的统一外壳：标题 + 说明 + 滚动区。
       返回入口由全局标题栏提供，页面内不再重复。
       每个工具页面只要 <ToolShell title="…" subtitle="…"> 自己的内容 </ToolShell> 即可。 -->
  <WinGrid class="tool-shell" RowDefinitions="Auto,*">
    <div class="tool-shell-header">
      <WinTextBlock
        AutomationProperties.HeadingLevel="Level1"
        FontSize="28"
        FontWeight="600"
        LineHeight="36"
        TextWrapping="NoWrap"
        :Text="title" />
      <WinTextBlock
        v-if="subtitle"
        class="tool-shell-subtitle"
        FontSize="14"
        Foreground="var(--TextFillColorSecondaryBrush, var(--text-secondary))"
        TextWrapping="Wrap"
        :Text="subtitle" />
    </div>
    <WinScrollViewer
      class="tool-shell-scroll"
      VerticalScrollBarVisibility="Auto"
      VerticalScrollMode="Auto">
      <div class="gallery-item-page tool-shell-body">
        <div class="gallery-page-content">
          <slot />
        </div>
      </div>
    </WinScrollViewer>
  </WinGrid>
</template>

<script setup lang="ts">
import WinGrid from '../../components/WinGrid.vue';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import './tool.css';

defineProps<{ title: string; subtitle?: string }>();
</script>

<style scoped>
.tool-shell {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.tool-shell-header {
  display: flex;
  flex-direction: column;
  gap: 6px;
  /* 与桌面页头一致：标题在左上，无页面内返回按钮 */
  width: min(100%, 1064px);
  margin-inline: auto;
  padding: 26px 36px 0;
}

.tool-shell-subtitle {
  max-width: 720px;
}

.tool-shell-scroll {
  grid-row: 2;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.tool-shell-body {
  padding-top: 20px;
  max-width: 1064px;
}

@media (max-width: 640px) {
  .tool-shell-header {
    padding: 12px 16px 0;
  }

  .tool-shell-body {
    padding-top: 16px;
  }
}
</style>
