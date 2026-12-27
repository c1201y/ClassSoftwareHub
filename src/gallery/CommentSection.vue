<!-- 评论区（可复用组件）
     数据来自 Twikoo 评论服务（见 src/gallery/twikoo.ts）：顶层评论 + 楼内回复两层、
     赞 / 踩、Markdown 预览、回复框、排序与翻页。界面完全使用本站 WinUIonWeb 的
     组件（WinTextBox / WinComboBox / WinButton）与主题变量，不加载 Twikoo 自带前端。 -->
<template>
  <section class="coments" :aria-label="heading">
    <header class="coments-head">
      <div class="coments-head-title">
        <h2 class="coments-heading">{{ heading }}</h2>
        <span v-if="!loading || total > 0" class="coments-total">{{ t('comments.count', { count: total }) }}</span>
      </div>
      <div class="coments-head-tools">
        <WinComboBox
          v-if="showSort"
          class="coments-sort"
          :ItemsSource="sortItems"
          DisplayMemberPath="name"
          v-model:SelectedIndex="sortIndex" />
        <WinButton
          Style="SubtleButtonStyle"
          :Content="t('comments.refresh')"
          :IsEnabled="!loading"
          @Click="reload" />
      </div>
    </header>

    <!-- 发表框 -->
    <div ref="composerRef" class="coments-composer">
      <div class="coments-composer-head">
        <span class="coments-composer-title">{{ composeTitle }}</span>
        <button
          v-if="replyTarget"
          type="button"
          class="coments-link-button"
          @click="cancelReply">{{ t('comments.cancel-reply') }}</button>
      </div>

      <div class="coments-meta-fields">
        <WinTextBox
          class="coments-meta-input"
          :PlaceholderText="t('comments.nick-placeholder')"
          :MaxLength="40"
          v-model:Text="meta.nick" />
        <WinTextBox
          class="coments-meta-input"
          :PlaceholderText="t('comments.mail-placeholder')"
          :MaxLength="100"
          v-model:Text="meta.mail" />
        <WinTextBox
          class="coments-meta-input"
          :PlaceholderText="t('comments.link-placeholder')"
          :MaxLength="200"
          v-model:Text="meta.link" />
      </div>

      <WinTextBox
        class="coments-input"
        AcceptsReturn
        MinHeight="120"
        :MaxLength="limitLength"
        :IsSpellCheckEnabled="false"
        :PlaceholderText="composerPlaceholder"
        v-model:Text="content" />

      <div v-if="previewing" class="coments-preview">
        <p v-if="!previewHtml" class="coments-preview-empty">{{ t('comments.preview-empty') }}</p>
        <div v-else class="coments-body-html" v-html="previewHtml"></div>
      </div>

      <div v-if="captchaUsable" ref="captchaRef" class="coments-captcha"></div>

      <p
        v-if="noticeText"
        class="coments-notice"
        :class="{ 'is-error': noticeKind === 'error' }"
        role="status">{{ noticeText }}</p>

      <div class="coments-composer-actions">
        <WinButton
          :Content="previewing ? t('comments.preview-hide') : t('comments.preview')"
          @Click="togglePreview" />
        <span class="coments-spacer" />
        <WinButton
          Style="AccentButtonStyle"
          :Content="sending ? t('comments.sending') : t('comments.send')"
          :IsEnabled="!sending"
          @Click="submit" />
      </div>
    </div>

    <!-- 列表状态 -->
    <p v-if="loading && comments.length === 0" class="coments-state" role="status">{{ t('comments.loading') }}</p>
    <div v-else-if="loadError && comments.length === 0" class="coments-state coments-state-error" role="alert">
      <span>{{ t('comments.load-failed', { message: loadError }) }}</span>
      <WinButton :Content="t('comments.retry')" @Click="reload" />
    </div>
    <p v-else-if="comments.length === 0" class="coments-state">{{ t('comments.empty') }}</p>

    <!-- 顶层评论 + 楼内回复 -->
    <div v-else class="coments-list">
      <article
        v-for="comment in comments"
        :id="anchorId(comment.id)"
        :key="comment.id"
        class="coments-item"
        :class="{ 'is-top': comment.top === true, 'is-master': comment.master === true }">
        <div class="coments-avatar-wrap">
          <img
            v-if="avatarOf(comment)"
            class="coments-avatar"
            :src="avatarOf(comment)"
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            @error="markAvatarBroken(comment)" />
          <span v-else class="coments-avatar coments-avatar-fallback" aria-hidden="true">{{ initialOf(comment) }}</span>
        </div>

        <div class="coments-main">
          <div class="coments-meta">
            <a
              v-if="userLinkOf(comment)"
              class="coments-nick"
              :href="userLinkOf(comment)"
              target="_blank"
              rel="noopener noreferrer nofollow ugc">{{ nickOf(comment) }}</a>
            <span v-else class="coments-nick">{{ nickOf(comment) }}</span>
            <span v-if="comment.master" class="coments-badge">{{ masterTag }}</span>
            <span v-if="comment.top" class="coments-badge">{{ t('comments.top') }}</span>
            <span v-if="comment.isSpam" class="coments-badge is-warn">{{ t('comments.reviewing') }}</span>
            <time
              v-if="comment.created"
              class="coments-time"
              :datetime="isoDate(comment.created)"
              :title="fullTime(comment.created)">{{ relativeTime(comment.created) }}</time>
          </div>

          <div class="coments-body">
            <div class="coments-body-html" v-html="htmlOf(comment)"></div>
            <div v-if="extrasOf(comment).length > 0" class="coments-extras">
              <span v-for="extra in extrasOf(comment)" :key="extra" class="coments-extra">{{ extra }}</span>
            </div>
          </div>

          <div class="coments-actions">
            <button
              type="button"
              class="coments-action"
              :class="{ 'is-active': comment.liked === true }"
              :aria-pressed="comment.liked === true"
              @click="vote(comment, 'up')">{{ likeLabel(comment) }}</button>
            <button
              v-if="showDislike"
              type="button"
              class="coments-action"
              :class="{ 'is-active': comment.disliked === true }"
              :aria-pressed="comment.disliked === true"
              @click="vote(comment, 'down')">{{ dislikeLabel(comment) }}</button>
            <button
              v-if="!comment.isSpam"
              type="button"
              class="coments-action"
              @click="startReply(comment, comment.id)">{{ t('comments.reply') }}</button>
          </div>

          <div v-if="comment.replies && comment.replies.length > 0" class="coments-replies-wrap">
            <button
              v-if="repliesHidden(comment)"
              type="button"
              class="coments-link-button coments-replies-toggle"
              @click="showReplies(comment.id)">{{ t('comments.show-replies', { count: comment.replies.length }) }}</button>
            <template v-else>
              <div class="coments-replies">
                <article
                  v-for="reply in comment.replies"
                  :id="anchorId(reply.id)"
                  :key="reply.id"
                  class="coments-reply">
                  <div class="coments-avatar-wrap">
                    <img
                      v-if="avatarOf(reply)"
                      class="coments-avatar"
                      :src="avatarOf(reply)"
                      alt=""
                      loading="lazy"
                      referrerpolicy="no-referrer"
                      @error="markAvatarBroken(reply)" />
                    <span v-else class="coments-avatar coments-avatar-fallback" aria-hidden="true">{{ initialOf(reply) }}</span>
                  </div>

                  <div class="coments-main">
                    <div class="coments-meta">
                      <a
                        v-if="userLinkOf(reply)"
                        class="coments-nick"
                        :href="userLinkOf(reply)"
                        target="_blank"
                        rel="noopener noreferrer nofollow ugc">{{ nickOf(reply) }}</a>
                      <span v-else class="coments-nick">{{ nickOf(reply) }}</span>
                      <span v-if="reply.master" class="coments-badge">{{ masterTag }}</span>
                      <span v-if="reply.isSpam" class="coments-badge is-warn">{{ t('comments.reviewing') }}</span>
                      <time
                        v-if="reply.created"
                        class="coments-time"
                        :datetime="isoDate(reply.created)"
                        :title="fullTime(reply.created)">{{ relativeTime(reply.created) }}</time>
                    </div>

                    <div class="coments-body">
                      <span v-if="reply.pid && reply.ruser" class="coments-reply-to">{{ t('comments.reply-label', { nick: reply.ruser }) }}</span>
                      <div class="coments-body-html" v-html="htmlOf(reply)"></div>
                    </div>

                    <div class="coments-actions">
                      <button
                        type="button"
                        class="coments-action"
                        :class="{ 'is-active': reply.liked === true }"
                        :aria-pressed="reply.liked === true"
                        @click="vote(reply, 'up')">{{ likeLabel(reply) }}</button>
                      <button
                        v-if="showDislike"
                        type="button"
                        class="coments-action"
                        :class="{ 'is-active': reply.disliked === true }"
                        :aria-pressed="reply.disliked === true"
                        @click="vote(reply, 'down')">{{ dislikeLabel(reply) }}</button>
                      <button
                        v-if="!reply.isSpam"
                        type="button"
                        class="coments-action"
                        @click="startReply(reply, comment.id)">{{ t('comments.reply') }}</button>
                    </div>
                  </div>
                </article>
              </div>
              <button
                v-if="comment.replies.length > 3"
                type="button"
                class="coments-link-button coments-replies-toggle"
                @click="hideReplies(comment.id)">{{ t('comments.hide-replies') }}</button>
            </template>
          </div>
        </div>
      </article>

      <div v-if="more" class="coments-more">
        <WinButton
          :Content="loadingMore ? t('comments.loading-more') : t('comments.more')"
          :IsEnabled="!loadingMore"
          @Click="loadMore" />
      </div>
      <div v-else-if="loadError" class="coments-state coments-state-error" role="alert">
        <span>{{ t('comments.load-failed', { message: loadError }) }}</span>
        <WinButton :Content="t('comments.retry')" @Click="reload" />
      </div>
    </div>

    <p class="coments-hint">{{ t('comments.hint') }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import WinButton from '../components/WinButton.vue';
import WinTextBox from '../components/WinTextBox.vue';
import WinComboBox from '../components/WinComboBox.vue';
import { useI18n } from '../components/i18n/index';
import {
  TwikooError,
  acquireCaptchaPayload,
  captchaAvailable,
  commentAvatar,
  commentDislikeCount,
  commentLikeCount,
  commentLimitLength,
  detectCaptchaProvider,
  fetchComments,
  fetchCommentsConfig,
  isTwikoo2,
  readCommentDraft,
  readCommentMeta,
  renderCommentMarkdown,
  sanitizeCommentHtml,
  saveCommentDraft,
  saveCommentMeta,
  submitComment,
  voteComment
} from './twikoo';
import type { CommentMeta, TwikooComment, TwikooConfig, TwikooSort } from './twikoo';

const props = defineProps<{
  /** Twikoo 的 url 字段：同一个值下的评论归为一串（如 /#/download/7-zip） */
  thread: string;
  /** 写进新评论的 title 字段 */
  title?: string;
  /** 评论区标题；缺省用 comments.section-title */
  heading?: string;
}>();

const { t, locale } = useI18n();

const SORT_KEYS: TwikooSort[] = ['newest', 'oldest', 'popular'];

const heading = computed(() => props.heading || t('comments.section-title'));
const config = ref<TwikooConfig>({});
const limitLength = computed(() => commentLimitLength(config.value));
const showSort = computed(() => isTwikoo2(config.value) && config.value.SHOW_ORDER !== 'false');
const showDislike = computed(() => isTwikoo2(config.value) && config.value.SHOW_DISLIKE !== 'false');
const sortIndex = ref(0);
const sort = computed<TwikooSort>(() => SORT_KEYS[sortIndex.value] ?? 'newest');
const sortItems = computed(() => SORT_KEYS.map((key) => ({ key, name: t(`comments.sort-${key}`) })));

const comments = ref<TwikooComment[]>([]);
const total = ref(0);
const more = ref(false);
const loading = ref(false);
const loadingMore = ref(false);
const loadError = ref('');

const meta = reactive<CommentMeta>(readCommentMeta());
const content = ref(readCommentDraft(props.thread));
const previewing = ref(false);
const previewHtml = computed(() => (previewing.value ? renderCommentMarkdown(content.value) : ''));
const replyTarget = ref<{ id: string; nick: string; rootId: string } | null>(null);
const noticeText = ref('');
const noticeKind = ref<'error' | 'success'>('success');
const sending = ref(false);
const composerRef = ref<HTMLElement | null>(null);
const captchaRef = ref<HTMLElement | null>(null);
const expandedReplies = ref<Record<string, boolean>>({});
const brokenAvatars = ref<Record<string, boolean>>({});
const voting = ref<Record<string, boolean>>({});

const captchaProvider = computed(() => detectCaptchaProvider(config.value));
const captchaUsable = computed(() => captchaAvailable(captchaProvider.value, config.value));

const masterTag = computed(() => {
  const tag = config.value.MASTER_TAG;
  return typeof tag === 'string' && tag ? tag : t('comments.master');
});

const composerPlaceholder = computed(() => {
  if (replyTarget.value) return t('comments.reply-placeholder', { nick: replyTarget.value.nick });
  const fromConfig = config.value.COMMENT_PLACEHOLDER;
  if (typeof fromConfig === 'string' && fromConfig.trim()) return fromConfig.replace(/<br>/g, '\n');
  return t('comments.placeholder');
});

const composeTitle = computed(() =>
  replyTarget.value
    ? t('comments.composer-title-reply', { nick: replyTarget.value.nick })
    : t('comments.composer-title')
);

const setNotice = (kind: 'error' | 'success', text: string) => {
  noticeKind.value = kind;
  noticeText.value = text;
};

const errorMessage = (err: unknown): string => {
  if (err instanceof TwikooError) {
    if (err.kind === 'timeout') return t('comments.error-timeout');
    if (err.kind === 'network') return t('comments.error-network');
    return err.message || t('comments.error-network');
  }
  return err instanceof Error && err.message ? err.message : String(err ?? '');
};

/* ────────────────────────────── 评论加载 ────────────────────────────── */

let loadSeq = 0;

const oldestCreated = (): number | undefined => {
  let oldest = Number.MAX_SAFE_INTEGER;
  for (const comment of comments.value) {
    if (comment.top) continue;
    if (typeof comment.created === 'number' && comment.created < oldest) oldest = comment.created;
  }
  return oldest === Number.MAX_SAFE_INTEGER ? undefined : oldest;
};

async function load(reset: boolean): Promise<void> {
  const seq = ++loadSeq;
  if (reset) {
    loading.value = true;
    loadError.value = '';
  } else {
    loadingMore.value = true;
  }
  try {
    const before = reset ? undefined : oldestCreated();
    const page = await fetchComments({
      url: props.thread,
      sort: sort.value,
      ...(before !== undefined ? { before } : {})
    });
    if (seq !== loadSeq) return;
    comments.value = reset ? page.data : [...comments.value, ...page.data];
    total.value = page.count;
    more.value = page.more;
    loadError.value = '';
  } catch (err) {
    if (seq !== loadSeq) return;
    loadError.value = errorMessage(err);
  } finally {
    if (seq === loadSeq) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

const reload = () => {
  if (loading.value) return;
  void load(true);
};

const loadMore = () => {
  if (loadingMore.value || loading.value) return;
  void load(false);
};

/* ────────────────────────────── 交互 ────────────────────────────── */

const isSameLink = (value: string) => /^https?:\/\//i.test(value.trim());
const userLinkOf = (comment: TwikooComment): string => {
  const raw = typeof comment.link === 'string' ? comment.link.trim() : '';
  return raw && isSameLink(raw) ? raw : '';
};

const withScheme = (raw: string): string => {
  const value = raw.trim();
  if (!value) return '';
  if (isSameLink(value)) return value;
  return `https://${value.replace(/^\/+/, '')}`;
};

const nickOf = (comment: TwikooComment): string => (comment.nick || '').trim() || t('comments.anonymous');

const anchorId = (id: string): string => `coment-${id}`;

const htmlOf = (comment: TwikooComment): string => sanitizeCommentHtml(comment.comment);

const extrasOf = (comment: TwikooComment): string[] => [comment.ipRegion, comment.os, comment.browser]
  .map((item) => (typeof item === 'string' ? item.trim() : ''))
  .filter(Boolean);

const avatarOf = (comment: TwikooComment): string => {
  if (brokenAvatars.value[comment.id]) return '';
  return commentAvatar(comment, config.value);
};

const initialOf = (comment: TwikooComment): string =>
  nickOf(comment).trim().slice(0, 1).toUpperCase() || '?';

const markAvatarBroken = (comment: TwikooComment) => {
  brokenAvatars.value = { ...brokenAvatars.value, [comment.id]: true };
};

const likeLabel = (comment: TwikooComment): string => {
  const count = commentLikeCount(comment);
  const base = comment.liked === true ? t('comments.liked') : t('comments.like');
  return count > 0 ? `${base} ${count}` : base;
};

const dislikeLabel = (comment: TwikooComment): string => {
  const count = commentDislikeCount(comment);
  const base = comment.disliked === true ? t('comments.disliked') : t('comments.dislike');
  return count > 0 ? `${base} ${count}` : base;
};

const vote = async (comment: TwikooComment, type: 'up' | 'down') => {
  if (!comment.id || voting.value[comment.id]) return;
  voting.value = { ...voting.value, [comment.id]: true };
  try {
    await voteComment(comment.id, type);
    if (type === 'up') {
      if (comment.liked === true) {
        comment.liked = false;
        comment.ups = Math.max(0, commentLikeCount(comment) - 1);
      } else {
        comment.liked = true;
        comment.ups = commentLikeCount(comment) + 1;
        if (comment.disliked === true) {
          comment.disliked = false;
          comment.downs = Math.max(0, commentDislikeCount(comment) - 1);
        }
      }
    } else if (comment.disliked === true) {
      comment.disliked = false;
      comment.downs = Math.max(0, commentDislikeCount(comment) - 1);
    } else {
      comment.disliked = true;
      comment.downs = commentDislikeCount(comment) + 1;
      if (comment.liked === true) {
        comment.liked = false;
        comment.ups = Math.max(0, commentLikeCount(comment) - 1);
      }
    }
  } catch (err) {
    setNotice('error', t('comments.submit-failed', { message: errorMessage(err) }));
  } finally {
    const next = { ...voting.value };
    delete next[comment.id];
    voting.value = next;
  }
};

const repliesHidden = (comment: TwikooComment): boolean => {
  const replies = comment.replies ?? [];
  return replies.length > 3 && expandedReplies.value[comment.id] !== true;
};

const showReplies = (id: string) => {
  expandedReplies.value = { ...expandedReplies.value, [id]: true };
};

const hideReplies = (id: string) => {
  const next = { ...expandedReplies.value };
  delete next[id];
  expandedReplies.value = next;
};

const startReply = (target: TwikooComment, rootId: string) => {
  replyTarget.value = { id: target.id, nick: nickOf(target), rootId };
  noticeText.value = '';
  void nextTick(() => {
    composerRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
};

const cancelReply = () => {
  replyTarget.value = null;
};

const togglePreview = () => {
  previewing.value = !previewing.value;
};

const submit = async () => {
  if (sending.value) return;
  const text = content.value.trim();
  if (!meta.nick.trim()) {
    setNotice('error', t('comments.nick-required'));
    return;
  }
  if (!text) {
    setNotice('error', t('comments.content-required'));
    return;
  }
  const limit = limitLength.value;
  if (limit > 0 && text.length > limit) {
    setNotice('error', t('comments.too-long', { max: limit }));
    return;
  }

  sending.value = true;
  noticeText.value = '';
  try {
    let captcha: Record<string, string> = {};
    if (captchaUsable.value && captchaRef.value) {
      captcha = await acquireCaptchaPayload(captchaProvider.value, config.value, captchaRef.value);
    }
    await submitComment({
      nick: meta.nick.trim(),
      mail: meta.mail.trim(),
      link: withScheme(meta.link),
      ua: navigator.userAgent,
      url: props.thread,
      href: window.location.href,
      title: props.title || document.title,
      comment: renderCommentMarkdown(text),
      markdown: text,
      pid: replyTarget.value ? replyTarget.value.id : '',
      rid: replyTarget.value ? replyTarget.value.rootId : '',
      ...captcha
    });
    // 发送成功：清空正文与回复目标，草稿同步清掉；昵称 / 邮箱 / 网址留着方便连发
    content.value = '';
    replyTarget.value = null;
    previewing.value = false;
    saveCommentDraft(props.thread, '');
    setNotice('success', t('comments.submit-ok'));
    void load(true);
  } catch (err) {
    setNotice('error', t('comments.submit-failed', { message: errorMessage(err) }));
  } finally {
    sending.value = false;
  }
};

/* ────────────────────────────── 时间 ────────────────────────────── */

const localDate = (created: number): Date | null => {
  const date = new Date(created);
  return Number.isNaN(date.getTime()) ? null : date;
};

const isoDate = (created?: number): string => {
  if (!created) return '';
  const date = localDate(created);
  return date ? date.toISOString() : '';
};

const fullTime = (created?: number): string => {
  if (!created) return '';
  const date = localDate(created);
  return date ? date.toLocaleString(locale === 'zh-CN' ? 'zh-CN' : 'en-US') : '';
};

const relativeTime = (created?: number): string => {
  if (!created) return '';
  const diff = Date.now() - created;
  if (diff < 0) return fullTime(created);
  const rtf = new Intl.RelativeTimeFormat(locale === 'zh-CN' ? 'zh-CN' : 'en-US', { numeric: 'auto' });
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return rtf.format(0, 'second');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.floor(hours / 24);
  if (days < 30) return rtf.format(-days, 'day');
  const months = Math.floor(days / 30);
  if (months < 12) return rtf.format(-months, 'month');
  return rtf.format(-Math.floor(days / 365), 'year');
};

/* ────────────────────────────── 顺序 / 生命周期 ────────────────────────────── */

watch(content, (text) => {
  saveCommentDraft(props.thread, text);
});

watch(
  () => [meta.nick, meta.mail, meta.link],
  () => {
    saveCommentMeta({ nick: meta.nick, mail: meta.mail, link: meta.link });
  }
);

watch(sortIndex, () => {
  void load(true);
});

// 详情页按 ref 复用：换一个软件就换一根评论串，清掉上一条的回复目标并重读
watch(
  () => props.thread,
  () => {
    replyTarget.value = null;
    content.value = readCommentDraft(props.thread);
    comments.value = [];
    total.value = 0;
    more.value = false;
    loadError.value = '';
    expandedReplies.value = {};
    brokenAvatars.value = {};
    noticeText.value = '';
    void load(true);
  }
);

onMounted(() => {
  void fetchCommentsConfig().then((loadedConfig) => {
    config.value = loadedConfig;
  });
  void load(true);
});

onBeforeUnmount(() => {
  loadSeq++; // 使还在路上的请求结果不落到已经卸下的页面
});
</script>

<style scoped>
.coments {
  margin-top: 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

/* ── 头部：标题 + 条数 + 排序 / 刷新 ─────────────────────────────── */
.coments-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.coments-head-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.coments-heading {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
  color: var(--text-primary);
}

.coments-total {
  font-size: 13px;
  line-height: 20px;
  color: var(--text-secondary);
}

.coments-head-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.coments-sort {
  width: 132px;
}

/* ── 发表框 ─────────────────────────────────────────────────────── */
.coments-composer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  border-radius: 8px;
  background: var(--card-bg, var(--ctrl-fill-default, rgba(255, 255, 255, 0.5)));
}

.coments-composer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.coments-composer-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-primary);
}

.coments-meta-fields {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.coments-meta-input,
.coments-input {
  width: 100%;
  min-width: 0;
}

.coments-preview {
  border: 1px dashed var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.2)));
  border-radius: 6px;
  padding: 10px 12px;
  background: var(--card-bg-secondary, var(--layer-default, rgba(0, 0, 0, 0.02)));
}

.coments-preview-empty {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.coments-captcha {
  min-height: 0;
}

.coments-notice {
  margin: 0;
  font-size: 13px;
  line-height: 19px;
  color: var(--text-secondary);
}

.coments-notice.is-error {
  color: var(--SystemFillColorCriticalBrush, #c42b1c);
}

.coments-composer-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.coments-spacer {
  flex: 1;
}

.coments-link-button {
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--accent-base, #005fb8);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
  text-align: left;
}

.coments-link-button:hover {
  text-decoration: underline;
}

.coments-link-button:focus-visible {
  outline: 2px solid var(--accent-base, #005fb8);
  outline-offset: 2px;
  border-radius: 2px;
}

/* ── 评论列表 ─────────────────────────────────────────────────────── */
.coments-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
}

.coments-item {
  display: flex;
  gap: 12px;
  padding: 16px 4px;
  border-bottom: 1px solid var(--stroke-divider, rgba(128, 128, 128, 0.16));
  min-width: 0;
}

.coments-item:last-child {
  border-bottom: none;
}

.coments-avatar-wrap {
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
}

.coments-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
  background: var(--ctrl-fill-default, rgba(128, 128, 128, 0.1));
  box-sizing: border-box;
}

.coments-avatar-fallback {
  font-size: 16px;
  font-weight: 600;
  line-height: 1;
  color: var(--accent-base, #005fb8);
  background: color-mix(in srgb, var(--accent-base, #005fb8) 14%, transparent);
}

.coments-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.coments-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}

.coments-nick {
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-primary);
  text-decoration: none;
  overflow-wrap: anywhere;
}

a.coments-nick:hover {
  text-decoration: underline;
}

.coments-badge {
  padding: 0 6px;
  border: 1px solid color-mix(in srgb, var(--accent-base, #005fb8) 25%, transparent);
  border-radius: 8px;
  font-size: 11px;
  line-height: 16px;
  color: var(--accent-base, #005fb8);
  background: color-mix(in srgb, var(--accent-base, #005fb8) 12%, transparent);
}

.coments-badge.is-warn {
  color: var(--SystemFillColorCautionBrush, #9d5d00);
  border-color: color-mix(in srgb, #9d5d00 25%, transparent);
  background: color-mix(in srgb, #9d5d00 12%, transparent);
}

.coments-time {
  font-size: 12px;
  line-height: 18px;
  color: var(--text-secondary);
}

.coments-body {
  font-size: 14px;
  line-height: 22px;
  color: var(--text-primary);
  overflow-wrap: anywhere;
  /* 全站默认禁止选中；评论正文要能复制 */
  user-select: text;
}

.coments-body :deep(*) {
  user-select: text;
}

.coments-body-html {
  min-width: 0;
}

.coments-body :deep(p) {
  margin: 0 0 6px;
}

.coments-body :deep(p:last-child) {
  margin-bottom: 0;
}

.coments-body :deep(a) {
  color: var(--accent-base, #005fb8);
  overflow-wrap: anywhere;
}

.coments-body :deep(img) {
  max-width: 100%;
  max-height: 360px;
  border-radius: 6px;
}

.coments-body :deep(blockquote) {
  margin: 6px 0;
  padding: 2px 10px;
  border-left: 3px solid var(--card-stroke, rgba(128, 128, 128, 0.3));
  color: var(--text-secondary);
}

.coments-body :deep(pre) {
  margin: 6px 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: var(--card-bg-secondary, rgba(128, 128, 128, 0.1));
  overflow-x: auto;
}

.coments-body :deep(code) {
  font-family: Consolas, 'Cascadia Mono', monospace;
  font-size: 13px;
}

.coments-body :deep(hr) {
  border: none;
  border-top: 1px solid var(--card-stroke, rgba(128, 128, 128, 0.25));
  margin: 8px 0;
}

.coments-body :deep(ul),
.coments-body :deep(ol) {
  margin: 4px 0;
  padding-left: 22px;
}

.coments-body :deep(table) {
  border-collapse: collapse;
}

.coments-body :deep(td),
.coments-body :deep(th) {
  border: 1px solid var(--card-stroke, rgba(128, 128, 128, 0.3));
  padding: 4px 8px;
}

.coments-extras {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 6px;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-secondary);
}

.coments-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-wrap: wrap;
  margin-left: -8px;
}

.coments-action {
  margin: 0;
  padding: 2px 8px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  transition: background-color 0.12s ease, color 0.12s ease;
}

.coments-action:hover {
  background: var(--subtle-secondary, rgba(128, 128, 128, 0.08));
  color: var(--text-primary);
}

.coments-action.is-active {
  color: var(--accent-base, #005fb8);
}

.coments-action:focus-visible {
  outline: 2px solid var(--accent-base, #005fb8);
  outline-offset: 1px;
}

/* ── 楼中回复 ─────────────────────────────────────────────────────── */
.coments-replies-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 2px;
}

.coments-replies-toggle {
  font-size: 12px;
}

.coments-replies {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding-left: 4px;
  border-left: 2px solid var(--card-stroke, var(--ctrl-border, rgba(0, 0, 0, 0.12)));
}

.coments-reply {
  display: flex;
  gap: 10px;
  padding: 8px 0 8px 10px;
  min-width: 0;
}

.coments-reply .coments-avatar-wrap {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
}

.coments-reply .coments-avatar {
  width: 28px;
  height: 28px;
  font-size: 12px;
}

.coments-reply .coments-main {
  gap: 4px;
}

.coments-reply-to {
  font-size: 13px;
  color: var(--text-secondary);
}

/* ── 状态 / 更多 / 提示 ─────────────────────────────────────────── */
.coments-state {
  margin: 0;
  padding: 20px 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  text-align: center;
  font-size: 13px;
  line-height: 20px;
  color: var(--text-secondary);
}

.coments-state-error {
  color: var(--SystemFillColorCriticalBrush, #c42b1c);
}

.coments-more {
  display: flex;
  justify-content: center;
  padding: 10px 0;
}

.coments-hint {
  margin: 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--text-secondary);
  opacity: 0.8;
}

@media (max-width: 640px) {
  .coments-meta-fields {
    grid-template-columns: 1fr;
  }

  .coments-sort {
    width: 110px;
  }

  .coments-item {
    gap: 10px;
  }
}
</style>
