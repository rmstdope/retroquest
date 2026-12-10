/** The ring of actions for a thing pressed on the picture: what is on it, the commands, and where it sits. */
import { describe, expect, it } from 'vitest'
import type { ActionContext } from './actions'
import type { AreaThing } from './areaThings'
import {
  fanLayout,
  RING_BUTTON,
  ringActions,
  ringLayout,
  visibleBox,
} from './pressRing'

const EMPTY: ActionContext = {
  roomItems: [],
  characters: [],
  inventory: [],
  spells: [],
  exits: {},
  wares: [],
  sayWords: [
    { word: 'Yes', isNew: false },
    { word: 'No', isNew: false },
  ],
}
const bucket: AreaThing = {
  areaId: 'bucket',
  label: 'Bucket (full)',
  kind: 'item',
  name: 'bucket (full)',
}
const fountain: AreaThing = {
  areaId: 'scenery-fountain',
  label: 'Fountain',
  kind: 'scenery',
  name: 'fountain',
}
const tilda: AreaThing = {
  areaId: 'tilda',
  label: 'Tilda',
  kind: 'character',
  name: 'tilda',
}
const labels = (thing: AreaThing, ctx: ActionContext): string[] =>
  ringActions(thing, ctx).map((a) => a.label)

const withItems: ActionContext = {
  ...EMPTY,
  inventory: ['rope', "Elior's Journal"],
  spells: ['light'],
}

describe('ringActions, the empty second choices (rq-doxb)', () => {
  it('dims Use with… with nothing carried, and says why, rather than leaving it out', () => {
    const use = ringActions(bucket, EMPTY).find((a) => a.id === 'usewith')
    expect(use).toMatchObject({
      reason: 'You have nothing to use it with yet.',
    })
    expect(use?.choices).toBeUndefined()
  })

  it('dims Cast on… with no spells, and says why', () => {
    const cast = ringActions(bucket, EMPTY).find((a) => a.id === 'caston')
    expect(cast).toMatchObject({
      reason: 'You know no spells to cast on it yet.',
    })
    expect(cast?.choices).toBeUndefined()
  })

  it('still leaves Buy… out for a person who sells nothing', () => {
    expect(
      ringActions(tilda, EMPTY).find((a) => a.id === 'buy'),
    ).toBeUndefined()
  })
})

describe('ringActions, the pictures of second choices (rq-o6lp)', () => {
  it('gives a ware its item picture, and a Say word or a person none', () => {
    const shop: ActionContext = {
      ...withItems,
      wares: [{ name: 'rope', price: 1, seller: 'tilda' }],
    }
    const actions = ringActions(tilda, shop)
    const buy = actions.find((a) => a.id === 'buy')
    expect(buy?.choices?.[0]?.picture).toEqual({ kind: 'item', name: 'rope' })
    const say = actions.find((a) => a.id === 'say')
    expect(say?.choices?.[0]).not.toHaveProperty('picture')
  })

  it('names the item a Use with choice is, and the spell a Cast on choice is', () => {
    const actions = ringActions(bucket, withItems)
    const cast = actions.find((a) => a.id === 'caston')
    expect(cast?.choices?.[0]?.picture).toEqual({
      kind: 'spell',
      name: 'light',
    })
    const use = actions.find((a) => a.id === 'usewith')
    expect(use?.choices?.[0]?.picture).toEqual({ kind: 'item', name: 'rope' })
  })
})

