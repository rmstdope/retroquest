import { describe, expect, it } from 'vitest'
import {
  insideFade,
  pictureColour,
  pictureKey,
  pictureReady,
  shapeFrame,
  spotPoints,
  towardsWhite,
} from './spotFrame'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'
import { SAMPLE_HEIGHT, SAMPLE_WIDTH } from './motionDrawing'

describe('shapeFrame', () => {
  const square = [
    { x: 100, y: 100 },
    { x: 100, y: 300 },
    { x: 400, y: 300 },
    { x: 400, y: 100 },
  ]

  it('holds the shape at its first side and points into the shape from it', () => {
    const f = shapeFrame(square)
    expect(f.anchor).toEqual({ x: 100, y: 100 })
    expect(f.along.x).toBeCloseTo(0)
    expect(f.along.y).toBeCloseTo(1)
    expect(f.into.x).toBeCloseTo(1)
    expect(f.into.y).toBeCloseTo(0)
    expect(f.depth).toBeCloseTo(300)
    expect(f.from).toBeCloseTo(0)
    expect(f.to).toBeCloseTo(200)
  })

  it('points into the shape whichever way round it was drawn', () => {
    const f = shapeFrame([...square].reverse())
    expect(f.anchor).toEqual({ x: 400, y: 100 })
    expect(f.into.x).toBeCloseTo(-1)
    expect(f.depth).toBeCloseTo(300)
  })
})

describe('spotPoints', () => {
  it('places the corners of the layer’s drawn shape on the canvas', () => {
    const layer = spotLayer('drips', [
      [0.5, 0],
      [1, 0],
      [1, 0.5],
    ])
    expect(spotPoints(layer, fakeSceneEnv())).toEqual([
      { x: 960, y: 0 },
      { x: 1920, y: 0 },
      { x: 1920, y: 540 },
    ])
  })
})

describe('insideFade', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ]

  it('is nothing outside the shape and on its line, whole from the margin in', () => {
    expect(insideFade(square, 150, 50, 20)).toBe(0)
    expect(insideFade(square, 0.0001, 50, 20)).toBeLessThan(0.01)
    expect(insideFade(square, 10, 50, 20)).toBeCloseTo(0.5)
    expect(insideFade(square, 50, 50, 20)).toBe(1)
  })
})

describe('pictureColour', () => {
  it('reads the colour of the picture where it is shown, and the fallback where it cannot', () => {
    const data = new Uint8ClampedArray(SAMPLE_WIDTH * SAMPLE_HEIGHT * 4)
    const at = (10 * SAMPLE_WIDTH + 20) * 4
    data.set([200, 100, 50, 255], at)
    const env = { ...fakeSceneEnv(), pictureColours: () => data }
    const x = (20.5 / SAMPLE_WIDTH) * 1920
    const y = (10.5 / SAMPLE_HEIGHT) * 1080
    expect(pictureColour(env, x, y, [1, 2, 3])).toEqual([200, 100, 50])
    expect(pictureColour(fakeSceneEnv(), x, y, [1, 2, 3])).toEqual([1, 2, 3])
  })
})

describe('towardsWhite', () => {
  it('lifts a colour the given share of the way to white', () => {
    expect(towardsWhite([0, 100, 255], 0.5)).toBe('128,178,255')
    expect(towardsWhite([10, 20, 30], 0)).toBe('10,20,30')
  })
})

describe('pictureKey and pictureReady', () => {
  const image = { naturalWidth: 100 } as unknown as CanvasImageSource
  const door = {} as CanvasImageSource
  const lamp = {} as CanvasImageSource

  it('tells one picture, and one set of patches over it, from another', () => {
    const plain = { image, width: 100, height: 50 }
    const opened = { ...plain, patches: () => [door] }
    const lit = { ...plain, patches: () => [door, lamp] }
    const other = {
      image: { naturalWidth: 100 } as unknown as CanvasImageSource,
      width: 100,
      height: 50,
    }
    const keys = [plain, opened, lit, other].map(pictureKey)
    expect(new Set(keys).size).toBe(4)
    expect(pictureKey({ ...plain })).toBe(keys[0])
  })

  it('is not ready while an image has not decoded', () => {
    const loading = { naturalWidth: 0 } as unknown as CanvasImageSource
    expect(pictureReady({ image: loading, width: 1, height: 1 })).toBe(false)
    expect(pictureReady({ image, width: 1, height: 1 })).toBe(true)
  })
})
