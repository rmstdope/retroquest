/**
 * The ring of actions offered for a thing or person pressed on a room's
 * picture, as pure logic and geometry: which actions are on it (every action
 * that can be performed on that kind of thing, in the agreed order, leaving
 * out those with nothing to choose from), the command each sends (always the
 * one the Actions row would send, built with `buildCommand`), the second
 * choices that fan out beside an action, and where the buttons and the fan
 * sit so they stay inside the picture. Knows nothing of Vue or the game.
 */
import {
  buildCommand,
  targetsFor,
  verbById,
  type ActionContext,
  type Slot,
} from './actions'
import type { RingVerb } from '@/engine'
import type { AreaThing } from './areaThings'
import { parseCountedName } from './inventoryChanges'

/** What a ring button takes in hand, to be used on the next thing pressed. */
export type HandVerb = 'usewith' | 'caston'

/** What a ring is drawn round: a thing of the picture, or a carried thing or spell on the belt. */
export interface RingSubject {
  areaId: string
  /** The engine's name, as a command puts it. */
  name: string
  /** The name shown in the middle of the ring. */
  label: string
  /** Decides the colour of the name. */
  kind: AreaThing['kind'] | 'spell'
  /** For a carried thing that narrows its ring: the verbs besides Use with… and Examine it keeps. */
  verbs?: readonly RingVerb[]
}

/** A second choice in a fan: its words and the command it sends. */
export interface RingChoice {
  label: string
  command: string
  /** A small dot on the pill: a word met and not yet said. */
  dot?: boolean
  /** The item or spell the choice is, whose picture its disc shows (rq-o6lp). */
  picture?: { kind: 'item' | 'spell'; name: string }
}

/** One button of the ring. */
export interface RingAction {
  id: string
  label: string
  /** A small picture for the button: one glyph, or empty when the button draws its own picture (Open, Close). */
  icon: string
  /** The command it sends at once (absent when it asks for more first). */
  command?: string
  /** The second choices it fans out (absent when it does not). */
  choices?: RingChoice[]
  /** A small dot on the button: one of its choices is new (Say…). */
  dot?: boolean
  /** It closes the ring and takes the subject in hand for the next press. */
  hand?: HandVerb
  /** Nothing to choose from: the button is dimmed, and pressing it says this (rq-doxb). */
  reason?: string
}

/** A point, in the picture's pixels. */
export interface Point {
  x: number
  y: number
}

/** The glyph on each action's button; Open and Close are drawn by the button and have none. */
export const ICONS: Record<string, string> = {
  take: '✋',
  use: '⚙',
  usewith: '⚯',
  open: '',
  close: '',
  caston: '✦',
  examine: '◉',
  talk: '☺',
  say: '❝',
  buy: '¤',
}

/** A button with a command that is sent at once. */
export function plain(id: string, label: string, command: string): RingAction {
  return { id, label, icon: ICONS[id] ?? '•', command }
}

/** The command of `verbId` with `args`; every ring verb is complete with them. */
export function commandOf(verbId: string, args: string[]): string {
  return buildCommand(verbById(verbId), args) ?? ''
}

/**
 * A button that fans out the choices of the verb's slot. With none, it is a dimmed button
 * carrying `empty` as its `reason` (rq-doxb) when `empty` is given, else null. An item or spell
 * choice carries its name as `picture`, so its disc can show its picture (rq-o6lp).
 */
export function fanned(
  verbId: string,
  label: string,
  slot: Slot,
  ctx: ActionContext,
  second: (value: string) => string[],
  counts = false,
  empty = '',
): RingAction | null {
  const counted = new Map(
    ctx.inventory.map((entry) => {
      const { name, count } = parseCountedName(entry)
      return [name.toLowerCase(), count] as const
    }),
  )
  const choices = targetsFor(slot, ctx).map((target) => {
    const count = counts ? (counted.get(target.value.toLowerCase()) ?? 1) : 1
    const picture =
      target.kind === 'item' || target.kind === 'spell'
        ? { kind: target.kind, name: target.value }
        : undefined
    return {
      label: count > 1 ? `${target.label} ×${count}` : target.label,
      command: commandOf(verbId, second(target.value)),
      ...(picture ? { picture } : {}),
    }
  })
  if (choices.length)
    return { id: verbId, label, icon: ICONS[verbId] ?? '•', choices }
  return empty
    ? { id: verbId, label, icon: ICONS[verbId] ?? '•', reason: empty }
    : null
}

/**
 * The ring of `thing`, clockwise from the top: for a thing Take, Use, Use
 * with…, Open (only on what opens or is read), Cast on…, Examine; for a
 * person Talk to, Say…, Buy… (sellers only), Use with…, Cast on…, Examine.
 * Nothing is left out for what will work. Use with… and Cast on… with nothing
 * to choose from are dimmed with their reason (rq-doxb); Buy… is left out for
 * a person who sells nothing, and Open for a thing not answering it. No ring
 * offers Close.
 */
