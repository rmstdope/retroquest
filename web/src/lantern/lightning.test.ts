import { describe, expect, it } from 'vitest'
import {
  FLASH_MS,
  MIN_GAP_MS,
  flashGapMs,
  lightningEnvelope,
} from './lightning'

describe('the lightning envelope', () => {
  it('is dark before and after a flash, in a little over half a second', () => {
    expect(lightningEnvelope(-1)).toBe(0)
    expect(lightningEnvelope(0)).toBe(0)
    expect(lightningEnvelope(FLASH_MS)).toBe(0)
    expect(lightningEnvelope(FLASH_MS + 100)).toBe(0)
    expect(FLASH_MS).toBeGreaterThan(550)
    expect(FLASH_MS).toBeLessThan(750)
  })

  it('strikes, dips, strikes again slightly weaker and fades', () => {
    let strike = 0
    let dip = 1
    let second = 0
    let phase = 0
    for (let ms = 0; ms <= FLASH_MS; ms += 5) {
      const v = lightningEnvelope(ms)
      if (phase === 0) {
        if (v >= strike) strike = v
        else phase = 1
      }
      if (phase === 1) {
        if (v <= dip) dip = v
        else phase = 2
      }
      if (phase === 2) second = Math.max(second, v)
    }
    expect(strike).toBeCloseTo(1, 1)
    expect(dip).toBeLessThan(0.4)
    expect(second).toBeGreaterThan(dip + 0.3)
    expect(second).toBeLessThan(strike)
  })
})

describe('the gaps between flashes', () => {
  it('vary between 2 and 6 seconds at amount 1, 4 seconds on average', () => {
    const gaps = Array.from({ length: 101 }, (_, i) => flashGapMs(1, i / 100))
    expect(Math.min(...gaps)).toBe(2000)
    expect(Math.max(...gaps)).toBe(6000)
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
    expect(mean).toBeCloseTo(4000, -1)
  })

  it('shorten with amount but never below a second', () => {
    expect(flashGapMs(2, 0.5)).toBeCloseTo(2000)
    expect(flashGapMs(4, 0)).toBe(MIN_GAP_MS)
    expect(flashGapMs(10, 0)).toBe(MIN_GAP_MS)
    expect(MIN_GAP_MS).toBe(1000)
  })

  it('never come at amount 0', () => {
    expect(flashGapMs(0, 0.5)).toBe(Infinity)
  })
})
