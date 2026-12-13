import { describe, expect, it } from 'vitest'
import {
  GLOW_REACH,
  glowRadius,
  showsAt,
  sidesInPicture,
  softLine,
} from './shapeEdge'
import { fakeSceneEnv } from '@/testing/fakeSceneEnv'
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

describe('glowRadius', () => {
  it('stops short of the nearest side, and is nothing outside the shape', () => {
    expect(glowRadius({ x: 10, y: 50 }, square)).toBeCloseTo(GLOW_REACH * 10)
    expect(glowRadius({ x: 150, y: 50 }, square)).toBe(0)
  })
})
