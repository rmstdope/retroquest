<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from 'vue'
import { useSizeWatch } from '@/composables/useSizeWatch'
import { useGameStore } from '@/stores/useGameStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'
import { useNarrationStore } from '@/stores/useNarrationStore'
import { continuesRun, readingPauseMs, runHeads } from '@/lantern/stageSpeech'
import { createFadeLedger, FADE_LEDGER, speechLineId } from '@/lantern/lineFade'
import { renderMarkup } from '@/utils/theme'
import { useReadAlong } from '@/composables/useReadAlong'
import type { StageLine } from '@/stores/useStageSpeechStore'
import SpeechPortrait from './SpeechPortrait.vue'

/**
 * What characters say, shown on the room's picture chat-style in one column
 * at its right: everyone but Elior at the right edge with their small round
 * portrait on the right of their lines, Elior at the left of the column with
 * his on the left. Several lines in a row from one speaker in one turn are a
 * run (a new turn starts a new run, also when the same speaker spoke last): the
 * name shows once above its first line still showing, and one portrait
 * beside it (the run's later lines carry only their words, lined up under
 * the first); when the first line leaves at the top, or fades away, the name
 * and portrait step down to the next line showing. Each line, with its name
 * and portrait, fades away once it has been read (`useFadeOnceRead`, run by
 * the layout): it says when it is being read aloud, and how long it takes to
 * read, which a line never read aloud waits first; the lines still showing
 * stay where they are. When the room is full the oldest leaves at the top,
 * under a soft fade. A line taller than the room never loses its top: the
 * thread scrolls so the newest line shows from its speaker down, its end
 * faded at the bottom (the story band has every word). The conversation is kept by `useStageSpeechStore`. This is the laptop
 * stage with a side each for the narrator and for speech; a phone and a narrow
 * window tell speech in the one column with the cards (`ColumnTurn`). There is
 * no control here: the one Hide of the layout clears both sides, and `away`
 * says the words are hidden, so the zone fades out and is unreachable while
 * the lines are kept. The zone fills the space under the stage's top; a press
 * on it shows the rest of an unnarrated turn's lines at once, and taps on a
 * narrated one like the story (one block). Not shown while there is no
 * conversation.
 */
defineProps<{ away?: boolean }>()
const game = useGameStore()
const speech = useStageSpeechStore()
const narration = useNarrationStore()
/** Which lines have faded out of sight, kept by `useFadeOnceRead` in the layout. */
const fade = inject(FADE_LEDGER, createFadeLedger, true)

/** The turn being narrated among the conversation's lines (0 for none). */
const readTurn = computed(
  () =>
    speech.visible.find(
      (line) => line.narrated && narration.narrates(line.turnId),
    )?.turnId ?? 0,
)
const zone = ref<HTMLElement | null>(null)
const { html } = useReadAlong(() => readTurn.value, zone, {
  within: '.lq-line',
})

/** A line's HTML, its words marked while its quote is read. */
function lineHtml(line: StageLine): string {
  return line.turnId === readTurn.value && line.unit >= 0
    ? html(line.markup, line.unit, 0, Number.POSITIVE_INFINITY, line.firstWord)
    : renderMarkup(line.markup)
}

/** Index of the first line still showing at the top of the thread (0 when nothing is laid out). */
const firstShowing = ref(0)

/** Which lines head a run, so carry its name and portrait. */
const heads = computed(() =>
  runHeads(
    speech.visible,
    firstShowing.value,
    speech.visible.flatMap((line, index) =>
      fade.outOfSight(speechLineId(line.key)) ? [index] : [],
    ),
  ),
)

/** The thread of lines, while there is one. */
const thread = ref<HTMLElement | null>(null)

/**
 * Bring the newest line into view: the foot of the thread when it fits, or
 * its top (speaker and first words) when it is taller than the room.
 */
function pinNewest(): void {
  const el = thread.value
  const newest = el?.lastElementChild
  if (!el || !(newest instanceof HTMLElement)) return
  const pad = parseFloat(getComputedStyle(el).paddingTop) || 0
  const room = el.clientHeight - 2 * pad
  el.scrollTop =
    newest.offsetHeight > room ? newest.offsetTop - pad : el.scrollHeight
  findFirstShowing()
}

