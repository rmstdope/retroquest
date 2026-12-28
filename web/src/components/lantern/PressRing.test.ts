// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { setPictureProbe } from '@/lantern/roomPicture'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import PressRing from './PressRing.vue'
import type { ActionContext } from '@/lantern/actions'
import type { AreaThing } from '@/lantern/areaThings'
import {
  plain,
  ringActions,
  type RingEdges,
  type RingSubject,
} from '@/lantern/pressRing'
import { carriedRing } from '@/lantern/belt'

const ctx: ActionContext = {
  roomItems: [],
  characters: ['tilda'],
  inventory: ['rope', "Elior's Journal"],
  spells: ['light'],
  exits: {},
  wares: [{ name: 'Rope', price: 1, seller: 'tilda' }],
  sayWords: [
    { word: 'Yes', isNew: false },
    { word: 'No', isNew: false },
  ],
}
const tilda: AreaThing = {
  areaId: 'tilda',
  name: 'tilda',
  label: 'Tilda',
  kind: 'character',
}
const bucket: AreaThing = {
  areaId: 'bucket',
  name: 'bucket',
  label: 'Bucket',
  kind: 'item',
}

let wrappers: VueWrapper[] = []
afterEach(() => {
  for (const w of wrappers) w.unmount()
  wrappers = []
  setPictureProbe(null)
})

async function ring(thing: AreaThing = tilda): Promise<VueWrapper> {
  const wrapper = mount(PressRing, {
    attachTo: document.body,
    props: {
      thing,
      actions: ringActions(thing, ctx),
      at: { x: 300, y: 160 },
      bounds: { w: 568, h: 320 },
    },
  })
  wrappers.push(wrapper)
  await nextTick()
  return wrapper
}
const coin = (w: VueWrapper, id: string) => w.get(`[data-ring-action="${id}"]`)
const key = (w: VueWrapper, name: string, target?: Element) =>
  (target
    ? w.get('.lq-press-ring')
    : w.get('.lq-press-ring')
  ).element.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: name,
      bubbles: true,
      cancelable: true,
    }),
  )

