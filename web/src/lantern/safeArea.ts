/**
 * The part of a room's picture that a window of any shape shows: nothing that
 * matters (a named area, a way out, a story object) should lie in the margins
 * a cropped picture (`pictureFit`) can lose. The side margin is 7.9%: the
 * narrowest cropped shape (1.5:1) takes 7.8% a side. The slow drift of a
 * cropped picture (`lq-drift`) is not covered: it hides a little more at its
 * peak (rq-44kt follow-up). The areas are placed by
 * hand in Content Studio, so this reports and never refuses.
 */
import type { AreaBox } from './roomMotion'

/** The margin kept free at each side and at the top and bottom, as shares of the picture's size. */
export const SAFE_AREA = { side: 0.079, end: 0.12 }

/** What is read of the image manifest: the placed areas of each picture. */
export type PlacedAreas = Readonly<
  Record<string, { areas?: Readonly<Record<string, AreaBox>> }>
>

/** An area reaching outside the safe area: `wholly` when no part of it is inside. */
export interface OutsideArea {
  picture: string
  area: string
  outside: 'wholly' | 'partly'
}

/** A rounding's worth: the placed boxes are fractions of six decimals. */
const SLACK = 1e-6

/** Where the box from `from` to `to` lies against a margin of `margin` at both ends of one axis. */
function along(
  from: number,
  to: number,
  margin: number,
): OutsideArea['outside'] | null {
  if (to <= margin + SLACK || from >= 1 - margin - SLACK) return 'wholly'
  if (from < margin - SLACK || to > 1 - margin + SLACK) return 'partly'
  return null
}

/** Every placed area of `manifest` that reaches outside the safe area. */
export function safeAreaReport(manifest: PlacedAreas): OutsideArea[] {
  return Object.entries(manifest).flatMap(([picture, { areas }]) =>
    Object.entries(areas ?? {}).flatMap(([area, box]) => {
      const found = [
        along(box.x, box.x + box.width, SAFE_AREA.side),
        along(box.y, box.y + box.height, SAFE_AREA.end),
      ]
      if (found.every((f) => f === null)) return []
      const outside = found.includes('wholly') ? 'wholly' : 'partly'
      return [{ picture, area, outside }]
    }),
  )
}
