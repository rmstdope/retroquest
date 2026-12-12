import { describe, expect, it } from 'vitest'
import { birds } from './birds'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'

describe('distant birds', () => {
  it('sends a small flock across the sky now and then, which leaves again', () => {
    const layer = spotLayer('birds', [
      [0.2, 0.05],
      [0.8, 0.05],
      [0.8, 0.25],
      [0.2, 0.25],
    ])
    const env = fakeSceneEnv()
    const rect = layer.rect!
    const runWith = { u: 1, amount: 1, speed: 1 }
    birds.seed?.(layer, rect, env, runWith)
    let flocks = 0
    let flying = 0
    let biggest = 0
    for (let i = 0; i < 60 * 240; i++) {
      birds.tick?.(layer, rect, fakeSceneEnv(i * 16.7), i * 16.7, runWith)
      const now = layer.parts.length - 1
      if (now > flying) {
        flocks++
        biggest = Math.max(biggest, now - flying)
      }
      flying = now
      for (const p of layer.parts.slice(1)) {
        expect(p.y).toBeGreaterThan(rect.y - 40)
        expect(p.y).toBeLessThan(rect.y + rect.h + 40)
      }
    }
    expect(flocks).toBeGreaterThanOrEqual(3)
    expect(biggest).toBeLessThanOrEqual(4)
  })
})