export function ringActions(
  thing: AreaThing,
  ctx: ActionContext,
): RingAction[] {
  const name = thing.name
  const person = thing.kind === 'character'
  /** Only what is carried: the Actions row's slot also lists the ground. */
  const carried: Slot = { sources: ['inventory'] }
  const useWith = fanned(
    'usewith',
    'Use with…',
    carried,
    ctx,
    (carriedName) => [carriedName, name],
    true,
    'You have nothing to use it with yet.',
  )
  const castOn = fanned(
    'caston',
    'Cast on…',
    verbById('caston').slots[0],
    ctx,
    (spell) => [spell, name],
    false,
    'You know no spells to cast on it yet.',
  )
  const examine = plain('examine', 'Examine', commandOf('examine', [name]))
  const present = (action: RingAction | null): RingAction[] =>
    action ? [action] : []
  if (person) {
    const sells = ctx.wares.some((ware) => ware.seller === name)
    const buy = sells
      ? fanned(
          'buy',
          'Buy…',
          verbById('buy').slots[0],
          { ...ctx, wares: ctx.wares.filter((ware) => ware.seller === name) },
          (ware) => [ware, name],
        )
      : null
    return [
      plain('talk', 'Talk to', commandOf('talk', [name])),
      sayAction(name, ctx),
      ...present(buy),
      ...present(useWith),
      ...present(castOn),
      examine,
    ]
  }
  return [
    plain('take', 'Take', commandOf('take', [name])),
    plain('use', 'Use', commandOf('use', [name])),
    ...present(useWith),
    ...(ctx.canOpen?.(name)
      ? [plain('open', 'Open', commandOf('open', [name]))]
      : []),
    ...present(castOn),
    examine,
  ]
}

/**
 * Say… for the person called `name`: a fan of the words on offer (Yes, No,
 * then the words met), each saying itself to the person at once. A word met
 * and not yet said carries a dot, and so does the button while any does.
 */
function sayAction(name: string, ctx: ActionContext): RingAction {
  const choices = ctx.sayWords.map((entry) => ({
    label: entry.word,
    command: commandOf('say', [entry.word.toLowerCase(), name]),
    ...(entry.isNew ? { dot: true } : {}),
  }))
  const fresh = ctx.sayWords.some((entry) => entry.isNew)
  return {
    id: 'say',
    label: 'Say…',
    icon: ICONS.say,
    choices,
    ...(fresh ? { dot: true } : {}),
  }
}

/** The diameter of a ring button. */
export const RING_BUTTON = 62
/** The least gap kept between two neighbouring buttons. */
const RING_GAP = 8
/** The nearest a ring's buttons sit to the spot pressed, to the middle of a button. */
const MIN_RADIUS = 60
/** The room kept between a button and the edge of the picture. */
const EDGE = 2
/** The room a disc's word takes beneath it, so the lowest disc's word stays on the picture (rq-o6lp). */
const WORD_BELOW = 20
/** The least gap kept between a button and the name in the middle. */
const NAME_GAP = 4

/**
 * Where the buttons of a ring of `count` sit, in the picture's pixels: evenly
 * round the centre, the first at the top and the rest clockwise, on a circle
 * that grows with the count so neighbours never touch, and with the `name`
 * shown in the middle (its size in pixels) so no button covers it. The centre
 * is the spot pressed, slid inward (off the thing if need be) until the whole
 * ring lies inside `bounds`; a ring slid so far that a button would lie on
 * the spot is turned so the spot lies in the gap between two buttons, and no
 * button sits on the thing pressed. A picture too small for the ring puts it
 * in the middle; one too short for it to grow round the whole name gives the
 * widest the name may be drawn (`nameWidth`), else Infinity. There, a name
 * whose `line` height is known wraps to two lines (`nameLines`, rq-gvn6) and
 * `nameWidth` is the widest a two-line name may be; without it, the one line
 * is cut short to `nameWidth`.
 */
