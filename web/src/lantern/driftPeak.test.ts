import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { DRIFT_PEAK, atDriftPeak } from './driftPeak'

describe('the drift peak', () => {
  it('is the end of the lq-drift keyframes in the stylesheet', () => {
    const source = readFileSync(
      'src/components/lantern/StagePicture.vue',
      'utf8',
    )
    const to = /@keyframes lq-drift \{[^]*?to \{\s*transform: ([^;]+);/.exec(
      source,
    )
    const { scale, shiftX, shiftY } = DRIFT_PEAK
    const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`
    expect(to?.[1]).toBe(
      `scale(${scale}) translate(${pct(shiftX)}, ${pct(shiftY)})`,
    )
  })

  it('puts the left edge of a unit axis a little inside, and the right edge short of the end', () => {
    expect(atDriftPeak(0, 1, DRIFT_PEAK.shiftX)).toBeCloseTo(0.0196, 4)
    expect(atDriftPeak(1, 1, DRIFT_PEAK.shiftX)).toBeCloseTo(0.9904, 4)
  })
})
