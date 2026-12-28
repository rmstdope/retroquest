<script setup lang="ts">
import { canTakeFocus } from '@/composables/canTakeFocus'
import RingChoiceDisc from './RingChoiceDisc.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  fanLayout,
  FAN_PILL,
  FAN_PITCH,
  RING_BUTTON,
  ringLayout,
  type Point,
  type HandVerb,
  type RingAction,
  type RingEdges,
  type RingSubject,
} from '@/lantern/pressRing'

/**
 * The ring of round action buttons round a thing or person pressed on the
 * picture. The buttons are carved stone discs with a brass rim (the pressed
 * one glows gold, and so does one under the pointer), each with its word
 * beneath the disc; the name sits in the
 * middle on a parchment banner in its kind's colour (rq-o6lp). `at` is the spot
 * pressed and `bounds` the picture, both in the layer's pixels; the ring
 * slides inward to stay inside, turned off the spot when it had to slide, and
 * grows so its name shows in full with no button over it (on a picture too
 * short for that, the name is cut short to what fits). It says where its edges
 * are (`edges`, in the layer's pixels): the top, and the sides of its discs,
 * words and name, an open fan's included, so a caption can stand clear of it.
 * Pressing an action that has second choices
 * (Use with…, Cast on…, Buy…) lights it, dims the others and fans the
 * choices out as small discs with their name beneath, on its outer side, never
 * lower than `floor` (the top of the open bag, rq-vwdz)
 * (a choice of an item or spell shows its picture in its disc; Say… fans out its words the
 * same way, a new word and the button carrying a small dot). A
 * command is sent with `pick` and nothing else is sent or saved. Escape steps
 * back (fan to the ring, ring closed, with `close(true)`), also when focus has
 * left the ring (rq-r4n1: the typing box it went to is gone);
 * a press anywhere outside closes and nothing else happens with it. A dimmed action (nothing to
 * choose from, rq-doxb) closes an open fan and shows its reason beneath the ring, sending nothing.
 * A press the game refused (`failed`) keeps the ring open with that button marked red
 * and the reason beneath the ring (rq-doxb), until the next press in the ring (rq-tz3b). Arrow
 * keys go round the ring and up and down a fan; focus lands on the first
 * action when it opens, or on the refused one when it opens already refused (rq-pj11). The ring may be round a carried thing or spell on
 * the belt (`RingSubject`, a spell in purple); an action that takes it in hand
 * (Use with…, Cast on…) says `hand` with its verb and sends nothing.
 * Reduce motion is carried by `--lq-motion`.
 */
const props = defineProps<{
  thing: RingSubject
  actions: RingAction[]
  at: Point
  bounds: { w: number; h: number }
  /** How far down the picture a fan may reach, in the layer's pixels: the top of the open bag (rq-vwdz). The whole picture without it. */
  floor?: number
  /** A press the game refused: the command, and why (rq-doxb). Its button is marked red. */
  failed?: { command: string; reason: string }
}>()
const emit = defineEmits<{
  pick: [command: string]
  hand: [verb: HandVerb]
  close: [byKey: boolean]
  /** The top and the two sides of the ring and its open fan, in the layer's pixels. */
  edges: [edges: RingEdges]
}>()

const root = ref<HTMLElement | null>(null)
/** The action whose choices are shown. */
const openedId = ref<string | null>(null)
const opened = computed<RingAction | null>(
  () => props.actions.find((a) => a.id === openedId.value) ?? null,
)
/** The name in the middle, and its size once drawn: the ring keeps its buttons off it. */
const nameEl = ref<HTMLElement | null>(null)
const nameSize = ref({ width: 0, height: 0 })
const layout = computed(() =>
  ringLayout(props.at, props.actions.length, props.bounds, nameSize.value),
)
/** The name is cut short only on a picture too short for the ring to grow round it. */
const nameStyle = computed(() => ({
  left: `${layout.value.center.x}px`,
  top: `${layout.value.center.y}px`,
  ...(Number.isFinite(layout.value.nameWidth)
    ? { maxWidth: `${layout.value.nameWidth}px` }
    : {}),
}))
const fan = computed(() => {
  const action = opened.value
  if (!action) return null
  const index = props.actions.findIndex((a) => a.id === action.id)
  const from = layout.value.buttons[index]
  if (!from) return null
  return fanLayout(
    from,
    action.choices?.length ?? 0,
    { w: props.bounds.w, h: props.floor ?? props.bounds.h },
    layout.value.center,
  )
})
const fanStyle = computed(() => {
  const f = fan.value
  if (!f) return {}
  return {
    top: `${f.top}px`,
    maxHeight: `${f.height}px`,
    ...(f.side === 'right'
      ? { left: `${f.x}px` }
      : { right: `${props.bounds.w - f.x}px` }),
  }
})