describe('ringActions', () => {
  it('offers a thing Take, Use and Examine, with Use with… and Cast on… dimmed, and never Close', () => {
    expect(labels(bucket, EMPTY)).toEqual([
      'Take',
      'Use',
      'Use with…',
      'Cast on…',
      'Examine',
    ])
  })

  it('offers Open, between Use with… and Cast on…, only on what opens, in any state', () => {
    const ctx = {
      ...EMPTY,
      inventory: ['rope'],
      spells: ['light'],
      canOpen: (name: string) => name === bucket.name,
    }
    expect(labels(bucket, ctx)).toEqual([
      'Take',
      'Use',
      'Use with…',
      'Open',
      'Cast on…',
      'Examine',
    ])
    expect(labels(fountain, ctx)).not.toContain('Open')
    expect(labels(bucket, { ...EMPTY, canOpen: () => true })).toEqual([
      'Take',
      'Use',
      'Use with…',
      'Open',
      'Cast on…',
      'Examine',
    ])
  })

  it('offers scenery the same ring, unfiltered', () => {
    expect(labels(fountain, EMPTY)).toContain('Take')
  })

  it('offers a thing every action in order when there is a bag and spells', () => {
    const ctx = { ...EMPTY, inventory: ['rope'], spells: ['light'] }
    expect(labels(bucket, ctx)).toEqual([
      'Take',
      'Use',
      'Use with…',
      'Cast on…',
      'Examine',
    ])
  })

  it('offers a person Talk to, Say… and Examine when nothing is carried', () => {
    expect(labels(tilda, EMPTY)).toEqual([
      'Talk to',
      'Say…',
      'Use with…',
      'Cast on…',
      'Examine',
    ])
  })

  it('puts Buy… after Say… for a seller with wares, and Use with… after', () => {
    const ctx: ActionContext = {
      ...EMPTY,
      inventory: ['rope'],
      spells: ['light'],
      wares: [{ name: 'Lantern oil', price: 2, seller: 'tilda' }],
    }
    expect(labels(tilda, ctx)).toEqual([
      'Talk to',
      'Say…',
      'Buy…',
      'Use with…',
      'Cast on…',
      'Examine',
    ])
  })

  it('does not offer Buy… for a person who sells nothing', () => {
    const ctx: ActionContext = {
      ...EMPTY,
      wares: [{ name: 'rope', price: 1, seller: 'someone else' }],
    }
    expect(labels(tilda, ctx)).not.toContain('Buy…')
  })

  it('sends the commands the Actions row would send', () => {
    const ctx = { ...EMPTY, inventory: ['rope'], spells: ['light'] }
    const byLabel = Object.fromEntries(
      ringActions(bucket, ctx).map((a) => [a.label, a]),
    )
    expect(byLabel['Take'].command).toBe('take bucket (full)')
    expect(byLabel['Examine'].command).toBe('examine bucket (full)')
    expect(byLabel['Use with…'].choices).toMatchObject([
      { label: 'Rope', command: 'use rope with bucket (full)' },
    ])
    expect(byLabel['Cast on…'].choices).toMatchObject([
      { label: 'Light', command: 'cast light on bucket (full)' },
    ])
  })

  it('lists only what is carried under Use with…, never what lies on the ground', () => {
    const ctx = { ...EMPTY, roomItems: ['bucket (full)', 'stick'] }
    const use = ringActions(bucket, ctx).find((a) => a.id === 'usewith')
    expect(use?.choices).toBeUndefined()
    expect(use?.reason).toBeDefined()
  })

  it('hands a person the things carried, counted as in the Bag, and sells the wares with prices', () => {
    const ctx: ActionContext = {
      ...EMPTY,
      inventory: ['[item_name]2 apple[/item_name]', "Elior's Journal"],
      wares: [
        { name: 'rope', price: 1, seller: 'tilda' },
        { name: 'Lantern oil', price: 2, seller: 'tilda' },
      ],
    }
    const byLabel = Object.fromEntries(
      ringActions(tilda, ctx).map((a) => [a.label, a]),
    )
    expect(byLabel['Give…']).toBeUndefined()
    expect(byLabel['Use with…'].choices).toMatchObject([
      { label: 'Apple ×2', command: 'use apple with tilda' },
      { label: "Elior's Journal", command: "use Elior's Journal with tilda" },
    ])
    expect(byLabel['Buy…'].choices).toMatchObject([
      { label: 'Rope · 1 coin', command: 'buy rope from tilda' },
      { label: 'Lantern oil · 2 coins', command: 'buy Lantern oil from tilda' },
    ])
    expect(byLabel['Use with…'].choices?.[0].command).toBe(
      'use apple with tilda',
    )
  })

  it('fans out Yes and No under Say…, each sending the words to the person at once', () => {
    const say = ringActions(tilda, EMPTY).find((a) => a.id === 'say')
    expect(say?.command).toBeUndefined()
    expect(say?.choices).toEqual([
      { label: 'Yes', command: 'say yes to tilda' },
      { label: 'No', command: 'say no to tilda' },
    ])
    expect(say?.dot).toBeFalsy()
  })

  it('fans out every word met after Yes and No, a new one carrying a dot, and Say… too', () => {
    const ctx = {
      ...EMPTY,
      sayWords: [
        ...EMPTY.sayWords,
        { word: 'Patches', isNew: true },
        { word: 'Stay', isNew: false },
      ],
    }
    const say = ringActions(tilda, ctx).find((a) => a.id === 'say')
    expect(say?.choices?.map((c) => [c.label, c.command, !!c.dot])).toEqual([
      ['Yes', 'say yes to tilda', false],
      ['No', 'say no to tilda', false],
      ['Patches', 'say patches to tilda', true],
      ['Stay', 'say stay to tilda', false],
    ])
    expect(say?.dot).toBe(true)
  })

  it('has no words box any more', () => {
    const say = ringActions(tilda, EMPTY).find((a) => a.id === 'say')
    expect(say).not.toHaveProperty('say')
  })
})