describe('PressRing', () => {
  it('shows the name in the middle and a button with a word for each action, as a menu', async () => {
    const w = await ring()
    expect(w.get('.lq-ring-name').text()).toBe('Tilda')
    expect(w.get('.lq-ring-name').classes()).toContain('lq-ring-character')
    expect(w.get('[role="menu"]').attributes('aria-label')).toBe('Tilda')
    expect(
      w
        .findAll('.lq-ring-coin')
        .map((b) => b.text().replace(b.get('i').text(), '')),
    ).toEqual(
      expect.arrayContaining(['Talk to', 'Say', 'Buy', 'Use with', 'Examine']),
    )
    expect(w.findAll('[role="menuitem"]')).toHaveLength(6)
  })

  it('draws Open and Close as pictures, never as a character a font might lack (rq-52xk)', async () => {
    const wrapper = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: bucket,
        actions: [
          plain('open', 'Open', 'open bucket'),
          plain('close', 'Close', 'close bucket'),
          plain('examine', 'Examine', 'examine bucket'),
        ],
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(wrapper)
    await nextTick()
    for (const [id, word] of [
      ['open', 'Open'],
      ['close', 'Close'],
    ]) {
      const button = coin(wrapper, id)
      expect(button.find('svg[aria-hidden="true"]').exists()).toBe(true)
      expect(button.find('i').exists()).toBe(false)
      expect(button.text()).toBe(word)
    }
    expect(coin(wrapper, 'examine').find('svg').exists()).toBe(false)
  })

  it('shows Use with on one line, and still speaks it whole (rq-52xk)', async () => {
    const w = await ring()
    const button = coin(w, 'usewith')
    expect(button.attributes('aria-label')).toBe('Use with…')
    expect(button.find('br').exists()).toBe(false)
    expect(button.element.textContent).toContain('Use with')
    expect(button.element.textContent).not.toContain('…')
    expect(coin(w, 'examine').find('br').exists()).toBe(false)
  })

  it('focuses the first action when it opens', async () => {
    const w = await ring()
    expect(document.activeElement).toBe(coin(w, 'talk').element)
  })

  it('sends the command of an action at once', async () => {
    const w = await ring()
    await coin(w, 'examine').trigger('click')
    expect(w.emitted('pick')).toEqual([['examine tilda']])
  })

  it('lights an action with choices, dims the others and fans the choices out', async () => {
    const w = await ring()
    await coin(w, 'usewith').trigger('click')
    expect(coin(w, 'usewith').classes()).toContain('lq-ring-on')
    expect(coin(w, 'talk').classes()).toContain('lq-ring-dim')
    const pills = w.findAll('.lq-ring-fan [role="menuitem"]')
    expect(pills.map((p) => p.text())).toEqual(['Rope', "Elior's Journal"])
    expect(document.activeElement).toBe(pills[0].element)
    await pills[1].trigger('click')
    expect(w.emitted('pick')).toEqual([["use Elior's Journal with tilda"]])
  })

  it('says where its top is, and the top of an open fan when the fan rises above it (rq-v29l.6)', async () => {
    const many: ActionContext = {
      ...ctx,
      inventory: Array.from({ length: 12 }, (_, i) => `thing ${i}`),
    }
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: tilda,
        actions: ringActions(tilda, many),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    const edges = w.emitted<[RingEdges]>('edges')!.at(-1)![0]
    const ringTop = edges.top
    // The sides take in the words beneath the outermost discs, 84 wide.
    const xs = w
      .findAll('.lq-ring-coin')
      .map((c) => parseFloat((c.element as HTMLElement).style.left))
    expect(edges.left).toBeCloseTo(Math.min(...xs) - 42, 2)
    expect(edges.right).toBeCloseTo(Math.max(...xs) + 42, 2)
    expect(ringTop).toBeGreaterThan(0)
    await coin(w, 'usewith').trigger('click')
    await nextTick()
    const fanTop = parseFloat(
      (w.get('.lq-ring-fan').element as HTMLElement).style.top,
    )
    expect(fanTop).toBeLessThan(ringTop)
    const open = w.emitted<[RingEdges]>('edges')!.at(-1)![0]
    expect(open.top).toBe(fanTop)
    // The sides take in the fan too: its discs (96 wide) stand out past the ring.
    const style = (w.get('.lq-ring-fan').element as HTMLElement).style
    if (style.left)
      expect(open.right).toBeGreaterThanOrEqual(parseFloat(style.left) + 96)
    else
      expect(open.left).toBeLessThanOrEqual(568 - parseFloat(style.right) - 96)
  })

  it('keeps an open fan above the floor, showing fewer choices and scrolling for the rest (rq-vwdz)', async () => {
    const many: ActionContext = {
      ...ctx,
      inventory: Array.from({ length: 12 }, (_, i) => `thing ${i}`),
    }
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: tilda,
        actions: ringActions(tilda, many),
        at: { x: 300, y: 520 },
        bounds: { w: 568, h: 600 },
        floor: 400,
      },
    })
    wrappers.push(w)
    await nextTick()
    await coin(w, 'usewith').trigger('click')
    const fan = w.get('.lq-ring-fan')
    const style = (fan.element as HTMLElement).style
    expect(
      parseFloat(style.top) + parseFloat(style.maxHeight),
    ).toBeLessThanOrEqual(400)
    expect(fan.classes()).toContain('lq-ring-scrolls')
  })

  it('cuts its name short only on a picture too short for the ring to grow round it (rq-v29l.6)', async () => {
    const at = (h: number) => ({
      thing: tilda,
      actions: ringActions(tilda, ctx),
      at: { x: 284, y: h / 2 },
      bounds: { w: 568, h },
    })
    const short = mount(PressRing, { attachTo: document.body, props: at(100) })
    const tall = mount(PressRing, { attachTo: document.body, props: at(320) })
    wrappers.push(short, tall)
    await nextTick()
    const width = (w: VueWrapper): string =>
      (w.get('.lq-ring-name').element as HTMLElement).style.maxWidth
    expect(parseFloat(width(short))).toBeGreaterThanOrEqual(0)
    expect(width(tall)).toBe('')
  })

  it('shows the ware and its price in a Buy… fan', async () => {
    const w = await ring()
    await coin(w, 'buy').trigger('click')
    expect(w.get('.lq-ring-fan [role="menuitem"]').text()).toBe('Rope · 1 coin')
  })

  it('fans Say… out as word pills, with no box to type in, and a pill says its word at once', async () => {
    const w = await ring()
    await coin(w, 'say').trigger('click')
    const pills = w.findAll('.lq-ring-fan [role="menuitem"]')
    expect(pills.map((p) => p.text())).toEqual(['Yes', 'No'])
    expect(w.find('input').exists()).toBe(false)
    expect(document.activeElement).toBe(pills[0].element)
    await pills[1].trigger('click')
    expect(w.emitted('pick')).toEqual([['say no to tilda']])
  })

  it('puts a dot on a new word and on Say…, and none when every word was said', async () => {
    const fresh: ActionContext = {
      ...ctx,
      sayWords: [...ctx.sayWords, { word: 'Stay', isNew: true }],
    }
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: tilda,
        actions: ringActions(tilda, fresh),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(coin(w, 'say').find('.lq-ring-dot').exists()).toBe(true)
    await coin(w, 'say').trigger('click')
    const pills = w.findAll('.lq-ring-fan [role="menuitem"]')
    expect(pills.map((p) => p.find('.lq-ring-dot').exists())).toEqual([
      false,
      false,
      true,
    ])
    expect(pills[2].attributes('aria-label')).toBe('Stay, new')
    const quiet = await ring()
    expect(coin(quiet, 'say').find('.lq-ring-dot').exists()).toBe(false)
  })

  it('steps back from a fan to the ring with Escape, then closes', async () => {
    const w = await ring()
    await coin(w, 'usewith').trigger('click')
    key(w, 'Escape')
    await w.vm.$nextTick()
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
    expect(coin(w, 'usewith').classes()).not.toContain('lq-ring-on')
    expect(w.emitted('close')).toBeUndefined()
    key(w, 'Escape')
    expect(w.emitted('close')).toEqual([[true]])
  })

  it('steps back and closes with Escape when focus has left the ring (rq-r4n1)', async () => {
    const w = await ring()
    await coin(w, 'usewith').trigger('click')
    const escape = async (repeat = false): Promise<void> => {
      ;(document.activeElement as HTMLElement | null)?.blur()
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Escape',
          repeat,
          bubbles: true,
          cancelable: true,
        }),
      )
      await w.vm.$nextTick()
    }
    await escape()
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
    expect(w.emitted('close')).toBeUndefined()
    await escape(true)
    expect(w.emitted('close')).toBeUndefined()
    await escape()
    expect(w.emitted('close')).toEqual([[true]])
  })

  it('leaves an Escape from outside the ring to a window that is up over it (rq-r4n1)', async () => {
    const w = await ring()
    const layer = document.createElement('div')
    layer.className = 'lq-dialog-layer'
    document.body.append(layer)
    ;(document.activeElement as HTMLElement | null)?.blur()
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    layer.remove()
    expect(w.emitted('close')).toBeUndefined()
  })

  it('goes round the ring with the arrow keys and up and down a fan', async () => {
    const w = await ring()
    key(w, 'ArrowRight')
    expect(document.activeElement).toBe(coin(w, 'say').element)
    key(w, 'ArrowLeft')
    key(w, 'ArrowLeft')
    expect(document.activeElement).toBe(coin(w, 'examine').element)
    await coin(w, 'usewith').trigger('click')
    const pills = w.findAll('.lq-ring-fan [role="menuitem"]')
    key(w, 'ArrowDown')
    expect(document.activeElement).toBe(pills[1].element)
    key(w, 'ArrowUp')
    expect(document.activeElement).toBe(pills[0].element)
  })

  it('closes on a press outside, and lets that press do nothing else', async () => {
    const w = await ring()
    const seen: string[] = []
    const probe = document.createElement('button')
    probe.addEventListener('click', () => seen.push('clicked'))
    document.body.append(probe)
    probe.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    probe.click()
    probe.click()
    probe.remove()
    expect(w.emitted('close')).toEqual([[false]])
    expect(seen).toEqual(['clicked'])
  })

  it('leaves a press inside the ring alone', async () => {
    const w = await ring(bucket)
    coin(w, 'take').element.dispatchEvent(
      new Event('pointerdown', { bubbles: true }),
    )
    expect(w.emitted('close')).toBeUndefined()
  })

  it('opens round a carried spell in its purple, and takes a thing in hand without sending', async () => {
    const light: RingSubject = {
      areaId: 'belt:spell:light',
      name: 'light',
      label: 'Light',
      kind: 'spell',
    }
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: light,
        actions: carriedRing(light, ctx, 1),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(w.get('.lq-ring-name').classes()).toContain('lq-ring-spell')
    await coin(w, 'caston').trigger('click')
    expect(w.emitted('hand')).toEqual([['caston']])
    expect(w.emitted('pick')).toBeUndefined()
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
  })
})

