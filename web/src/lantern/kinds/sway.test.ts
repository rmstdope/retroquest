import { describe, expect, it } from 'vitest'
import { swayPush } from './sway'

describe('swayPush', () => {
  it('holds still at the held side and moves most at the far end', () => {
    for (const t of [0, 400, 1300, 2900]) {
      expect(
        Math.abs(swayPush(0, t, { amount: 1, speed: 1, waves: 1, k: 1 })),
      ).toBe(0)
    }
    const peak = (share: number): number =>
      Math.max(
        ...Array.from({ length: 200 }, (_, i) =>
          Math.abs(
            swayPush(share, i * 37, { amount: 1, speed: 1, waves: 1, k: 1 }),
          ),
        ),
      )
    expect(peak(1)).toBeGreaterThan(peak(0.5))
    expect(peak(0.5)).toBeGreaterThan(peak(0.1))
  })

  it('moves further with more amount and not at all at nought', () => {
    const at = (amount: number): number =>
      Math.abs(swayPush(1, 700, { amount, speed: 1, waves: 1, k: 1 }))
    expect(at(2)).toBeCloseTo(2 * at(1))
    expect(at(0)).toBe(0)
  })

  it('changes with time', () => {
    const o = { amount: 1, speed: 1, waves: 1, k: 1 }
    expect(swayPush(1, 0, o)).not.toBe(swayPush(1, 500, o))
  })
})