/** How wide the word beneath a disc is (`.lq-ring-word`): it stands out past the disc. */
const WORD_WIDTH = 84
/** How wide a fan's disc and name are (`.lq-ring-pill`), and the padding on its outer side (`.lq-ring-fan-right`, `-left`). */
const PILL_WIDTH = 96
const FAN_PADDING = 12
watch(
  [layout, fan],
  ([ring, open]) => {
    const top = ring.center.y - ring.radius - RING_BUTTON / 2
    const xs = ring.buttons.map((b) => b.x)
    const name = Math.min(nameSize.value.width, ring.nameWidth) / 2
    const left = Math.min(
      ring.center.x - name,
      ...xs.map((x) => x - WORD_WIDTH / 2),
    )
    const right = Math.max(
      ring.center.x + name,
      ...xs.map((x) => x + WORD_WIDTH / 2),
    )
    if (!open) {
      emit('edges', { top, left, right })
      return
    }
    // A fan's discs bow out along its arc by at most twice the number in sight (`bowOf`).
    const reach = PILL_WIDTH + FAN_PADDING + 2 * open.visible
    emit('edges', {
      top: Math.min(top, open.top),
      left: open.side === 'left' ? Math.min(left, open.x - reach) : left,
      right: open.side === 'right' ? Math.max(right, open.x + reach) : right,
    })
  },
  { immediate: true },
)

/** The buttons of the ring, or the pills of the fan that is open. */
function stops(): HTMLElement[] {
  const scope = opened.value
    ? root.value?.querySelector('.lq-ring-fan')
    : root.value
  return [
    ...(scope?.querySelectorAll<HTMLElement>(
      opened.value ? '[role="menuitem"]' : '.lq-ring-coin',
    ) ?? []),
  ].filter(canTakeFocus)
}

/** The gap between the line beneath the ring and the foot of `bounds` it stands on. */
const NOTE_GAP = 12
/** What a thing with only Look says, shown beneath the ring (rq-doxb). */
const ONLY_LOOK_NOTE = 'There is nothing more you can do with this.'
/** The line beneath the ring: the reason of the last dimmed press, else the only-Look line. */
const note = ref<string | null>(null)
const shownNote = computed<string | null>(() => {
  if (note.value !== null) return note.value
  const onlyLook =
    props.actions.length === 1 && props.actions[0]?.id === 'examine'
  return onlyLook ? ONLY_LOOK_NOTE : null
})
/** The button whose press the game refused: its own command, or one of its choices. */
function refusedId(failed: { command: string } | undefined): string | null {
  if (!failed) return null
  const match = props.actions.find(
    (a) =>
      a.command === failed.command ||
      (a.choices?.some((c) => c.command === failed.command) ?? false),
  )
  return match?.id ?? null
}
/** The button marked red: set by a refusal, cleared by the next press in the ring (rq-tz3b). */
const failedId = ref<string | null>(null)
// The ring keeps its instance when it reopens on the same thing, so its mark and note follow the refusal here.
watch(
  () => props.failed,
  (failed) => {
    note.value = failed?.reason ?? null
    failedId.value = refusedId(failed)
  },
  { immediate: true },
)

/** Run an action: a command goes out at once, closing an open fan first so a refusal of it stands alone (rq-re6e); one that takes the subject in hand says so; others open their fan. A dimmed one only says why. Any press clears a refusal's mark and reason (rq-tz3b). */
function press(action: RingAction): void {
  note.value = null
  failedId.value = null
  if (action.reason) {
    openedId.value = null
    note.value = action.reason
    return
  }
  if (action.command) {
    openedId.value = null
    emit('pick', action.command)
    return
  }
  if (action.hand) {
    emit('hand', action.hand)
    return
  }
  openedId.value = action.id
  void nextTick(() => stops()[0]?.focus())
}

