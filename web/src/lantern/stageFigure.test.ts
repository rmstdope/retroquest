import { describe, expect, it } from 'vitest'
import { figureRoom, figureWidth } from './stageFigure'

describe('figureWidth', () => {
  it('stands three fifths of the picture high, upright', () => {
    expect(figureWidth(1280, 720)).toBe(324)
  })

  it('keeps to about a quarter of a tall picture’s width, so two columns still fit', () => {
    expect(figureWidth(1100, 1200)).toBe(286)
  })

  it('is nothing before the picture is measured', () => {
    expect(figureWidth(0, 0)).toBe(0)
  })

  it('is nothing on a picture as narrow as a phone, where the words could not make room', () => {
    expect(figureWidth(599, 800)).toBe(0)
    expect(figureWidth(600, 800)).toBe(156)
  })
})

describe('figureRoom', () => {
  it('is the figure, its edge margin and the gap to the column', () => {
    expect(figureRoom(1280, 720)).toBe(324 + 32)
  })

  it('is nothing before the picture is measured', () => {
    expect(figureRoom(0, 0)).toBe(0)
  })
})
