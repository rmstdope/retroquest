import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedRandom } from '@/testing/seededRandom'
import { shadows } from './shadows'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'

beforeEach(() => seedRandom())
afterEach(() => vi.restoreAllMocks())

describe('shadow wisps', () => {
  it('curl: each turns as it drifts rather than going straight', () => {
    const layer = spotLayer('shadows', [
      [0.2, 0.2],
      [0.8, 0.2],
      [0.8, 0.8],
      [0.2, 0.8],
    ])
    const env = fakeSceneEnv()
    const rect = layer.rect!
    const runWith = { u: 1, amount: 1, speed: 1 }
    shadows.tick?.(layer, rect, env, 0, runWith)
    const watched = layer.parts.slice(0, 10)
    const heading = (t: number): number[] => {
      const before = watched.map((p) => ({ x: p.x, y: p.y }))
      shadows.tick?.(layer, rect, env, t, runWith)
      return watched.map((p, i) =>
        Math.atan2(p.y - before[i].y, p.x - before[i].x),
      )
    }
    const first = heading(16.7)
    for (let i = 2; i < 150; i++)
      shadows.tick?.(layer, rect, env, i * 16.7, runWith)
    const last = heading(150 * 16.7)
    const turned = watched.map((p, i) => {
      const d = Math.abs(last[i] - first[i]) % (2 * Math.PI)
      return Math.min(d, 2 * Math.PI - d)
    })
    for (const angle of turned) expect(angle).toBeGreaterThan(0.3)
  })

  it('fade in and out over their life, never past full', () => {
    const layer = spotLayer('shadows', [
      [0.2, 0.2],
      [0.8, 0.2],
      [0.8, 0.8],
      [0.2, 0.8],
    ])
    const env = fakeSceneEnv()
    const runWith = { u: 1, amount: 1, speed: 1 }
    for (let i = 0; i < 2000; i++) {
      shadows.tick?.(layer, layer.rect!, env, i * 16.7, runWith)
      for (const p of layer.parts) {
        expect(p.l).toBeGreaterThanOrEqual(0)
        expect(p.l).toBeLessThan(1)
      }
    }
    expect(layer.parts.length).toBeGreaterThan(0)
  })
})
