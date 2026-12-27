import { describe, expect, it } from 'vitest'
import {
  aLineFits,
  footOfPicture,
  openingWordsClearance,
} from './footOfPicture'

describe('footOfPicture', () => {
  it('takes nothing with no caption up', () => {
    expect(footOfPicture(800, 720, null)).toEqual({ height: 0, lift: 0 })
  })

  it('takes the foot up to the top of the caption', () => {
    expect(footOfPicture(800, 720, 670).height).toBe(130)
  })

  it('takes the foot up to the bag where the bag is the higher', () => {
    expect(footOfPicture(800, 720, 730).height).toBe(80)
  })

  it('lifts the cards and the speech so they end 4px above the caption', () => {
    // The cards end 18px above the bag (702): 36px up ends them at 666.
    expect(footOfPicture(800, 720, 670).lift).toBe(36)
  })

  it('lifts nothing for a caption below where the words end', () => {
    expect(footOfPicture(800, 720, 710).lift).toBe(0)
  })

  it('rounds the lift up to a whole pixel', () => {
    expect(footOfPicture(800, 720.4, 670).lift).toBe(37)
  })
})

describe('openingWordsClearance', () => {
  it('leaves a gap above what stands at the foot, and none with nothing', () => {
    expect(openingWordsClearance(130)).toBe(156)
    expect(openingWordsClearance(0)).toBe(0)
  })
})

describe('aLineFits', () => {
  it('holds while the whole line ends above the foot', () => {
    expect(aLineFits(600, 36, 636)).toBe(true)
    expect(aLineFits(601, 36, 636)).toBe(false)
  })
})