describe('ringLayout', () => {
  it('keeps the word under the lowest disc inside the picture, however low the press', () => {
    const bounds = { w: 568, h: 320 }
    const { buttons } = ringLayout({ x: 300, y: 318 }, 5, bounds)
    const lowest = Math.max(...buttons.map((b) => b.y))
    expect(lowest + RING_BUTTON / 2 + 20).toBeLessThanOrEqual(bounds.h)
  })

  const bounds = { w: 568, h: 320 }
  it('spreads buttons evenly round the spot, the first at the top, clockwise', () => {
    const { center, buttons } = ringLayout({ x: 284, y: 160 }, 4, bounds)
    expect(center).toEqual({ x: 284, y: 160 })
    expect(buttons[0].x).toBeCloseTo(284)
    expect(buttons[0].y).toBeLessThan(160)
    expect(buttons[1].x).toBeGreaterThan(284)
    expect(buttons[2].y).toBeGreaterThan(160)
    expect(buttons[3].x).toBeLessThan(284)
  })

  it('keeps every button wholly inside the picture, whatever the spot and count', () => {
    for (const count of [1, 3, 5, 7, 8])
      for (const at of [
        { x: 0, y: 0 },
        { x: 568, y: 320 },
        { x: 10, y: 300 },
        { x: 550, y: 5 },
        { x: 284, y: 160 },
      ]) {
        const { buttons } = ringLayout(at, count, bounds)
        for (const b of buttons) {
          expect(b.x - RING_BUTTON / 2).toBeGreaterThanOrEqual(0)
          expect(b.y - RING_BUTTON / 2).toBeGreaterThanOrEqual(0)
          expect(b.x + RING_BUTTON / 2).toBeLessThanOrEqual(bounds.w)
          expect(b.y + RING_BUTTON / 2).toBeLessThanOrEqual(bounds.h)
        }
      }
  })

  it('does not let neighbouring buttons overlap', () => {
    const { buttons } = ringLayout({ x: 284, y: 160 }, 7, bounds)
    for (let i = 0; i < buttons.length; i++) {
      const next = buttons[(i + 1) % buttons.length]
      expect(
        Math.hypot(buttons[i].x - next.x, buttons[i].y - next.y),
      ).toBeGreaterThanOrEqual(RING_BUTTON)
    }
  })

  it('grows with the number of buttons', () => {
    const small = ringLayout({ x: 284, y: 160 }, 3, bounds)
    const large = ringLayout({ x: 284, y: 160 }, 7, bounds)
    expect(large.radius).toBeGreaterThan(small.radius)
  })

  /** Whether a button at `b` overlaps the name, a box of `size` centred on `c`. */
  function coversName(
    b: { x: number; y: number },
    c: { x: number; y: number },
    size: { width: number; height: number },
  ): boolean {
    const nearX = Math.max(
      c.x - size.width / 2,
      Math.min(b.x, c.x + size.width / 2),
    )
    const nearY = Math.max(
      c.y - size.height / 2,
      Math.min(b.y, c.y + size.height / 2),
    )
    return Math.hypot(b.x - nearX, b.y - nearY) < RING_BUTTON / 2
  }

  it('grows until a long name in the middle covers no button (rq-v29l.6)', () => {
    const name = { width: 140, height: 25 }
    const wide = { w: 1512, h: 757 }
    for (const count of [2, 4, 6, 7]) {
      const { center, buttons } = ringLayout(
        { x: 430, y: 300 },
        count,
        wide,
        name,
      )
      for (const b of buttons) expect(coversName(b, center, name)).toBe(false)
    }
  })

  it('keeps the name and every button inside the picture near any edge or corner (rq-v29l.6)', () => {
    const name = { width: 140, height: 25 }
    const wide = { w: 1512, h: 757 }
    for (const count of [2, 6, 7])
      for (const at of [
        { x: 0, y: 0 },
        { x: 430, y: 10 },
        { x: 1512, y: 0 },
        { x: 85, y: 711 },
        { x: 1500, y: 750 },
      ]) {
        const { center, buttons } = ringLayout(at, count, wide, name)
        expect(center.x - name.width / 2).toBeGreaterThanOrEqual(0)
        expect(center.x + name.width / 2).toBeLessThanOrEqual(wide.w)
        expect(center.y - name.height / 2).toBeGreaterThanOrEqual(0)
        expect(center.y + name.height / 2).toBeLessThanOrEqual(wide.h)
        for (const b of buttons) {
          expect(b.x - RING_BUTTON / 2).toBeGreaterThanOrEqual(0)
          expect(b.y - RING_BUTTON / 2).toBeGreaterThanOrEqual(0)
          expect(b.x + RING_BUTTON / 2).toBeLessThanOrEqual(wide.w)
          expect(b.y + RING_BUTTON / 2).toBeLessThanOrEqual(wide.h)
          expect(coversName(b, center, name)).toBe(false)
        }
      }
  })

  it('cuts the name to what fits between the buttons on a picture too short for the ring to grow (rq-v29l.6)', () => {
    const name = { width: 140, height: 25 }
    for (const h of [200, 240, 270])
      for (const count of [4, 7]) {
        const { center, buttons, nameWidth } = ringLayout(
          { x: 284, y: h / 2 },
          count,
          { w: 568, h },
          name,
        )
        expect(nameWidth).toBeLessThan(name.width)
        for (const b of buttons)
          expect(
            coversName(b, center, { width: nameWidth, height: name.height }),
          ).toBe(false)
      }
    // A picture hardly bigger than a button leaves no room for the name at all.
    expect(
      ringLayout({ x: 30, y: 30 }, 4, { w: 60, h: 60 }, name).nameWidth,
    ).toBe(0)
    // Where the ring can grow, the name is never cut.
    expect(
      ringLayout({ x: 430, y: 300 }, 7, { w: 1512, h: 757 }, name).nameWidth,
    ).toBe(Infinity)
  })

  it('wraps a long name to two lines on the smallest sideways phone, clear of every button and inside the picture (rq-gvn6)', () => {
    const name = { width: 260, height: 28.5, line: 16.5 }
    const phone = { w: 568, h: 320 }
    for (const count of [3, 4, 7])
      for (const at of [
        { x: 284, y: 160 },
        { x: 20, y: 20 },
        { x: 560, y: 310 },
      ]) {
        const { center, buttons, nameWidth, nameLines } = ringLayout(
          at,
          count,
          phone,
          name,
        )
        expect(nameLines).toBe(2)
        // Two lines hold what one line would have cut.
        expect(2 * nameWidth).toBeGreaterThan(name.width)
        const box = { width: nameWidth, height: name.height + name.line }
        expect(center.y - box.height / 2).toBeGreaterThanOrEqual(0)
        expect(center.y + box.height / 2).toBeLessThanOrEqual(phone.h)
        for (const b of buttons) expect(coversName(b, center, box)).toBe(false)
      }
  })

  it('keeps a name on one line where the ring can grow round it, or where its line height is unknown (rq-gvn6)', () => {
    const grown = ringLayout(
      { x: 430, y: 300 },
      7,
      { w: 1512, h: 757 },
      { width: 260, height: 28.5, line: 16.5 },
    )
    expect(grown.nameLines).toBe(1)
    expect(grown.nameWidth).toBe(Infinity)
    const unknown = ringLayout(
      { x: 284, y: 160 },
      4,
      { w: 568, h: 320 },
      { width: 260, height: 28.5 },
    )
    expect(unknown.nameLines).toBe(1)
    expect(unknown.nameWidth).toBeLessThan(260)
  })

  it('keeps a ring that slid only a little the usual way up, its first button at the top (rq-v29l.6)', () => {
    const { center, buttons } = ringLayout({ x: 90, y: 160 }, 4, bounds)
    expect(center.x).toBeGreaterThan(90)
    expect(buttons[0].x).toBeCloseTo(center.x)
    expect(buttons[0].y).toBeLessThan(center.y)
  })

  it('turns a ring slid off its spot so no button lies on the spot pressed (rq-v29l.6)', () => {
    const wide = { w: 1512, h: 757 }
    const name = { width: 62, height: 25 }
    // A spell in the belt's foot-left corner: Cast and Cast on… go either side of the name, not on the picture.
    const corner = { x: 85, y: 711 }
    const { center, buttons } = ringLayout(corner, 2, wide, name)
    expect(center.y).toBeLessThan(corner.y)
    for (const b of buttons) {
      // Either side of the name, never above or below it.
      expect(Math.abs(b.x - center.x)).toBeGreaterThan(Math.abs(b.y - center.y))
      expect(Math.hypot(b.x - corner.x, b.y - corner.y)).toBeGreaterThan(
        RING_BUTTON / 2,
      )
    }
    expect(buttons[0].x).toBeLessThan(buttons[1].x)
    for (const count of [3, 5, 7])
      for (const at of [
        { x: 600, y: 745 },
        { x: 5, y: 400 },
        { x: 1510, y: 5 },
      ]) {
        const slid = ringLayout(at, count, wide, name)
        for (const b of slid.buttons)
          expect(Math.hypot(b.x - at.x, b.y - at.y)).toBeGreaterThan(
            RING_BUTTON / 2,
          )
      }
  })
})

