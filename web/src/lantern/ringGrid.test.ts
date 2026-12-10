// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  gridTarget,
  isGridKey,
  listTarget,
  ringTarget,
  type GridRect,
} from './ringGrid'

/** A rect from its left, top, width and height. */
function r(left: number, top: number, width: number, height: number): GridRect {
  return { left, top, width, height }
}

/** A grid of `count` cells, `cols` wide, 90x40 each on a 100x50 pitch. */
function grid(count: number, cols: number): GridRect[] {
  return Array.from({ length: count }, (_, i) =>
    r((i % cols) * 100, Math.floor(i / cols) * 50, 90, 40),
  )
}

describe('gridTarget', () => {
  it('moves right and left within a row and stops at its ends', () => {
    const g = grid(6, 2)
    expect(gridTarget(g, 0, 'ArrowRight')).toBe(1)
    expect(gridTarget(g, 1, 'ArrowRight')).toBe(1)
    expect(gridTarget(g, 0, 'ArrowLeft')).toBe(0)
    expect(gridTarget(g, 3, 'ArrowLeft')).toBe(2)
  })

  it('moves down to the slot below and up to the slot above, stopping at the ends', () => {
    const g = grid(6, 2)
    expect(gridTarget(g, 0, 'ArrowDown')).toBe(2)
    expect(gridTarget(g, 3, 'ArrowUp')).toBe(1)
    expect(gridTarget(g, 5, 'ArrowDown')).toBe(5)
    expect(gridTarget(g, 4, 'ArrowDown')).toBe(4)
    expect(gridTarget(g, 0, 'ArrowUp')).toBe(0)
    expect(gridTarget(g, 1, 'ArrowUp')).toBe(1)
  })

  it('goes to the nearest slot in a shorter row below', () => {
    const g = [...grid(6, 3), r(0, 100, 90, 40)]
    expect(gridTarget(g, 5, 'ArrowDown')).toBe(6)
    expect(gridTarget(g, 4, 'ArrowDown')).toBe(6)
    expect(gridTarget(g, 6, 'ArrowUp')).toBe(3)
  })

  it('→ at the end of a row that wrapped onto a second line stays put', () => {
    const g = [r(0, 0, 90, 40), r(100, 0, 90, 40), r(0, 50, 90, 40)]
    expect(gridTarget(g, 1, 'ArrowRight')).toBe(1)
    expect(gridTarget(g, 2, 'ArrowLeft')).toBe(2)
    expect(gridTarget(g, 1, 'ArrowDown')).toBe(2)
  })

  it('ignores left and right in a single column', () => {
    const g = grid(3, 1)
    expect(gridTarget(g, 1, 'ArrowRight')).toBe(1)
    expect(gridTarget(g, 1, 'ArrowLeft')).toBe(1)
    expect(gridTarget(g, 2, 'ArrowDown')).toBe(2)
  })

  it('stays put with a single slot', () => {
    for (const key of [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ] as const)
      expect(gridTarget(grid(1, 2), 0, key)).toBe(0)
  })

  describe('a large choice beside a column (the title menu with saves)', () => {
    // Continue, then New game, Load game and Quit stacked to its right.
    const g = [
      r(0, 0, 300, 140),
      r(310, 0, 120, 40),
      r(310, 50, 120, 40),
      r(310, 100, 120, 40),
    ]

    it('→ from the large choice lands on the top one', () => {
      expect(gridTarget(g, 0, 'ArrowRight')).toBe(1)
    })

    it('← from any of the column returns to the large choice', () => {
      for (const i of [1, 2, 3]) expect(gridTarget(g, i, 'ArrowLeft')).toBe(0)
    })

    it('↑ ↓ walk the column and stop at its ends; on the large choice they do nothing', () => {
      expect(gridTarget(g, 1, 'ArrowDown')).toBe(2)
      expect(gridTarget(g, 2, 'ArrowDown')).toBe(3)
      expect(gridTarget(g, 3, 'ArrowDown')).toBe(3)
      expect(gridTarget(g, 1, 'ArrowUp')).toBe(1)
      expect(gridTarget(g, 0, 'ArrowUp')).toBe(0)
      expect(gridTarget(g, 0, 'ArrowDown')).toBe(0)
      expect(gridTarget(g, 3, 'ArrowRight')).toBe(3)
    })
  })

  it('↓ from a wide choice above a row lands on the left one (the phone held upright)', () => {
    const g = [r(0, 0, 300, 80), r(0, 90, 145, 40), r(155, 90, 145, 40)]
    expect(gridTarget(g, 0, 'ArrowDown')).toBe(1)
    expect(gridTarget(g, 1, 'ArrowUp')).toBe(0)
    expect(gridTarget(g, 2, 'ArrowUp')).toBe(0)
    expect(gridTarget(g, 1, 'ArrowRight')).toBe(2)
    expect(gridTarget(g, 2, 'ArrowLeft')).toBe(1)
  })

  describe('the Escape menu: a row of three tiles, a row of two, then a column', () => {
    const tiles = [r(0, 0, 90, 60), r(105, 0, 90, 60), r(210, 0, 90, 60)]
    const quick = [r(0, 70, 145, 40), r(155, 70, 145, 40)]
    const column = [r(0, 120, 300, 30), r(0, 160, 300, 30)]
    const g = [...tiles, ...quick, ...column]
    const [journal, quests, map, quickSave, quickLoad, save, load] = [
      0, 1, 2, 3, 4, 5, 6,
    ]

    it('← → move along a row of tiles and stop at its ends; in the column they do nothing', () => {
      expect(gridTarget(g, journal, 'ArrowRight')).toBe(quests)
      expect(gridTarget(g, map, 'ArrowRight')).toBe(map)
      expect(gridTarget(g, journal, 'ArrowLeft')).toBe(journal)
      expect(gridTarget(g, quickSave, 'ArrowRight')).toBe(quickLoad)
      expect(gridTarget(g, quickLoad, 'ArrowRight')).toBe(quickLoad)
      expect(gridTarget(g, quickLoad, 'ArrowLeft')).toBe(quickSave)
      expect(gridTarget(g, save, 'ArrowLeft')).toBe(save)
      expect(gridTarget(g, save, 'ArrowRight')).toBe(save)
    })

    it('↓ goes to the nearest choice straight below', () => {
      expect(gridTarget(g, journal, 'ArrowDown')).toBe(quickSave)
      expect(gridTarget(g, map, 'ArrowDown')).toBe(quickLoad)
      expect(gridTarget(g, quests, 'ArrowDown')).toBe(quickSave)
      expect(gridTarget(g, quickSave, 'ArrowDown')).toBe(save)
      expect(gridTarget(g, quickLoad, 'ArrowDown')).toBe(save)
      expect(gridTarget(g, save, 'ArrowUp')).toBe(quickSave)
    })

    it('↑ on the top row and ↓ on the last row do nothing', () => {
      expect(gridTarget(g, quests, 'ArrowUp')).toBe(quests)
      expect(gridTarget(g, load, 'ArrowDown')).toBe(load)
    })

    it('↓ from Map lands on Quick save when Quick load cannot be used, and → from Quick save stays', () => {
      const without = [...tiles, quick[0], ...column]
      expect(gridTarget(without, map, 'ArrowDown')).toBe(3)
      expect(gridTarget(without, 3, 'ArrowRight')).toBe(3)
    })
  })
})

