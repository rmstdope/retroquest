/**
 * The part of a room's picture that a window of any shape shows: nothing that
 * matters (a named area, a way out, a story object) should lie in the margins
 * a cropped picture (`pictureFit`) can lose. The side margin is worked out, not
 * typed: the narrowest cropped shape (`CROP_NARROWEST`) takes a share of the
 * 16:9 picture from each side, and the drift at its peak (`DRIFT_PEAK`) pulls
 * the left edge in a little more; the sum is rounded up to a thousandth. The
 * top and bottom margin is the agreed 12%, against the 2:1 crop. The areas are
 * placed by hand in Content Studio, so this reports and never refuses.
 */
import { atDriftPeak, DRIFT_PEAK } from './driftPeak'
import { CROP_NARROWEST, PICTURE_SHAPE } from './pictureFit'
import type { AreaBox } from './roomMotion'

/**
 * How much of the picture's width is out of sight at the left (the drift pulls
 * the left edge in further than the right) at the narrowest crop and the
 * drift's peak, as a share of the picture, rounded up to a thousandth.
 */
function sideMargin(): number {
  const crop = (1 - CROP_NARROWEST / PICTURE_SHAPE) / 2
  const drifted = atDriftPeak(0, 1, DRIFT_PEAK.shiftX)
  return Math.ceil((crop + drifted * (1 - 2 * crop)) * 1000) / 1000
}

/** The margin kept free at each side and at the top and bottom, as shares of the picture's size. */
export const SAFE_AREA = { side: sideMargin(), end: 0.12 }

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
