<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useSizeWatch } from '@/composables/useSizeWatch'
import {
  clearOfPanels,
  clearOfWords,
  hangName,
  heldNear,
  HOLD_REACH,
  keepMarksApart,
  layoutNames,
  markInside,
  nameAt,
  placeNames,
  pressAt,
  visiblePart,
  type HeldName,
  type HungName,
  type NamedSpot,
  type PlacedName,
  type WayPress,
} from '@/lantern/areaNames'
import { obstacleElements, readObstacles } from '@/lantern/obstacles'
import type { AreaThing } from '@/lantern/areaThings'
import { isFigureless } from '@/lantern/roomAreas'
import type { AreaBox } from '@/lantern/roomMotion'
import type { PictureSize, Rect } from '@/lantern/roomMotionScene'

/**
 * The marks and names of what the room's picture can name, laid over the
 * picture (in `StagePicture`'s slot, so they drift with it and stay on what
 * they mark). With `showing`, each placed thing has a small glowing mark at
 * the middle of what is in view and its name beside it (people blue, things
 * that can be picked up green, ways out amber, scenery plain); a name that
 * would cover another name or a button, a plate or the words moves to a free
 * spot with a thin line back to its mark, and a thing under the words (the
 * narrator's cards and spoken lines where they are seen, not the empty rest of
 * their column) has its mark stepped just outside them, straight above or
 * below (on their nearest edge, half over them, where no free picture lies
 * near), and hiding the words puts it back on its thing. A mark whose spot lies under the room
 * plate, a button in the picture's corner, the story's Hide/Show tab or the
 * corner button steps to the nearest spot just outside that panel
 * (out from under the words when it can; its name and line follow it, and a
 * press on it is a press on its thing), so no mark is ever hidden; the plate
 * growing or folding moves it at once. The one thing under the `pointer` has its name just under
 * the pointer, above it near the foot of what can be seen, whether every name is up or not (rq-4dif), and has none
 * while a ring is open (`ringOpen`): the ring has the name. While every name is up, it is the thing's own name that
 * leaves its mark (the mark stays, and nothing else moves) and glides to the pointer in a quarter second, then follows
 * it directly; leaving the thing, it glides home. When the names were not up it is at the pointer at once, and it
 * stays there while the others fade on rest. Marks and names stay on the part of the picture that can
 * be seen at every moment of its drift, above the `footCover` pixels the
 * action bar lies over; a thing wholly outside that part has its mark and
 * name on the nearest spot of it, so it can still be found and pressed. The
 * marks and names fade in and out (not under Reduce motion, which the
 * stylesheet's `--lq-motion` carries) and are hidden from assistive
 * technology (the room's corner names list what is here, and `AreaPress` has
 * the buttons). A mark or name of something that can be pressed takes a
 * press as a press on its thing (`press`); one of a way out goes the way out (below). While a
 * name hangs by the pointer, the other names let the pointer through, so a press goes to what it names.
 * Keyboard focus on a thing shows nothing here: the marks and names show only
 * while the player asks for them, and the pointer names the one it is over.
 * While the words are open a name keeps within about 150px of its dot with its
 * line off the words; one with no free spot there is left off (its dot stays
 * and is named like a pointed thing).
 * `relayout` is any value that changes when something it keeps clear of
 * moves (the words coming or going); the story scrolling its words lays the
 * marks out again too, so a dot kept clear of a card stays clear as it scrolls.
 *
 * The one name the `pointer` is on or within about 24px of (and its dot, when the
 * pointer is on the dot) is held where it stands while the names lay out again, and the
 * others glide around it (not under Reduce motion); the hold ends when the pointer
 * moves out of reach or off the picture, the names hide, a ring opens, or the room changes.
 *
 * `spotAt` says which showing mark a screen point rests on, so a mark under a
 * card's faded edge (which takes the pointer) can still be pointed at and pressed.
 *
 * Ways out can be pressed. `wayAt` says which way a screen point presses (the
 * smallest named thing or open way under it; a closed way, one of
 * `closedWays` that the studio placed, only where nothing named is), and the
 * marks and names of open ways take the press themselves (`data-way`, the one
 * place this layer takes a click). `pointing` says the direction of the open
 * way under the `pointer`, or null, for the pointer's arrow; a closed way is
 * plain painting and never points. Nothing else here is pressable.
 */
