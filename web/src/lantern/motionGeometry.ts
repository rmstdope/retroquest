/**
 * The plain geometry and counting the scene and its kinds share: where a
 * picture-fraction lands on a canvas that shows the picture trimmed to fill
 * it, shapes on the canvas (inside, span, distance, area) and how many of
 * something are due on a tick. Nothing here knows of any one kind.
 */
import type { AreaBox } from './roomMotion'
import type { PictureSize, Pt, Rect } from './motionKind'

/** The size the amounts of the drawing are for. */
export const BASE_WIDTH = 1280
export const BASE_HEIGHT = 720

/** The place on a canvas that shows the picture trimmed to fill it where the picture-fraction `point` lies; it may lie outside the canvas, where the trim cuts the picture off. */
export function pointPosition(
  point: { x: number; y: number },
  canvas: PictureSize,
  picture: PictureSize,
): { x: number; y: number } {
  const scale = Math.max(
    canvas.width / picture.width,
    canvas.height / picture.height,
  )
  const drawnW = picture.width * scale
  const drawnH = picture.height * scale
  return {
    x: (canvas.width - drawnW) / 2 + point.x * drawnW,
    y: (canvas.height - drawnH) / 2 + point.y * drawnH,
  }
}

/** The rectangle the picture-fraction `box` covers on a canvas that shows the picture trimmed to fill it; null when none of it is in view. */
export function boxRect(
  box: AreaBox,
  canvas: PictureSize,
  picture: PictureSize,
): Rect | null {
  const scale = Math.max(
    canvas.width / picture.width,
    canvas.height / picture.height,
  )
  const drawnW = picture.width * scale
  const drawnH = picture.height * scale
  const left = (canvas.width - drawnW) / 2 + box.x * drawnW
  const top = (canvas.height - drawnH) / 2 + box.y * drawnH
  const x0 = Math.max(0, left)
  const y0 = Math.max(0, top)
  const x1 = Math.min(canvas.width, left + box.width * drawnW)
  const y1 = Math.min(canvas.height, top + box.height * drawnH)
  if (x1 - x0 < 1 || y1 - y0 < 1) return null
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/** The amounts of the drawing that float over the whole picture, for a canvas of `area` square pixels. */
export function floatCount(base: number, area: number, amount: number): number {
  if (amount <= 0) return 0
  return Math.max(
    1,
    Math.round((base * amount * area) / (BASE_WIDTH * BASE_HEIGHT)),
  )
}

/** How many of something are due on tick `k` when one comes every `interval` ticks at amount 1 (and so on tick 0, `interval`, ...), `amount` times as often; more than one when `amount` is more than `interval`. */
export function dueCount(k: number, interval: number, amount: number): number {
  if (amount <= 0) return 0
  return (
    Math.floor((k * amount) / interval) -
    Math.floor(((k - 1) * amount) / interval)
  )
}

/** Whether something is due on tick `k` when it comes once every `interval` ticks at amount 1, `amount` times as often. */
export function due(k: number, interval: number, amount: number): boolean {
  return dueCount(k, interval, amount) > 0
}

/** The area a closed shape encloses (the shoelace formula). */
export function polygonArea(points: readonly Pt[]): number {
  let twice = 0
  points.forEach((p, i) => {
    const next = points[(i + 1) % points.length]
    twice += p.x * next.y - next.x * p.y
  })
  return Math.abs(twice) / 2
}

/** Whether (`x`, `y`) lies inside the closed shape `points`. */
export function insideShape(
  points: readonly Pt[],
  x: number,
  y: number,
): boolean {
  let inside = false
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    if (
      a.y > y !== b.y > y &&
      x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)
    )
      inside = !inside
  })
  return inside
}

/** The stretch of the line across the shape (`at` along the other axis) that the shape covers, from its first to its last crossing; null when the line misses it. */
export function spanAcross(
  points: readonly Pt[],
  across: 'row' | 'column',
  at: number,
): { min: number; max: number } | null {
  const [u, v]: ('x' | 'y')[] = across === 'row' ? ['y', 'x'] : ['x', 'y']
  let min = Infinity
  let max = -Infinity
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    if (a[u] > at === b[u] > at) return
    const crossing = a[v] + ((at - a[u]) / (b[u] - a[u])) * (b[v] - a[v])
    min = Math.min(min, crossing)
    max = Math.max(max, crossing)
  })
  return max >= min ? { min, max } : null
}

/** How far (`x`, `y`) is from the straight stretch from `a` to `b`. */
export function distanceToSegment(a: Pt, b: Pt, x: number, y: number): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = dx * dx + dy * dy
  const t = len
    ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len))
    : 0
  return Math.hypot(x - a.x - t * dx, y - a.y - t * dy)
}

/** How far (`x`, `y`) is from the nearest side of the shape. */
export function distanceToLine(
  points: readonly Pt[],
  x: number,
  y: number,
): number {
  let best = Infinity
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    best = Math.min(best, distanceToSegment(a, b, x, y))
  })
  return best
}

/** A random number in [0, 1). */
export function rnd(): number {
  return Math.random()
}
