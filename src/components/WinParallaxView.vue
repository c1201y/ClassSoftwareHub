<template>
  <div class="win-parallax-view" ref="containerRef">
    <!-- Child element (background layer with parallax effect) -->
    <div
      class="parallax-child"
      :style="childStyle"
      ref="childRef"
    >
      <slot name="child"></slot>
    </div>

    <!-- Source element (foreground scrollable element) -->
    <WinScrollViewer
      class="parallax-source"
      ref="sourceRef"
      VerticalScrollMode="Auto"
      VerticalScrollBarVisibility="Auto"
      HorizontalScrollMode="Auto"
      HorizontalScrollBarVisibility="Auto"
      @ViewChanged="handleScroll"
    >
      <slot></slot>
    </WinScrollViewer>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import WinScrollViewer from './WinScrollViewer.vue';

const props = defineProps({

  HorizontalShift: {
    type: Number,
    default: undefined
  },

  horizontalShift: {
    type: Number,
    default: 0
  },

  VerticalShift: {
    type: Number,
    default: undefined
  },

  verticalShift: {
    type: Number,
    default: 0
  },

  IsHorizontalShiftClamped: {
    type: Boolean,
    default: undefined
  },

  isHorizontalShiftClamped: {
    type: Boolean,
    default: true
  },

  IsVerticalShiftClamped: {
    type: Boolean,
    default: undefined
  },

  isVerticalShiftClamped: {
    type: Boolean,
    default: true
  },

  MaxHorizontalShiftRatio: {
    type: Number,
    default: undefined
  },

  maxHorizontalShiftRatio: {
    type: Number,
    default: 1.0
  },

  MaxVerticalShiftRatio: {
    type: Number,
    default: undefined
  },

  maxVerticalShiftRatio: {
    type: Number,
    default: 1.0
  },

  HorizontalSourceStartOffset: {
    type: Number,
    default: undefined
  },

  horizontalSourceStartOffset: {
    type: Number,
    default: 0
  },

  HorizontalSourceEndOffset: {
    type: Number,
    default: undefined
  },

  horizontalSourceEndOffset: {
    type: Number,
    default: 0
  },

  VerticalSourceStartOffset: {
    type: Number,
    default: undefined
  },

  verticalSourceStartOffset: {
    type: Number,
    default: 0
  },

  VerticalSourceEndOffset: {
    type: Number,
    default: undefined
  },

  verticalSourceEndOffset: {
    type: Number,
    default: 0
  }
});

const containerRef = ref(null);
const sourceRef = ref(null);
const childRef = ref(null);

const scrollX = ref(0);
const scrollY = ref(0);

const parallaxX = ref(0);
const parallaxY = ref(0);

const getScrollElement = () => {
  const source = sourceRef.value;
  return source?.scrollViewerRef?.value ?? source?.scrollViewerRef ?? null;
};

