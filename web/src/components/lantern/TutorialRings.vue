<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { TutorialRingTarget } from '@/lantern/tutorial'

/**
 * A glowing ring for each of `targets`, around the element its CSS selector
 * matches under `root` (or around those of several selectors together), drawn
 * over everything and taking no presses. The picture drifts and panels move, so
 * the places are read again every frame.
 */
const props = defineProps<{
  targets: readonly TutorialRingTarget[]
  root: HTMLElement | null
}>()

interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** How far the ring stands out from what it is around, in pixels. */
const GAP = 4
const boxes = ref<Box[]>([])
let frame: number | undefined

/** Read where the targets are now; the ref is written only when something moved. */
function measure(): void {
  const found: Box[] = []
  for (const target of props.targets) {
    const rects = (typeof target === 'string' ? [target] : target).flatMap(
      (selector) =>
        props.root?.querySelector(selector)?.getBoundingClientRect() ?? [],
    )
    if (rects.length === 0) continue
    const left = Math.min(...rects.map((rect) => rect.left))
    const top = Math.min(...rects.map((rect) => rect.top))
    const right = Math.max(...rects.map((rect) => rect.right))
    const bottom = Math.max(...rects.map((rect) => rect.bottom))
    found.push({
      left: Math.round(left - GAP),
      top: Math.round(top - GAP),
      width: Math.round(right - left + 2 * GAP),
      height: Math.round(bottom - top + 2 * GAP),
    })
  }
  if (JSON.stringify(found) !== JSON.stringify(boxes.value)) boxes.value = found
}

/** Measure, and again next frame. */
function follow(): void {
  measure()
  frame = requestAnimationFrame(follow)
}

onMounted(follow)
onUnmounted(() => {
  if (frame !== undefined) cancelAnimationFrame(frame)
})
</script>

<template>
  <div class="lq-tutorial lq-tutorial-rings" aria-hidden="true">
    <i
      v-for="(box, index) in boxes"
      :key="index"
      class="lq-tutorial-ring"
      :style="{
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      }"
    ></i>
  </div>
</template>

<style scoped>
.lq-tutorial-rings {
  position: fixed;
  inset: 0;
  z-index: var(--lq-z-page-tutorial);
  pointer-events: none;
}
.lq-tutorial-ring {
  position: absolute;
  box-sizing: border-box;
  border: 2px solid #e8b04a;
  border-radius: 12px;
  box-shadow:
    0 0 0 4px rgb(232 176 74 / 0.25),
    0 0 16px 4px #e8b04a;
}
</style>