const props = defineProps<{
  things: AreaThing[]
  boxes: Record<string, AreaBox>
  pictureSize: PictureSize
  showing: boolean
  /** The pointer over the picture, in the screen's pixels (client coordinates). */
  pointer: { x: number; y: number } | null
  /** Placed ways out that are closed right now: no mark, no name, they only answer a press. */
  closedWays?: AreaThing[]
  /** How many pixels at the stage's foot lie over the picture (the action bar). */
  footCover?: number
  /** A ring is open, with the name of its thing in the middle: the pointer has no name of its own. */
  ringOpen?: boolean
  relayout?: unknown
  /** The area ids shown at the picture's edge when the crop cuts them off. */
  keepInView?: readonly string[]
  /** A picture of the belt is being dragged: every thing and person that can take the drop shows faintly, with no name. */
  dragging?: boolean
  /** The `areaId` of the thing the dragged picture is over: it glows and shows its name. */
  dragOver?: string | null
}>()
const emit = defineEmits<{
  pointing: [direction: string | null]
  press: [
    thing: AreaThing,
    at: { x: number; y: number },
    onMark: true,
    event: MouseEvent,
  ]
}>()

/** What a name is made of beyond its words: the padding and the border, and about the width of one letter. */
const NAME_PADDING = 22
const LETTER = 7.4
const NAME_HEIGHT = 25
/** How long the words take to fade away (a little over), before what they covered is clear. */
const SETTLE_MS = 350
/** How near a dot the pointer must be to point at it. */
const DOT_HIT = 14
const root = ref<HTMLElement | null>(null)
const view = ref<PictureSize>({ width: 0, height: 0 })
const obstacles = ref<Rect[]>([])
const covers = ref<Rect[]>([])
/** The panels (plate, corner buttons, and the story's Hide/Show tab) the marks keep clear of. */
const panels = ref<Rect[]>([])
/** The panel elements the size watch has been given (it watches a new one from the next frame), so a plate that grows or folds moves the marks at once. */
let watched: HTMLElement[] = []
/**
 * Sizes are measured inside the report, but a panel found now is only watched
 * from the next frame (the watch holds it): the phone's plate lies no deeper
 * in the page than what was just reported, so watching it at once is a
 * loop (rq-zaqg).
 */
const sizeWatch = useSizeWatch(measure, { inReport: true })
/** Where scrolling is listened for (the scope `measure` reads), once on the page. */
let scrolled: HTMLElement | null = null
/** The frame a scroll's measure waits for, so a scroll measures once a frame. */
let scrollFrame: number | undefined

/** The stage this is laid over, or null before it is on the page. */
function stage(): HTMLElement | null {
  return root.value?.closest<HTMLElement>('.lq-stage') ?? null
}

/**
 * Where the names' own pixels start: the corner of the layer they are drawn in
 * (which drifts and is a little larger than the stage at the drift's peak) and
 * how much larger a screen pixel is than one of theirs' (1 when not scaled).
 */
function frameOf(): { left: number; top: number; ratio: number } {
  const el = root.value
  if (!el) return { left: 0, top: 0, ratio: 1 }
  const box = el.getBoundingClientRect()
  const ratio =
    box.width > 0 && el.clientWidth > 0 ? box.width / el.clientWidth : 1
  return { left: box.left, top: box.top, ratio }
}

/** Measure the layer and what the names keep clear of, and watch the panels found. */
function measure(): void {
  const scope = measureLayer()
  if (scope) watchPanels(scope)
}

