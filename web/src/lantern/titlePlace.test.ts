import { describe, expect, it } from 'vitest'
import { titleRise } from './titlePlace'

/** The title's words, 65px tall at 144px, in the middle of the picture. */
const words = { x: 550, y: 144, w: 180, h: 65 }

describe('titleRise', () => {
  it('stays put with no card', () => {
    expect(titleRise(words, [], 0)).toBe(0)
  })

  it('stays put with the cards well below it', () => {
    expect(titleRise(words, [{ x: 0, y: 300, w: 1280, h: 90 }], 0)).toBe(0)
  })

  it('stays put beside a card that shares no column with it', () => {
    expect(titleRise(words, [{ x: 16, y: 100, w: 500, h: 200 }], 0)).toBe(0)
  })

  it('rises until it ends 8px above a card under it', () => {
    expect(titleRise(words, [{ x: 0, y: 153, w: 1280, h: 90 }], 0)).toBe(64)
  })

  it('rises past every card it would meet on the way', () => {
    const cards = [
      { x: 0, y: 190, w: 1280, h: 50 },
      { x: 0, y: 100, w: 1280, h: 50 },
    ]
    expect(titleRise(words, cards, 0)).toBe(117)
  })

  it('has no place when the cards reach too near the top', () => {
    expect(titleRise(words, [{ x: 0, y: 70, w: 1280, h: 200 }], 0)).toBe(null)
  })

  it('counts the room above from the top of the picture', () => {
    expect(titleRise(words, [{ x: 0, y: 153, w: 1280, h: 90 }], 100)).toBe(null)
  })
})
