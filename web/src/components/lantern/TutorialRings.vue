<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

/**
 * A glowing ring around each element that `targets` (CSS selectors) matches
 * under `root`, drawn over everything and taking no presses. The picture
 * drifts and panels move, so the places are read again every frame.
 */
const props = defineProps<{
  targets: readonly string[]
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
  for (const selector of props.targets) {
    const element = props.root?.querySelector(selector)
    const rect = element?.getBoundingClientRect()
    if (!rect) continue
    found.push({
      left: Math.round(rect.left - GAP),
      top: Math.round(rect.top - GAP),
      width: Math.round(rect.width + 2 * GAP),
      height: Math.round(rect.height + 2 * GAP),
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