/** Measure the layer and what the names keep clear of; the scope read, or null before it is on the page. */
function measureLayer(): HTMLElement | null {
  const el = stage()
  if (!el || !root.value) return null
  view.value = {
    width: root.value.clientWidth,
    height: root.value.clientHeight,
  }
  const scope = el.closest<HTMLElement>('.lq-main') ?? el
  // Whatever lies over the picture says so itself (`data-lq-obstacle`); the cards only where their story shows them.
  const read = readObstacles(scope, frameOf())
  covers.value = read.words
  obstacles.value = read.all
  panels.value = read.panels
  return scope
}

/**
 * The words (or anything else in the scope) scrolled: measure again at the next
 * frame.
 */
function onScroll(): void {
  if (scrollFrame !== undefined) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = undefined
    measure()
  })
}

/** Watch the size of the marked panels, which `ResizeObserver` on the stage does not see. */
function watchPanels(scope: HTMLElement): void {
  // Only the panels, as before: cards and words come and go with the story (a scroll or relayout measures for them), and the composer's size follows the layout, so watching it would loop.
  const now = obstacleElements(scope, ['panel'])
  for (const el of watched) if (!now.includes(el)) sizeWatch.unobserve(el)
  for (const el of now) if (!watched.includes(el)) sizeWatch.observe(el)
  watched = now
}

onMounted(() => {
  measure()
  // Words folded away while the stage was gone (the picture coming back) are
  // still fading out now: once they have faded they no longer cover anything.
  settleTimer = setTimeout(measure, SETTLE_MS)
  const el = stage()
  // Scroll events do not bubble: listen in the capture phase for the story's own.
  scrolled = el?.closest<HTMLElement>('.lq-main') ?? el
  scrolled?.addEventListener('scroll', onScroll, {
    capture: true,
    passive: true,
  })
  if (el) {
    sizeWatch.observe(el)
    // The layer itself: it may have no size yet when it is put on the page.
    if (root.value) sizeWatch.observe(root.value)
  }
})
onUnmounted(() => {
  clearTimeout(settleTimer)
  scrolled?.removeEventListener('scroll', onScroll, { capture: true })
  if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame)
})
let settleTimer: ReturnType<typeof setTimeout> | undefined
// What the names keep clear of moved: measure again, and once more when what fades has faded.
watch(
  () => [props.relayout, props.showing] as const,
  () => {
    void nextTick(measure)
    clearTimeout(settleTimer)
    settleTimer = setTimeout(measure, SETTLE_MS)
  },
  { flush: 'post' },
)

/** The placed things in view of the picture. */
const inView = computed<PlacedName[]>(() => {
  if (view.value.width < 1 || view.value.height < 1) return []
  return placeNames(
    props.things,
    props.boxes,
    view.value,
    props.pictureSize,
    props.keepInView,
  )
})

/** The part of the layer that can be seen: where every mark and name goes. */
const visible = computed<Rect>(() =>
  visiblePart(view.value, props.footCover ?? 0),
)

/**
 * The placed things in view, each marked on the part that can be seen (one
 * wholly behind the bar on its nearest spot, `markInside`), their marks stepped clear of
 * the panels and of the words (just outside them, or on their nearest edge
 * where no free picture lies near) and kept apart from each other.
 */
const placed = computed<PlacedName[]>(() =>
  keepMarksApart(
    clearOfWords(
      clearOfPanels(
        markInside(inView.value, visible.value),
        panels.value,
        visible.value,
        covers.value,
      ),
      covers.value,
      panels.value,
      visible.value,
    ),
    panels.value,
    visible.value,
    covers.value,
  ),
)

/** The closed ways that are placed and in view. */
const closedInView = computed<PlacedName[]>(() => {
  if (view.value.width < 1 || view.value.height < 1) return []
  return placeNames(
    props.closedWays ?? [],
    props.boxes,
    view.value,
    props.pictureSize,
  )
})