export function ringLayout(
  at: Point,
  count: number,
  bounds: { w: number; h: number },
  name: { width: number; height: number; line?: number } = {
    width: 0,
    height: 0,
  },
): {
  center: Point
  radius: number
  buttons: Point[]
  nameWidth: number
  nameLines: 1 | 2
} {
  const half = RING_BUTTON / 2
  const wanted =
    count > 1
      ? (RING_BUTTON + RING_GAP) / (2 * Math.sin(Math.PI / count))
      : MIN_RADIUS
  // Far enough out that no button reaches the name's corners, whatever the angle.
  const clear = Math.hypot(name.width / 2, name.height / 2) + half + NAME_GAP
  const room = Math.min(bounds.w, bounds.h) / 2 - half - EDGE
  const radius = Math.max(
    0,
    Math.min(Math.max(wanted, MIN_RADIUS, clear), room),
  )
  const reach = radius + half + EDGE
  const clamp = (value: number, size: number, below = 0): number =>
    size < reach * 2
      ? size / 2
      : Math.max(reach, Math.min(size - reach - below, value))
  const center = {
    x: clamp(at.x, bounds.w),
    y: clamp(at.y, bounds.h, WORD_BELOW),
  }
  const place = (start: number): Point[] =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i * 2 * Math.PI) / count + start
      return {
        x: center.x + radius * Math.cos(angle),
        y: center.y + radius * Math.sin(angle),
      }
    })
  const upright = place(-Math.PI / 2)
  // Slid so far that a button would lie on the spot, the ring turns so the spot lies halfway between two.
  const onSpot = upright.some(
    (b) => Math.hypot(b.x - at.x, b.y - at.y) < RING_BUTTON / 2 + RING_GAP,
  )
  const buttons = onSpot
    ? place(Math.atan2(at.y - center.y, at.x - center.x) + Math.PI / count)
    : upright
  if (radius >= clear)
    return { center, radius, buttons, nameWidth: Infinity, nameLines: 1 }
  // Too short a picture to grow round the whole name: it wraps to two lines, or is cut short, no wider than fits.
  const nameLines = (name.line ?? 0) > 0 ? 2 : 1
  const height = nameLines === 2 ? name.height + (name.line ?? 0) : name.height
  const inner = Math.max(0, radius - half - NAME_GAP)
  const nameWidth =
    2 * Math.sqrt(Math.max(0, inner * inner - (height / 2) ** 2))
  return { center, radius, buttons, nameWidth, nameLines }
}

/** The height of one name in a fan, and the pitch between two. */
export const FAN_PILL = 62
const FAN_PITCH = 66
/** The gap between the pressed button and its fan. */
const FAN_GAP = 10
/** The room a fan wants on its outer side before it bends toward the other. */
const FAN_ROOM = 150

/** Where a fan of `count` names goes beside the button at `from`. */
export interface FanLayout {
  /** The side the names bend toward: the one with more room. */
  side: 'left' | 'right'
  /** Where the names' edge nearest the button sits across the picture. */
  x: number
  /** The top of the fan, its height, and how many names show at once. */
  top: number
  height: number
  visible: number
  /** More names than show: the fan scrolls and carries a thin bar. */
  scrolls: boolean
}

/**
 * Where the fan of `count` names goes for the button at `from` on a ring
 * round `center`: on its outer side (away from the ring's middle), bending
 * toward the other side only when the outer one has too little room, centred
 * on the button and kept inside `bounds`; as many names as fit are shown and
 * the fan scrolls for the rest.
 */
export function fanLayout(
  from: Point,
  count: number,
  bounds: { w: number; h: number },
  center: Point = { x: bounds.w / 2, y: bounds.h / 2 },
): FanLayout {
  const room = (side: 'left' | 'right'): number =>
    side === 'right' ? bounds.w - from.x : from.x
  const outward =
    from.x > center.x + 1
      ? 'right'
      : from.x < center.x - 1
        ? 'left'
        : room('right') >= room('left')
          ? 'right'
          : 'left'
  const other = outward === 'right' ? 'left' : 'right'
  const side =
    room(outward) < FAN_ROOM && room(other) > room(outward) ? other : outward
  const fits = Math.max(1, Math.floor((bounds.h - 2 * EDGE) / FAN_PITCH))
  const visible = Math.min(count, fits)
  const height = visible * FAN_PITCH
  const top = Math.max(
    EDGE,
    Math.min(bounds.h - height - EDGE, from.y - height / 2),
  )
  const offset = RING_BUTTON / 2 + FAN_GAP
  return {
    side,
    x: side === 'right' ? from.x + offset : from.x - offset,
    top,
    height,
    visible,
    scrolls: count > visible,
  }
}

/** A rectangle, in the window's pixels. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/**
 * The part of the `stage` a person can see and press: the stage less any of
 * the `covers` (the command bar, the dock, the phone's panel) that lie over
 * its foot or its head. A cover whose middle is in the lower half cuts the
 * foot, one in the upper half cuts the head; a cover outside the stage, or
 * not across it, or as tall as the stage itself, cuts nothing. A cover cuts the
 * stage's whole width, even a small chip at one corner: simple, and it only
 * ever keeps the ring further inside.
 */
export function visibleBox(stage: Box, covers: Box[]): Box {
  let top = stage.top
  let bottom = stage.top + stage.height
  const middle = stage.top + stage.height / 2
  for (const cover of covers) {
    const coverBottom = cover.top + cover.height
    const across =
      cover.left < stage.left + stage.width &&
      cover.left + cover.width > stage.left
    if (!across || cover.height >= stage.height) continue
    if (coverBottom <= top || cover.top >= bottom) continue
    if (cover.top + cover.height / 2 >= middle)
      bottom = Math.min(bottom, cover.top)
    else top = Math.max(top, coverBottom)
  }
  // Named, not spread: a DOMRect keeps its sides on the prototype.
  return {
    left: stage.left,
    top,
    width: stage.width,
    height: Math.max(0, bottom - top),
  }
}
