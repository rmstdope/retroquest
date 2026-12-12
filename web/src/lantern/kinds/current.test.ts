import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedRandom } from '@/testing/seededRandom'
import { current } from './current'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'

beforeEach(() => seedRandom())
afterEach(() => vi.restoreAllMocks())

describe('flowing water', () => {
  it('carries its crests away from the first side drawn, downstream', () => {
    // First side along the top: the stream runs down the picture.
    const layer = spotLayer('current', [
      [0.3, 0.2],
      [0.5, 0.2],
      [0.5, 0.8],
      [0.3, 0.8],
    ])
    const env = fakeSceneEnv()
    const rect = layer.rect!
    current.tick?.(layer, rect, env, 0, { u: 1, amount: 1, speed: 1 })
    expect(layer.parts.length).toBeGreaterThan(10)
    const first = layer.parts[0]
    const startY = first.y
    const startX = first.x
    for (let i = 1; i <= 20; i++)
      current.tick?.(layer, rect, env, i * 16.7, { u: 1, amount: 1, speed: 1 })
    if (layer.parts.includes(first)) {
      expect(first.y).toBeGreaterThan(startY)
      expect(first.x).toBeCloseTo(startX)
    }
    const flowingDown = layer.parts.filter((p) => p.vy > 0)
    expect(flowingDown.length).toBe(layer.parts.length)
  })

  it('has more crests with more amount and none at nought', () => {
    const count = (amount: number): number => {
      const layer = spotLayer('current', [
        [0.3, 0.2],
        [0.5, 0.2],
        [0.5, 0.8],
        [0.3, 0.8],
      ])
      current.tick?.(layer, layer.rect!, fakeSceneEnv(), 0, {
        u: 1,
        amount,
        speed: 1,
      })
      return layer.parts.length
    }
    expect(count(2)).toBeGreaterThan(count(1))
    expect(count(0)).toBe(0)
  })
})