/** The area id of the thing or way `nameAt` finds at the screen point (`clientX`, `clientY`), or null. */
function thingAt(clientX: number, clientY: number): string | null {
  const frame = frameOf()
  const x = (clientX - frame.left) / frame.ratio
  const y = (clientY - frame.top) / frame.ratio
  return nameAt(inView.value, x, y)?.areaId ?? null
}

/** The way a press at the screen point (`clientX`, `clientY`) goes, or null. */
function wayAt(clientX: number, clientY: number): WayPress | null {
  const frame = frameOf()
  return pressAt(
    inView.value,
    closedInView.value,
    (clientX - frame.left) / frame.ratio,
    (clientY - frame.top) / frame.ratio,
  )
}

/**
 * The mark the screen point (`clientX`, `clientY`) rests on while every mark is
 * showing, or null. A mark stepped onto the edge of the words can lie under a
 * card's faded edge, where it shows through but the card takes the pointer:
 * the layout asks this to point at it and to take a press on it as a press on
 * its thing, the same area as any other mark.
 */
function spotAt(clientX: number, clientY: number): NamedSpot | null {
  if (!props.showing) return null
  const frame = frameOf()
  const x = (clientX - frame.left) / frame.ratio
  const y = (clientY - frame.top) / frame.ratio
  return (
    spots.value.find((s) => Math.hypot(s.x - x, s.y - y) <= DOT_HIT) ?? null
  )
}
/** Where the thing's dot is, in the screen's pixels (names showing or not), or null when it has none. */
function markOf(areaId: string): { x: number; y: number } | null {
  const spot = allSpots.value.find((s) => s.areaId === areaId)
  if (!spot) return null
  const frame = frameOf()
  return {
    x: frame.left + spot.x * frame.ratio,
    y: frame.top + spot.y * frame.ratio,
  }
}
defineExpose({ wayAt, thingAt, spotAt, markOf })

/** The direction of the open way under the pointer, for its arrow. */
const pointing = computed<string | null>(() => {
  if (!props.pointer) return null
  const way = wayAt(props.pointer.x, props.pointer.y)
  return way?.open ? way.direction : null
})
watch(pointing, (direction) => emit('pointing', direction))

/** The size a name is laid out at (one line, never wider than what can be seen). */
function sizeOf(label: string): { w: number; h: number } {
  return {
    w: Math.min(visible.value.w, label.length * LETTER + NAME_PADDING),
    h: NAME_HEIGHT,
  }
}

/** A name held where it stands: its corner, and its dot's place when the pointer is on the dot. */
type Held = HeldName & { dot: { x: number; y: number } | null }
const held = ref<Held | null>(null)
/** Whether names and dots glide to a new place (off for a moment when the room changes, so a name does not cross from the last room). */
const glide = ref(true)
let glideTimer: ReturnType<typeof setTimeout> | undefined

/** The pointer in the layer's pixels, or null when it is not to hold anything. */
function pointerInLayer(): { x: number; y: number } | null {
  if (!props.pointer || props.ringOpen || !props.showing) return null
  const frame = frameOf()
  const at = {
    x: (props.pointer.x - frame.left) / frame.ratio,
    y: (props.pointer.y - frame.top) / frame.ratio,
  }
  const underWords = covers.value.some(
    (r) => at.x >= r.x && at.x <= r.x + r.w && at.y >= r.y && at.y <= r.y + r.h,
  )
  return underWords ? null : at
}

