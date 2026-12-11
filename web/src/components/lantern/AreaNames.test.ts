// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import AreaNames from './AreaNames.vue'
import type { AreaThing } from '@/lantern/areaThings'

const things: AreaThing[] = [
  { areaId: 'villager', name: 'villager', label: 'Tilda', kind: 'character' },
  { areaId: 'bucket', name: 'bucket', label: 'Bucket', kind: 'item' },
  {
    areaId: 'scenery-x-fountain',
    name: 'scenery-x-fountain',
    label: 'Fountain',
    kind: 'scenery',
  },
  {
    areaId: 'exit-north',
    name: 'north',
    label: '↑ Mira’s Hut',
    kind: 'exit',
    direction: 'north',
  },
  { areaId: 'unplaced', name: 'unplaced', label: 'Nowhere', kind: 'item' },
]
/** Boxes on a 1920×1080 picture shown on a 960×540 stage (half size). */
const boxes = {
  villager: { x: 0.1, y: 0.4, width: 0.1, height: 0.2 },
  bucket: { x: 0.8, y: 0.7, width: 0.1, height: 0.1 },
  'scenery-x-fountain': { x: 0.4, y: 0.4, width: 0.2, height: 0.2 },
  'exit-north': { x: 0.45, y: 0.05, width: 0.1, height: 0.1 },
}

let wrappers: VueWrapper[] = []

/** Declare `el` to lie over the picture, as the layout's own elements do. */
function mark(el: HTMLElement, kind: string): void {
  el.setAttribute('data-lq-obstacle', kind)
}

/** Mount over a 960×540 stage (in the `.lq-main` already on the page, if there is one). */
function mountNames(
  props: Partial<InstanceType<typeof AreaNames>['$props']> = {},
): VueWrapper {
  const stage = document.createElement('div')
  stage.className = 'lq-stage'
  ;(document.querySelector('.lq-main') ?? document.body).append(stage)
  const wrapper = mount(AreaNames, {
    attachTo: stage,
    props: {
      things,
      boxes,
      pictureSize: { width: 1920, height: 1080 },
      showing: false,
      pointer: null,
      ...props,
    },
  })
  wrappers.push(wrapper)
  return wrapper
}

/**
 * The words column as the layout draws it: the wrap, its scrolling story, and
 * in it one narrator's card or, with `line`, one row of the one column's
 * spoken lines (`.lq-cl > .lq-col > .lq-line`, the bubble at `card`), each at
 * its own rectangle (top, bottom) across the stage; `head` is the speaker's
 * name row (`.lq-line-name`) above the bubble.
 */
function cardsOver(
  wrap: [number, number],
  story: [number, number],
  card: [number, number],
  line = false,
  head?: [number, number],
): void {
  const at = (
    el: HTMLElement,
    [top, bottom]: [number, number],
    right = 960,
  ): void => {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top,
      width: right,
      height: bottom - top,
      right,
      bottom,
      x: 0,
      y: top,
      toJSON: () => ({}),
    })
  }
  const wrapEl = document.createElement('div')
  wrapEl.className = 'lq-story-wrap lq-cards'
  const storyEl = document.createElement('section')
  storyEl.className = 'lq-story'
  storyEl.setAttribute('data-lq-clip', '')
  const cardEl = document.createElement(line ? 'div' : 'article')
  cardEl.className = line ? 'lq-line' : 'lq-turn lq-card'
  if (!line) mark(cardEl, 'card')
  if (line) {
    const row = document.createElement('div')
    row.className = 'lq-cl lq-cl-left'
    mark(row, 'card')
    const col = document.createElement('div')
    col.className = 'lq-col'
    if (head) {
      const name = document.createElement('b')
      name.className = 'lq-line-name'
      col.append(name)
      at(name, head, 120)
    }
    col.append(cardEl)
    row.append(col)
    // The row holds the name row (if any) and the bubble; the name is only as wide as its words.
    at(row, [head ? head[0] : card[0], card[1]])
    storyEl.append(row)
  } else storyEl.append(cardEl)
  wrapEl.append(storyEl)
  document.querySelector('.lq-stage')!.append(wrapEl)
  at(wrapEl, wrap)
  at(storyEl, story)
  at(cardEl, card)
}

/** The place of a thing's dot (the layer's pixels), or null when it has none. */
function markAt(w: VueWrapper, id: string): { x: number; y: number } | null {
  const el = w.find(`[data-area-mark="${id}"]`)
  if (!el.exists()) return null
  const style = el.attributes('style') ?? ''
  return {
    x: parseFloat(/left: ([\d.-]+)px/.exec(style)![1]),
    y: parseFloat(/top: ([\d.-]+)px/.exec(style)![1]),
  }
}

/** Whether `y` is at the top or the foot of a 540px picture, where words that fill it end. */
function onAnEdge(y: number): boolean {
  return y <= 20 || y >= 520
}