describe('PressRing, a refused press (rq-doxb)', () => {
  it('marks the button the game refused in red, and says why beneath the ring', async () => {
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: bucket,
        actions: ringActions(bucket, {
          roomItems: [],
          characters: [],
          inventory: ['rope'],
          spells: [],
          exits: {},
          wares: [],
          sayWords: [],
        }),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
        failed: {
          command: 'take bucket',
          reason: "There is no 'bucket' here to take.",
        },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(coin(w, 'take').classes()).toContain('lq-ring-failed')
    expect(coin(w, 'use').classes()).not.toContain('lq-ring-failed')
    expect(w.get('.lq-ring-note').text()).toBe(
      "There is no 'bucket' here to take.",
    )
  })

  it('focuses the refused button, not the first, when it opens already refused (rq-pj11)', async () => {
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: bucket,
        actions: ringActions(bucket, {
          roomItems: [],
          characters: [],
          inventory: [],
          spells: [],
          exits: {},
          wares: [],
          sayWords: [],
        }),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
        failed: { command: 'use bucket', reason: 'Nothing happens.' },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(coin(w, 'use').classes()).toContain('lq-ring-failed')
    expect(document.activeElement).toBe(coin(w, 'use').element)
  })

  it('marks the parent of a refused fan choice red and keeps the fan open (rq-nx6u)', async () => {
    const w = await ring()
    await coin(w, 'usewith').trigger('click')
    await w.setProps({
      failed: {
        command: 'use rope with tilda',
        reason: 'Tilda has no use for the rope.',
      },
    })
    expect(coin(w, 'usewith').classes()).toContain('lq-ring-failed')
    expect(coin(w, 'talk').classes()).not.toContain('lq-ring-failed')
    expect(
      w.findAll('.lq-ring-fan [role="menuitem"]').map((p) => p.text()),
    ).toEqual(['Rope', "Elior's Journal"])
    expect(w.get('.lq-ring-note').text()).toBe('Tilda has no use for the rope.')
  })

  /** A ring round Tilda whose Talk to the game refused. */
  async function refusedTalk(): Promise<VueWrapper> {
    const w = await ring()
    await w.setProps({
      failed: { command: 'talk to tilda', reason: 'Tilda turns away.' },
    })
    expect(coin(w, 'talk').classes()).toContain('lq-ring-failed')
    return w
  }

  it('clears the red mark and the reason when another disc opens its fan (rq-tz3b)', async () => {
    const w = await refusedTalk()
    await coin(w, 'buy').trigger('click')
    expect(w.findAll('.lq-ring-failed')).toHaveLength(0)
    expect(w.get('.lq-ring-note').text()).toBe('')
    expect(w.find('.lq-ring-fan').exists()).toBe(true)
  })

  it('clears the red mark and the reason when another disc sends its command (rq-tz3b)', async () => {
    const w = await refusedTalk()
    await coin(w, 'examine').trigger('click')
    expect(w.emitted('pick')).toEqual([['examine tilda']])
    expect(w.findAll('.lq-ring-failed')).toHaveLength(0)
    expect(w.get('.lq-ring-note').text()).toBe('')
  })

  it('closes an open fan when another disc sends its command, so its refusal stands alone (rq-re6e)', async () => {
    const w = await ring()
    await coin(w, 'usewith').trigger('click')
    expect(w.find('.lq-ring-fan').exists()).toBe(true)
    await coin(w, 'examine').trigger('click')
    expect(w.emitted('pick')).toEqual([['examine tilda']])
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
    await w.setProps({
      failed: { command: 'examine tilda', reason: 'Not now.' },
    })
    expect(coin(w, 'examine').classes()).toContain('lq-ring-failed')
    expect(w.get('.lq-ring-note').text()).toBe('Not now.')
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
  })

  it('clears the red mark when a dimmed disc is pressed, which says its own reason (rq-tz3b)', async () => {
    const actions = ringActions(bucket, {
      roomItems: [],
      characters: [],
      inventory: [],
      spells: [],
      exits: {},
      wares: [],
      sayWords: [],
    })
    const dimmed = actions.find((a) => a.reason !== undefined)
    expect(dimmed).toBeDefined()
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: bucket,
        actions,
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
        failed: { command: 'take bucket', reason: 'It is stuck fast.' },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(coin(w, 'take').classes()).toContain('lq-ring-failed')
    await coin(w, dimmed!.id).trigger('click')
    expect(w.findAll('.lq-ring-failed')).toHaveLength(0)
    expect(w.get('.lq-ring-note').text()).toBe(dimmed!.reason)
  })
})

