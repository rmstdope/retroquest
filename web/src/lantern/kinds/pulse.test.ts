import { describe, expect, it } from 'vitest'
import { pulseStrength, flowBand } from './pulse'

describe('pulseStrength', () => {
  it('breathes between a quarter of the amount and the whole of it', () => {
    const levels = Array.from({ length: 2000 }, (_, i) =>
      pulseStrength(i * 10, 1, 0),
    )
    expect(Math.min(...levels)).toBeCloseTo(0.25, 2)
    expect(Math.max(...levels)).toBeCloseTo(1, 2)
  })

  it('is nothing at nought', () => {
    expect(pulseStrength(1234, 0, 0)).toBe(0)
  })
})

describe('flowBand', () => {
  it('lets the whole glow through when it does not flow', () => {
    for (const s of [0, 0.3, 0.7]) expect(flowBand(s, 500, 0)).toBe(1)
  })

  it('travels: what is lit at one moment is dimmer a little later', () => {
    const now = Array.from({ length: 50 }, (_, i) => flowBand(i / 50, 0, 1))
    const later = Array.from({ length: 50 }, (_, i) => flowBand(i / 50, 600, 1))
    expect(Math.min(...now)).toBeLessThan(0.5)
    expect(now).not.toEqual(later)
  })
})
