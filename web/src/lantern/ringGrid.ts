/**
 * Where the arrow keys take the ring in a menu or dialog: to the choice lying
 * that way on screen, never round the ends.
 *
 * `gridTarget` is the rule on measured boxes, `ringTarget` applies it to a
 * menu's elements as they are drawn, and `listTarget` walks a plain column
 * (a list whose order is its layout). None of them wraps: at the last choice
 * in a direction, a further press moves nothing.
 */

/** Where an element is drawn: the parts of its bounding box the walk needs. */
export interface GridRect {
  left: number
  top: number
  width: number
  height: number
}

/** The arrow keys the walk answers. */
export type GridKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'

/** Whether a key is one of the arrows the walk answers. */
export function isGridKey(key: string): key is GridKey {
  return (
    key === 'ArrowUp' ||
    key === 'ArrowDown' ||
    key === 'ArrowLeft' ||
    key === 'ArrowRight'
  )
}

/** How far (in pixels) a box may reach back past the ringed one's edge and still lie beyond it. */
const SLACK = 2

/** Near edges closer than this (in pixels) are the same row or column. */
const SAME_BAND = 4

/** One axis of a box: where it starts and where it ends. */
interface Span {
  start: number
  end: number
}

/** The box's span along the key's direction and across it. */
function spans(rect: GridRect, vertical: boolean): [Span, Span] {
  const x = { start: rect.left, end: rect.left + rect.width }
  const y = { start: rect.top, end: rect.top + rect.height }
  return vertical ? [y, x] : [x, y]
}

/** How far `to` lies beyond `from` in the key's direction (negative: not beyond). */
function gap(from: Span, to: Span, forward: boolean): number {
  return forward ? to.start - from.end : from.start - to.end
}

/** How far `to` is from `from` across the direction: 0 when they overlap, else the distance between their centres. */
function offset(from: Span, to: Span): number {
  const overlap = Math.min(from.end, to.end) - Math.max(from.start, to.start)
  if (overlap > SLACK) return 0
  return Math.abs((from.start + from.end) / 2 - (to.start + to.end) / 2)
}

/**
 * The box the ring goes to from `from` when an arrow key is pressed, among
 * `rects` (one per choice that can take the ring). It is the nearest box lying
 * wholly beyond `from` in that direction: of the nearest row (or column) of
 * such boxes, the one straight across from `from`, else (↑ ↓ only) the one
 * nearest it; a tie goes to the top one, then the left one. ← → stay in the
 * row: they move only to a box level with `from`, so a row that wraps onto two
 * lines is left with ↑ ↓. Returns `from` when nothing lies that way.
 */
export function gridTarget(
  rects: GridRect[],
  from: number,
  key: GridKey,
): number {
  const vertical = key === 'ArrowUp' || key === 'ArrowDown'
  const forward = key === 'ArrowDown' || key === 'ArrowRight'
  const [along, across] = spans(rects[from], vertical)
  const beyond = rects
    .map((rect, i) => {
      const [a, c] = spans(rect, vertical)
      return { i, gap: gap(along, a, forward), offset: offset(across, c) }
    })
    .filter(
      (c) => c.i !== from && c.gap >= -SLACK && (vertical || c.offset === 0),
    )
  if (!beyond.length) return from
  const nearest = Math.min(...beyond.map((c) => c.gap))
  const band = beyond.filter((c) => c.gap <= nearest + SAME_BAND)
  band.sort(
    (a, b) =>
      a.offset - b.offset ||
      rects[a.i].top - rects[b.i].top ||
      rects[a.i].left - rects[b.i].left,
  )
  return band[0].i
}

/**
 * The stop the ring goes to when an arrow key is pressed, walking `stops` as
 * they are drawn (each measured by `box`, its own bounding box by default).
 * From outside the stops ↓ and → take the first, ↑ and ← the last. Returns
 * null when nothing moves.
 */
export function ringTarget(
  stops: HTMLElement[],
  from: Element | null,
  key: GridKey,
  box: (stop: HTMLElement) => DOMRect = (stop) => stop.getBoundingClientRect(),
): HTMLElement | null {
  if (!stops.length) return null
  const at = stops.findIndex((stop) => stop === from)
  if (at < 0)
    return key === 'ArrowDown' || key === 'ArrowRight'
      ? stops[0]
      : stops[stops.length - 1]
  const rects = stops.map((stop) => {
    const { left, top, width, height } = box(stop)
    return { left, top, width, height }
  })
  const to = gridTarget(rects, at, key)
  return to === at ? null : stops[to]
}

/**
 * The index a column of `length` choices steps to from `at` (−1: none of
 * them), one down (`step` 1) or up (−1), stopping at the ends. From outside
 * the column ↓ takes the first and ↑ the last. Returns −1 when nothing moves.
 */
export function listTarget(length: number, at: number, step: 1 | -1): number {
  if (at < 0) return length === 0 ? -1 : step === 1 ? 0 : length - 1
  const to = at + step
  return to >= 0 && to < length ? to : -1
}