/** Hold the name the pointer is on or beside (as it stands now), or let go. */
function refreshHold(): void {
  const at = pointerInLayer()
  const spot = at ? heldNear(spots.value, at.x, at.y, HOLD_REACH) : null
  if (!at || !spot) {
    held.value = null
    return
  }
  const onDot = Math.hypot(spot.x - at.x, spot.y - at.y) <= DOT_HIT
  held.value = {
    areaId: spot.areaId,
    left: spot.left,
    top: spot.top,
    dot: onDot ? { x: spot.x, y: spot.y } : null,
  }
}
watch(
  () => [props.pointer, props.showing, props.ringOpen] as const,
  refreshHold,
)
// A new room starts fresh, and its names do not glide in from the last room's places. Keyed on what the room holds, not on the array: the list is rebuilt whenever the story refreshes, which is no new room.
watch(
  () => props.things.map((thing) => thing.areaId).join('|'),
  () => {
    held.value = null
    stopHandOvers()
    glide.value = false
    clearTimeout(glideTimer)
    glideTimer = setTimeout(() => (glide.value = true), 50)
  },
)
// Words opening over a resting pointer take the hold away: nothing is held under the words.
watch(covers, refreshHold)
onUnmounted(() => clearTimeout(glideTimer))

/** The placed marks, with the held one's dot kept where it stands when the pointer is on it. */
const placedHeld = computed<PlacedName[]>(() => {
  const dot = held.value?.dot
  if (!dot) return placed.value
  return placed.value.map((entry) =>
    entry.areaId === held.value?.areaId
      ? { ...entry, x: dot.x, y: dot.y }
      : entry,
  )
})

/** The words in view while they are open (a name keeps near its dot and its line off them), else nothing. */
const wordsOpen = computed<Rect[] | undefined>(() =>
  covers.value.length > 0 ? covers.value : undefined,
)

/** Every placed mark with its name, or left off when the words are open and no free spot lies near it. */
const allSpots = computed<NamedSpot[]>(() =>
  layoutNames(
    placedHeld.value,
    sizeOf,
    obstacles.value,
    visible.value,
    wordsOpen.value,
    held.value ?? undefined,
  ),
)

/** Every mark and name while they are all showing, else none. */
const spots = computed<NamedSpot[]>(() => (props.showing ? allSpots.value : []))

/** The marks shown while a picture is dragged: things and people (not ways out), each without a name but the one dragged over. */
const droppable = computed<NamedSpot[]>(() =>
  props.dragging
    ? allSpots.value.filter((spot) => !spot.direction && spot.kind !== 'exit')
    : [],
)
/** The dropped-on thing's spot, whose name shows. */
const dropOver = computed<NamedSpot | null>(
  () => droppable.value.find((spot) => spot.areaId === props.dragOver) ?? null,
)

/** The spots that have a name drawn (those not left off). */
const named = computed<NamedSpot[]>(() =>
  spots.value.filter((spot) => !spot.leftOff),
)

/** A press on a mark or name is a press on its thing; a way out's press is the stage's (`wayAt`), so it is let through. */
function press(spot: AreaThing, event: MouseEvent): void {
  if (spot.kind === 'exit') return
  emit(
    'press',
    {
      areaId: spot.areaId,
      name: spot.name,
      label: spot.label,
      kind: spot.kind,
    },
    { x: event.clientX, y: event.clientY },
    true,
    event,
  )
}

/**
 * A name hung at (`x`, `y`): under it, or above it near the foot of what can be seen, in the first spot clear of
 * the cards, panels and the `shown` names (`hangName`); with none beside it, the nearest clear spot with a
 * line back to the dot; with none at all it hangs beside the dot, off the panels where it can, and the names it lies over fade back (`covers`).
 */
function hangAt(
  entry: { label: string; kind: AreaThing['kind'] },
  x: number,
  y: number,
  shown: readonly NamedSpot[],
): { label: string; kind: AreaThing['kind'] } & HungName {
  const hung = hangName(
    sizeOf(entry.label),
    { x, y },
    obstacles.value,
    shown.map((s) => ({
      areaId: s.areaId,
      rect: { x: s.left, y: s.top, w: s.width, h: s.height },
    })),
    visible.value,
    panels.value,
  )
  return { label: entry.label, kind: entry.kind, ...hung }
}

/** A revealed name with its thing, its place, the line back to its dot and the shown names it lies over. */
type Hung = {
  areaId: string
  name: string
  label: string
  kind: AreaThing['kind']
  direction?: string
} & HungName

