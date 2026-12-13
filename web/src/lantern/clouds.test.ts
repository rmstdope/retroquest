import { describe, expect, it } from 'vitest'
import { cloudCount, fadeBand, makePuffs, skyTint } from './clouds'
import { SAMPLE_HEIGHT, SAMPLE_WIDTH } from './motionDrawing'

/** A rectangle as corners. */
function corners(x0: number, y0: number, x1: number, y1: number) {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
}

describe('fadeBand', () => {
  it('is at most 70 pixels of a 960 wide picture, scaled to the picture', () => {
    expect(fadeBand(960, 500, 960)).toBe(70)
    expect(fadeBand(1920, 1000, 1920)).toBe(140)
  })

  it('is narrower in a low or narrow shape', () => {
    expect(fadeBand(624, 119, 960)).toBeCloseTo(0.35 * 119)
    expect(fadeBand(60, 500, 960)).toBeCloseTo(21)
  })
})

describe('cloudCount', () => {
  it('follows the width of the shape and the Amount, and is none at 0', () => {
    expect(cloudCount(960, 1)).toBe(5)
    expect(cloudCount(960, 2)).toBe(10)
    expect(cloudCount(100, 1)).toBe(1)
    expect(cloudCount(100, 0.1)).toBe(1)
    expect(cloudCount(960, 0)).toBe(0)
  })
})

describe('makePuffs', () => {
  it('stays within 0.9 of the width either side, so a wrapped cloud is wholly outside', () => {
    for (let i = 0; i < 100; i++)
      for (const p of makePuffs(200, 76))
        expect(Math.abs(p.dx) + p.r).toBeLessThan(0.9 * 200)
  })
})

describe('skyTint', () => {
  /** A colour sample whose top half is `top` and bottom half `bottom`. */
  function sample(top: number[], bottom: number[]): Uint8ClampedArray {
    const data = new Uint8ClampedArray(SAMPLE_WIDTH * SAMPLE_HEIGHT * 4)
    for (let y = 0; y < SAMPLE_HEIGHT; y++)
      for (let x = 0; x < SAMPLE_WIDTH; x++)
        data.set(
          [...(y < SAMPLE_HEIGHT / 2 ? top : bottom), 255],
          (y * SAMPLE_WIDTH + x) * 4,
        )
    return data
  }

  it('takes the colour of the sky inside the shape, paled for the top and darkened below', () => {
    const data = sample([100, 140, 220], [20, 60, 20])
    const { light, shade } = skyTint(data, corners(0, 0, 1, 0.5))
    expect(light).toEqual([196, 211, 242])
    expect(shade).toEqual([85, 115, 180])
  })

  it('is a lilac over a dusk sky', () => {
    const { light } = skyTint(
      sample([150, 110, 170], [0, 0, 0]),
      corners(0, 0, 1, 0.4),
    )
    expect(light[2]).toBeGreaterThan(light[1])
    expect(light[0]).toBeGreaterThan(light[1])
  })

  it('is a neutral white where the painting cannot be read', () => {
    expect(skyTint(null, corners(0, 0, 1, 1)).light).toEqual([255, 252, 246])
  })
})
