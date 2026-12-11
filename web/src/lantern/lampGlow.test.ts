import { describe, expect, it } from 'vitest'
import {
  LAMP_DIP_DEPTH,
  LAMP_DIP_MS,
  LAMP_FLICKER,
  lampFlicker,
  lampGlowColour,
} from './lampGlow'

/** Every 10 ms of two minutes. */
const SAMPLES = Array.from({ length: 12000 }, (_, i) => i * 10)

describe('the lamp glow flicker', () => {
  it('stays within about 12 percent of full brightness outside the dips', () => {
    const levels = SAMPLES.map(lampFlicker)
    expect(Math.max(...levels)).toBeLessThanOrEqual(1 + LAMP_FLICKER + 1e-9)
    expect(Math.max(...levels)).toBeGreaterThan(1.08)
    // Between the first dip (over by 1.4 s) and the second (not before 5.5 s) there is none.
    const steady = SAMPLES.filter((ms) => ms >= 1400 && ms <= 5400).map(
      lampFlicker,
    )
    expect(Math.min(...steady)).toBeGreaterThanOrEqual(1 - LAMP_FLICKER - 1e-9)
  })

  it('dips to about two thirds every five to six seconds for about a third of a second', () => {
    const low = SAMPLES.filter((ms) => lampFlicker(ms) < 0.8)
    const runs: number[][] = []
    for (const ms of low) {
      const last = runs[runs.length - 1]
      if (last && ms - last[last.length - 1] <= 10) last.push(ms)
      else runs.push([ms])
    }
    expect(runs.length).toBeGreaterThanOrEqual(18)
    for (const run of runs) expect(run.length * 10).toBeLessThan(LAMP_DIP_MS)
    expect(Math.min(...SAMPLES.map(lampFlicker))).toBeLessThan(
      LAMP_DIP_DEPTH + 0.14,
    )
    const starts = runs.slice(1, -1).map((r) => r[0])
    for (let i = 1; i < starts.length; i++) {
      const gap = starts[i] - starts[i - 1]
      expect(gap).toBeGreaterThan(4500)
      expect(gap).toBeLessThan(6500)
    }
    const gaps = new Set(starts.slice(1).map((s, i) => s - starts[i]))
    expect(gaps.size).toBeGreaterThan(3)
  })

  it('is the same at the same moment', () => {
    expect(lampFlicker(1234)).toBe(lampFlicker(1234))
  })

  it('wavers several times a second', () => {
    let turns = 0
    for (let ms = 20; ms < 1000; ms += 10) {
      const a = lampFlicker(ms) - lampFlicker(ms - 10)
      const b = lampFlicker(ms + 10) - lampFlicker(ms)
      if (a * b < 0) turns++
    }
    expect(turns).toBeGreaterThanOrEqual(3)
  })

  it('colours the light pale gold at any opacity', () => {
    expect(lampGlowColour(0.4)).toBe('rgba(255,214,140,0.4)')
  })
})