/**
 * The one name that hangs by the pointer, whether every name is up or not,
 * unless a ring is open (it has the name). A left-off thing's dot under the
 * pointer (which may have stepped out of its thing's box) hangs its name by
 * the dot, clear of the shown names; otherwise the thing whose shown dot or
 * whose box is under the pointer hangs its name at the pointer, laid out as
 * when nothing is shown, so no other name moves or fades for it. While the
 * names are up a figureless thing (the Dream's voice) is named only by its
 * dot, since it is pressed at its mark and name and its box is the picture.
 */
const pointed = computed<Hung | null>(() => {
  if (props.ringOpen || !props.pointer) return null
  const frame = frameOf()
  const x = (props.pointer.x - frame.left) / frame.ratio
  const y = (props.pointer.y - frame.top) / frame.ratio
  const dot = props.showing
    ? allSpots.value.find((s) => Math.hypot(s.x - x, s.y - y) <= DOT_HIT)
    : undefined
  if (dot?.leftOff)
    return {
      areaId: dot.areaId,
      name: dot.name,
      ...hangAt(dot, dot.x, dot.y, named.value),
    }
  const under = nameAt(inView.value, x, y)
  // A figureless thing's place is its mark, so while the names are up only its
  // dot names it: its box (the whole picture) leaves its name to be pressed.
  const entry =
    dot ?? (props.showing && under && isFigureless(under.areaId) ? null : under)
  if (!entry) return null
  return {
    areaId: entry.areaId,
    name: entry.name,
    direction: entry.direction,
    ...hangAt(entry, x, y, []),
  }
})

/** One name drawn on the picture: by its mark, or by the pointer (`atPointer`). */
type DrawnName = {
  areaId: string
  name: string
  label: string
  kind: AreaThing['kind']
  direction?: string
  left: number
  top: number
  atPointer: boolean
}

/**
 * The names drawn: every shown name by its mark while they are up, but the
 * pointed thing's at the pointer (the same element, so it glides between the
 * two and is never shown twice), and the pointed thing's alone while they
 * are not.
 */
const drawn = computed<DrawnName[]>(() => {
  const at = pointed.value
  const list: DrawnName[] = named.value.map((spot) =>
    spot.areaId === at?.areaId
      ? { ...spot, left: at.left, top: at.top, atPointer: true }
      : { ...spot, atPointer: false },
  )
  if (at && !list.some((n) => n.atPointer))
    list.push({ ...at, atPointer: true })
  return list
})

/** How long a name takes to glide between its mark and the pointer (as long as the names' own glide). */
const HANDOVER_MS = 250
/** The things whose name is gliding between its mark and the pointer right now. */
const handing = ref<Record<string, true>>({})
const handTimers: Record<string, ReturnType<typeof setTimeout>> = {}

/** Let the thing's name glide to where it is drawn next, for `HANDOVER_MS`. */
function handOver(areaId: string): void {
  clearTimeout(handTimers[areaId])
  handing.value = { ...handing.value, [areaId]: true }
  handTimers[areaId] = setTimeout(() => {
    const { [areaId]: _done, ...rest } = handing.value
    handing.value = rest
    delete handTimers[areaId]
  }, HANDOVER_MS)
}

/** Stop every glide at once (a new room). */
function stopHandOvers(): void {
  for (const id of Object.keys(handTimers)) clearTimeout(handTimers[id])
  for (const id of Object.keys(handTimers)) delete handTimers[id]
  handing.value = {}
}

/** Whether the thing has a name shown by its mark while every name is up. */
function shownByMark(areaId: string): boolean {
  return named.value.some((spot) => spot.areaId === areaId)
}