describe('PressRing, the empty states (rq-doxb)', () => {
  it('a dimmed action says why when pressed, and sends nothing', async () => {
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: bucket,
        actions: ringActions(bucket, {
          roomItems: [],
          characters: [],
          inventory: [],
          spells: [],
          exits: {},
          wares: [],
          sayWords: [],
        }),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(coin(w, 'usewith').classes()).toContain('lq-ring-empty')
    await coin(w, 'usewith').trigger('click')
    expect(w.get('.lq-ring-note').text()).toBe(
      'You have nothing to use it with yet.',
    )
    expect(w.emitted('pick')).toBeUndefined()
    expect(w.emitted('hand')).toBeUndefined()
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
  })

  it('closes an open fan when a dimmed action is pressed, so the reason stands alone', async () => {
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: tilda,
        actions: ringActions(tilda, {
          roomItems: [],
          characters: [],
          inventory: [],
          spells: [],
          exits: {},
          wares: [],
          sayWords: [{ word: 'Yes', isNew: false }],
        }),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    await coin(w, 'say').trigger('click')
    expect(w.find('.lq-ring-fan').exists()).toBe(true)
    await coin(w, 'usewith').trigger('click')
    expect(w.find('.lq-ring-fan').exists()).toBe(false)
    expect(w.get('.lq-ring-note').text()).toBe(
      'You have nothing to use it with yet.',
    )
  })

  it('says there is nothing more to do with a thing that has only Look', async () => {
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: bucket,
        actions: [plain('examine', 'Examine', 'examine bucket')],
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    expect(w.get('.lq-ring-note').text()).toBe(
      'There is nothing more you can do with this.',
    )
  })
})

