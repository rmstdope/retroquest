<script setup lang="ts">
import { takeFocusStops } from '@/composables/canTakeFocus'
import { nextTick, onMounted, ref } from 'vue'
import { useActEyebrow } from '@/composables/useActEyebrow'
import { useSizeWatch } from '@/composables/useSizeWatch'
import { useGameStore } from '@/stores/useGameStore'
import LanternDialog from './LanternDialog.vue'
import StoryTurn from './StoryTurn.vue'
import type { KeyHint } from './KeyLine.vue'

/**
 * The Journal window: the whole story so far, every turn as the story band
 * shows it, in a pane like the pause menu's. It opens at the newest turn (at
 * the foot, older ones above) with focus in the scrolling story, so the arrow
 * keys and Page Up/Down scroll it. While the newest turn is out of sight a
 * "Newest ↓" pill at the pane's foot scrolls back to it. ✕, Escape and the
 * dimmed game emit `close`. Opening or closing it never touches the
 * narration, and the narration's follow-the-word scroll (which belongs to the
 * story band) does not pull this reader off an older turn. Every name with a
 * menu is a Tab stop (the layout marks them); the first Tab from the story
 * lands on the newest turn's first name (or, when that turn has none, the
 * last name before it).
 */
const emit = defineEmits<{ close: [] }>()
const game = useGameStore()
const eyebrow = useActEyebrow()
const KEYS: KeyHint[] = [
  { keys: ['↑', '↓'], word: 'scroll' },
  { keys: ['Esc'], word: 'back' },
]
const body = ref<HTMLElement | null>(null)
const pill = ref(false)
/** Update the pill when the body's size is reported. */
const resize = useSizeWatch(updatePill, { inReport: true })

/** Slack so rounding never leaves the pill up at the very end. */
const END_SLACK = 8

/** Whether the foot of the newest turn is below the visible part. */
function updatePill(): void {
  const el = body.value
  pill.value =
    !!el && el.scrollTop + el.clientHeight < el.scrollHeight - END_SLACK
}

/** Scroll to the newest turn (at once with Reduce motion on). */
function toNewest(smooth: boolean): void {
  const el = body.value
  if (!el) return
  // The pill goes once the end is reached: keep focus (and Escape) in the window.
  if (document.activeElement?.closest('.lq-newest'))
    el.focus({ preventScroll: true })
  const still =
    getComputedStyle(document.documentElement)
      .getPropertyValue('--lq-motion')
      .trim() === '0'
  if (smooth && !still && typeof el.scrollTo === 'function')
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  else el.scrollTop = el.scrollHeight
  updatePill()
}

onMounted(async () => {
  // The window puts focus on the story itself (`data-autofocus`).
  toNewest(false)
  if (body.value) resize.observe(body.value)
  await nextTick()
  updatePill()
})

/**
 * Tab from the story itself (where it opens) lands on the first name of
 * the newest turn, not the oldest at the top, so the reader keeps their place.
 */
function onBodyKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Tab' || event.shiftKey || event.target !== body.value)
    return
  const turns = body.value?.querySelectorAll('.lq-turn')
  const stop = '[role="button"][tabindex]'
  const first = turns?.[turns.length - 1]?.querySelector<HTMLElement>(stop)
  // The newest turn names nobody reachable: the nearest stop before it.
  const nearest = takeFocusStops(
    body.value?.querySelectorAll<HTMLElement>(stop) ?? [],
  )
  const target = first ?? nearest[nearest.length - 1]
  if (!target) return
  // The window's Tab round must not move on from the name this lands on.
  event.stopPropagation()
  event.preventDefault()
  target.focus()
}
</script>

<template>
  <LanternDialog
    class="lq-journal-pane"
    title="Journal"
    :eyebrow="eyebrow"
    centered
    glass
    :key-line="KEYS"
    @close="emit('close')"
  >
    <div
      ref="body"
      class="lq-journal-body"
      role="region"
      aria-label="Journal"
      tabindex="-1"
      data-autofocus
      @lq-follow.prevent
      @keydown="onBodyKeydown"
      @scroll.passive="updatePill"
    >
      <StoryTurn
        v-for="turn in game.turns"
        :key="turn.id"
        :turn="turn"
        record
      />
    </div>
    <button v-if="pill" type="button" class="lq-newest" @click="toNewest(true)">
      Newest <span aria-hidden="true">↓</span>
    </button>
  </LanternDialog>
</template>

<style scoped>
/* The story scrolls by itself, so the pill stays at the pane's foot. */
.lq-journal-pane :deep(.lq-dialog-content) {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}
.lq-journal-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: calc(18px * var(--lq-density));
  padding: 14px 22px 16px;
}
.lq-journal-body:focus {
  outline: none;
}
.lq-newest {
  position: absolute;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  height: 36px;
  padding: 0 16px;
  border-radius: 18px;
  border: 1px solid var(--lq-accent-line);
  background: var(--lq-surface);
  color: var(--lq-accent-text);
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.3);
}
/* The pill stays slim; its touch target is 44px tall like the other controls. */
.lq-newest::before {
  content: '';
  position: absolute;
  inset: -4px 0;
}
</style>