describe('fanLayout', () => {
  const bounds = { w: 568, h: 320 }
  it('opens on the outer side of the button, away from the ring’s middle', () => {
    const centre = { x: 300, y: 160 }
    expect(fanLayout({ x: 360, y: 160 }, 3, bounds, centre).side).toBe('right')
    expect(fanLayout({ x: 240, y: 160 }, 3, bounds, centre).side).toBe('left')
  })

  it('bends toward the other side when the outer one has no room', () => {
    const centre = { x: 500, y: 160 }
    expect(fanLayout({ x: 540, y: 160 }, 3, bounds, centre).side).toBe('left')
  })

  it('goes to the side with more room for a button above or below the middle', () => {
    expect(
      fanLayout({ x: 100, y: 60 }, 3, bounds, { x: 100, y: 160 }).side,
    ).toBe('right')
    expect(
      fanLayout({ x: 480, y: 60 }, 3, bounds, { x: 480, y: 160 }).side,
    ).toBe('left')
  })

  it('shows as many names as fit and says when there are more', () => {
    const few = fanLayout({ x: 100, y: 160 }, 3, bounds)
    expect(few.visible).toBe(3)
    expect(few.scrolls).toBe(false)
    const many = fanLayout({ x: 100, y: 160 }, 40, bounds)
    expect(many.visible).toBeLessThan(40)
    expect(many.scrolls).toBe(true)
    expect(many.top).toBeGreaterThanOrEqual(0)
    expect(many.top + many.height).toBeLessThanOrEqual(bounds.h)
  })
})

