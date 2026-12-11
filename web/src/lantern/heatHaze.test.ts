import { describe, expect, it } from 'vitest'
import {
  HAZE_CLIMB,
  HAZE_PUSH,
  HAZE_WAVELENGTH,
  hazeEnvelope,
  hazeSide,
  hazePush,
} from './heatHaze'

describe('the heat haze envelope', () => {
  it('is gone at the top, strongest low and eased out again at the very bottom', () => {
    expect(hazeEnvelope(0)).toBe(0)
    expect(hazeEnvelope(0.85)).toBeGreaterThan(0.9)
    expect(hazeEnvelope(1)).toBe(0)
    expect(hazeEnvelope(0.8)).toBeGreaterThan(hazeEnvelope(0.4))
    expect(hazeEnvelope(0.4)).toBeGreaterThan(hazeEnvelope(0.1))
  })

  it('stays strong to the bottom when the shape runs to the picture edge', () => {
    expect(hazeEnvelope(1, false)).toBe(1)
    expect(hazeEnvelope(0, false)).toBe(0)
  })

  it('clamps depths outside the shape', () => {
    expect(hazeEnvelope(-1)).toBe(0)
    expect(hazeEnvelope(2, false)).toBe(1)
  })

  it('fades in from a side', () => {
    expect(hazeSide(0)).toBe(0)
    expect(hazeSide(0.09)).toBeGreaterThan(0)
    expect(hazeSide(0.09)).toBeLessThan(1)
    expect(hazeSide(0.5)).toBe(1)
  })
})

describe('the heat haze push', () => {
  it('never pushes further than 6 pixels on a 1920 pixel picture', () => {
    let most = 0
    for (let y = 0; y < 400; y += 1.5)
      for (let t = 0; t < 4000; t += 70)
        most = Math.max(most, Math.abs(hazePush(y, 33, t, 1)))
    expect(HAZE_PUSH).toBe(6)
    expect(most).toBeLessThanOrEqual(HAZE_PUSH)
    expect(most).toBeGreaterThan(HAZE_PUSH * 0.6)
  })

  it('scales with amount and the canvas, and is still at amount 0', () => {
    expect(hazePush(10, 5, 300, 0.5)).toBeCloseTo(0.5 * hazePush(10, 5, 300, 1))
    expect(hazePush(10, 5, 300, 0)).toBe(0)
    let most = 0
    for (let y = 0; y < 400; y += 1.5)
      most = Math.max(most, Math.abs(hazePush(y, 33, 0, 1, 0.5)))
    expect(most).toBeLessThanOrEqual(HAZE_PUSH * 0.5)
  })

  it('climbs: a crest sits higher up the picture a moment later', () => {
    /** The row of the strongest push to the right within one wavelength (the fine wave bends it a little). */
    const crest = (ms: number): number => {
      let best = 0
      let at = 0
      for (let y = 100; y < 100 + HAZE_WAVELENGTH; y += 0.25) {
        const v = hazePush(y, 0, ms, 1)
        if (v > best) {
          best = v
          at = y
        }
      }
      return at
    }
    const dt = 100
    const first = crest(0)
    const later = crest(dt)
    const moved = (first - later + HAZE_WAVELENGTH) % HAZE_WAVELENGTH
    expect(Math.abs(moved - (HAZE_CLIMB * dt) / 1000)).toBeLessThan(3)
  })

  it('is not ruled lines: the push differs across a row', () => {
    const values = new Set<number>()
    for (let x = 0; x < 300; x += 25)
      values.add(Math.round(hazePush(40, x, 0, 1) * 1000))
    expect(values.size).toBeGreaterThan(3)
    expect(HAZE_WAVELENGTH).toBe(44)
  })

  it('speeds up with speed', () => {
    expect(hazePush(40, 0, 1000, 1, 1, 2)).toBeCloseTo(
      hazePush(40, 0, 2000, 1, 1, 1),
    )
  })
})
