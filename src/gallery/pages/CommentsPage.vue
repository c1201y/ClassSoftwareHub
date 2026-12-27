<!-- 评论区页（#/comments）—— 独立的公共留言板：版式与反馈中心 / 提交页一致
     （页头 WinTextBlock + WinScrollViewer + .gallery-item-page 容器 + 顶部横幅）。
     评论本体在 CommentSection.vue，数据来自 Twikoo 评论服务（comment.hellocy.xyz）。 -->
<template>
  <WinGrid class="comments-page-root" RowDefinitions="Auto,*">
    <WinTextBlock
      class="comments-page-header"
      AutomationProperties.HeadingLevel="Level1"
      FontSize="28"
      FontWeight="600"
      LineHeight="36"
      Margin="36,24,36,12"
      TextWrapping="NoWrap"
      :Text="t('nav.comments')" />

    <WinScrollViewer
      class="comments-page-scroll"
      VerticalScrollBarVisibility="Auto"
      VerticalScrollMode="Auto">
      <div class="gallery-item-page comments-page-body">
        <div class="gallery-page-content">
          <section class="comments-hero">
            <div class="comments-hero-inner">
              <div class="comments-hero-main">
                <WinTextBlock
                  class="comments-hero-title"
                  AutomationProperties.HeadingLevel="Level2"
                  FontSize="40"
                  FontWeight="600"
                  LineHeight="48"
                  TextWrapping="Wrap"
                  :Text="t('comments.title')" />
                <WinTextBlock
                  class="comments-hero-desc"
                  FontSize="14"
                  LineHeight="22"
                  TextWrapping="Wrap"
                  :Text="t('comments.subtitle')" />
              </div>
            </div>
          </section>

          <CommentSection thread="/#/comments" :title="t('nav.comments')" />
        </div>
      </div>
    </WinScrollViewer>
  </WinGrid>
</template>

<script setup lang="ts">
import WinGrid from '../../components/WinGrid.vue';
import WinScrollViewer from '../../components/WinScrollViewer.vue';
import WinTextBlock from '../../components/WinTextBlock.vue';
import { useI18n } from '../../components/i18n/index';
import CommentSection from '../CommentSection.vue';

const { t } = useI18n();
</script>

<style scoped>
.comments-page-root {
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.comments-page-header {
  max-width: 1064px;
}

.comments-page-scroll {
  grid-row: 2;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

.comments-page-body {
  padding-top: 0;
  max-width: 1064px;
}

.comments-hero {
  position: relative;
  overflow: hidden;
  margin-top: 4px;
  padding: 36px 28px 40px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background:
    linear-gradient(
      100deg,
      var(--accent-fill-rest, rgba(0, 95, 184, 0.16)) 0%,
      var(--card-bg-secondary, var(--layer-default, rgba(0, 0, 0, 0.02))) 58%,
      var(--card-bg, var(--ctrl-fill-default, rgba(255, 255, 255, 0.5))) 100%
    );
}

.comments-hero-inner {
  position: relative;
  z-index: 1;
}

.comments-hero-main {
  min-width: 0;
  max-width: 680px;
}

.comments-hero-title {
  display: block;
  margin-bottom: 14px;
  color: var(--text-primary);
}

.comments-hero-desc {
  display: block;
  color: var(--text-secondary);
}

@media (max-width: 640px) {
  .comments-hero {
    padding: 24px 20px 28px;
  }

  .comments-hero-title {
    font-size: 28px;
    line-height: 36px;
  }
}
</style>