// The pointer takes a thing's name, or gives it back, while the names are up: it glides there (none when the names were not up: it is at the pointer at once).
watch(
  () =>
    [
      pointed.value?.areaId ?? null,
      props.showing,
      props.things.map((thing) => thing.areaId).join('|'),
    ] as const,
  ([now, showing, room], [was, wasShowing, wasRoom]) => {
    // A new room starts fresh: nothing glides in from the last one.
    if (now === was || !showing || room !== wasRoom) return
    if (was && shownByMark(was)) handOver(was)
    if (now && wasShowing && shownByMark(now)) handOver(now)
  },
)
onUnmounted(stopHandOvers)

/** Whether the thing's name is away from its mark: at the pointer or gliding there or back. */
function gone(areaId: string): boolean {
  return pointed.value?.areaId === areaId || !!handing.value[areaId]
}
</script>

<template>
  <div ref="root" class="lq-area-names" aria-hidden="true">
    <TransitionGroup name="lq-area">
      <template v-for="spot in spots" :key="spot.areaId">
        <i
          class="lq-area-mark"
          :data-area-mark="spot.areaId"
          :data-way="spot.direction"
          :class="{
            'lq-area-way': spot.direction,
            'lq-area-live': showing && !spot.direction,
            'lq-area-glide': glide,
          }"
          :style="{ left: `${spot.x}px`, top: `${spot.y}px` }"
          @click="press(spot, $event)"
        ></i>
      </template>
    </TransitionGroup>
    <i
      v-for="spot in droppable"
      :key="`drag-${spot.areaId}`"
      class="lq-area-mark lq-area-drag lq-area-droppable"
      :class="{ 'lq-area-dropover': spot.areaId === dragOver }"
      :data-drag-mark="spot.areaId"
      :style="{ left: `${spot.x}px`, top: `${spot.y}px` }"
    ></i>
    <span
      v-if="dropOver"
      class="lq-area-name lq-area-drag lq-area-dropname"
      :class="`lq-area-${dropOver.kind}`"
      :data-drag-name="dropOver.areaId"
      :style="{
        left: `${dropOver.left}px`,
        top: `${dropOver.top}px`,
        maxWidth: `${visible.w}px`,
      }"
      >{{ dropOver.label }}</span
    >
    <svg
      v-if="spots.some((spot) => spot.leader) || pointed?.leader"
      class="lq-area-lines"
      :width="view.width"
      :height="view.height"
    >
      <template v-for="spot in spots" :key="spot.areaId">
        <line
          v-if="spot.leader && !gone(spot.areaId)"
          :x1="spot.leader.x1"
          :y1="spot.leader.y1"
          :x2="spot.leader.x2"
          :y2="spot.leader.y2"
          :class="{ 'lq-area-faded': pointed?.covers.includes(spot.areaId) }"
        />
      </template>
      <line
        v-if="pointed?.leader"
        :x1="pointed.leader.x1"
        :y1="pointed.leader.y1"
        :x2="pointed.leader.x2"
        :y2="pointed.leader.y2"
        data-area-pointer-line
      />
    </svg>
    <TransitionGroup name="lq-area">
      <span
        v-for="name in drawn"
        :key="name.areaId"
        class="lq-area-name"
        :class="[
          `lq-area-${name.kind}`,
          name.atPointer
            ? 'lq-area-pointer'
            : {
                'lq-area-way': name.direction,
                'lq-area-live': showing && !name.direction,
                'lq-area-faded': pointed?.covers.includes(name.areaId),
                'lq-area-glide': glide,
                'lq-area-through': pointed,
              },
          { 'lq-area-handover': handing[name.areaId] },
        ]"
        :data-area-name="name.atPointer ? undefined : name.areaId"
        :data-area-pointer="name.atPointer ? '' : undefined"
        :data-way="name.atPointer ? undefined : name.direction"
        :style="{
          left: `${name.left}px`,
          top: `${name.top}px`,
          maxWidth: `${visible.w}px`,
        }"
        @click="name.atPointer || press(name, $event)"
        >{{ name.label }}</span
      >
    </TransitionGroup>
  </div>
</template>

