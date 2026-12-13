<template>
  <div
    ref="containerRef"
    class="win-refresh-container"
    :class="{ 'refreshing': isRefreshing }"
    @touchstart="handleTouchStart"
    @touchmove="handleTouchMove"
    @touchend="handleTouchEnd"
    @mousedown="handleMouseDown"
  >
    <!-- RefreshVisualizer slot -->
    <div
      class="refresh-visualizer-host"
      :style="visualizerStyle"
    >
      <slot name="visualizer">
        <WinRefreshVisualizer
          :refreshState="currentRefreshState"
          @refreshStateChanged="handleRefreshStateChanged"
        />
      </slot>
    </div>

    <!-- Scrollable content -->
    <WinScrollViewer
      ref="contentRef"
      class="refresh-container-content"
      :style="contentStyle"
      VerticalScrollMode="Auto"
      VerticalScrollBarVisibility="Auto"
      HorizontalScrollMode="Disabled"
      HorizontalScrollBarVisibility="Disabled"
      @ViewChanged="onContentViewChanged"
    >
      <slot></slot>
    </WinScrollViewer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import WinScrollViewer from './WinScrollViewer.vue'
import WinRefreshVisualizer from './WinRefreshVisualizer.vue'

interface Props {
  pullThreshold?: number
  visualizer?: unknown
}

const props = withDefaults(defineProps<Props>(), {
  pullThreshold: 100
})

const emit = defineEmits<{
  refreshRequested: [args: RefreshRequestedEventArgs]
}>()

interface RefreshRequestedEventArgs {
  getDeferral(): Deferral
}

interface Deferral {
  complete(): void
}

enum RefreshVisualizerState {
  Idle = 0,           // 空闲状态
  Peeking = 1,        // 开始拉取
  Interacting = 2,    // 用户正在拉取
  Pending = 3,        // 达到阈值，等待释放
  Refreshing = 4      // 正在刷新
}

const containerRef = ref<HTMLElement | null>(null)
const contentRef = ref<InstanceType<typeof WinScrollViewer>>()
const contentScrollTop = ref(0)
const currentRefreshState = ref<RefreshVisualizerState>(RefreshVisualizerState.Idle)
const isRefreshing = ref(false)
const pullDistance = ref(0)
const startY = ref(0)
const isDragging = ref(false)
const deferralCallbacks = ref<(() => void)[]>([])

const visualizerStyle = computed(() => ({
  height: `${Math.min(pullDistance.value, props.pullThreshold * 1.5)}px`,
  opacity: pullDistance.value > 0 ? 1 : 0,
  transform: `translateY(${Math.max(0, pullDistance.value - props.pullThreshold)}px)`
}))

const contentStyle = computed(() => ({
  transform: `translateY(${pullDistance.value}px)`,
  transition: isDragging.value ? 'none' : 'transform 0.3s ease-out'
}))

const handleTouchStart = (e: TouchEvent) => {
  if (isRefreshing.value) return

  const scrollTop = contentScrollTop.value
  if (scrollTop === 0) {
    startY.value = e.touches[0].clientY
    isDragging.value = true
    currentRefreshState.value = RefreshVisualizerState.Peeking
  }
}

const handleTouchMove = (e: TouchEvent) => {
  if (!isDragging.value || isRefreshing.value) return

  const currentY = e.touches[0].clientY
  const diff = currentY - startY.value

  if (diff > 0) {
    e.preventDefault()
    pullDistance.value = Math.min(diff * 0.5, props.pullThreshold * 1.5)

    if (pullDistance.value >= props.pullThreshold) {
      currentRefreshState.value = RefreshVisualizerState.Pending
    } else if (pullDistance.value > 0) {
      currentRefreshState.value = RefreshVisualizerState.Interacting
    }
  }
}

const handleTouchEnd = () => {
  if (!isDragging.value || isRefreshing.value) return

  isDragging.value = false

  if (pullDistance.value >= props.pullThreshold) {
    triggerRefresh()
  } else {
    resetPull()
  }
}

const handleMouseDown = (e: MouseEvent) => {
  if (isRefreshing.value) return

  const scrollTop = contentScrollTop.value
  if (scrollTop === 0) {
    startY.value = e.clientY
    isDragging.value = true
    currentRefreshState.value = RefreshVisualizerState.Peeking

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDragging.value) return

      const diff = moveEvent.clientY - startY.value
      if (diff > 0) {
        pullDistance.value = Math.min(diff * 0.5, props.pullThreshold * 1.5)

        if (pullDistance.value >= props.pullThreshold) {
          currentRefreshState.value = RefreshVisualizerState.Pending
        } else if (pullDistance.value > 0) {
          currentRefreshState.value = RefreshVisualizerState.Interacting
        }
      }
    }

    const handleMouseUp = () => {
      if (!isDragging.value) return

      isDragging.value = false

      if (pullDistance.value >= props.pullThreshold) {
        triggerRefresh()
      } else {
        resetPull()
      }

      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }
}

const triggerRefresh = () => {
  isRefreshing.value = true
  currentRefreshState.value = RefreshVisualizerState.Refreshing
  pullDistance.value = props.pullThreshold

  let deferralCompleted = false

  const deferral: Deferral = {
    complete: () => {
      if (deferralCompleted) return
      deferralCompleted = true

      deferralCallbacks.value.forEach(cb => cb())
      deferralCallbacks.value = []

      setTimeout(() => {
        isRefreshing.value = false
        resetPull()
      }, 300)
    }
  }

  const args: RefreshRequestedEventArgs = {
    getDeferral: () => deferral
  }

  emit('refreshRequested', args)

  setTimeout(() => {
    if (!deferralCompleted) {
      deferral.complete()
    }
  }, 3000)
}

const resetPull = () => {
  pullDistance.value = 0
  currentRefreshState.value = RefreshVisualizerState.Idle
}

const onContentViewChanged = () => {
  contentScrollTop.value = Number(contentRef.value?.VerticalOffset ?? 0)
}

interface RefreshStateChangedEventArgs {
  oldState: RefreshVisualizerState
  newState: RefreshVisualizerState
}

const handleRefreshStateChanged = (args: RefreshStateChangedEventArgs) => {
  currentRefreshState.value = args.newState
}

onMounted(() => {
})

onUnmounted(() => {
})

defineExpose({
  requestRefresh: () => {
    if (!isRefreshing.value) {
      triggerRefresh()
    }
  }
})
</script>

<style scoped>
.win-refresh-container {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  -webkit-overflow-scrolling: touch;
}

.refresh-visualizer-host {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  align-items: flex-end;
  pointer-events: none;
  transition: opacity 0.2s ease-out;
  z-index: 10;
}

.refresh-container-content {
  width: 100%;
  height: 100%;
  will-change: transform;
}

.win-refresh-container.refreshing .refresh-container-content {
  transition: transform 0.3s ease-out;
}
</style>
