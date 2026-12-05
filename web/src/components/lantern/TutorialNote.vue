<script setup lang="ts">
import {
  GOT_IT_LABEL,
  TURN_OFF_LABEL,
  TURNED_OFF_LINE,
  type TutorialWords,
} from '@/lantern/tutorial'

/**
 * A tutorial note: a parchment card in the bottom corner (bottom-left when
 * `left`, so an open menu does not cover it) with "Turn off tutorial" and, on
 * the note that only explains (`gotIt`), "Got it". It is announced as it
 * appears (a live region that is always there) and takes no focus. With
 * `turnedOff` the line saying the tutorial is off shows instead. Its buttons
 * carry `data-trap-extra`, so Tab reaches them from an open window too.
 */
defineProps<{
  words: TutorialWords | null
  left?: boolean
  /** A tall screen: the note stands above the section tabs. */
  aboveTabs?: boolean
  gotIt?: boolean
  turnedOff?: boolean
}>()
const emit = defineEmits<{ off: []; got: [] }>()
</script>

<template>
  <div
    class="lq-tutorial"
    :class="{ 'lq-tutorial-left': left, 'lq-tutorial-above': aboveTabs }"
    data-lq-obstacle="panel"
    aria-live="polite"
    aria-atomic="true"
  >
    <div v-if="words" class="lq-tutorial-note">
      <p class="lq-tutorial-heading">{{ words.heading }}</p>
      <p class="lq-tutorial-text">{{ words.text }}</p>
      <div class="lq-tutorial-actions">
        <button
          type="button"
          class="lq-tutorial-off"
          data-trap-extra
          @click.stop="emit('off')"
        >
          {{ TURN_OFF_LABEL }}
        </button>
        <button
          v-if="gotIt"
          type="button"
          class="lq-tutorial-got"
          data-trap-extra
          @click.stop="emit('got')"
        >
          {{ GOT_IT_LABEL }}
        </button>
      </div>
    </div>
    <p v-else-if="turnedOff" class="lq-tutorial-note lq-tutorial-gone">
      {{ TURNED_OFF_LINE }}
    </p>
  </div>
</template>

<style scoped>
.lq-tutorial {
  position: fixed;
  right: 12px;
  bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  z-index: var(--lq-z-page-tutorial);
  width: min(320px, calc(100vw - 24px));
  pointer-events: none;
}
.lq-tutorial-above {
  bottom: calc(56px + env(safe-area-inset-bottom, 0px));
}
.lq-tutorial-left {
  right: auto;
  left: 12px;
  width: min(280px, calc(50vw - 24px));
}
.lq-tutorial-note {
  box-sizing: border-box;
  margin: 0;
  max-height: calc(100dvh - 24px);
  overflow: auto;
  padding: 12px 14px;
  border: 1px solid #c79a5b;
  border-radius: 12px;
  background: #6b4423;
  color: #f6e7cc;
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.4);
  pointer-events: auto;
}
.lq-tutorial-heading {
  margin: 0;
  color: #e8c58a;
  font-family: var(--lq-font-ui);
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.lq-tutorial-text {
  margin: 6px 0 10px;
  font-family: var(--lq-font-display);
  font-style: italic;
  font-size: 15px;
  line-height: 1.4;
}
.lq-tutorial-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.lq-tutorial-off {
  min-height: 32px;
  padding: 0;
  border: 0;
  background: none;
  color: #e8c58a;
  font: 13px var(--lq-font-ui);
  text-decoration: underline;
  cursor: pointer;
}
.lq-tutorial-got {
  min-height: 32px;
  margin-left: auto;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: #e8b04a;
  color: #2a1a08;
  font: 700 13px var(--lq-font-ui);
  cursor: pointer;
}
.lq-tutorial-gone {
  font-family: var(--lq-font-ui);
  font-size: 14px;
  text-align: center;
}
</style>