/** How far the open fan is scrolled, in pixels. Each action's fan is its own element (keyed), so it opens at its top. */
const fanScroll = ref(0)
/** Whether the open fan is scrolled to its end, where its foot no longer fades (rq-a69v). */
const fanAtEnd = ref(false)
watch(openedId, () => {
  fanScroll.value = 0
  fanAtEnd.value = false
})

/** Keep the fan's scroll, so its discs slide along the arc and its foot fades only while there is more below. */
function onFanScroll(event: Event): void {
  const el = event.target as HTMLElement
  fanScroll.value = el.scrollTop
  fanAtEnd.value = el.scrollTop + el.clientHeight >= el.scrollHeight - 1
}

/**
 * How far a disc of the open fan stands out from the button, in pixels. The
 * arc is fixed round the button, like a drum: the disc in the middle of the
 * window is nearest, and the discs slide along the arc as the fan scrolls,
 * so every disc, in sight or not, sits on it (rq-my2s).
 */
function bowOf(index: number): number {
  const height = fan.value?.height ?? 0
  const middle = (fanScroll.value + height / 2) / FAN_PITCH - 0.5
  return Math.abs(index - middle) * 4
}

/** Step back from a fan to the ring, the button focused again. */
function stepBack(): void {
  const action = opened.value
  openedId.value = null
  void nextTick(() =>
    root.value
      ?.querySelector<HTMLElement>(`[data-ring-action="${action?.id}"]`)
      ?.focus(),
  )
}

/** The word on a disc: its label without the dots that say more follows; the dots stay in its accessible name. */
function wordOf(action: RingAction): string {
  return action.label.replace('…', '')
}

/** Escape is the ring's: it steps back from a fan, else closes the ring. */
function escape(event: KeyboardEvent): void {
  event.preventDefault()
  event.stopPropagation()
  event.stopImmediatePropagation()
  if (opened.value) stepBack()
  else emit('close', true)
}

/** Escape pressed outside the ring, as when focus is left on nothing (rq-r4n1). One already taken, a held key and a window over the ring are left alone. */
function onOutsideEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
  if (document.querySelector('.lq-dialog-layer')) return
  escape(event)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    escape(event)
    return
  }
  // Nothing typed or pressed in the ring reaches the keys of the game (S, the words key).
  event.stopPropagation()
  const down = event.key === 'ArrowDown'
  const up = event.key === 'ArrowUp'
  const forward = opened.value ? down : down || event.key === 'ArrowRight'
  const backward = opened.value ? up : up || event.key === 'ArrowLeft'
  if (!forward && !backward) return
  event.preventDefault()
  const list = stops()
  const index = list.indexOf(document.activeElement as HTMLElement)
  const next = forward
    ? (index + 1) % list.length
    : (index - 1 + list.length) % list.length
  list[next]?.focus()
}

/** The click that ends a press outside the ring is not let through to anything. */
function swallowClick(): void {
  const stop = (click: Event): void => {
    click.stopPropagation()
    click.preventDefault()
  }
  document.addEventListener('click', stop, { capture: true, once: true })
  setTimeout(() => document.removeEventListener('click', stop, true), 600)
}

function onOutside(event: PointerEvent): void {
  if (root.value?.contains(event.target as Node)) return
  swallowClick()
  emit('close', false)
}

onMounted(() => {
  if (nameEl.value)
    nameSize.value = {
      width: nameEl.value.offsetWidth,
      height: nameEl.value.offsetHeight,
    }
  document.addEventListener('pointerdown', onOutside, true)
  document.addEventListener('keydown', onOutsideEscape)
  // A ring that opens already refused (its press waited for a gain to land, rq-pj11) focuses the refused button.
  void nextTick(() => {
    const refused = failedId.value
      ? root.value?.querySelector<HTMLElement>(
          `[data-ring-action="${failedId.value}"]`,
        )
      : null
    ;(refused ?? stops()[0])?.focus({ preventScroll: true })
  })
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutside, true)
  document.removeEventListener('keydown', onOutsideEscape)
})
</script>