describe('visibleBox', () => {
  const stage = { left: 0, top: 0, width: 800, height: 600 }
  it('is the stage when nothing covers it', () => {
    expect(visibleBox(stage, [])).toEqual(stage)
  })
  it('stops above a bar lying over the foot of the stage', () => {
    const bar = { left: 0, top: 500, width: 800, height: 100 }
    expect(visibleBox(stage, [bar])).toEqual({ ...stage, height: 500 })
  })
  it('starts below a panel lying over the head of the stage', () => {
    const panel = { left: 0, top: 0, width: 800, height: 60 }
    expect(visibleBox(stage, [panel])).toEqual({
      left: 0,
      top: 60,
      width: 800,
      height: 540,
    })
  })
  it('ignores what lies outside the stage', () => {
    const below = { left: 0, top: 600, width: 800, height: 80 }
    expect(visibleBox(stage, [below])).toEqual(stage)
  })
  it('ignores a cover as tall as the stage', () => {
    expect(visibleBox(stage, [stage])).toEqual(stage)
  })
  it('reads a stage whose sides are getters, as a DOMRect keeps them', () => {
    class Rect {
      get left(): number {
        return 10
      }
      get top(): number {
        return 20
      }
      get width(): number {
        return 300
      }
      get height(): number {
        return 200
      }
    }
    expect(visibleBox(new Rect(), [])).toEqual({
      left: 10,
      top: 20,
      width: 300,
      height: 200,
    })
  })
})
