<script setup lang="ts">
import type { Figure } from '@/composables/useStageFigure'
import { useNarrationStore } from '@/stores/useNarrationStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'

/**
 * Whoever talks now, standing at the lower right of the room's picture: their
 * whole upright painting, framed, with their name on a small plate. Who that
 * is comes from `useStageFigure`; it swaps with a quick fade and leaves a
 * finished dialog with a slightly longer one (none under Reduce motion), shows
 * only once the painting has loaded and hides with the words (`away`).
 * Decorative, as the talk is (the story band has every word): it takes no
 * focus and is not read out. A press does what a press on the talk does. A
 * painting that loads or fails after the talk has moved on reports its own
 * `src`, never the new speaker's. The layout places and sizes it.
 */
defineProps<{
  /** Who stands, or null for nobody. */
  figure: Figure | null
  /** Whether the painting has loaded. */
  loaded: boolean
  /** The words are hidden. */
  away?: boolean
  /** Nobody stands because the dialog is over: the one leaving fades as drawn. */
  over?: boolean
  /** Where the layout stands it: its size and the height of its foot. */
  box?: Record<string, string>
}>()
const emit = defineEmits<{
  load: [src: string]
  error: [src: string]
}>()
const speech = useStageSpeechStore()
const narration = useNarrationStore()

/**
 * Say which painting finished loading, or failed to: the one that fired, read
 * from its own `src`. Not the figure who stands now, who may be someone else
 * or nobody once the talk has moved on.
 */
function report(kind: 'load' | 'error', event: Event): void {
  const src = (event.target as HTMLImageElement).getAttribute('src')
  if (!src) return
  if (kind === 'load') emit('load', src)
  else emit('error', src)
}

/** Show the rest of an unnarrated turn, or tap a narrated one, as a press on the talk does. */
function hurry(): void {
  speech.revealAll()
  narration.tap()
}
</script>

<template>
  <Transition :name="over ? 'lq-figure-over' : 'lq-figure'">
    <div
      v-if="figure"
      :key="figure.src"
      class="lq-figure"
      :class="{ 'lq-figure-loaded': loaded, 'lq-figure-away': away }"
      :style="box"
      aria-hidden="true"
      data-lq-obstacle="words"
      data-testid="stage-figure"
      @click="hurry"
    >
      <img
        :src="figure.src"
        alt=""
        @load="report('load', $event)"
        @error="report('error', $event)"
      />
      <b>{{ figure.name }}</b>
    </div>
  </Transition>
</template>

<style scoped>
.lq-figure {
  position: absolute;
  right: 16px;
  box-sizing: border-box;
  aspect-ratio: 3 / 4;
  z-index: var(--lq-z-page-figure);
  border: 3px solid #fff;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
  cursor: pointer;
  opacity: 0;
  visibility: hidden;
  transition:
    opacity calc(0.2s * var(--lq-motion)) ease,
    visibility 0s linear calc(0.2s * var(--lq-motion));
}
.lq-figure-loaded {
  opacity: 1;
  visibility: visible;
  transition: opacity calc(0.2s * var(--lq-motion)) ease;
}
/* Away with the words during an arrival. */
.lq-figure.lq-figure-away {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity calc(0.2s * var(--lq-motion)) ease,
    visibility 0s linear calc(0.2s * var(--lq-motion));
}
.lq-figure-enter-active,
.lq-figure-leave-active {
  transition: opacity calc(0.2s * var(--lq-motion)) ease;
}
/* The one stepping down takes no presses as it fades: they go to what lies under it. */
.lq-figure.lq-figure-leave-active {
  pointer-events: none;
}
.lq-figure.lq-figure-enter-from,
.lq-figure.lq-figure-leave-to,
.lq-figure.lq-figure-over-leave-to {
  opacity: 0;
}
/* The dialog is over: it gives the picture back. */
.lq-figure.lq-figure-over-leave-active {
  pointer-events: none;
  transition: opacity calc(0.4s * var(--lq-motion)) ease;
}
.lq-figure img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.lq-figure b {
  position: absolute;
  left: 12px;
  bottom: 12px;
  max-width: calc(100% - 24px);
  box-sizing: border-box;
  padding: 3px 12px;
  border-radius: 8px;
  background: rgba(22, 29, 36, 0.85);
  color: #fff;
  font-family: var(--lq-font-prose);
  font-size: calc(18px * var(--lq-text-scale));
  font-weight: 600;
  overflow-wrap: break-word;
}
</style>