<template>
  <div
    ref="root"
    class="lq-press-ring"
    role="menu"
    :aria-label="thing.label"
    @keydown="onKeydown"
  >
    <span
      ref="nameEl"
      class="lq-ring-name lq-ring-banner"
      :class="`lq-ring-${thing.kind}`"
      :style="nameStyle"
      aria-hidden="true"
      >{{ thing.label }}</span
    >
    <button
      v-for="(action, index) in actions"
      :key="action.id"
      type="button"
      role="menuitem"
      class="lq-ring-coin lq-ring-stone"
      :class="{
        'lq-ring-on': opened?.id === action.id,
        'lq-ring-dim': opened && opened.id !== action.id,
        'lq-ring-empty': action.reason !== undefined,
        'lq-ring-failed': action.id === failedId,
      }"
      :data-ring-action="action.id"
      :aria-label="
        action.dot
          ? `${action.label.replace('…', '')}, new words`
          : action.label.includes('…')
            ? action.label
            : undefined
      "
      :aria-haspopup="action.choices ? 'menu' : undefined"
      :aria-expanded="
        action.choices
          ? opened?.id === action.id
            ? 'true'
            : 'false'
          : undefined
      "
      :style="{
        left: `${layout.buttons[index].x}px`,
        top: `${layout.buttons[index].y}px`,
        width: `${RING_BUTTON}px`,
        height: `${RING_BUTTON}px`,
      }"
      @click="press(action)"
    >
      <svg
        v-if="action.id === 'open'"
        class="lq-ring-drawn"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linejoin="round"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M4 21V3h11v4" />
        <path d="M15 17v4H4" />
        <path d="M9 4.2l9-2v19.6l-9-2z" />
        <circle cx="11.6" cy="12" r="0.9" fill="currentColor" stroke="none" />
      </svg>
      <svg
        v-else-if="action.id === 'close'"
        class="lq-ring-drawn"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linejoin="round"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M5 21V3h14v18z" />
        <path d="M3 21h18" />
        <circle cx="15.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
      </svg>
      <i v-else aria-hidden="true">{{ action.icon }}</i>
      <span class="lq-ring-word">{{ wordOf(action) }}</span><span
        v-if="action.dot"
        class="lq-ring-dot"
        aria-hidden="true"
      ></span>
    </button>
    <div
      class="lq-ring-note"
      :class="{ 'lq-ring-note-empty': shownNote === null }"
      :style="{ bottom: `${NOTE_GAP}px` }"
      role="status"
    >
      {{ shownNote ?? '' }}
    </div>
    <div
      v-if="fan && opened"
      :key="opened.id"
      class="lq-ring-fan"
      :class="[
        `lq-ring-fan-${fan.side}`,
        {
          'lq-ring-scrolls': fan.scrolls,
          'lq-ring-more': fan.scrolls && !fanAtEnd,
        },
      ]"
      role="menu"
      :aria-label="opened.label.replace('…', '')"
      :style="fanStyle"
      @scroll="onFanScroll"
    >
      <button
        v-for="(choice, index) in opened.choices"
        :key="choice.command"
        type="button"
        role="menuitem"
        class="lq-ring-pill"
        :aria-label="choice.dot ? `${choice.label}, new` : undefined"
        :style="{
          height: `${FAN_PILL}px`,
          [fan.side === 'right' ? 'marginLeft' : 'marginRight']:
            `${bowOf(index)}px`,
        }"
        @click="emit('pick', choice.command)"
      >
        <RingChoiceDisc :label="choice.label" :picture="choice.picture" />
        <span class="lq-ring-choice-name">{{ choice.label }}</span>
        <span v-if="choice.dot" class="lq-ring-dot" aria-hidden="true"></span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.lq-press-ring {
  position: absolute;
  inset: 0;
  z-index: 40; /* local */
  pointer-events: none;
  overflow: hidden;
}
.lq-ring-name {
  position: absolute;
  transform: translate(-50%, -50%);
  /* Shown in full: the ring grows round it (cut short only where the picture is too short). */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 5px 10px;
  border: 1px solid;
  border-radius: 999px;
  font: 600 13px/1 var(--lq-font-ui);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.35);
}
.lq-ring-scenery {
  background: var(--lq-raised);
  color: var(--lq-fg);
  border-color: var(--lq-line);
}
.lq-ring-item {
  background: var(--lq-item-soft);
  color: var(--lq-item);
  border-color: var(--lq-item-line);
}
.lq-ring-spell {
  background: var(--lq-spell-soft);
  color: var(--lq-spell);
  border-color: var(--lq-spell-line);
}
.lq-ring-character {
  background: var(--lq-character-soft);
  color: var(--lq-character);
  border-color: var(--lq-character-line);
}
.lq-ring-coin {
  position: absolute;
  transform: translate(-50%, -50%);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 50%;
  border: 1px solid var(--lq-line);
  background: var(--lq-raised);
  color: var(--lq-fg);
  box-shadow: 0 6px 16px rgb(0 0 0 / 0.3);
  font: 600 11px/1.15 var(--lq-font-ui);
  cursor: pointer;
  pointer-events: auto;
  transition: opacity calc(0.15s * var(--lq-motion)) ease;
}
.lq-ring-coin i {
  font-style: normal;
  font-size: 19px;
}
.lq-ring-coin .lq-ring-drawn {
  flex: none;
  width: 22px;
  height: 22px;
}
.lq-ring-coin:focus-visible,
.lq-ring-pill:focus-visible {
  outline: 3px solid var(--lq-accent);
  outline-offset: 2px;
}
/* The discs are carved stone with a brass rim; the pressed one glows gold (rq-o6lp). */
.lq-ring-coin.lq-ring-stone {
  background: radial-gradient(circle at 35% 30%, #3a4048, #1a1f25 70%);
  border: 2px solid #b08a3e;
  color: #e6c97e;
  box-shadow:
    inset 0 0 0 3px #1a1f25,
    inset 0 0 0 4px #5a4a26,
    0 6px 14px rgb(0 0 0 / 0.6);
}
.lq-ring-coin.lq-ring-stone.lq-ring-on {
  border-color: var(--lq-accent);
  color: #ffd27a;
  box-shadow:
    inset 0 0 0 3px #1a1f25,
    0 0 18px rgb(255 169 20 / 0.7);
}
/* The word sits beneath its disc on the picture, in capitals, as the drawings show. */
.lq-ring-word {
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 4px;
  width: 84px;
  font: 600 10px/1.1 var(--lq-font-ui);
  letter-spacing: 0.04em;
  text-transform: uppercase;
  text-align: center;
  color: #fbf6ea;
  text-shadow: 0 1px 4px #000;
  pointer-events: none;
}
/* A disc under the pointer glows gold, to show what a press will pick (rq-o6lp). */
.lq-ring-coin.lq-ring-stone:hover:not(.lq-ring-empty) {
  border-color: var(--lq-accent);
  color: #ffd27a;
  box-shadow:
    inset 0 0 0 3px #1a1f25,
    0 0 18px rgb(255 169 20 / 0.7);
}
/* The name sits on a parchment banner in its kind's colour, with a torn edge (rq-o6lp). */
.lq-ring-name.lq-ring-banner {
  padding: 6px 18px;
  border: 0;
  border-radius: 0;
  /* The clip also cuts off any box-shadow, so the banner has none. */
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%);
  color: #2b261d;
  font: 600 15px/1.1 var(--lq-font-display);
}
.lq-ring-banner.lq-ring-item {
  background: #d9efcd;
}
.lq-ring-banner.lq-ring-character {
  background: #d7e5f8;
}
.lq-ring-banner.lq-ring-spell {
  background: #e7daf7;
}
.lq-ring-banner.lq-ring-scenery {
  background: #f4ecd2;
}
.lq-ring-on {
  background: var(--lq-accent-soft);
  border-color: var(--lq-accent);
  color: var(--lq-accent-text);
}
/* An empty disc is already dimmed by its colour, and never fades (rq-pye9). */
.lq-ring-dim:not(.lq-ring-empty) {
  opacity: 0.55;
}
/*
 * Nothing to choose from: dimmed, and pressing it says why (rq-doxb). It is
 * dimmed by colour, not by fading, so the picture never shows through: the
 * grey-gold meets 4.5:1 on the lightest stone and on the word's shadow (rq-pye9).
 */
