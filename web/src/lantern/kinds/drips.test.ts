import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { seedRandom } from '@/testing/seededRandom'
import { drips } from './drips'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'

/** Run a layer for `ticks` ticks of a sixtieth of a second, calling `each` after every one. */
function run(
  ticks: number,
  each: (layer: ReturnType<typeof spotLayer>) => void,
): void {
  const layer = spotLayer('drips', [
    [0.4, 0.2],
    [0.45, 0.2],
    [0.45, 0.6],
    [0.4, 0.6],
  ])
  const env = fakeSceneEnv()
  const rect = layer.rect!
  for (let i = 0; i < ticks; i++) {
    drips.tick?.(layer, rect, env, i * 16.7, { u: 1, amount: 1, speed: 1 })
    layer.ticks++
    each(layer)
  }
}

beforeEach(() => seedRandom())
afterEach(() => vi.restoreAllMocks())

describe('drips', () => {
  it('forms drops at the top of the shape and lets them fall to its foot', () => {
    let formedAtTop = false
    let landed = false
    run(900, (layer) => {
      for (const p of layer.parts) {
        if (p.ph > 0 && Math.abs(p.y - 0.2 * 1080) < 4) formedAtTop = true
        if (p.l >= 0 && Math.abs(p.y - 0.6 * 1080) < 1) landed = true
        expect(p.y).toBeLessThanOrEqual(0.6 * 1080 + 1e-9)
      }
    })
    expect(formedAtTop).toBe(true)
    expect(landed).toBe(true)
  })

  it('keeps every drop inside the width of the shape', () => {
    run(600, (layer) => {
      for (const p of layer.parts) {
        expect(p.x).toBeGreaterThanOrEqual(0.4 * 1920)
        expect(p.x).toBeLessThanOrEqual(0.45 * 1920)
      }
    })
  })

  it('lets a splash fade and go', () => {
    let most = 0
    run(3000, (layer) => (most = Math.max(most, layer.parts.length)))
    expect(most).toBeGreaterThan(1)
    expect(most).toBeLessThan(40)
  })
})

describe('drips at speed nought', () => {
  it('stand still: no new drops form, so none pile up', () => {
    const layer = spotLayer('drips', [
      [0.4, 0.2],
      [0.45, 0.2],
      [0.45, 0.6],
      [0.4, 0.6],
    ])
    const env = fakeSceneEnv()
    for (let i = 0; i < 3000; i++) {
      drips.tick?.(layer, layer.rect!, env, i * 16.7, {
        u: 1,
        amount: 1,
        speed: 0,
      })
      layer.ticks++
    }
    expect(layer.parts.length).toBe(0)
  })
})
