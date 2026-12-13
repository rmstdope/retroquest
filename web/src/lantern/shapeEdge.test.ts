import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  GLOW_REACH,
  layerEdge,
  SPECK_EDGE,
  glowRadius,
  showsAt,
  sidesInPicture,
  softLine,
} from './shapeEdge'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'
import { birds } from './kinds/birds'
import { dust } from './kinds/dust'
import { pulse } from './kinds/pulse'
import { water } from './kinds/water'
import type { Pt } from './motionKind'

const square: Pt[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
]

describe('showsAt', () => {
  it('is nothing outside the shape or on its line, and rises evenly to whole at the margin', () => {
    const fade = { to: 20 }
    expect(showsAt(square, fade, 150, 50)).toBe(0)
    expect(showsAt(square, fade, 0.0001, 50)).toBeLessThan(0.01)
    expect(showsAt(square, fade, 10, 50)).toBeCloseTo(0.5)
    expect(showsAt(square, fade, 50, 50)).toBe(1)
  })

  it('is whole everywhere inside with no margin', () => {
    expect(showsAt(square, { to: 0 }, 0.0001, 50)).toBe(1)
    expect(showsAt(square, { to: 0 }, 150, 50)).toBe(0)
  })

  it('eases in and out where the fade asks for it', () => {
    const fade = { to: 40, eased: true }
    expect(showsAt(square, fade, 10, 50)).toBeCloseTo(0.15625)
    expect(showsAt(square, fade, 20, 50)).toBeCloseTo(0.5)
  })

  it('spreads past the line where the fade starts outside it, half on the line itself', () => {
    const fade = softLine(12)
    expect(showsAt(square, fade, -12, 50)).toBe(0)
    expect(showsAt(square, fade, -6, 50)).toBeGreaterThan(0)
    expect(showsAt(square, fade, 0.0001, 50)).toBeCloseTo(0.5)
    expect(showsAt(square, fade, 12.01, 50)).toBe(1)
  })

  it('fades only at the sides it is given', () => {
    const left = [[square[3], square[0]]] as const
    const fade = { to: 20, sides: left }
    expect(showsAt(square, fade, 99, 50)).toBe(1)
    expect(showsAt(square, fade, 10, 50)).toBeCloseTo(0.5)
  })

  it('shows nothing of a shape with no corners', () => {
    expect(showsAt([], { to: 20 }, 10, 10)).toBe(0)
    expect(showsAt([], softLine(12), 10, 10)).toBe(0)
  })
})

describe('sidesInPicture', () => {
  it('is every side but those along the picture’s border', () => {
    const env = fakeSceneEnv()
    const points = [
      { x: 0, y: 0 },
      { x: 1920, y: 0 },
      { x: 1920, y: 540 },
      { x: 0, y: 540 },
    ]
    expect(sidesInPicture(points, env)).toEqual([[points[2], points[3]]])
  })
})

describe('a shape partly on the picture’s border', () => {
  /** A rectangle in picture fractions on a 1920 by 1080 picture, faded as the clouds fade. */
  function fadeOf(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): (x: number, y: number) => number {
    const points = [
      { x: x0 * 1920, y: y0 * 1080 },
      { x: x1 * 1920, y: y0 * 1080 },
      { x: x1 * 1920, y: y1 * 1080 },
      { x: x0 * 1920, y: y1 * 1080 },
    ]
    const sides = sidesInPicture(points, fakeSceneEnv())
    return (x, y) => showsAt(points, { to: 100, eased: true, sides }, x, y)
  }

  it('fades at every side of a shape in the middle of the picture', () => {
    const shows = fadeOf(0.25, 0.25, 0.75, 0.75)
    expect(shows(480.01, 540)).toBeLessThan(0.001)
    expect(shows(530, 540)).toBeCloseTo(0.5)
    expect(shows(960, 540)).toBe(1)
    expect(shows(960, 809.99)).toBeLessThan(0.001)
  })

  it('does not fade along the border', () => {
    const shows = fadeOf(0, 0, 1, 0.5)
    expect(shows(0.5, 0.5)).toBe(1)
    expect(shows(1919.5, 100)).toBe(1)
    expect(shows(960, 539.99)).toBeLessThan(0.001)
  })
})

describe('glowRadius', () => {
  it('stops short of the nearest side, and is nothing outside the shape', () => {
    expect(glowRadius({ x: 10, y: 50 }, square)).toBeCloseTo(GLOW_REACH * 10)
    expect(glowRadius({ x: 150, y: 50 }, square)).toBe(0)
  })
})

describe('layerEdge', () => {
  const rect = { x: 192, y: 108, w: 960, h: 540 }
  const polygon: [number, number][] = [
    [0.1, 0.1],
    [0.6, 0.1],
    [0.6, 0.6],
    [0.1, 0.6],
  ]

  /** An offscreen canvas that keeps the mask laid on it. */
  class FakeOffscreen {
    static made = 0
    constructor(
      public width: number,
      public height: number,
    ) {
      FakeOffscreen.made++
    }
    getContext(): unknown {
      return {
        createImageData: (width: number, height: number) => ({
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        }),
        putImageData: () => undefined,
      }
    }
  }

  afterEach(() => vi.unstubAllGlobals())

  it('shows a speck as the kind’s table entry has it', () => {
    const layer = spotLayer('dust', polygon)
    const edge = layerEdge(dust, layer, rect, fakeSceneEnv())
    expect(edge.shows(192 + 30, 400)).toBeCloseTo(0.5)
    expect(edge.shows(600, 400)).toBe(1)
    expect(edge.shows(100, 400)).toBe(0)
  })

  it('shows a floating kind whole and a spot kind not at all where no shape is drawn', () => {
    const none = {
      ...spotLayer('dust', polygon),
      spec: { kind: 'dust' as const },
    }
    const env = fakeSceneEnv()
    expect(layerEdge(dust, none, rect, env).shows(0, 0)).toBe(1)
    expect(layerEdge(birds, none, rect, env).shows(600, 400)).toBe(0)
  })

  it('has no mask for a kind that does not fade, or with no offscreen canvas', () => {
    const env = fakeSceneEnv()
    expect(layerEdge(dust, spotLayer('dust', polygon), rect, env).mask()).toBe(
      null,
    )
    vi.stubGlobal('OffscreenCanvas', FakeOffscreen)
    expect(
      layerEdge(water, spotLayer('water', polygon), rect, env).mask(),
    ).toBe(null)
  })

  it('makes a layer’s mask once, over the shape’s rectangle', () => {
    vi.stubGlobal('OffscreenCanvas', FakeOffscreen)
    FakeOffscreen.made = 0
    const layer = spotLayer('dust', polygon)
    const env = fakeSceneEnv()
    const speck = { ...dust, edge: SPECK_EDGE }
    const mask = layerEdge(speck, layer, rect, env).mask()
    expect(mask).toMatchObject({ x: 192, y: 108, w: 960, h: 540, scale: 0.5 })
    expect(layerEdge(speck, layer, rect, env).mask()).toBe(mask)
    expect(FakeOffscreen.made).toBe(1)
  })

  it('samples a soft edge that spreads past the line more coarsely, and past the rectangle', () => {
    vi.stubGlobal('OffscreenCanvas', FakeOffscreen)
    const layer = spotLayer('pulse', polygon)
    expect(layerEdge(pulse, layer, rect, fakeSceneEnv()).mask()).toMatchObject({
      x: 180,
      y: 96,
      w: 984,
      h: 564,
      scale: 0.25,
    })
  })
})
