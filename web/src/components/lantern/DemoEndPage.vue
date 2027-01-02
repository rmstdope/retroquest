<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import { desktopShell } from '@/desktop/shell'
import { GAME_NAME } from '@/engine'
import { saveWords } from '@/desktop/saveWords'
import { takeFocusStops } from '@/composables/canTakeFocus'
import { useDialogFocus } from '@/composables/useDialogFocus'
import { useUiSounds } from '@/composables/useUiSounds'
import { PICTURE_SPACE } from '@/lantern/pictureFiles'
import { isGridKey, ringTarget } from '@/lantern/ringGrid'
import { DEFAULT_TITLE_ZOOM } from '@/lantern/roomMotion'
import type { ImageZoom, MotionSpec } from '@/lantern/roomMotion'
import type { PictureSize } from '@/lantern/roomMotionScene'
import TitlePainting from './TitlePainting.vue'

/**
 * The demo's last page, after Act I: over the title painting, one pane of
 * frosted glass near the foot of the picture saying that the story goes on,
 * with the way to the full game's store page and back to the main menu. It is
 * not read aloud. `saved` is whether the finished game is saved: without it the
 * page promises nothing and says that the save failed.
 *
 * The store button has the focus when the page opens and keeps it; the arrows
 * move between the two with the title's cream ring, and Escape does nothing.
 * When Steam cannot be opened a line says so under the buttons, until the next
 * try.
 */
const props = withDefaults(
  defineProps<{
    saved: boolean
    motion?: MotionSpec[]
    zoom?: ImageZoom | null
    pictureSize?: PictureSize
  }>(),
  {
    motion: () => [],
    zoom: () => DEFAULT_TITLE_ZOOM,
    pictureSize: () => ({ ...PICTURE_SPACE }),
  },
)
const emit = defineEmits<{ menu: [] }>()

const titleId = useId()
const page = ref<HTMLElement | null>(null)
const trap = useDialogFocus(page)
const sounds = useUiSounds()

const words = computed(() =>
  props.saved
    ? 'Three more acts lie beyond Willowbrook. ' +
      'The full game picks up where you stopped, on this computer.'
    : 'Three more acts lie beyond Willowbrook.',
)
/** Whether the last try to open the store page failed. */
const steamFailed = ref(false)

/** Ask Steam for the full game's store page; the page stays as it is. */
async function openStore(): Promise<void> {
  sounds.playChoose()
  steamFailed.value = false
  let opened = false
  try {
    opened = (await desktopShell()?.openStore()) ?? false
  } catch {
    // Told like any other failure to open it.
  }
  steamFailed.value = !opened
}

/** Back to the main menu. */
function toMenu(): void {
  sounds.playChoose()
  emit('menu')
}

/** The two buttons, in the order on screen. */
function choices(): HTMLElement[] {
  return takeFocusStops(
    page.value?.querySelectorAll<HTMLElement>(
      '.lq-demo-end-buttons > button',
    ) ?? [],
  )
}

function onKeydown(event: KeyboardEvent): void {
  // An Enter still held from the page before presses nothing here.
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
  else if (event.key === 'Escape') event.stopPropagation()
  else if (isGridKey(event.key)) {
    event.preventDefault()
    ringTarget(choices(), document.activeElement, event.key)?.focus({
      preventScroll: true,
    })
  }
}

/** Ting when the ring moves from one choice to the other. */
function onChoiceFocus(event: FocusEvent): void {
  const from = event.relatedTarget
  if (from instanceof Node && page.value?.contains(from)) sounds.playMove()
}

/** The pointer entering a choice puts the ring on it. */
function onChoiceHover(event: MouseEvent): void {
  if (event.currentTarget instanceof HTMLElement)
    event.currentTarget.focus({ preventScroll: true })
}

onMounted(trap.focusFirst)
</script>