describe('listTarget', () => {
  it('steps along a column and stops at its ends', () => {
    expect(listTarget(3, 0, 1)).toBe(1)
    expect(listTarget(3, 2, 1)).toBe(-1)
    expect(listTarget(3, 0, -1)).toBe(-1)
    expect(listTarget(3, 2, -1)).toBe(1)
  })

  it('takes the first going down and the last going up from outside the column', () => {
    expect(listTarget(3, -1, 1)).toBe(0)
    expect(listTarget(3, -1, -1)).toBe(2)
    expect(listTarget(0, -1, 1)).toBe(-1)
  })
})

describe('ringTarget', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  /** Two buttons side by side. */
  function pair(): HTMLElement[] {
    document.body.innerHTML =
      '<button id="a">A</button><button id="b">B</button>'
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        return {
          left: this.id === 'a' ? 0 : 100,
          top: 0,
          width: 90,
          height: 40,
        } as DOMRect
      },
    )
    return [...document.querySelectorAll<HTMLElement>('button')]
  }

  it('answers the stop lying that way, or null when nothing moves', () => {
    const [a, b] = pair()
    expect(ringTarget([a, b], a, 'ArrowRight')).toBe(b)
    expect(ringTarget([a, b], b, 'ArrowRight')).toBeNull()
    expect(ringTarget([a, b], a, 'ArrowDown')).toBeNull()
  })

  it('from outside the stops, ↓ → take the first and ↑ ← the last', () => {
    const [a, b] = pair()
    expect(ringTarget([a, b], document.body, 'ArrowDown')).toBe(a)
    expect(ringTarget([a, b], null, 'ArrowRight')).toBe(a)
    expect(ringTarget([a, b], null, 'ArrowUp')).toBe(b)
    expect(ringTarget([a, b], null, 'ArrowLeft')).toBe(b)
    expect(ringTarget([], null, 'ArrowDown')).toBeNull()
  })

  it('measures with the box it is given', () => {
    const [a, b] = pair()
    const stacked = (el: HTMLElement): DOMRect =>
      ({ left: 0, top: el === a ? 0 : 50, width: 90, height: 40 }) as DOMRect
    expect(ringTarget([a, b], a, 'ArrowDown', stacked)).toBe(b)
    expect(ringTarget([a, b], a, 'ArrowRight', stacked)).toBeNull()
  })
})

describe('isGridKey', () => {
  it('knows the four arrows and nothing else', () => {
    expect(isGridKey('ArrowUp')).toBe(true)
    expect(isGridKey('ArrowRight')).toBe(true)
    expect(isGridKey('Enter')).toBe(false)
  })
})
