import { describe, expect, it } from 'vitest'
import {
  BUBBLE_GROW_MS,
  BUBBLE_POP_MS,
  RING_REACH,
  bubbleGapMs,
  bubbleLifeMs,
  bubbleLook,
  bubbleRunSize,
  bubbleSpotCount,
} from './bubbles'

describe('bubbleSpotCount', () => {
  it('is five spots at amount 1, more with more, none at 0', () => {
    expect(bubbleSpotCount(1)).toBe(5)
    expect(bubbleSpotCount(2)).toBe(10)
    expect(bubbleSpotCount(0)).toBe(0)
  })

  it('keeps at least one spot for a small amount above 0', () => {
    expect(bubbleSpotCount(0.05)).toBe(1)
  })
})

describe('bubbleGapMs', () => {
  it('lies between two and five seconds at amount 1', () => {
    expect(bubbleGapMs(1, 0)).toBe(2000)
    expect(bubbleGapMs(1, 1)).toBe(5000)
  })

  it('comes sooner with more amount', () => {
    expect(bubbleGapMs(4, 0.5)).toBeLessThan(bubbleGapMs(1, 0.5))
  })
})

describe('bubbleRunSize', () => {
  it('is two to four bubbles', () => {
    expect(bubbleRunSize(0)).toBe(2)
    expect(bubbleRunSize(0.5)).toBe(3)
    expect(bubbleRunSize(0.999)).toBe(4)
  })
})

describe('bubbleLook', () => {
  const SIT = 1500

  it('grows to its size in a quarter of a second', () => {
    expect(bubbleLook(0, SIT)?.scale).toBe(0)
    expect(bubbleLook(BUBBLE_GROW_MS / 2, SIT)?.scale).toBeGreaterThan(0.5)
    expect(bubbleLook(BUBBLE_GROW_MS, SIT)?.scale).toBeCloseTo(1, 1)
    expect(bubbleLook(BUBBLE_GROW_MS, SIT)?.ring).toBe(0)
  })

  it('sits with no ring, wobbling very slightly', () => {
    const sits = [0.2, 0.4, 0.99].map((s) =>
      bubbleLook(BUBBLE_GROW_MS + s * SIT, SIT),
    )
    for (const look of sits) {
      expect(look?.ring).toBe(0)
      expect(Math.abs((look?.scale ?? 0) - 1)).toBeLessThan(0.1)
    }
    expect(sits[0]?.scale).not.toBe(sits[1]?.scale)
  })

  it('pops into a ring that widens to five times the bubble and fades out', () => {
    const popAt = BUBBLE_GROW_MS + SIT
    const early = bubbleLook(popAt + 1, SIT)
    const late = bubbleLook(popAt + BUBBLE_POP_MS * 0.95, SIT)
    expect(early?.scale).toBe(0)
    expect(early?.ring).toBeGreaterThan(0)
    expect(late?.ring).toBeGreaterThan(early?.ring ?? 1)
    expect(late?.ringAlpha).toBeLessThan(early?.ringAlpha ?? 0)
    expect(RING_REACH).toBe(5)
  })

  it('is gone after its life', () => {
    expect(bubbleLifeMs(SIT)).toBe(BUBBLE_GROW_MS + SIT + BUBBLE_POP_MS)
    expect(bubbleLook(bubbleLifeMs(SIT), SIT)).toBeNull()
  })
})