<template>
  <section
    ref="page"
    class="lq-demo-end"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
    tabindex="-1"
    @keydown="onKeydown"
  >
    <TitlePainting :motion="motion" :zoom="zoom" :picture-size="pictureSize" />
    <div class="lq-demo-end-shade" aria-hidden="true"></div>
    <div class="lq-demo-end-inner">
      <div class="lq-demo-end-pane">
        <p class="lq-demo-end-kicker">The end of the demo</p>
        <h2 :id="titleId" class="lq-demo-end-title">
          Elior's adventure continues
        </h2>
        <p class="lq-demo-end-words">{{ words }}</p>
        <p v-if="!saved" class="lq-demo-end-error" role="alert">
          {{ saveWords().saveFailed }}
        </p>
        <div class="lq-demo-end-buttons" @focusin="onChoiceFocus">
          <button
            type="button"
            class="lq-demo-end-store"
            data-autofocus
            @mouseenter="onChoiceHover"
            @click="openStore"
          >
            See the full game on Steam
          </button>
          <button
            type="button"
            class="lq-demo-end-menu"
            @mouseenter="onChoiceHover"
            @click="toMenu"
          >
            Back to the main menu
          </button>
        </div>
        <p v-if="steamFailed" class="lq-demo-end-error" role="alert">
          Steam could not be opened. Look for {{ GAME_NAME }} in the Steam
          store.
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lq-demo-end {
  position: fixed;
  inset: 0;
  z-index: var(--lq-z-page-title-page);
  overflow-y: auto;
  display: flex;
  background: var(--lq-bg);
  color: #ece6d6;
  font-family: var(--lq-font-ui);
  /* Drawn on the dark scheme like the title page, whatever the theme. */
  --lq-bg: #10151a;
}
.lq-demo-end:focus {
  outline: none;
}
/* The painting is there at once: this page has no opening. */
.lq-demo-end > .lq-title-art {
  opacity: 1;
}
.lq-demo-end-shade {
  position: fixed;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(
      ellipse at 50% 30%,
      rgb(16 21 26 / 0) 30%,
      rgb(16 21 26 / 0.55) 100%
    ),
    linear-gradient(180deg, rgb(16 21 26 / 0.55) 0%, rgb(16 21 26 / 0) 35%),
    linear-gradient(0deg, rgb(16 21 26 / 0.7) 0%, rgb(16 21 26 / 0) 40%);
}
/* The pane sits at the foot and grows upwards; a short window scrolls. */
.lq-demo-end-inner {
  position: relative;
  width: 100%;
  min-height: 100%;
  height: max-content;
  padding: 24px 16px 56px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  text-align: center;
}
.lq-demo-end-pane {
  width: min(760px, 100%);
  padding: 26px 28px;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 1px solid rgb(255 255 255 / 0.14);
  border-radius: 22px;
  background: rgb(18 22 28 / 0.8);
  backdrop-filter: blur(18px) saturate(1.3);
  box-shadow:
    0 20px 60px rgb(0 0 0 / 0.45),
    inset 0 1px 0 rgb(255 255 255 / 0.08);
}
.lq-demo-end-kicker {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: #ffb836;
}
.lq-demo-end-title {
  margin: 8px 0 14px;
  font-family: var(--lq-font-display);
  font-size: clamp(30px, 4.5vw, 52px);
  font-weight: 500;
  line-height: 1.12;
}
.lq-demo-end-words {
  margin: 0;
  max-width: 34em;
  font-family: var(--lq-font-prose);
  font-size: 19px;
  line-height: 1.55;
  color: #d9d3c3;
}
.lq-demo-end-error {
  margin: 14px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: #ffb4a2;
}
.lq-demo-end-buttons {
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 14px;
}
.lq-demo-end-buttons > button {
  min-height: 52px;
  padding: 0 24px;
  border: 1px solid #34404b;
  border-radius: 14px;
  background: rgb(255 255 255 / 0.06);
  color: #ece6d6;
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}
.lq-demo-end-buttons > .lq-demo-end-store {
  border-color: #ffa914;
  background: #ffa914;
  color: #1a1408;
}
.lq-demo-end-buttons > button:focus {
  outline: 2px solid #f4ecd2;
  outline-offset: 2px;
}
.lq-demo-end-buttons > .lq-demo-end-menu:hover,
.lq-demo-end-buttons > .lq-demo-end-menu:focus {
  background: rgb(255 255 255 / 0.13);
}
.lq-demo-end-buttons > .lq-demo-end-store:hover,
.lq-demo-end-buttons > .lq-demo-end-store:focus {
  background: #ffbb3c;
}
</style>