/** Let the words' measuring and fading settle. */
async function settle(w: VueWrapper, relayout: string): Promise<void> {
  await w.setProps({ relayout })
  await vi.advanceTimersByTimeAsync(400)
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(960)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(540)
})
afterEach(() => {
  for (const wrapper of wrappers) wrapper.unmount()
  wrappers = []
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('AreaNames', () => {
  it('shows nothing until asked, and is hidden from assistive technology', () => {
    const w = mountNames()
    expect(w.find('[data-area-mark]').exists()).toBe(false)
    expect(w.find('[data-area-name]').exists()).toBe(false)
    expect(w.attributes('aria-hidden')).toBe('true')
  })

  it('shows a mark and a name for each placed thing, coloured by kind', async () => {
    const w = mountNames({ showing: true })
    await nextTick()
    expect(w.findAll('[data-area-mark]')).toHaveLength(4)
    expect(w.get('[data-area-name="villager"]').classes()).toContain(
      'lq-area-character',
    )
    expect(w.get('[data-area-name="bucket"]').classes()).toContain(
      'lq-area-item',
    )
    expect(w.get('[data-area-name="exit-north"]').classes()).toContain(
      'lq-area-exit',
    )
    expect(w.get('[data-area-name="scenery-x-fountain"]').text()).toBe(
      'Fountain',
    )
    expect(w.find('[data-area-name="unplaced"]').exists()).toBe(false)
  })

  describe('while a picture is dragged over it', () => {
    it('shows a faint mark on each thing and person, no name and no way out', async () => {
      const w = mountNames({ dragging: true })
      await nextTick()
      const marks = w
        .findAll('[data-drag-mark]')
        .map((m) => m.attributes('data-drag-mark'))
      expect(marks.sort()).toEqual(['bucket', 'scenery-x-fountain', 'villager'])
      expect(w.find('[data-drag-name]').exists()).toBe(false)
      expect(w.find('[data-area-mark]').exists()).toBe(false)
      expect(w.find('.lq-area-dropover').exists()).toBe(false)
    })

    it('glows the one under the pointer and shows its name, and only that', async () => {
      const w = mountNames({ dragging: true, dragOver: 'villager' })
      await nextTick()
      expect(w.get('[data-drag-mark="villager"]').classes()).toContain(
        'lq-area-dropover',
      )
      expect(w.get('[data-drag-mark="bucket"]').classes()).not.toContain(
        'lq-area-dropover',
      )
      expect(w.findAll('[data-drag-name]')).toHaveLength(1)
      expect(w.get('[data-drag-name="villager"]').text()).toBe('Tilda')
    })

    it('takes no press or pointer of its own, and shows nothing when no drag is on', async () => {
      const w = mountNames({ dragging: true, dragOver: 'villager' })
      await nextTick()
      expect(
        w
          .findAll('[data-drag-mark], [data-drag-name]')
          .every((el) => el.classes().includes('lq-area-drag')),
      ).toBe(true)
      await w.setProps({ dragging: false, dragOver: null })
      expect(w.find('[data-drag-mark]').exists()).toBe(false)
    })
  })

  it('puts the mark at the middle of the thing', async () => {
    const w = mountNames({ showing: true })
    await nextTick()
    const style = w.get('[data-area-mark="bucket"]').attributes('style')
    expect(style).toContain('left: 816px')
    expect(style).toContain('top: 405px')
  })

  describe('with a mark point chosen in the studio', () => {
    const marked = {
      ...boxes,
      bucket: { ...boxes.bucket, mark: { x: 0.85, y: 0.72 } },
    }

    it('puts the mark on the point, the rest at their middles', async () => {
      const w = mountNames({ showing: true, boxes: marked })
      await nextTick()
      const style = w.get('[data-area-mark="bucket"]').attributes('style')
      expect(style).toContain('left: 816px')
      expect(style).toContain('top: 388.8px')
      expect(
        w.get('[data-area-mark="villager"]').attributes('style'),
      ).toContain('left: 144px')
    })

    it('starts a moved name’s line at the moved mark', async () => {
      const w = mountNames({
        showing: true,
        things: [
          { areaId: 'a', name: 'a', label: 'Notice Board', kind: 'scenery' },
          { areaId: 'b', name: 'b', label: 'Old Notice', kind: 'item' },
          { areaId: 'c', name: 'c', label: 'Third Notice', kind: 'item' },
        ],
        boxes: {
          c: {
            x: 0.4,
            y: 0.4,
            width: 0.2,
            height: 0.2,
            mark: { x: 0.5, y: 0.5 },
          },
          a: {
            x: 0.4,
            y: 0.4,
            width: 0.2,
            height: 0.2,
            mark: { x: 0.5, y: 0.5 },
          },
          b: {
            x: 0.4,
            y: 0.4,
            width: 0.2,
            height: 0.2,
            mark: { x: 0.5, y: 0.5 },
          },
        },
      })
      await nextTick()
      // The three marks share a point, so they now stand a mark's width apart
      // (480, 504, 528); a line starts at the mark whose name had to move.
      const marksX = ['a', 'b', 'c'].map((id) =>
        parseFloat(
          /left: ([\d.]+)px/.exec(
            w.get(`[data-area-mark="${id}"]`).attributes('style') ?? '',
          )![1],
        ),
      )
      expect([...marksX].sort((p, q) => p - q)).toEqual([480, 504, 528])
      const starts = w
        .findAll('line')
        .map((line) => Number(line.attributes('x1')))
      expect(starts.length).toBeGreaterThan(0)
      for (const x of starts) expect(marksX).toContain(x)
      expect(Number(w.get('line').attributes('y1'))).toBeCloseTo(270, 3)
    })
  })

  it('names the one thing under the pointer, and nothing over nothing', async () => {
    const w = mountNames({ pointer: { x: 140, y: 250 } })
    await nextTick()
    expect(w.get('[data-area-pointer]').text()).toBe('Tilda')
    await w.setProps({ pointer: { x: 700, y: 100 } })
    expect(w.find('[data-area-pointer]').exists()).toBe(false)
  })

  it('puts the pointer name under the pointer, and above it near the foot', async () => {
    const w = mountNames({ pointer: { x: 140, y: 250 } })
    await nextTick()
    const top = (): number =>
      parseFloat(
        /top: ([\d.]+)px/.exec(
          w.get('[data-area-pointer]').attributes('style') ?? '',
        )![1],
      )
    expect(top()).toBeGreaterThan(250)
    await w.setProps({
      pointer: { x: 480, y: 520 },
      boxes: {
        ...boxes,
        bucket: { x: 0.4, y: 0.9, width: 0.2, height: 0.1 },
      },
    })
    await nextTick()
    expect(top()).toBeLessThan(520)
  })

  describe('with an action bar over the foot', () => {
    const atTheFoot = {
      ...boxes,
      bucket: { x: 0.4, y: 0.8, width: 0.2, height: 0.2 },
    }
    /** The pixels of a style's `left` or `top`. */
    const px = (style: string | undefined, side: string): number =>
      parseFloat(new RegExp(`${side}: ([\\d.]+)px`).exec(style ?? '')![1])

    it('hangs the pointer name above the pointer just over the bar, clear of it', async () => {
      const w = mountNames({
        footCover: 73,
        boxes: atTheFoot,
        pointer: { x: 480, y: 452 },
      })
      await nextTick()
      const top = px(w.get('[data-area-pointer]').attributes('style'), 'top')
      expect(top).toBeLessThan(452)
      expect(top + 25).toBeLessThanOrEqual(540 - 73)
    })

    it('puts the mark of a thing partly behind the bar on the part in view', async () => {
      const w = mountNames({ showing: true, footCover: 73, boxes: atTheFoot })
      await nextTick()
      const y = px(
        w.get('[data-area-mark="bucket"]').attributes('style'),
        'top',
      )
      expect(y).toBeLessThan(540 - 73)
    })

    it('shows the mark and name of a thing wholly behind the bar above it, pressable as the thing (rq-v29l.2)', async () => {
      const w = mountNames({
        showing: true,
        footCover: 73,
        boxes: {
          ...boxes,
          bucket: { x: 0.4, y: 0.9, width: 0.2, height: 0.1 },
        },
      })
      await nextTick()
      const mark = w.get('[data-area-mark="bucket"]')
      const name = w.get('[data-area-name="bucket"]')
      expect(px(mark.attributes('style'), 'top')).toBeLessThan(540 - 73)
      expect(px(name.attributes('style'), 'top') + 25).toBeLessThanOrEqual(
        540 - 73,
      )
      await mark.trigger('click')
      await name.trigger('click')
      const pressed = w.emitted('press') ?? []
      expect(pressed.map((args) => args[0])).toEqual([things[1], things[1]])
    })

    it('shows the mark and name of a way out wholly behind the bar above it, pressable as the way (rq-v29l.1)', async () => {
      const w = mountNames({
        showing: true,
        footCover: 73,
        things: [
          ...things,
          {
            areaId: 'exit-south',
            name: 'south',
            label: '↓ Vegetable Field',
            kind: 'exit',
            direction: 'south',
          },
        ],
        boxes: {
          ...boxes,
          'exit-south': { x: 0.27, y: 0.88, width: 0.46, height: 0.12 },
        },
      })
      await nextTick()
      const mark = w.get('[data-area-mark="exit-south"]')
      const name = w.get('[data-area-name="exit-south"]')
      expect(mark.attributes('data-way')).toBe('south')
      expect(name.attributes('data-way')).toBe('south')
      expect(px(mark.attributes('style'), 'top')).toBeLessThan(540 - 73)
    })
  })

  it('keeps a name clear of the edge the drift pulls past the picture', async () => {
    const w = mountNames({
      pointer: { x: 3, y: 270 },
      boxes: { ...boxes, villager: { x: 0, y: 0.4, width: 0.1, height: 0.2 } },
    })
    await nextTick()
    const style = w.get('[data-area-pointer]').attributes('style') ?? ''
    expect(parseFloat(/left: ([\d.]+)px/.exec(style)![1])).toBeGreaterThan(18)
  })

  it('says which thing a screen point rests on, for a press on a dot under a card (rq-njoa)', async () => {
    const spotAtPoint = (
      w: VueWrapper,
      x: number,
      y: number,
    ): { areaId: string } | null =>
      (
        w.vm as unknown as {
          spotAt(x: number, y: number): { areaId: string } | null
        }
      ).spotAt(x, y)
    const w = mountNames({ showing: true })
    await nextTick()
    expect(spotAtPoint(w, 820, 400)?.areaId).toBe('bucket')
    expect(spotAtPoint(w, 816, 435)).toBeNull()
    await w.setProps({ showing: false })
    expect(spotAtPoint(w, 816, 405)).toBeNull()
  })

  describe('the pointed thing’s own name while every name is up (rq-4dif)', () => {
    /** The pixels of a style's `left` or `top`. */
    const px = (style: string | undefined, side: string): number =>
      parseFloat(new RegExp(`${side}: ([\\d.-]+)px`).exec(style ?? '')![1])

    it('hangs it by the pointer and keeps its mark, never shown twice', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      const name = w.get('[data-area-pointer]')
      expect(name.text()).toBe('Tilda')
      expect(px(name.attributes('style'), 'top')).toBeGreaterThan(250)
      expect(name.classes()).toContain('lq-area-character')
      expect(w.find('[data-area-name="villager"]').exists()).toBe(false)
      expect(w.find('[data-area-mark="villager"]').exists()).toBe(true)
      expect(
        w.findAll('.lq-area-name').filter((e) => e.text() === 'Tilda'),
      ).toHaveLength(1)
    })

    it('moves no other mark or name when the pointer takes a name', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      const styles = (): Record<string, string | undefined> =>
        Object.fromEntries(
          w
            .findAll('[data-area-mark], [data-area-name]')
            .filter((e) => !/villager/.test(e.html()))
            .map((e) => [
              e.attributes('data-area-mark') ??
                `name-${e.attributes('data-area-name')}`,
              e.attributes('style'),
            ]),
        )
      const before = styles()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      expect(styles()).toEqual(before)
      expect(w.find('.lq-area-faded').exists()).toBe(false)
    })

    it('keeps the name by the pointer, the same element, when the names fade', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      const el = w.get('[data-area-pointer]').element
      await w.setProps({ showing: false })
      expect(w.get('[data-area-pointer]').element).toBe(el)
      expect(w.find('[data-area-name]').exists()).toBe(false)
      expect(w.find('[data-area-mark]').exists()).toBe(false)
    })

    it('glides the name from its mark to the pointer, then follows it directly, and glides it home on leaving', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      expect(w.get('[data-area-pointer]').classes()).toContain(
        'lq-area-handover',
      )
      await vi.advanceTimersByTimeAsync(260)
      const name = w.get('[data-area-pointer]')
      expect(name.classes()).not.toContain('lq-area-handover')
      // Following the pointer: no glide on its place at all.
      expect(name.classes()).not.toContain('lq-area-glide')
      await w.setProps({ pointer: { x: 700, y: 100 } })
      const home = w.get('[data-area-name="villager"]')
      expect(home.classes()).toContain('lq-area-handover')
      expect(px(home.attributes('style'), 'top')).toBe(235)
      await vi.advanceTimersByTimeAsync(260)
      expect(w.get('[data-area-name="villager"]').classes()).not.toContain(
        'lq-area-handover',
      )
    })

    it('puts the name at the pointer at once when the names were not up', async () => {
      const w = mountNames({ showing: false })
      await nextTick()
      await w.setProps({ showing: true, pointer: { x: 140, y: 250 } })
      expect(w.get('[data-area-pointer]').classes()).not.toContain(
        'lq-area-handover',
      )
    })

    it('glides the old name home and the new one over, moving from place to place', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      await vi.advanceTimersByTimeAsync(260)
      await w.setProps({ pointer: { x: 480, y: 270 } })
      expect(w.get('[data-area-pointer]').text()).toBe('Fountain')
      expect(w.get('[data-area-pointer]').classes()).toContain(
        'lq-area-handover',
      )
      expect(w.get('[data-area-name="villager"]').classes()).toContain(
        'lq-area-handover',
      )
    })

    it('leaves the name where it is, with no glide, when the pointer leaves while the names are faded', async () => {
      const w = mountNames({ showing: false, pointer: { x: 140, y: 250 } })
      await nextTick()
      await w.setProps({ pointer: { x: 700, y: 100 } })
      expect(w.find('[data-area-pointer]').exists()).toBe(false)
      expect(w.find('.lq-area-handover').exists()).toBe(false)
    })

    it('takes the line from a mark to its name away while the name is at the pointer', async () => {
      const w = mountNames({
        showing: true,
        things: [
          { areaId: 'a', name: 'a', label: 'Notice Board', kind: 'scenery' },
          { areaId: 'b', name: 'b', label: 'Old Notice', kind: 'item' },
          { areaId: 'c', name: 'c', label: 'Third Notice', kind: 'item' },
        ],
        boxes: {
          a: { x: 0.45, y: 0.45, width: 0.1, height: 0.1 },
          b: { x: 0.45, y: 0.45, width: 0.1, height: 0.1 },
          c: { x: 0.45, y: 0.45, width: 0.1, height: 0.1 },
        },
      })
      await nextTick()
      const lined = w
        .findAll('line')
        .map((line) => Number(line.attributes('x1')))
      expect(lined.length).toBeGreaterThan(0)
      const id = ['a', 'b', 'c'].find(
        (each) => markAt(w, each)!.x === lined[0],
      )!
      const dot = markAt(w, id)!
      // On the line's own mark: that thing's name goes to the pointer, and its line with it.
      await w.setProps({ pointer: { x: dot.x, y: dot.y } })
      const starts = w
        .findAll('line')
        .map((line) => Number(line.attributes('x1')))
      expect(starts).not.toContain(dot.x)
    })

    it('lets the pointer through every other name while one hangs by it, so a press goes to the thing it names', async () => {
      // Another thing's label can lie over the pointed thing's box: it must not take the press meant for what the pointer names.
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      for (const id of ['bucket', 'scenery-x-fountain', 'exit-north'])
        expect(w.get(`[data-area-name="${id}"]`).classes()).toContain(
          'lq-area-through',
        )
      await w.setProps({ pointer: { x: 700, y: 100 } })
      expect(w.find('.lq-area-through').exists()).toBe(false)
    })

    it('stops a glide in flight when the room changes', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      expect(w.find('.lq-area-handover').exists()).toBe(true)
      await w.setProps({
        things: things.filter((t) => t.areaId !== 'bucket'),
        pointer: null,
      })
      expect(w.find('.lq-area-handover').exists()).toBe(false)
    })

    it('takes no press on the name by the pointer', async () => {
      const w = mountNames({ showing: true })
      await nextTick()
      await w.setProps({ pointer: { x: 140, y: 250 } })
      const name = w.get('[data-area-pointer]')
      expect(name.classes()).not.toContain('lq-area-live')
      await name.trigger('click')
      expect(w.emitted('press')).toBeUndefined()
    })

    it('names a figureless thing by the pointer only on its dot, so its name stays to be pressed', async () => {
      const voice: AreaThing = {
        areaId: 'dream-voice',
        name: 'voice',
        label: 'Voice',
        kind: 'character',
      }
      const w = mountNames({
        showing: true,
        things: [voice],
        boxes: { 'dream-voice': { x: 0, y: 0, width: 1, height: 1 } },
      })
      await nextTick()
      const dot = markAt(w, 'dream-voice')!
      // Anywhere on its box, which is the whole picture: no name moves.
      await w.setProps({ pointer: { x: 60, y: 60 } })
      expect(w.find('[data-area-pointer]').exists()).toBe(false)
      expect(w.get('[data-area-name="dream-voice"]').text()).toBe('Voice')
      // On its dot: its name goes to the pointer.
      await w.setProps({ pointer: { x: dot.x, y: dot.y } })
      expect(w.get('[data-area-pointer]').text()).toBe('Voice')
      // Resting on bare picture, as today, the pointer names it.
      await w.setProps({ pointer: { x: 60, y: 60 }, showing: false })
      expect(w.get('[data-area-pointer]').text()).toBe('Voice')
    })
  })

  it('moves a crowded name apart with a line back to its mark', async () => {
    const w = mountNames({
      showing: true,
      things: [
        { areaId: 'a', name: 'a', label: 'Notice Board', kind: 'scenery' },
        { areaId: 'b', name: 'b', label: 'Old Notice', kind: 'item' },
        { areaId: 'c', name: 'c', label: 'Third Notice', kind: 'item' },
      ],
      boxes: {
        c: { x: 0.503, y: 0.503, width: 0.02, height: 0.02 },
        a: { x: 0.5, y: 0.5, width: 0.02, height: 0.02 },
        b: { x: 0.505, y: 0.505, width: 0.02, height: 0.02 },
      },
    })
    await nextTick()
    expect(w.find('line').exists()).toBe(true)
  })

  it('never takes a click or focus', () => {
    const w = mountNames({ showing: true })
    expect(w.find('button, a, [tabindex]').exists()).toBe(false)
  })

  describe('under the words', () => {
    it('judges a thing by its mark, not the middle of its rectangle', async () => {
      const w = mountNames({
        showing: true,
        boxes: {
          ...boxes,
          // Middle under the words, point clear of them: shown.
          villager: {
            x: 0.1,
            y: 0.4,
            width: 0.4,
            height: 0.2,
            mark: { x: 0.45, y: 0.5 },
          },
          // Middle clear of the words, point under them: waits.
          bucket: {
            x: 0.1,
            y: 0.7,
            width: 0.5,
            height: 0.1,
            mark: { x: 0.15, y: 0.75 },
          },
        },
      })
      wordsOver('lq-story-wrap')
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(markAt(w, 'villager')).toEqual({ x: 432, y: 270 })
      // The bucket's point is under the words, which fill the height: its dot stands on their edge at its own x.
      expect(markAt(w, 'bucket')?.x).toBe(144)
      expect(markAt(w, 'bucket')!.y).toBeGreaterThan(520)
    })

    /**
     * Words covering the left third of the stage (the picture's own pixels), as
     * the rectangle the browser would report; for the narrator's cards
     * (`lq-story-wrap`) the wrap, its story and one card all fill it.
     */
    function wordsOver(selector: string): HTMLElement {
      const words = document.createElement('div')
      words.className = selector
      if (selector !== 'lq-story-wrap') mark(words, 'words')
      document.querySelector('.lq-stage')!.append(words)
      const filled: HTMLElement[] = [words]
      if (selector === 'lq-story-wrap') {
        const story = document.createElement('section')
        story.className = 'lq-story'
        story.setAttribute('data-lq-clip', '')
        const card = document.createElement('article')
        card.className = 'lq-turn lq-card'
        mark(card, 'card')
        story.append(card)
        words.append(story)
        filled.push(story, card)
      }
      for (const el of filled)
        vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
          left: 0,
          top: 0,
          width: 320,
          height: 540,
          right: 320,
          bottom: 540,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        })
      return words
    }

    it.each(['lq-story-wrap', 'lq-arrival-card', 'lq-ln'])(
      'keeps a dot for a thing under %s, on the words’ edge at its own x, until they go',
      async (selector) => {
        const w = mountNames({ showing: true })
        const words = wordsOver(selector)
        await w.setProps({ relayout: 'words' })
        await vi.advanceTimersByTimeAsync(400)
        await nextTick()
        expect(markAt(w, 'villager')?.x).toBe(144)
        expect(onAnEdge(markAt(w, 'villager')!.y)).toBe(true)
        expect(markAt(w, 'bucket')).toEqual({ x: 816, y: 405 })
        words.remove()
        await settle(w, 'gone')
        expect(markAt(w, 'villager')).toEqual({ x: 144, y: 270 })
      },
    )

    it('shows a thing on the picture below the last card, where the wrap runs on to the Hide line (rq-a6o6)', async () => {
      const w = mountNames({ showing: true })
      // The wrap runs to 320; the one card ends at 240. The villager's mark (144, 270) is on visible picture.
      cardsOver([0, 320], [0, 320], [20, 240])
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(w.find('[data-area-mark="villager"]').exists()).toBe(true)
      // The way north's mark (480, 54) is under the card: it steps just above it.
      const north = markAt(w, 'exit-north')!
      expect(north.x).toBe(480)
      expect(north.y).toBeLessThan(20)
    })

    it('steps the dot of a thing under a spoken line of the one column out from under it (rq-a6o6, rq-qz71)', async () => {
      const w = mountNames({ showing: true })
      // A spoken line's bubble (20..240) in a column running to 320; the villager's mark (144, 270) is below it.
      cardsOver([0, 320], [0, 320], [20, 240], true)
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(markAt(w, 'exit-north')?.y).toBeLessThan(20)
      expect(markAt(w, 'villager')).toEqual({ x: 144, y: 270 })
    })

    it('counts the whole row of a spoken line, speaker name row included, as words, so no dot stands under it (rq-qz71)', async () => {
      const w = mountNames({ showing: true })
      // A narrow name (x 0..120, y 30..66) over the bubble (70..240): the way north's mark (480, 54) is beside the name, above the bubble, still in the row.
      cardsOver([0, 320], [0, 320], [70, 240], true, [30, 66])
      await settle(w, 'words')
      const north = markAt(w, 'exit-north')!
      expect(north.x).toBe(480)
      expect(north.y).toBeLessThan(30)
    })

    it('counts the speaker name above a two-sides spoken line as words (rq-qz71)', async () => {
      const w = mountNames({ showing: true })
      const rect = (top: number, bottom: number): DOMRect =>
        ({
          left: 0,
          top,
          width: 960,
          height: bottom - top,
          right: 960,
          bottom,
          x: 0,
          y: top,
          toJSON: () => ({}),
        }) as DOMRect
      const line = document.createElement('div')
      line.className = 'lq-ln'
      mark(line, 'words')
      const name = document.createElement('b')
      name.className = 'lq-line-name'
      mark(name, 'words')
      line.append(name)
      document.querySelector('.lq-stage')!.append(line)
      vi.spyOn(line, 'getBoundingClientRect').mockReturnValue(rect(70, 240))
      // The name hangs above the line's own box, over the way north's mark (480, 54).
      vi.spyOn(name, 'getBoundingClientRect').mockReturnValue(rect(30, 66))
      await settle(w, 'words')
      expect(markAt(w, 'exit-north')!.y).toBeLessThan(30)
    })

    it('shows a thing above the story where a card has scrolled out of it (rq-a6o6)', async () => {
      const w = mountNames({ showing: true })
      // The story starts at 100; the card above it (20..180) is only seen from 100 down. The way north's mark is at y 54.
      cardsOver([100, 320], [100, 320], [20, 180])
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(w.find('[data-area-mark="exit-north"]').exists()).toBe(true)
      expect(w.find('[data-area-mark="villager"]').exists()).toBe(true)
    })

    it('shows a thing again once the words over it at mount have faded (rq-fy44)', async () => {
      // The stage coming back: the words folded away for the names are still fading out when the layer is put on the page.
      const stage = document.createElement('div')
      stage.className = 'lq-stage'
      document.body.append(stage)
      const words = wordsOver('lq-story-wrap')
      const w = mount(AreaNames, {
        attachTo: stage,
        props: {
          things,
          boxes,
          pictureSize: { width: 1920, height: 1080 },
          showing: true,
          pointer: null,
        },
      })
      wrappers.push(w)
      await nextTick()
      expect(onAnEdge(markAt(w, 'villager')!.y)).toBe(true)
      // Faded, with nothing else changing.
      words.style.visibility = 'hidden'
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(markAt(w, 'villager')).toEqual({ x: 144, y: 270 })
    })
  })

  describe('covered things (rq-qz71)', () => {
    it('stands the dot of a thing under a card just below it, and a press on it is a press on its thing', async () => {
      const w = mountNames({ showing: true })
      // One card 20..300 across the width; the villager's dot (144, 270) is under it.
      cardsOver([0, 540], [0, 540], [20, 300])
      await settle(w, 'words')
      const dot = markAt(w, 'villager')!
      expect(dot.x).toBe(144)
      expect(dot.y).toBeGreaterThan(300)
      expect(dot.y).toBeLessThan(330)
      await w.get('[data-area-mark="villager"]').trigger('click')
      expect(w.emitted('press')?.[0][0]).toEqual(things[0])
    })

    it('names a stepped dot beside it when there is room', async () => {
      const w = mountNames({ showing: true })
      cardsOver([0, 540], [0, 540], [20, 300])
      await settle(w, 'words')
      expect(w.find('[data-area-name="villager"]').exists()).toBe(true)
    })

    it('keeps a stepped dot unnamed when the words leave no room, and names it on the pointer', async () => {
      // The words fill all of the picture: no name fits near, the dot stands on their edge.
      const w2 = mountNames({ showing: true })
      cardsOver([0, 540], [0, 540], [0, 540])
      await settle(w2, 'words')
      expect(w2.find('[data-area-mark="villager"]').exists()).toBe(true)
      expect(w2.find('[data-area-name="villager"]').exists()).toBe(false)
      const dot = markAt(w2, 'villager')!
      await w2.setProps({ pointer: { x: dot.x, y: dot.y } })
      expect(w2.get('[data-area-pointer]').text()).toBe('Tilda')
    })

    it('moves the dots back onto their things when the words go, and again when they come', async () => {
      const w = mountNames({ showing: true })
      cardsOver([0, 540], [0, 540], [20, 300])
      await settle(w, 'words')
      expect(markAt(w, 'villager')!.y).toBeGreaterThan(300)
      document.querySelector('.lq-story-wrap')!.remove()
      await settle(w, 'gone')
      expect(markAt(w, 'villager')).toEqual({ x: 144, y: 270 })
    })

    it('steps a dot under the plate up into the gap between the plate and the cards (the Shelves case)', async () => {
      const w = mountNames({ showing: true })
      const plate = document.createElement('div')
      plate.className = 'lq-stage-plate'
      mark(plate, 'panel')
      document.querySelector('.lq-stage')!.append(plate)
      vi.spyOn(plate, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 300,
        height: 60,
        right: 300,
        bottom: 60,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
      // The exit's dot (480, 54) is clear of the plate in x; put the villager's (144, 270) under both: the gap 60..120 is above the card.
      cardsOver([120, 540], [120, 540], [120, 400])
      await settle(w, 'words')
      const dot = markAt(w, 'villager')!
      expect(dot.x).toBe(144)
      expect(dot.y).toBeGreaterThan(400)
    })

    it('steps a dot clear of a panel the layer was never told about by class name (rq-rmg7)', async () => {
      const w = mountNames({ showing: true })
      const thing = document.createElement('div')
      thing.className = 'lq-brand-new-thing'
      thing.setAttribute('data-lq-obstacle', 'panel')
      document.querySelector('.lq-stage')!.append(thing)
      vi.spyOn(thing, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        top: 240,
        width: 100,
        height: 60,
        right: 200,
        bottom: 300,
        x: 100,
        y: 240,
        toJSON: () => ({}),
      })
      // The villager's dot (144, 270) lies under it.
      await w.setProps({ relayout: 'thing' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const dot = markAt(w, 'villager')!
      expect(dot.x === 144 && dot.y === 270).toBe(false)
    })

    it('steps a dot clear of the words again when the story scrolls them over it (rq-kgtp)', async () => {
      // As the layout has it: the stage and the words side by side in the main area.
      const main = document.createElement('main')
      main.className = 'lq-main'
      document.body.append(main)
      vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
        run(0)
        return 1
      })
      const w = mountNames({ showing: true })
      cardsOver([0, 540], [0, 540], [20, 300])
      main.append(document.querySelector('.lq-story-wrap')!)
      await settle(w, 'words')
      const before = markAt(w, 'villager')!
      expect(before.y).toBeGreaterThan(300)
      // The story scrolls its card 40px down, over the stepped dot; nothing else changes.
      const card = document.querySelector<HTMLElement>('.lq-card')!
      vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 60,
        width: 960,
        height: 280,
        right: 960,
        bottom: 340,
        x: 0,
        y: 60,
        toJSON: () => ({}),
      })
      document.querySelector('.lq-story')!.dispatchEvent(new Event('scroll'))
      await nextTick()
      const dot = markAt(w, 'villager')!
      expect(dot.y < 60 || dot.y > 340).toBe(true)
    })

    it('keeps two covered dots apart', async () => {
      const w = mountNames({
        showing: true,
        boxes: {
          ...boxes,
          bucket: { x: 0.1, y: 0.4, width: 0.1, height: 0.2 },
        },
      })
      cardsOver([0, 540], [0, 540], [20, 300])
      await settle(w, 'words')
      const a = markAt(w, 'villager')!
      const b = markAt(w, 'bucket')!
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(23.5)
    })
  })

  describe('names near their dots (rq-h6gg)', () => {
    /** The plate over (0..300, 0..250) and one card from 285 down: the villager's dot (144, 270) is boxed in between. */
    async function boxedIn(props = {}, plateBottom = 250): Promise<VueWrapper> {
      const w = mountNames({ showing: true, ...props })
      const plate = document.createElement('div')
      plate.className = 'lq-stage-plate'
      mark(plate, 'panel')
      document.querySelector('.lq-stage')!.append(plate)
      vi.spyOn(plate, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 300,
        height: plateBottom,
        right: 300,
        bottom: plateBottom,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
      cardsOver([285, 540], [285, 540], [285, 540])
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      return w
    }

    it('puts a name in the free strip under the last card, beside its dot with no line', async () => {
      const w = mountNames({ showing: true })
      cardsOver([0, 320], [0, 320], [20, 240])
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const style = w.get('[data-area-name="villager"]').attributes('style')!
      expect(parseFloat(/top: ([\d.]+)px/.exec(style)![1])).toBeGreaterThan(240)
      expect(w.find('.lq-area-lines').exists()).toBe(false)
    })

    it('leaves off a boxed-in name but keeps its dot, and names it on pointer-over', async () => {
      const w = await boxedIn()
      expect(w.find('[data-area-mark="villager"]').exists()).toBe(true)
      expect(w.find('[data-area-name="villager"]').exists()).toBe(false)
      expect(w.find('.lq-area-lines').exists()).toBe(false)
      await w.setProps({ pointer: { x: 144, y: 270 } })
      expect(w.get('[data-area-pointer]').text()).toBe('Tilda')
    })

    it('names a left-off thing by its dot even when the dot has stepped out of the thing’s box', async () => {
      const w = await boxedIn()
      const plate = document.querySelector('.lq-stage-plate')!
      vi.spyOn(plate, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 300,
        height: 262,
        right: 300,
        bottom: 262,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })
      await w.setProps({ relayout: 'plate' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const mark = w.get('[data-area-mark="villager"]').attributes('style')!
      const at = (n: string): number =>
        parseFloat(new RegExp(`${n}: ([\\d.]+)px`).exec(mark)![1])
      expect(w.find('[data-area-name="villager"]').exists()).toBe(false)
      await w.setProps({ pointer: { x: at('left'), y: at('top') } })
      expect(w.get('[data-area-pointer]').text()).toBe('Tilda')
    })

    describe('a revealed name never covers a shown name (rq-eyan)', () => {
      const shelf = {
        areaId: 'shelf',
        name: 'shelf',
        label: 'Shelves',
        kind: 'scenery' as const,
      }
      /** The rectangle of a drawn name element. */
      const rectOf = (el: Element): [number, number, number, number] => {
        const style = el.getAttribute('style')!
        const n = (k: string): number =>
          parseFloat(new RegExp(`${k}: ([\\d.]+)px`).exec(style)![1])
        const label = el.textContent!.length * 7.4 + 22
        return [n('left'), n('top'), n('left') + label, n('top') + 25]
      }
      const hit = (a: number[], b: number[]): boolean =>
        a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

      async function crowded(
        label = 'Grandmother Tilda the Elder',
      ): Promise<VueWrapper> {
        const w = await boxedIn({
          things: [
            ...things.map((t) =>
              t.areaId === 'villager' ? { ...t, label } : t,
            ),
            shelf,
          ],
          boxes: {
            ...boxes,
            shelf: { x: 0.2, y: 0.52, width: 0.06, height: 0.06 },
          },
        })
        return w
      }

      it('leaves every laid-out name unmoved and unobscured when a left-off name is revealed', async () => {
        const w = await crowded()
        const before = w
          .findAll('.lq-area-name')
          .map((e) => e.attributes('style'))
        await w.setProps({ pointer: { x: 144, y: 270 } })
        const pointer = rectOf(w.get('[data-area-pointer]').element)
        for (const el of w.findAll('[data-area-name]')) {
          const faded = el.classes().includes('lq-area-faded')
          expect(faded || !hit(pointer, rectOf(el.element))).toBe(true)
        }
        expect(
          w.findAll('[data-area-name]').map((e) => e.attributes('style')),
        ).toEqual(before.filter((st) => !st?.includes('pointer')))
      })

      it('keeps the dots of faded names lit and brings the names back when the pointer leaves', async () => {
        const w = await crowded()
        await w.setProps({ pointer: { x: 144, y: 270 } })
        expect(w.findAll('[data-area-mark]').length).toBeGreaterThan(1)
        await w.setProps({ pointer: null })
        expect(w.find('.lq-area-faded').exists()).toBe(false)
        expect(w.find('[data-area-pointer]').exists()).toBe(false)
      })

      it('fades the names it must cover, with their lines, while it shows, and brings them back after', async () => {
        // A name as wide as the strip between the plate and the card: nothing near is clear, so it lies over Shelves.
        const w = await crowded('Tilda '.repeat(25).trim())
        await w.setProps({ pointer: { x: 144, y: 270 } })
        const shelves = w.get('[data-area-name="shelf"]')
        expect(shelves.classes()).toContain('lq-area-faded')
        expect(w.find('[data-area-mark="shelf"]').exists()).toBe(true)
        expect(w.find('.lq-area-lines line.lq-area-faded').exists()).toBe(true)
        await w.setProps({ pointer: null })
        expect(w.find('.lq-area-faded').exists()).toBe(false)
      })
    })

    /** The pointer name's bottom edge (its height is NAME_HEIGHT, 25) lies above the card at 285. */
    const clearOfCard = (w: VueWrapper): void => {
      const style = w.get('[data-area-pointer]').attributes('style')!
      const top = parseFloat(/top: ([\d.]+)px/.exec(style)![1])
      expect(top + 25).toBeLessThanOrEqual(285)
    }

    it('hangs the name of a pointed left-off dot clear of the card, never behind it', async () => {
      const w = await boxedIn()
      await w.setProps({ pointer: { x: 144, y: 270 } })
      clearOfCard(w)
    })

    it('hangs a left-off name beside its dot, on the picture, when above and below are taken', async () => {
      const w = await boxedIn()
      await w.setProps({ pointer: { x: 144, y: 270 } })
      const style = w.get('[data-area-pointer]').attributes('style')!
      const left = parseFloat(/left: ([\d.]+)px/.exec(style)![1])
      const top = parseFloat(/top: ([\d.]+)px/.exec(style)![1])
      expect(top).toBeGreaterThan(250)
      expect(left).toBeGreaterThanOrEqual(0)
      // Not centred over the dot: it stands to one side of it.
      expect(Math.abs(left + 20 - 144)).toBeGreaterThan(10)
    })

    it('hangs a left-off name in a gap barely taller than itself, clear of the plate and the card', async () => {
      // 30px between the plate (255) and the card (285) for a 25px name: only a spot without the 3px margin fits.
      const w = await boxedIn({}, 255)
      await w.setProps({ pointer: { x: 144, y: 270 } })
      const style = w.get('[data-area-pointer]').attributes('style')!
      const top = parseFloat(/top: ([\d.]+)px/.exec(style)![1])
      expect(top).toBeGreaterThanOrEqual(255)
      expect(top + 25).toBeLessThanOrEqual(285)
    })

    it('brings every left-off name back beside its dot when the words go', async () => {
      const w = await boxedIn()
      document.querySelector('.lq-story-wrap')!.remove()
      await w.setProps({ relayout: 'gone' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(w.find('[data-area-name="villager"]').exists()).toBe(true)
    })
  })

  describe('under the room plate', () => {
    /** A plate over (0..300, 200..340) of the stage, the villager's mark (144, 216) at its top. */
    function plateOver(selector: string, top = 200, height = 140): HTMLElement {
      const el = document.createElement('div')
      el.className = selector
      mark(el, 'panel')
      document.querySelector('.lq-stage')!.append(el)
      setRect(el, top, height)
      return el
    }
    function setRect(el: HTMLElement, top: number, height: number): void {
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top,
        width: 300,
        height,
        right: 300,
        bottom: top + height,
        x: 0,
        y: top,
        toJSON: () => ({}),
      })
    }
    const top = (w: VueWrapper, selector: string): number =>
      parseFloat(
        /top: ([\d.]+)px/.exec(w.get(selector).attributes('style') ?? '')![1],
      )

    it('steps the mark just below the plate, its name beside it, the line ending at the mark, and a press on that mark is a press on its thing', async () => {
      const w = mountNames({ showing: true })
      plateOver('lq-phone-plate')
      await w.setProps({ relayout: 'plate' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const markY = top(w, '[data-area-mark="villager"]')
      expect(markY).toBeGreaterThanOrEqual(340 + 8)
      expect(
        w.get('[data-area-name="villager"]').attributes('style'),
      ).toContain('left:')
      const lines = w.findAll('.lq-area-lines line')
      for (const line of lines) {
        const y1 = parseFloat(line.attributes('y1')!)
        expect(y1).toBeGreaterThanOrEqual(340)
      }
      await w
        .get('[data-area-mark="villager"]')
        .trigger('click', { clientX: 1, clientY: markY })
      expect(w.emitted('press')?.[0][0]).toEqual(things[0])
    })

    it('steps a mark under a corner button clear of it too', async () => {
      const w = mountNames({ showing: true })
      const stage = document.querySelector('.lq-stage')!
      const group = document.createElement('div')
      group.className = 'lq-stage-buttons'
      const button = document.createElement('button')
      mark(button, 'panel')
      group.append(button)
      stage.append(group)
      setRect(button, 200, 140)
      await w.setProps({ relayout: 'button' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(top(w, '[data-area-mark="villager"]')).toBeGreaterThanOrEqual(
        340 + 8,
      )
    })

    it('puts two unmoved marks a mark’s width apart, and two dots above the Show tab side by side, Table on the left', async () => {
      const pairT: AreaThing[] = [
        { areaId: 'table', name: 'table', label: 'Table', kind: 'scenery' },
        { areaId: 'bread', name: 'bread', label: 'Bread', kind: 'item' },
      ]
      const pairBoxes = {
        table: { x: 0.14, y: 0.5, width: 0.02, height: 0.02 },
        bread: { x: 0.145, y: 0.5, width: 0.02, height: 0.02 },
      }
      const w = mountNames({ showing: true, things: pairT, boxes: pairBoxes })
      await nextTick()
      const at = (id: string): [number, number] => {
        const style =
          w.get(`[data-area-mark="${id}"]`).attributes('style') ?? ''
        return [
          parseFloat(/left: ([\d.]+)px/.exec(style)![1]),
          parseFloat(/top: ([\d.]+)px/.exec(style)![1]),
        ]
      }
      const [tx, ty] = at('table')
      const [bx, by] = at('bread')
      expect(Math.hypot(bx - tx, by - ty)).toBeGreaterThanOrEqual(23.5)
      expect(tx).toBeLessThan(bx)
      // Over the Show tab as well: both step out from under it, still apart.
      plateOver('lq-paper-tab', 240, 80)
      await w.setProps({ relayout: 'tab' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const [tx2, ty2] = at('table')
      const [bx2, by2] = at('bread')
      // The tab spans 240..320; a mark stands at least 12 px outside it.
      expect(ty2 <= 240 - 12 || ty2 >= 320 + 12).toBe(true)
      expect(Math.hypot(bx2 - tx2, by2 - ty2)).toBeGreaterThanOrEqual(23.5)
      expect(tx2).toBeLessThan(bx2)
    })

    it('steps only Table out from under a Show tab, and keeps it left of Bread, level with it', async () => {
      const pairT: AreaThing[] = [
        { areaId: 'table', name: 'table', label: 'Table', kind: 'scenery' },
        { areaId: 'bread', name: 'bread', label: 'Bread', kind: 'item' },
      ]
      const pairBoxes = {
        table: { x: 0.14, y: 0.6, width: 0.02, height: 0.02 },
        bread: { x: 0.16, y: 0.5, width: 0.02, height: 0.02 },
      }
      const w = mountNames({ showing: true, things: pairT, boxes: pairBoxes })
      await nextTick()
      const at = (id: string): [number, number] => {
        const style =
          w.get(`[data-area-mark="${id}"]`).attributes('style') ?? ''
        return [
          parseFloat(/left: ([\d.]+)px/.exec(style)![1]),
          parseFloat(/top: ([\d.]+)px/.exec(style)![1]),
        ]
      }
      const [, y0] = at('table')
      const [, byStart] = at('bread')
      const tab = plateOver('lq-paper-tab', y0 - 20, 40)
      await w.setProps({ relayout: 'tab' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(tab).toBeTruthy()
      const [tx, ty] = at('table')
      const [bx, by] = at('bread')
      expect(by).toBe(byStart)
      expect(ty).not.toBe(y0)
      expect(Math.hypot(bx - tx, by - ty)).toBeGreaterThanOrEqual(23.5)
      expect(tx).toBeLessThan(bx)
    })

    it.each([
      ['lq-words-hide', 'tab'],
      ['lq-paper-tab', 'tab'],
    ])(
      'steps a mark under the story’s Hide/Show tab (%s) clear of it too',
      async (cls, relayout) => {
        const w = mountNames({ showing: true })
        plateOver(cls)
        await w.setProps({ relayout })
        await vi.advanceTimersByTimeAsync(400)
        await nextTick()
        expect(top(w, '[data-area-mark="villager"]')).toBeGreaterThanOrEqual(
          340 + 8,
        )
      },
    )

    it('steps a mark under a button in the picture’s foot corner up or aside, never off the picture', async () => {
      // A button sits at the foot's right (780..950, 506..534); the villager's mark lies under it.
      const w = mountNames({
        showing: true,
        boxes: {
          ...boxes,
          villager: { x: 0.88, y: 0.9, width: 0.04, height: 0.08 },
        },
      })
      const button = document.createElement('button')
      button.className = 'lq-corner-button'
      mark(button, 'panel')
      document.querySelector('.lq-stage')!.append(button)
      vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
        left: 780,
        top: 506,
        width: 170,
        height: 28,
        right: 950,
        bottom: 534,
        x: 780,
        y: 506,
        toJSON: () => ({}),
      })
      await w.setProps({ relayout: 'corner' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const style = w.get('[data-area-mark="villager"]').attributes('style')
      const x = parseFloat(/left: ([\d.]+)px/.exec(style ?? '')![1])
      const y = parseFloat(/top: ([\d.]+)px/.exec(style ?? '')![1])
      expect(y <= 506 - 8 || x <= 780 - 8 || x >= 950 + 8).toBe(true)
      expect(y).toBeLessThanOrEqual(540)
    })

    it('steps a mark under the Hide tab beside it, not up under the open words', async () => {
      // What can be seen ends at 300; the tab (250..290) sits at its foot, the words end just above it, edge to edge.
      const w = mountNames({ showing: true, footCover: 240 })
      plateOver('lq-words-hide', 250, 40)
      cardsOver([0, 244], [0, 244], [0, 244])
      await w.setProps({ relayout: 'words' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      const style = w.get('[data-area-mark="villager"]').attributes('style')
      const left = parseFloat(/left: ([\d.]+)px/.exec(style ?? '')![1])
      expect(left).toBeGreaterThanOrEqual(300 + 8)
    })

    it('puts the mark back when the plate no longer covers it, and moves it when the plate grows', async () => {
      const w = mountNames({ showing: true })
      const plate = plateOver('lq-stage-plate', 200, 40)
      await w.setProps({ relayout: 'a' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(top(w, '[data-area-mark="villager"]')).toBeGreaterThanOrEqual(
        240 + 8,
      )
      setRect(plate, 0, 20)
      await w.setProps({ relayout: 'b' })
      await vi.advanceTimersByTimeAsync(400)
      await nextTick()
      expect(top(w, '[data-area-mark="villager"]')).toBe(270)
    })

    it('watches the plate itself, so a plate that grows moves the marks at once', async () => {
      const observed: Element[] = []
      let notify: () => void = () => {}
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: () => void) {
            notify = callback
          }
          observe(el: Element): void {
            observed.push(el)
          }
          unobserve(): void {}
          disconnect(): void {}
        },
      )
      const w = mountNames({ showing: true })
      const plate = plateOver('lq-phone-plate', 0, 20)
      await w.setProps({ relayout: 'plate' })
      await nextTick()
      expect(observed).toContain(plate)
      expect(top(w, '[data-area-mark="villager"]')).toBe(270)
      setRect(plate, 200, 140)
      notify()
      await nextTick()
      expect(top(w, '[data-area-mark="villager"]')).toBeGreaterThanOrEqual(
        340 + 8,
      )
    })

    it('watches a plate it finds while sizes are reported only after that report, so the browser has no loop to report (rq-zaqg)', async () => {
      const observed: Element[] = []
      let reporting = false
      const observedWhileReporting: Element[] = []
      let notify: () => void = () => {}
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: () => void) {
            notify = (): void => {
              reporting = true
              callback()
              reporting = false
            }
          }
          observe(el: Element): void {
            if (reporting) observedWhileReporting.push(el)
            observed.push(el)
          }
          unobserve(): void {}
          disconnect(): void {}
        },
      )
      mountNames({ showing: true })
      // The plate comes on the page after the names, and a size report finds it.
      const plate = plateOver('lq-phone-plate', 0, 20)
      notify()
      await vi.advanceTimersByTimeAsync(50)
      expect(observedWhileReporting).toEqual([])
      expect(observed).toContain(plate)
    })

    describe('two things under the plate', () => {
      const pair: AreaThing[] = [
        {
          areaId: 'shelves',
          name: 'shelves',
          label: 'Shelves',
          kind: 'scenery',
        },
        { areaId: 'books', name: 'books', label: 'Books', kind: 'scenery' },
      ]
      const pairBoxes = {
        shelves: { x: 0.1, y: 0.45, width: 0.02, height: 0.02 },
        books: { x: 0.112, y: 0.45, width: 0.02, height: 0.02 },
      }
      const left = (w: VueWrapper, id: string): number =>
        parseFloat(
          /left: ([\d.]+)px/.exec(
            w.get(`[data-area-mark="${id}"]`).attributes('style') ?? '',
          )![1],
        )

      it('stand side by side, a mark’s width of space apart, the left thing’s mark first', async () => {
        const w = mountNames({ showing: true, things: pair, boxes: pairBoxes })
        plateOver('lq-phone-plate')
        await w.setProps({ relayout: 'plate' })
        await vi.advanceTimersByTimeAsync(400)
        await nextTick()
        expect(top(w, '[data-area-mark="books"]')).toBe(
          top(w, '[data-area-mark="shelves"]'),
        )
        expect(left(w, 'books') - left(w, 'shelves')).toBeGreaterThanOrEqual(24)
      })
    })
  })

  it('reads the pointer against the drifted picture, not the bare stage', async () => {
    const w = mountNames({ pointer: null })
    // At the drift's peak the layer is 3% larger and shifted.
    vi.spyOn(w.element, 'getBoundingClientRect').mockReturnValue({
      left: -14.4,
      top: -8,
      width: 988.8,
      height: 556.2,
      right: 974.4,
      bottom: 548.2,
      x: -14.4,
      y: -8,
      toJSON: () => ({}),
    })
    // The villager's box ends at 192 in the layer's pixels; 195 is just right of it.
    await w.setProps({ pointer: { x: -14.4 + 195 * 1.03, y: -8 + 250 * 1.03 } })
    expect(w.find('[data-area-pointer]').exists()).toBe(false)
    await w.setProps({ pointer: { x: -14.4 + 150 * 1.03, y: -8 + 250 * 1.03 } })
    expect(w.get('[data-area-pointer]').text()).toBe('Tilda')
  })

  it('takes a press on a mark or a name as a press on its thing, and not on a way out', async () => {
    const w = mountNames({ showing: true })
    await nextTick()
    await w
      .get('[data-area-name="bucket"]')
      .trigger('click', { clientX: 5, clientY: 6 })
    await w
      .get('[data-area-mark="villager"]')
      .trigger('click', { clientX: 7, clientY: 8 })
    await w.get('[data-area-name="exit-north"]').trigger('click')
    expect(w.emitted('press')).toEqual([
      [things[1], { x: 5, y: 6 }, true, expect.any(MouseEvent)],
      [things[0], { x: 7, y: 8 }, true, expect.any(MouseEvent)],
    ])
  })
})

describe('AreaNames holds the name under the pointer (rq-74xp)', () => {
  /** The corner of a thing's name (the layer's pixels). */
  function nameAt(w: VueWrapper, id: string): { x: number; y: number } {
    const style = w.get(`[data-area-name="${id}"]`).attributes('style') ?? ''
    return {
      x: parseFloat(/left: ([\d.-]+)px/.exec(style)![1]),
      y: parseFloat(/top: ([\d.-]+)px/.exec(style)![1]),
    }
  }

  /** A panel over the picture at (`x`, `y`) of size `w`×`h`, as the layout marks its plate. */
  function plateAt(x: number, y: number, w: number, h: number): HTMLElement {
    const plate = document.createElement('div')
    mark(plate, 'panel')
    document.querySelector('.lq-stage')!.append(plate)
    vi.spyOn(plate, 'getBoundingClientRect').mockReturnValue({
      left: x,
      top: y,
      width: w,
      height: h,
      right: x + w,
      bottom: y + h,
      x,
      y,
      toJSON: () => ({}),
    })
    return plate
  }

  /** Mount with names showing, then lay a plate over the bucket's name. */
  async function mountWithPlateOverBucket(
    pointerOnBucket: boolean,
  ): Promise<{ w: VueWrapper; before: { x: number; y: number } }> {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    const before = nameAt(w, 'bucket')
    // On the name's top edge, just above the bucket's own box (378..432): a pointer in the box would take the name to itself (rq-4dif).
    if (pointerOnBucket)
      await w.setProps({ pointer: { x: before.x + 20, y: before.y + 3 } })
    plateAt(before.x - 10, before.y - 4, 120, 40)
    await settle(w, 'b')
    return { w, before }
  }

  it('moves a name when something lands on it and the pointer is elsewhere', async () => {
    const { w, before } = await mountWithPlateOverBucket(false)
    expect(nameAt(w, 'bucket')).not.toEqual(before)
  })

  it('leaves the name under the pointer where it was when the names lay out again', async () => {
    const { w, before } = await mountWithPlateOverBucket(true)
    expect(nameAt(w, 'bucket')).toEqual(before)
  })

  it('holds a name the pointer is only just beside', async () => {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    const before = nameAt(w, 'bucket')
    await w.setProps({ pointer: { x: before.x - 20, y: before.y + 10 } })
    plateAt(before.x - 10, before.y - 4, 120, 40)
    await settle(w, 'b')
    expect(nameAt(w, 'bucket')).toEqual(before)
  })

  it('lets the name go to its best spot once the pointer moves out of reach', async () => {
    const { w, before } = await mountWithPlateOverBucket(true)
    await w.setProps({ pointer: { x: 10, y: 10 } })
    await settle(w, 'c')
    expect(nameAt(w, 'bucket')).not.toEqual(before)
  })

  it('holds nothing while the pointer is off the picture, or the names are hidden', async () => {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    const before = nameAt(w, 'bucket')
    await w.setProps({ pointer: { x: before.x + 20, y: before.y + 10 } })
    await w.setProps({ pointer: null })
    plateAt(before.x - 10, before.y - 4, 120, 40)
    await settle(w, 'b')
    expect(nameAt(w, 'bucket')).not.toEqual(before)
  })

  it('drops the hold when the names are hidden', async () => {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    const before = nameAt(w, 'bucket')
    await w.setProps({ pointer: { x: before.x + 20, y: before.y + 10 } })
    await w.setProps({ showing: false })
    plateAt(before.x - 10, before.y - 4, 120, 40)
    await w.setProps({ showing: true, pointer: null })
    await settle(w, 'b')
    expect(nameAt(w, 'bucket')).not.toEqual(before)
  })

  it('holds the dot too when the pointer is on the dot', async () => {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    const dot = markAt(w, 'bucket')!
    await w.setProps({ pointer: { x: dot.x, y: dot.y } })
    plateAt(dot.x - 40, dot.y - 40, 80, 80)
    await settle(w, 'b')
    expect(markAt(w, 'bucket')).toEqual(dot)
  })

  it('keeps the hold when the story refreshes the list of things without changing the room', async () => {
    const { w, before } = await mountWithPlateOverBucket(true)
    await w.setProps({ things: [...things] })
    await settle(w, 'c')
    expect(nameAt(w, 'bucket')).toEqual(before)
  })

  it('drops the hold when words open over the resting pointer', async () => {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    const before = nameAt(w, 'bucket')
    const at = { x: before.x + 20, y: before.y + 3 }
    await w.setProps({ pointer: at })
    plateAt(before.x - 10, before.y - 4, 120, 40)
    const words = document.createElement('div')
    mark(words, 'words')
    document.querySelector('.lq-stage')!.append(words)
    vi.spyOn(words, 'getBoundingClientRect').mockReturnValue({
      left: before.x - 30,
      top: before.y - 30,
      width: 200,
      height: 100,
      right: before.x + 170,
      bottom: before.y + 70,
      x: before.x - 30,
      y: before.y - 30,
      toJSON: () => ({}),
    })
    await settle(w, 'b')
    expect(nameAt(w, 'bucket')).not.toEqual(before)
  })

  it('starts fresh in a new room, and does not glide across rooms for a moment', async () => {
    const { w, before } = await mountWithPlateOverBucket(true)
    await w.setProps({ things: things.filter((t) => t.areaId !== 'villager') })
    expect(w.get('[data-area-name="bucket"]').classes()).not.toContain(
      'lq-area-glide',
    )
    await vi.advanceTimersByTimeAsync(100)
    await settle(w, 'c')
    expect(nameAt(w, 'bucket')).not.toEqual(before)
    expect(w.get('[data-area-name="bucket"]').classes()).toContain(
      'lq-area-glide',
    )
  })

  it('glides: names and dots carry a transition on their place', async () => {
    const w = mountNames({ showing: true })
    await settle(w, 'a')
    expect(w.get('[data-area-name="bucket"]').classes()).toContain(
      'lq-area-glide',
    )
    expect(w.get('[data-area-mark="bucket"]').classes()).toContain(
      'lq-area-glide',
    )
  })
})

describe('AreaNames says where a thing’s dot is', () => {
  it('in the screen’s pixels, names showing or not, and null for a thing with none', async () => {
    const w = mountNames()
    await nextTick()
    const at = (id: string): { x: number; y: number } | null =>
      (
        w.vm as unknown as {
          markOf(id: string): { x: number; y: number } | null
        }
      ).markOf(id)
    expect(at('bucket')).toEqual({ x: 816, y: 405 })
    expect(at('unplaced')).toBeNull()
  })
})

describe('AreaNames ways out', () => {
  const closedWays: AreaThing[] = [
    {
      areaId: 'exit-west',
      name: 'exit-west',
      label: '',
      kind: 'exit',
      direction: 'west',
    },
  ]
  const wayBoxes = {
    ...boxes,
    'exit-west': { x: 0.0, y: 0.45, width: 0.1, height: 0.1 },
  }

  it('says which way a screen point presses: an open way, a closed way, or none', async () => {
    const w = mountNames({ closedWays, boxes: wayBoxes })
    await nextTick()
    const way = (x: number, y: number) =>
      (w.vm as unknown as { wayAt(x: number, y: number): unknown }).wayAt(x, y)
    // The north way at (0.45..0.55, 0.05..0.15) of 960×540.
    expect(way(480, 54)).toEqual({ direction: 'north', open: true })
    expect(way(20, 270)).toEqual({ direction: 'west', open: false })
    // A thing, and bare painting, are no way.
    expect(way(480, 270)).toBeNull()
    expect(way(700, 100)).toBeNull()
  })

  it('makes only the marks and names of ways out pressable, naming their direction', async () => {
    const w = mountNames({ showing: true })
    await nextTick()
    expect(w.get('[data-area-name="exit-north"]').attributes('data-way')).toBe(
      'north',
    )
    expect(w.get('[data-area-mark="exit-north"]').attributes('data-way')).toBe(
      'north',
    )
    expect(w.get('[data-area-name="bucket"]').attributes('data-way')).toBe(
      undefined,
    )
    expect(w.get('[data-area-mark="villager"]').attributes('data-way')).toBe(
      undefined,
    )
  })

  it('says when the pointer is over an open way, and not over a closed one', async () => {
    const w = mountNames({ closedWays, boxes: wayBoxes })
    await w.setProps({ pointer: { x: 480, y: 54 } })
    expect(w.emitted('pointing')?.at(-1)).toEqual(['north'])
    await w.setProps({ pointer: { x: 20, y: 270 } })
    expect(w.emitted('pointing')?.at(-1)).toEqual([null])
    await w.setProps({ pointer: { x: 480, y: 54 } })
    await w.setProps({ pointer: null })
    expect(w.emitted('pointing')?.at(-1)).toEqual([null])
  })

  it('has no pointer name while a ring is open, and still says the way under the pointer', async () => {
    const w = mountNames({ ringOpen: true })
    await w.setProps({ pointer: { x: 480, y: 54 } })
    expect(w.find('[data-area-pointer]').exists()).toBe(false)
    expect(w.emitted('pointing')?.at(-1)).toEqual(['north'])
  })
})
