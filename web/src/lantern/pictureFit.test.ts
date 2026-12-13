import { describe, it, expect } from 'vitest'
import { isWhole, pictureFrame } from './pictureFit'

const PICTURE = { width: 1920, height: 1080 }

describe('the fit of the room picture', () => {
  it.each([
    ['16:9', { width: 1920, height: 1080 }],
    ['16:10', { width: 1680, height: 1050 }],
    ['1.54:1, a Mac', { width: 1512, height: 982 }],
    ['the narrowest cropped shape', { width: 1200, height: 800 }],
    ['the widest cropped shape', { width: 1600, height: 800 }],
  ])('fills the view at %s, cropping the picture', (_shape, view) => {
    expect(isWhole(view)).toBe(false)
    expect(pictureFrame(view, PICTURE)).toEqual({
      x: 0,
      y: 0,
      w: view.width,
      h: view.height,
    })
  })

  it.each([
    ['21:9', { width: 2520, height: 1080 }, { x: 300, y: 0, w: 1920, h: 1080 }],
    ['32:9', { width: 3840, height: 1080 }, { x: 960, y: 0, w: 1920, h: 1080 }],
    ['4:3', { width: 1440, height: 1080 }, { x: 0, y: 135, w: 1440, h: 810 }],
  ])('shows the picture whole and centred at %s', (_shape, view, frame) => {
    expect(isWhole(view)).toBe(true)
    expect(pictureFrame(view, PICTURE)).toEqual(frame)
  })

  it('takes a view not laid out yet as filled', () => {
    const none = { width: 0, height: 0 }
    expect(isWhole(none)).toBe(false)
    expect(pictureFrame(none, PICTURE)).toEqual({ x: 0, y: 0, w: 0, h: 0 })
  })
})
