import { describe, expect, it } from 'vitest'
import { waverPush } from './waver'

describe('waverPush', () => {
  it('pushes a row a few pixels to each side and back as time passes', () => {
    const pushes = Array.from({ length: 400 }, (_, i) =>
      waverPush(120, i * 25, 1, 1),
    )
    expect(Math.max(...pushes)).toBeGreaterThan(1)
    expect(Math.min(...pushes)).toBeLessThan(-1)
    for (const p of pushes) expect(Math.abs(p)).toBeLessThan(6)
  })

  it('pushes further with more amount', () => {
    expect(Math.abs(waverPush(120, 300, 2, 1))).toBeCloseTo(
      2 * Math.abs(waverPush(120, 300, 1, 1)),
    )
  })
})