describe('PressRing, the rune ring look (rq-o6lp)', () => {
  it('draws each disc as carved stone, with its word beneath its icon', async () => {
    const w = await ring(bucket)
    const discs = w.findAll('.lq-ring-coin')
    expect(discs.length).toBeGreaterThan(0)
    for (const disc of discs) {
      expect(disc.classes()).toContain('lq-ring-stone')
      expect(disc.find('.lq-ring-word').exists()).toBe(true)
    }
    expect(coin(w, 'take').get('.lq-ring-word').text()).toBe('Take')
  })

  it('sets the name on a parchment banner in the colour of its kind', async () => {
    const w = await ring(bucket)
    const name = w.get('.lq-ring-name')
    expect(name.classes()).toContain('lq-ring-banner')
    expect(name.classes()).toContain('lq-ring-item')
  })

  it('gives a character a banner of its kind, and a spell one too', async () => {
    const w = await ring(tilda)
    expect(w.get('.lq-ring-name').classes()).toEqual(
      expect.arrayContaining(['lq-ring-banner', 'lq-ring-character']),
    )
    const spell: RingSubject = {
      areaId: 'belt:spell:light',
      name: 'light',
      label: 'Light',
      kind: 'spell',
    }
    const s = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: spell,
        actions: carriedRing(spell, ctx, 1),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(s)
    await nextTick()
    expect(s.get('.lq-ring-name').classes()).toEqual(
      expect.arrayContaining(['lq-ring-banner', 'lq-ring-spell']),
    )
  })

  it('puts Use with on one line beneath its disc', async () => {
    const w = await ring(bucket)
    const word = coin(w, 'usewith').get('.lq-ring-word')
    expect(word.find('br').exists()).toBe(false)
    expect(word.text()).toBe('Use with')
  })

  it('shows Cast on on its disc without the dots, but keeps them for the name a reader hears', async () => {
    const light: RingSubject = {
      areaId: 'belt:spell:light',
      name: 'light',
      label: 'Light',
      kind: 'spell',
    }
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: light,
        actions: carriedRing(light, ctx, 1),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    const button = coin(w, 'caston')
    expect(button.get('.lq-ring-word').text()).toBe('Cast on')
    expect(button.attributes('aria-label')).toBe('Cast on…')
  })

  it('fans the choices out as small discs with their name beneath each', async () => {
    const w = await ring(tilda)
    await coin(w, 'usewith').trigger('click')
    const choices = w.findAll('.lq-ring-fan [role="menuitem"]')
    expect(choices.map((c) => c.get('.lq-ring-choice-name').text())).toEqual([
      'Rope',
      "Elior's Journal",
    ])
    for (const choice of choices) {
      expect(choice.find('.lq-ring-choice-disc').exists()).toBe(true)
    }
  })

  it('a fan that scrolls fades at its foot until it is scrolled to its end (rq-a69v)', async () => {
    const inventory = Array.from({ length: 11 }, (_, i) => `thing ${i}`)
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: tilda,
        actions: ringActions(tilda, { ...ctx, inventory }),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    await coin(w, 'usewith').trigger('click')
    const fanEl = w.get('.lq-ring-fan')
    expect(fanEl.classes()).toContain('lq-ring-more')
    let scrolled = 0
    const shown = 4 * 66
    const whole = 11 * 66 - 4
    Object.defineProperty(fanEl.element, 'scrollTop', {
      get: () => scrolled,
      configurable: true,
    })
    Object.defineProperty(fanEl.element, 'clientHeight', { get: () => shown })
    Object.defineProperty(fanEl.element, 'scrollHeight', { get: () => whole })
    scrolled = 2 * 66
    await fanEl.trigger('scroll')
    expect(fanEl.classes()).toContain('lq-ring-more')
    // A fractional scroll at the foot is its end.
    scrolled = whole - shown - 0.5
    await fanEl.trigger('scroll')
    expect(fanEl.classes()).not.toContain('lq-ring-more')
    scrolled = 66
    await fanEl.trigger('scroll')
    expect(fanEl.classes()).toContain('lq-ring-more')
    // Scrolled to its end, then opened again: the new fan fades at its foot.
    scrolled = whole - shown
    await fanEl.trigger('scroll')
    expect(fanEl.classes()).not.toContain('lq-ring-more')
    await coin(w, 'say').trigger('click')
    await coin(w, 'usewith').trigger('click')
    expect(w.get('.lq-ring-fan').classes()).toContain('lq-ring-more')
  })

  it('a fan with room for every choice has no fade (rq-a69v)', async () => {
    const w = await ring(tilda)
    await coin(w, 'usewith').trigger('click')
    expect(w.get('.lq-ring-fan').classes()).not.toContain('lq-ring-more')
  })

  it('keeps every disc of a long fan on one arc round the button, the discs in sight bowing round it as it scrolls (rq-my2s)', async () => {
    const inventory = Array.from({ length: 11 }, (_, i) => `thing ${i}`)
    const w = mount(PressRing, {
      attachTo: document.body,
      props: {
        thing: tilda,
        actions: ringActions(tilda, { ...ctx, inventory }),
        at: { x: 300, y: 160 },
        bounds: { w: 568, h: 320 },
      },
    })
    wrappers.push(w)
    await nextTick()
    await coin(w, 'usewith').trigger('click')
    const fanEl = w.get('.lq-ring-fan')
    expect(fanEl.classes()).toContain('lq-ring-scrolls')
    const visible = Math.round(
      parseFloat((fanEl.element as HTMLElement).style.maxHeight) / 66,
    )
    const side = fanEl.classes().includes('lq-ring-fan-right')
      ? 'marginLeft'
      : 'marginRight'
    const bows = (): number[] =>
      w
        .findAll('.lq-ring-fan [role="menuitem"]')
        .map((c) => parseFloat((c.element as HTMLElement).style[side]))
    /** The discs in sight from `first` on bow evenly round the window's middle. */
    const bowsRoundWindow = (first: number): void => {
      const all = bows()
      expect(all).toHaveLength(11)
      const inSight = all.slice(first, first + visible)
      expect(inSight).toEqual([...inSight].reverse())
      // Every disc, in sight or not, on the same arc: one even step between neighbours.
      for (let i = 1; i < all.length; i++) {
        expect(Math.abs(all[i]! - all[i - 1]!)).toBeLessThanOrEqual(4)
      }
      expect(Math.max(...inSight)).toBeLessThanOrEqual(visible * 2)
    }
    bowsRoundWindow(0)
    let scrolled = 0
    Object.defineProperty(fanEl.element, 'scrollTop', {
      get: () => scrolled,
      configurable: true,
    })
    scrolled = 3 * 66
    await fanEl.trigger('scroll')
    bowsRoundWindow(3)
    // Another action's fan opens at its own top, bowing round it again.
    await coin(w, 'say').trigger('click')
    await coin(w, 'usewith').trigger('click')
    expect((w.get('.lq-ring-fan').element as HTMLElement).scrollTop).toBe(0)
    bowsRoundWindow(0)
  })

  it('shows the picture of the item or spell each choice is, and its letter while none is made', async () => {
    setPictureProbe(() => Promise.resolve(true))
    const w = await ring(tilda)
    await coin(w, 'usewith').trigger('click')
    await flushPromises()
    const rope = w.get('.lq-ring-fan [role="menuitem"]')
    expect(rope.get('img').attributes('src')).toMatch(/item-rope\.png$/)
    expect(
      rope.get('.lq-ring-choice-disc').attributes('data-letter'),
    ).toBeUndefined()
  })

  it('shows the letter of a choice whose picture is not made, and no picture', async () => {
    setPictureProbe(() => Promise.resolve(false))
    const u = await ring(tilda)
    await coin(u, 'usewith').trigger('click')
    await flushPromises()
    expect(u.find('.lq-ring-fan img').exists()).toBe(false)
    expect(
      u.get('.lq-ring-fan .lq-ring-choice-disc').attributes('data-letter'),
    ).toBe('R')
  })
})

