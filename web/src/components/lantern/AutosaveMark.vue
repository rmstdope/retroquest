<script setup lang="ts">
import { onScopeDispose, ref, watch } from 'vue'
import { useGameStore } from '@/stores/useGameStore'

/**
 * The small mark in the bottom-right corner as the game autosaves: "↻ Saved",
 * or in red "Couldn't autosave". It fades out by itself, starts again for the
 * next room, and takes no press or focus. A screen reader hears only the
 * failure: announcing every room would be noise.
 */
const SHOW_MS = 2000

const game = useGameStore()
const shown = ref<{ id: number; ok: boolean } | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => game.autosaved?.id,
  () => {
    if (!game.autosaved) return
    shown.value = game.autosaved
    clearTimeout(timer)
    timer = setTimeout(() => (shown.value = null), SHOW_MS)
  },
)
onScopeDispose(() => clearTimeout(timer))
</script>

<template>
  <div class="lq-autosave-region" role="status" aria-live="polite">
    <Transition name="lq-autosave" mode="out-in">
      <span
        v-if="shown"
        :key="shown.id"
        class="lq-autosave"
        :class="{ 'lq-autosave-failed': !shown.ok }"
        :aria-hidden="shown.ok ? 'true' : undefined"
      >
        <span aria-hidden="true">↻</span>
        {{ shown.ok ? 'Saved' : "Couldn't autosave" }}
      </span>
    </Transition>
  </div>
</template>

<style scoped>
.lq-autosave-region {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: var(--lq-z-page-autosave-mark);
  pointer-events: none;
}
.lq-autosave {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 16px;
  border: 1px solid var(--lq-accent-line);
  background: var(--lq-surface);
  color: var(--lq-accent-text);
  font-family: var(--lq-font-ui);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 4px 12px rgb(0 0 0 / 0.25);
}
.lq-autosave-failed {
  border-color: var(--lq-failure);
  color: var(--lq-failure);
}
.lq-autosave-enter-active,
.lq-autosave-leave-active {
  transition: opacity 0.25s;
}
.lq-autosave-enter-from,
.lq-autosave-leave-to {
  opacity: 0;
}
</style>