const calculateParallax = (scrollSource = getScrollElement()) => {
  if (!scrollSource) return;

  const source = scrollSource;
  const scrollWidth = source.scrollWidth - source.clientWidth;
  const scrollHeight = source.scrollHeight - source.clientHeight;

  let horizontalProgress = scrollWidth > 0 ? scrollX.value / scrollWidth : 0;
  let verticalProgress = scrollHeight > 0 ? scrollY.value / scrollHeight : 0;

  if (scrollWidth > 0) {
    const horizontalSourceStartOffset = props.HorizontalSourceStartOffset ?? props.horizontalSourceStartOffset;
    const horizontalSourceEndOffset = props.HorizontalSourceEndOffset ?? props.horizontalSourceEndOffset;
    const effectiveScrollWidth = scrollWidth - horizontalSourceStartOffset - horizontalSourceEndOffset;
    const adjustedScrollX = Math.max(0, scrollX.value - horizontalSourceStartOffset);
    horizontalProgress = effectiveScrollWidth > 0 ? adjustedScrollX / effectiveScrollWidth : 0;
  }

  if (scrollHeight > 0) {
    const verticalSourceStartOffset = props.VerticalSourceStartOffset ?? props.verticalSourceStartOffset;
    const verticalSourceEndOffset = props.VerticalSourceEndOffset ?? props.verticalSourceEndOffset;
    const effectiveScrollHeight = scrollHeight - verticalSourceStartOffset - verticalSourceEndOffset;
    const adjustedScrollY = Math.max(0, scrollY.value - verticalSourceStartOffset);
    verticalProgress = effectiveScrollHeight > 0 ? adjustedScrollY / effectiveScrollHeight : 0;
  }

  horizontalProgress = Math.max(0, Math.min(1, horizontalProgress));
  verticalProgress = Math.max(0, Math.min(1, verticalProgress));

  const horizontalShift = props.HorizontalShift ?? props.horizontalShift;
  const verticalShift = props.VerticalShift ?? props.verticalShift;
  const maxHorizontalShiftRatio = props.MaxHorizontalShiftRatio ?? props.maxHorizontalShiftRatio;
  const maxVerticalShiftRatio = props.MaxVerticalShiftRatio ?? props.maxVerticalShiftRatio;
  let calculatedHorizontalShift = horizontalShift * horizontalProgress * maxHorizontalShiftRatio;
  let calculatedVerticalShift = verticalShift * verticalProgress * maxVerticalShiftRatio;

  if (props.IsHorizontalShiftClamped ?? props.isHorizontalShiftClamped) {
    const maxShift = Math.abs(horizontalShift * maxHorizontalShiftRatio);
    calculatedHorizontalShift = Math.max(-maxShift, Math.min(maxShift, calculatedHorizontalShift));
  }

  if (props.IsVerticalShiftClamped ?? props.isVerticalShiftClamped) {
    const maxShift = Math.abs(verticalShift * maxVerticalShiftRatio);
    calculatedVerticalShift = Math.max(-maxShift, Math.min(maxShift, calculatedVerticalShift));
  }

  parallaxX.value = calculatedHorizontalShift;
  parallaxY.value = calculatedVerticalShift;
};

let rafId = null;
const handleScroll = (e) => {
  scrollX.value = e?.horizontalOffset ?? 0;
  scrollY.value = e?.verticalOffset ?? 0;

  if (rafId) {
    cancelAnimationFrame(rafId);
  }

  rafId = requestAnimationFrame(() => {
    calculateParallax();
  });
};

const childStyle = computed(() => {
  return {
    transform: `translate3d(${parallaxX.value}px, ${parallaxY.value}px, 0)`,
    willChange: 'transform' // Performance optimization hint
  };
});

watch([
  () => props.HorizontalShift,
  () => props.horizontalShift,
  () => props.VerticalShift,
  () => props.verticalShift,
  () => props.MaxHorizontalShiftRatio,
  () => props.maxHorizontalShiftRatio,
  () => props.MaxVerticalShiftRatio,
  () => props.maxVerticalShiftRatio,
  () => props.HorizontalSourceStartOffset,
  () => props.horizontalSourceStartOffset,
  () => props.HorizontalSourceEndOffset,
  () => props.horizontalSourceEndOffset,
  () => props.VerticalSourceStartOffset,
  () => props.verticalSourceStartOffset,
  () => props.VerticalSourceEndOffset,
  () => props.verticalSourceEndOffset,
  () => props.IsHorizontalShiftClamped,
  () => props.isHorizontalShiftClamped,
  () => props.IsVerticalShiftClamped,
  () => props.isVerticalShiftClamped
], () => {
  calculateParallax();
});

onMounted(() => {
  calculateParallax();
});

onBeforeUnmount(() => {
  if (rafId) {
    cancelAnimationFrame(rafId);
  }
});

defineExpose({
  refresh: calculateParallax
});
</script>

<style scoped>
.win-parallax-view {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.parallax-child {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  /* Use GPU acceleration for smooth parallax */
  transform: translate3d(0, 0, 0);
  backface-visibility: hidden;
  perspective: 1000px;
}

.parallax-source {
  position: relative;
  width: 100%;
  height: 100%;
  z-index: 1;
}
</style>
