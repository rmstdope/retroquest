<script setup lang="ts">
import { isGridKey, ringTarget } from '@/lantern/ringGrid'
import { desktopShell } from '@/desktop/shell'
import { GAME_NAME } from '@/engine'
import { takeFocusStops } from '@/composables/canTakeFocus'
import { computed, ref } from 'vue'
import { useGameStore } from '@/stores/useGameStore'
import { useMenuRing } from '@/composables/useMenuRing'
import LanternDialog from './LanternDialog.vue'
import type { KeyHint } from './KeyLine.vue'

/**
 * In the desktop game the same question also asks before closing the game
 * itself (`quitKind` is `game`): Quit game, a close from outside, or a typed
 * `quit`. Then either quit button closes the game.
 *
 * Asked when the player picks Quit in the menu or types `quit` or `exit`:
 * save first (quick save), quit without saving, or cancel. Quitting goes back
 * to the main menu (the title page; a browser tab cannot close itself). If
 * the save fails, the game is not quit and the dialog says so. Cancel, ✕,
 * Escape and a click outside end the question; the layout then shows the
 * menu again when the question came from it. It works from the keyboard: the
 * ring starts on Cancel, the arrows move it to the button lying that way
 * (stopping at the ends), a pointer entering a button takes it, and Enter chooses.
 */
const emit = defineEmits<{ cancel: [] }>()
const game = useGameStore()
const saveFailed = ref(false)
const title = computed(() =>
  game.quitKind === 'game' ? `Quit ${GAME_NAME}?` : 'Quit to the main menu?',
)
const buttons = ref<HTMLElement | null>(null)
const ring = useMenuRing('.lq-quit-buttons > button')
const KEYS: KeyHint[] = [
  { keys: ['←', '→'], word: 'move' },
  { keys: ['Enter'], word: 'choose' },
  { keys: ['Esc'], word: 'back' },
]

/** Each arrow moves the ring to the button lying that way as drawn (← → along the row; ↑ ↓ only where a narrow screen wrapped it), never round the ends. */
function onKeydown(event: KeyboardEvent): void {
  const key = event.key
  if (!isGridKey(key)) return
  event.preventDefault()
  const all = takeFocusStops(
    buttons.value?.querySelectorAll<HTMLButtonElement>('button') ?? [],
  )
  const to = ringTarget(all, document.activeElement, key)
  if (to) ring.ringTo(to)
}

/** A button chosen, with the latch. */
function choose(action: () => void): void {
  ring.choose()
  action()
}

/** Cancel, ✕, Escape or a click outside: the question ends (the layout brings the menu back). */
function cancel(): void {
  game.quitAsked = false
  emit('cancel')
}

/** Quit what was asked about: the desktop game closes, else the main menu comes. */
function leave(): void {
  if (game.quitKind === 'game') desktopShell()?.quit()
  else game.restartGame()
}

function saveAndQuit(): void {
  if (game.saveGame()) leave()
  else saveFailed.value = true
}
</script>

<template>
  <LanternDialog
    :title="title"
    eyebrow="Menu"
    centered
    glass
    narrow
    :key-line="KEYS"
    @close="cancel"
    @focusin="ring.onFocusIn"
    @mousemove="ring.onMove"
  >
    <p class="lq-quit-text">
      Save before you go? Anything since your last save is lost otherwise.
    </p>
    <p v-if="saveFailed" class="lq-quit-error" role="alert">
      Your game could not be saved, so it was not quit. You can quit without
      saving, or go back to the game.
    </p>
    <template #footer>
      <div ref="buttons" class="lq-quit-buttons" @keydown="onKeydown">
        <button
          data-ring
          type="button"
          class="lq-quit-primary"
          @click="choose(saveAndQuit)"
        >
          Save and quit
        </button>
        <button
          data-ring
          type="button"
          class="lq-quit-plain"
          @click="choose(leave)"
        >
          Quit without saving
        </button>
        <button
          data-ring
          type="button"
          class="lq-quit-plain"
          data-autofocus
          @click="choose(cancel)"
        >
          Cancel
        </button>
      </div>
    </template>
  </LanternDialog>
</template>

<style scoped>
.lq-quit-text {
  margin: 0;
  font-family: var(--lq-font-prose);
  font-size: var(--lq-story-size);
  line-height: var(--lq-story-line-height);
  color: var(--lq-prose);
}
.lq-quit-error {
  margin: 12px 0 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--lq-failure-soft);
  color: var(--lq-failure);
  font-size: 14px;
}
.lq-quit-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: var(--lq-ring-gap);
}
.lq-quit-primary,
.lq-quit-plain {
  flex: 1 1 140px;
  min-height: 48px;
  padding: 0 16px;
  border-radius: var(--lq-radius);
  font: inherit;
  font-size: 15px;
  cursor: pointer;
}
.lq-quit-primary {
  border: none;
  background: var(--lq-accent);
  color: var(--lq-on-accent);
  font-weight: 600;
}
.lq-quit-plain {
  border: 1px solid var(--lq-line2);
  background: transparent;
  color: var(--lq-fg);
}
</style>