/**
 * Find the first line whose top is below the thread's top padding, so the
 * name drawn above it is inside the thread (a line faded out of sight that
 * keeps its room is passed over). A head's name and portrait take
 * no room of their own (rows keep a steady height), so moving the head
 * never moves anything else.
 */
function findFirstShowing(): void {
  const el = thread.value
  if (!el || el.clientHeight === 0) {
    firstShowing.value = 0
    return
  }
  const pad = parseFloat(getComputedStyle(el).paddingTop) || 0
  const rows = Array.from(el.children)
  const at = rows.findIndex(
    (row) =>
      row instanceof HTMLElement &&
      !fade.outOfSight(row.dataset.lineId ?? '') &&
      row.offsetTop >= el.scrollTop + pad,
  )
  // A thread cut through every row (one very tall line) heads its newest.
  firstShowing.value = at === -1 ? Math.max(0, rows.length - 1) : at
}

// A line has left sight, or come back: its run's name and portrait go to the first of its lines in sight, and so may the one at the top.
watch(
  () => fade.version.value,
  () => void nextTick(findFirstShowing),
)

// A new line, or a thread made shorter by the paper growing, pins it again.
watch(
  () => speech.visible.at(-1)?.key,
  () => void nextTick(pinNewest),
)
const threadResize = useSizeWatch(pinNewest, { inReport: true })
watch(thread, (el) => threadResize.retarget(...(el ? [el] : [])))

/**
 * Show the rest of an unnarrated turn's lines at once; a narrated turn is
 * tapped on like the story (one block hurried; held, it skips the telling).
 * A press on the speech always hurries (`decidePointerPress`, kind `speech`).
 */
function hurry(): void {
  speech.revealAll()
  narration.tap()
}
</script>

<template>
  <div
    ref="zone"
    class="lq-speech-zone"
    :class="{ 'lq-speech-away': away }"
    :inert="away || undefined"
    data-testid="speech-zone"
    @click="hurry"
  >
    <div v-if="speech.visible.length" class="lq-speech">
      <!-- The story band reads every line, so the thread is decoration. -->
      <div
        ref="thread"
        class="lq-thread"
        aria-hidden="true"
        @scroll.passive="findFirstShowing"
      >
        <!-- eslint-disable vue/no-v-html -->
        <div
          v-for="(line, index) in speech.visible"
          :key="line.key"
          class="lq-ln"
          data-lq-obstacle="words"
          :class="[
            `lq-line-${line.side}`,
            {
              'lq-run-first': !continuesRun(line, speech.visible[index - 1]),
            },
          ]"
          :data-key="line.key"
          :data-line-id="speechLineId(line.key)"
          :data-read-ms="readingPauseMs(line.markup)"
          data-testid="speech-line"
        >
          <SpeechPortrait
            v-if="heads[index] && line.side === 'left'"
            :name="line.speaker"
            :src="game.portraitFor(line.speaker)"
          />
          <span v-else-if="line.side === 'left'" class="lq-gap"></span>
          <div class="lq-col">
            <b
              v-if="heads[index]"
              class="lq-line-name"
              data-lq-obstacle="words"
              >{{ line.speaker }}</b
            >
            <div
              class="lq-line"
              :class="{ 'lq-speaking': speech.isSpeaking(line) }"
            >
              <span v-html="lineHtml(line)"></span>
            </div>
          </div>
          <SpeechPortrait
            v-if="heads[index] && line.side === 'right'"
            :name="line.speaker"
            :src="game.portraitFor(line.speaker)"
          />
          <span v-else-if="line.side === 'right'" class="lq-gap"></span>
        </div>
        <!-- eslint-enable vue/no-v-html -->
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The room under the stage's top: its bottom is the band's top (on a phone) or the actions' (the laptop). */
.lq-speech-zone {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  /* Under the plate, so a faded line never covers a chip. */
  z-index: var(--lq-z-page-speech);
  /* The picture and the plate under it stay pressable; only what is drawn here takes presses. */
  pointer-events: none;
}
.lq-speech {
  position: absolute;
  inset: 0;
}
/* Hidden with the narrator's cards by the one Hide: faded out, then out of reach. */
.lq-speech-away {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity calc(0.2s * var(--lq-motion)) ease,
    visibility 0s linear calc(0.2s * var(--lq-motion));
}
/* The column at the right of the picture, as wide as the drawing (600px) but
   never more than 44% of the stage, so a narrow window shares its width with
   the narrator's cards. It starts below the row of buttons and the ✕. It
   scrolls (without a bar) and fades at both ends, so a line that does not fit
   is never cut by a hard edge. While someone stands at the right
   (`--lq-figure-room`), it keeps to their left, and clear of the cards. */