.lq-ring-coin.lq-ring-stone.lq-ring-empty {
  border-color: #5e5240;
  color: #b6ab8c;
}
.lq-ring-empty .lq-ring-word {
  color: #b6ab8c;
}
/*
 * While a fan is open the live discs fade, so an empty one steps down too, by
 * colour: flat dark stone, a dimmer rim, and a glyph and word no brighter than a
 * faded live disc's that still meet 4.5:1 on that stone and the word's shadow (rq-ld71).
 */
.lq-ring-coin.lq-ring-stone.lq-ring-empty.lq-ring-dim {
  background: #1a1f25;
  border-color: #4a4234;
  color: #8f866e;
}
.lq-ring-empty.lq-ring-dim .lq-ring-word {
  color: #8f866e;
}
/* A press the game refused: the button glows red, so it reads as a no (rq-doxb). */
.lq-ring-coin.lq-ring-stone.lq-ring-failed {
  border-color: #c0604a;
  color: #f0a58c;
  box-shadow:
    inset 0 0 0 3px #1a1f25,
    0 0 16px rgb(192 96 74 / 0.7);
}
/* The line beneath the ring: why a press did nothing, or what a thing with only Look offers. */
.lq-ring-note-empty {
  opacity: 0;
}
.lq-ring-note {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: 88%;
  padding: 7px 10px;
  border-radius: 8px;
  background: rgb(0 0 0 / 0.55);
  color: #fbf6ea;
  font: 600 13px/1.35 var(--lq-font-ui);
  text-align: center;
  text-shadow: 0 1px 4px #000;
  pointer-events: none;
}
.lq-ring-fan {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
  scrollbar-width: thin;
  pointer-events: auto;
  /*
   * A scrolling box cuts off what lies outside it, so it keeps room round the
   * choices for their focus frame (3px, 2px off: `FAN_FRAME`), and stands that
   * much further out so they stay where they are (rq-1i5j). Its height is that
   * of the choices alone.
   */
  box-sizing: content-box;
  margin: -5px;
  padding: 5px;
  scroll-padding-block: 5px;
}
/* A fan with more below fades over its last 40 pixels, onto the picture (rq-a69v). */
.lq-ring-more {
  mask-image: linear-gradient(to bottom, #000 calc(100% - 40px), transparent);
  /* A choice the keys move to is scrolled clear of the fade, frame and all. */
  scroll-padding-bottom: 45px;
}
.lq-ring-fan-right {
  align-items: flex-start;
  /* Room for the curve's margins, so no name is cut short. */
  padding-right: 12px;
}
.lq-ring-fan-left {
  align-items: flex-end;
  padding-left: 12px;
}
/* A second choice is a small carved disc with its name beneath it (rq-o6lp). */
.lq-ring-pill {
  flex: none;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 96px;
  padding: 0;
  border: 0;
  background: none;
  color: #fbf6ea;
  font: 600 11px/1.1 var(--lq-font-ui);
  text-shadow: 0 1px 4px #000;
  cursor: pointer;
}
.lq-ring-choice-disc {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #3a4048, #1a1f25 70%);
  border: 2px solid #b08a3e;
  box-shadow:
    inset 0 0 0 3px #1a1f25,
    inset 0 0 0 4px #5a4a26,
    0 6px 14px rgb(0 0 0 / 0.6);
}
.lq-ring-pill:hover .lq-ring-choice-disc {
  border-color: var(--lq-accent);
  box-shadow:
    inset 0 0 0 3px #1a1f25,
    0 0 18px rgb(255 169 20 / 0.7);
}
.lq-ring-choice-name {
  display: block;
  max-width: 96px;
  margin-top: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* A word met and not yet said: a small dot on its pill, and on Say… while any pill has one. */
.lq-ring-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-left: 6px;
  border-radius: 50%;
  background: var(--lq-accent);
  vertical-align: middle;
}
.lq-ring-coin .lq-ring-dot {
  position: absolute;
  top: 6px;
  right: 6px;
  margin: 0;
}
</style>