<style scoped>
.lq-area-names {
  position: absolute;
  inset: 0;
  z-index: 2; /* local */
  overflow: hidden;
  pointer-events: none;
}
.lq-area-mark {
  position: absolute;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border-radius: 50%;
  background: #ffc14d;
  border: 2px solid #fff6e0;
  box-shadow:
    0 0 0 3px rgb(242 158 0 / 0.45),
    0 0 14px 4px rgb(255 190 80 / 0.8);
}
.lq-area-way {
  pointer-events: auto;
}
.lq-area-live {
  pointer-events: auto;
  cursor: pointer;
}
/* While a picture is dragged: a faint mark on what can take it, a larger brighter one on what it is over; none takes a press. */
.lq-area-drag {
  pointer-events: none;
}
.lq-area-droppable {
  opacity: 0.4;
  transition:
    opacity calc(0.15s * var(--lq-motion)) ease,
    transform calc(0.15s * var(--lq-motion)) ease;
}
.lq-area-droppable.lq-area-dropover {
  opacity: 1;
  transform: scale(1.7);
  box-shadow:
    0 0 0 4px rgb(255 190 60 / 0.7),
    0 0 22px 8px rgb(255 190 80 / 0.95);
}
.lq-area-lines {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
}
.lq-area-lines line {
  stroke: #fff6e0;
  stroke-width: 1.5;
}
.lq-area-name {
  position: absolute;
  box-sizing: border-box;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 5px 9px;
  border: 1px solid;
  border-radius: 999px;
  font-family: var(--lq-font-ui);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.35);
}
.lq-area-scenery {
  background: var(--lq-raised);
  color: var(--lq-fg);
  border-color: var(--lq-line);
}
.lq-area-item {
  background: var(--lq-item-soft);
  color: var(--lq-item);
  border-color: var(--lq-item-line);
}
.lq-area-character {
  background: var(--lq-character-soft);
  color: var(--lq-character);
  border-color: var(--lq-character-line);
}
.lq-area-exit {
  background: var(--lq-accent-soft);
  color: var(--lq-accent-text);
  border-color: var(--lq-accent-line);
}
.lq-area-faded {
  opacity: 0;
  pointer-events: none;
}
.lq-area-name,
.lq-area-lines line {
  transition: opacity calc(0.2s * var(--lq-motion)) ease;
}
/* A name or dot that is laid out anew glides to its place (none under Reduce motion); one coming or going keeps its fade below. */
.lq-area-glide {
  transition:
    opacity calc(0.2s * var(--lq-motion)) ease,
    left calc(0.25s * var(--lq-motion)) ease,
    top calc(0.25s * var(--lq-motion)) ease;
}
.lq-area-enter-active {
  transition: opacity calc(0.25s * var(--lq-motion)) ease;
}
/* The name by the pointer: over the other names, and taking no press (what is under it takes it). */
.lq-area-pointer {
  z-index: 1; /* local */
  pointer-events: none;
}
/* While a name hangs by the pointer the others let it through, so a label lying over the pointed thing does not take the press meant for it. */
.lq-area-name.lq-area-through {
  pointer-events: none;
}
/* A name gliding between its mark and the pointer (none under Reduce motion); otherwise the name by the pointer follows it directly. */
.lq-area-handover {
  transition:
    opacity calc(0.2s * var(--lq-motion)) ease,
    left calc(0.25s * var(--lq-motion)) ease,
    top calc(0.25s * var(--lq-motion)) ease;
}
/* They come in quickly and leave slowly, and a mark that is leaving can no longer be pressed. */
.lq-area-leave-active {
  transition: opacity calc(1.5s * var(--lq-motion)) ease;
  pointer-events: none;
}
.lq-area-enter-from,
.lq-area-leave-to {
  opacity: 0;
}
/* The name by the pointer comes and goes at once, and stays when the others fade. */
.lq-area-pointer.lq-area-enter-active,
.lq-area-pointer.lq-area-leave-active {
  transition: none;
}
.lq-area-pointer.lq-area-enter-from {
  opacity: 1;
}
</style>
