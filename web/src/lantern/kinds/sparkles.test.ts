import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedRandom } from '@/testing/seededRandom'
import { sparkles } from './sparkles'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'

beforeEach(() => seedRandom())
afterEach(() => vi.restoreAllMocks())

describe('magic sparkles', () => {
  it('rise as they twinkle and go when their life is spent', () => {
    const layer = spotLayer('sparkles', [
      [0.4, 0.4],
      [0.6, 0.4],
      [0.6, 0.7],
      [0.4, 0.7],
    ])
    const env = fakeSceneEnv()
    const rect = layer.rect!
    const runWith = { u: 1, amount: 1, speed: 1 }
    sparkles.tick?.(layer, rect, env, 0, runWith)
    const first = layer.parts[0]
    const startY = first.y
    for (let i = 1; i < 30; i++)
      sparkles.tick?.(layer, rect, env, i * 16.7, runWith)
    expect(first.y).toBeLessThan(startY)
    for (let i = 30; i < 600; i++)
      sparkles.tick?.(layer, rect, env, i * 16.7, runWith)
    expect(layer.parts).not.toContain(first)
    expect(layer.parts.length).toBeGreaterThan(0)
  })
})