describe('PressRing on the narrowest phones (rq-lrmj)', () => {
  for (const width of [280, 320]) {
    it(`opens Cast's fan to the left near the right edge, ${width} pixels wide`, async () => {
      const w = mount(PressRing, {
        attachTo: document.body,
        props: {
          thing: bucket,
          actions: ringActions(bucket, ctx),
          at: { x: width - 60, y: 500 },
          bounds: { w: width, h: 560 },
        },
      })
      wrappers.push(w)
      await nextTick()
      const left = (el: Element): number =>
        parseFloat((el as HTMLElement).style.left)
      // The Cast disc lies right of the ring's middle: its outer side is the right edge.
      const lefts = w.findAll('.lq-ring-coin').map((c) => left(c.element))
      const middle = lefts.reduce((sum, x) => sum + x, 0) / lefts.length
      const cast = left(coin(w, 'caston').element)
      expect(cast).toBeGreaterThan(middle)
      await coin(w, 'caston').trigger('click')
      const fan = w.get('.lq-ring-fan')
      expect(fan.findAll('[role="menuitem"]').length).toBeGreaterThan(0)
      expect(fan.classes()).toContain('lq-ring-fan-left')
      // Its near edge lies left of the disc, so the names open toward the middle.
      const fanRight =
        width - parseFloat((fan.element as HTMLElement).style.right)
      expect(fanRight).toBeLessThan(cast)
    })
  }
})

describe('the line beneath the ring (rq-te96)', () => {
  it('stands 12px above the foot of the layer', async () => {
    const w = await ring()
    expect(w.get<HTMLElement>('.lq-ring-note').element.style.bottom).toBe(
      '12px',
    )
  })
})