.lq-thread {
  position: absolute;
  top: 110px;
  bottom: 12px;
  right: var(--lq-figure-room, 16px);
  width: min(
    600px,
    44%,
    calc(100% - var(--lq-figure-room, 16px) - min(520px, 40%) - 32px)
  );
  display: flex;
  flex-direction: column;
  gap: 8px;
  /* The top padding is room for a name drawn above the first line. */
  padding: 36px 0 12px;
  overflow-y: auto;
  scrollbar-width: none;
  mask-image: linear-gradient(
    to bottom,
    transparent,
    #000 40px,
    #000 calc(100% - 12px),
    transparent
  );
  pointer-events: none;
  /* The name label measures its room in the column's own width. */
  container-type: inline-size;
}
.lq-thread::-webkit-scrollbar {
  display: none;
}
/* One row: the portrait (or a gap of its width) at the edge, the words beside it. */
.lq-ln {
  position: relative;
  flex: 0 0 auto;
  min-height: 46px;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 100%;
}
.lq-line-right {
  align-self: flex-end;
  justify-content: flex-end;
}
.lq-line-left {
  align-self: flex-start;
}
.lq-gap {
  flex: none;
  width: 46px;
}
/* A run's real first line keeps room for its name; a name that steps down to a later line is drawn over the gap above it. */
.lq-run-first {
  margin-top: 16px;
}
/* The rows rest at the foot of the thread while they fit. A spacer, not the
   first row, takes the room above them: a line that has faded away takes no
   room (`display: none`), so the rows still showing stay where they are and
   rise only when a new line comes in below. Its negative margin cancels the
   thread's gap after it. */
.lq-thread::before {
  content: '';
  flex: none;
  margin-top: auto;
  margin-bottom: -8px;
}
.lq-col {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.lq-line-right .lq-col {
  align-items: flex-end;
}
.lq-line-right .lq-line-name {
  right: 0;
}
.lq-line-left .lq-line-name {
  left: 0;
}
.lq-line {
  pointer-events: auto;
  max-width: 480px;
  padding: 9px 14px;
  border-radius: 10px;
  border: 1px solid var(--lq-character);
  background: color-mix(in srgb, var(--lq-surface) 96%, transparent);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  font-family: var(--lq-font-prose);
  font-size: var(--lq-story-size);
  line-height: 1.4;
  color: var(--lq-prose);
  overflow-wrap: anywhere;
  animation: lq-line-in calc(0.25s * var(--lq-motion)) ease-out both;
}
.lq-line-left .lq-line {
  border-color: var(--lq-accent);
  background: color-mix(in srgb, var(--lq-accent) 10%, var(--lq-surface));
}
.lq-line-name {
  position: absolute;
  bottom: 100%;
  /* A name reads whole: it wraps between words (or at a hyphen) when the
     column minus the portrait and its gap is too narrow, and only a single
     word wider than that may break. */
  width: max-content;
  max-width: calc(100cqw - 54px);
  white-space: normal;
  overflow-wrap: break-word;
  word-break: normal;
  hyphens: manual;
  margin-bottom: 3px;
  padding: 1px 9px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--lq-surface) 94%, transparent);
  font-family: var(--lq-font-ui);
  font-size: calc(12.5px * var(--lq-text-scale));
  color: var(--lq-character);
}
.lq-line-left .lq-line-name {
  color: var(--lq-accent-text);
}
/* The line being read: the read-along ring. */
.lq-line.lq-speaking {
  box-shadow:
    0 0 0 2px var(--lq-accent),
    0 2px 10px rgba(0, 0, 0, 0.18);
}
/* The spoken word, lit as in the narrator's cards. */
.lq-line :deep(.lq-w-now) {
  background: var(--lq-accent-soft);
  color: var(--lq-accent-text);
  border-radius: 3px;
  box-shadow: 0 0 0 2px var(--lq-accent-soft);
}
@keyframes lq-line-in {
  from {
    opacity: 0;
  }
}
</style>
