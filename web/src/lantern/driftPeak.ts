/**
 * The peak of the room picture's slow drift: how much larger the picture is,
 * and how far over as a share of its size. The one home of these figures:
 * `areaNames.ts` (the part still visible) and `safeArea.ts` (the margin kept
 * free) read it, and `driftPeak.test.ts` holds the `lq-drift` keyframes in
 * `StagePicture.vue` equal to it.
 */

/** The picture's drift at its peak. */
export const DRIFT_PEAK = { scale: 1.03, shiftX: -0.005, shiftY: -0.003 }

/** Where the point `at` of an axis `size` long lies at the drift's peak (the drift scales about the middle, then shifts). */
export function atDriftPeak(at: number, size: number, shift: number): number {
  return size / 2 + (at - size / 2) / DRIFT_PEAK.scale - shift * size
}
