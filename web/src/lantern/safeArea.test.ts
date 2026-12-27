import { describe, it, expect } from 'vitest'
import { DRIFT_PEAK, atDriftPeak } from './driftPeak'
import { CROP_NARROWEST, PICTURE_SHAPE } from './pictureFit'
import { SAFE_AREA, safeAreaReport, type PlacedAreas } from './safeArea'

/** A manifest entry with one area of this box. */
function entry(
  x: number,
  y: number,
  width: number,
  height: number,
): PlacedAreas {
  return { room: { areas: { thing: { x, y, width, height } } } }
}

describe('the safe area of a room picture', () => {
  it('accepts an area up to its limits', () => {
    expect(safeAreaReport(entry(0.095, 0.12, 0.81, 0.76))).toEqual([])
  })

  it.each([
    ['left', entry(0.09, 0.4, 0.2, 0.2)],
    ['right', entry(0.8, 0.4, 0.11, 0.2)],
    ['top', entry(0.4, 0.11, 0.2, 0.2)],
    ['bottom', entry(0.4, 0.7, 0.2, 0.19)],
  ])('reports an area reaching into the %s margin', (_side, manifest) => {
    expect(safeAreaReport(manifest)).toEqual([
      { picture: 'room', area: 'thing', outside: 'partly' },
    ])
  })

  it('tells an area with nothing inside from one partly outside', () => {
    expect(safeAreaReport(entry(0.4, 0.9, 0.2, 0.1))).toEqual([
      { picture: 'room', area: 'thing', outside: 'wholly' },
    ])
  })

  // The narrowest crop and the drift's peak hide the picture's left edge (rq-mq03).
  // The sum is restated on purpose: the test keeps the margin in step with its sources, whichever one moves.
  it('keeps a side margin wider than the crop and the drift take', () => {
    const crop = (1 - CROP_NARROWEST / PICTURE_SHAPE) / 2
    const hidden = crop + atDriftPeak(0, 1, DRIFT_PEAK.shiftX) * (1 - 2 * crop)
    expect(SAFE_AREA.side).toBeGreaterThanOrEqual(hidden)
    expect(SAFE_AREA.side - hidden).toBeLessThan(0.001)
    expect(safeAreaReport(entry(0, 0.2, hidden, 0.4))).toEqual([
      { picture: 'room', area: 'thing', outside: 'wholly' },
    ])
  })

  it('takes a picture with no areas', () => {
    expect(safeAreaReport({ portrait: {} })).toEqual([])
  })
})
