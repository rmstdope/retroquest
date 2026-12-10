// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { MapPlace } from '@/engine'
import { useGameStore } from '@/stores/useGameStore'
import BiggerMapDialog from './BiggerMapDialog.vue'
import LanternDialog from './LanternDialog.vue'

function place(
  name: string,
  visited: boolean,
  exits: Record<string, string> = {},
  current = false,
): MapPlace {
  return {
    key: name,
    name,
    visited,
    current,
    exits: Object.fromEntries(
      Object.entries(exits).map(([dir, to]) => [dir, { to, label: to }]),
    ),
  }
}

/** A box's edges on the map, in pixels. */
interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

describe('BiggerMapDialog', () => {
  let wrapper: VueWrapper | undefined
  let travel: ReturnType<typeof vi.fn<(key: string) => void>>

  beforeEach(() => {
    setActivePinia(createPinia())
    const game = useGameStore()
    game.acceptInput = true
    game.questProgress = {
      completed: 0,
      total: 3,
      actNumber: 2,
      mainQuest: null,
    }
    game.mapPlaces = [
      place('Village Well', true, { east: 'Forge', up: 'Bell Tower' }, true),
      place('Forge', true, { west: 'Village Well', south: 'Forest Path' }),
      place('Bell Tower', false),
      place('Forest Path', false),
    ]
    travel = vi.fn<(key: string) => void>()
    vi.spyOn(game, 'travelTo').mockImplementation(travel)
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  function mountMap(): VueWrapper {
    wrapper = mount(BiggerMapDialog, { attachTo: document.body })
    return wrapper
  }

  it('is a wide pane of frosted glass, like the menus', () => {
    const layer = mountMap().get('.lq-dialog-layer')

    expect(layer.classes()).toContain('lq-dialog-glass')
    expect(layer.get('.lq-dialog-panel').classes()).toContain('lq-dialog-wide')
  })

  it('is centred on every screen, with its keys at the foot', () => {
    const w = mountMap()
    expect(w.get('.lq-dialog-layer').classes()).toContain('lq-dialog-centered')
    expect(
      w
        .getComponent(LanternDialog)
        .props('keyLine')!
        .map((hint) => hint.word),
    ).toEqual(['move', 'go', 'back'])
  })

  it('names the four arrows for moving, Enter for going and Esc for back', () => {
    const keys = mountMap()
      .getComponent(LanternDialog)
      .props('keyLine')!
      .map((hint) => hint.keys)
    expect(keys).toEqual([['↑', '↓', '←', '→'], ['Enter'], ['Esc']])
  })

  it('has the act above the title Map', () => {
    const w = mountMap()
    expect(w.get('.lq-dialog-eyebrow').text()).toBe('Act II')
    expect(w.get('.lq-dialog-title').text()).toBe('Map')
  })

  it('names the current place with You are here, and it is not a button', () => {
    const w = mountMap()
    const here = w.get('[data-current="true"]')
    expect(here.text()).toContain('You are here')
    expect(here.text()).toContain('Village Well')
    expect(here.element.tagName).not.toBe('BUTTON')
  })

  it('shows every visited place and every seen place as a box to go to', () => {
    const w = mountMap()
    const labels = w
      .findAll('button[data-place]')
      .map((b) => b.attributes('aria-label'))
    expect(labels).toEqual([
      'Go to Forge',
      'Go to Bell Tower',
      'Go to Forest Path',
    ])
  })

  it('draws a place not visited dashed, with its name in italics', () => {
    const w = mountMap()
    expect(w.get('[data-place="Forest Path"]').classes()).toContain(
      'lq-unvisited',
    )
    expect(w.get('[data-place="Forge"]').classes()).not.toContain(
      'lq-unvisited',
    )
  })

  it('draws a path dashed only toward an unvisited place, with a tag for up', () => {
    const w = mountMap()
    const path = (to: string) => w.get(`[data-path-to="${to}"]`)
    expect(path('Forge').classes()).not.toContain('lq-dashed')
    expect(path('Forest Path').classes()).toContain('lq-dashed')
    expect(w.get('[data-tag]').text()).toBe('↑ Up')
  })

  it('travels and says it is done when a place is pressed: the walk ends in the game, not where the map came from', async () => {
    const w = mountMap()
    await w.get('[data-place="Forest Path"]').trigger('click')
    expect(travel).toHaveBeenCalledWith('Forest Path')
    expect(w.emitted('done')).toHaveLength(1)
    expect(w.emitted('close')).toBeUndefined()
  })

  it('closes without travelling on × and on Escape', async () => {
    const w = mountMap()
    await w.get('.lq-dialog-close').trigger('click')
    await w.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(w.emitted('close')).toHaveLength(2)
    expect(travel).not.toHaveBeenCalled()
  })

  it('dims the places while the game is busy', async () => {
    const game = useGameStore()
    game.acceptInput = false
    const w = mountMap()
    const box = w.get('[data-place="Forge"]')
    expect(box.attributes('disabled')).toBeDefined()
    await box.trigger('click')
    expect(travel).not.toHaveBeenCalled()
  })

  it('draws a visited place that no open way leads to, but does not let it be pressed', async () => {
    const game = useGameStore()
    game.mapPlaces = [...game.mapPlaces, place("Mira's Hut", true)]
    const w = mountMap()
    const hut = w.get('[data-place="Mira\'s Hut"]')
    expect(hut.attributes('disabled')).toBeDefined()
    await hut.trigger('click')
    expect(travel).not.toHaveBeenCalled()
    expect(w.get('[data-place="Forge"]').attributes('disabled')).toBeUndefined()
  })

  it('gives each pressable place a focusable button that travels when pressed', async () => {
    const w = mountMap()
    const forge = w.get('[data-place="Forge"]').element as HTMLButtonElement
    forge.focus()
    expect(document.activeElement).toBe(forge)
    await w.get('[data-place="Forge"]').trigger('click')
    expect(travel).toHaveBeenCalledWith('Forge')
  })

  it('lets a long name wrap inside its box', () => {
    const game = useGameStore()
    game.mapPlaces = [
      place(
        'Village Well',
        true,
        { east: 'The Very Long Name of a Place' },
        true,
      ),
      place('The Very Long Name of a Place', false),
    ]
    const w = mountMap()
    expect(w.get('[data-place^="The Very"] .lq-name').text()).toBe(
      'The Very Long Name of a Place',
    )
  })

  it('ends every path at the edges of its boxes, so no line runs across a name', () => {
    const w = mountMap()
    const rect = (name: string): Rect => {
      const style = (w.get(`[data-place="${name}"]`).element as HTMLElement)
        .style
      const left = parseFloat(style.left)
      const top = parseFloat(style.top)
      return {
        left,
        top,
        right: left + parseFloat(style.width),
        bottom: top + parseFloat(style.height),
      }
    }
    const inside = (x: number, y: number, r: Rect): boolean =>
      x > r.left && x < r.right && y > r.top && y < r.bottom
    const onEdge = (x: number, y: number, r: Rect): boolean =>
      x >= r.left &&
      x <= r.right &&
      y >= r.top &&
      y <= r.bottom &&
      !inside(x, y, r)
    const lines = w.findAll('line')
    expect(lines.length).toBeGreaterThan(0)
    for (const line of lines) {
      const to = rect(line.attributes('data-path-to')!)
      const from = rect(line.attributes('data-path-from')!)
      const x1 = Number(line.attributes('x1'))
      const y1 = Number(line.attributes('y1'))
      const x2 = Number(line.attributes('x2'))
      const y2 = Number(line.attributes('y2'))
      expect(onEdge(x1, y1, from)).toBe(true)
      expect(onEdge(x2, y2, to)).toBe(true)
    }
  })

  it('shows a lone place alone', () => {
    const game = useGameStore()
    game.mapPlaces = [place('Village Well', true, {}, true)]
    const w = mountMap()
    expect(w.findAll('[data-place]')).toHaveLength(1)
    expect(w.findAll('button[data-place]')).toHaveLength(0)
  })

  describe('from the keyboard', () => {
    /**
     * Mill ← Village Well (here) → Forge, Bell Tower (not visited) north of
     * the well, Pond south of Forge, Mira's Hut visited but cut off.
     */
    beforeEach(() => {
      const game = useGameStore()
      game.mapPlaces = [
        place(
          'Village Well',
          true,
          { east: 'Forge', west: 'Mill', north: 'Bell Tower' },
          true,
        ),
        place('Forge', true, { west: 'Village Well', south: 'Pond' }),
        place('Mill', true, { east: 'Village Well' }),
        place('Pond', true, { north: 'Forge' }),
        place('Bell Tower', false),
      ]
    })

    /** The place the ring is on: the focused element's name. */
    function ringed(): string | undefined {
      return (document.activeElement as HTMLElement | null)?.dataset.place
    }

    async function press(key: string): Promise<void> {
      await wrapper!.get('.lq-bigmap').trigger('keydown', { key })
    }

    it('starts the ring on You are here', async () => {
      mountMap()
      await flushPromises()
      expect(ringed()).toBe('Village Well')
    })

    it('moves the ring to the visited place lying each way, and Elior stays put', async () => {
      mountMap()
      await flushPromises()
      await press('ArrowRight')
      expect(ringed()).toBe('Forge')
      await press('ArrowDown')
      expect(ringed()).toBe('Pond')
      await press('ArrowUp')
      expect(ringed()).toBe('Forge')
      await press('ArrowLeft')
      expect(ringed()).toBe('Village Well')
      await press('ArrowLeft')
      expect(ringed()).toBe('Mill')
      expect(travel).not.toHaveBeenCalled()
      expect(wrapper!.emitted('done')).toBeUndefined()
    })

    it('moves nothing past the edge, nor onto a place not visited', async () => {
      mountMap()
      await flushPromises()
      await press('ArrowUp')
      expect(ringed()).toBe('Village Well')
      await press('ArrowLeft')
      await press('ArrowLeft')
      expect(ringed()).toBe('Mill')
    })

    it('skips a visited place no open way leads to', async () => {
      const game = useGameStore()
      game.mapPlaces = [
        place('Village Well', true, {}, true),
        place("Mira's Hut", true, { west: 'Village Well' }),
      ]
      const w = mountMap()
      await flushPromises()
      const hut = w.get('[data-place="Mira\'s Hut"]')
      expect(hut.attributes('disabled')).toBeDefined()
      for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await press(key)
        expect(ringed()).toBe('Village Well')
      }
    })

    it('takes Elior to the ringed place on Enter, just as a press does', async () => {
      mountMap()
      await flushPromises()
      await press('ArrowRight')
      const forge = wrapper!.get('[data-place="Forge"]')
      expect(forge.element).toBe(document.activeElement)
      expect(forge.element.tagName).toBe('BUTTON')
      await forge.trigger('click')
      expect(travel).toHaveBeenCalledWith('Forge')
      expect(wrapper!.emitted('done')).toHaveLength(1)
    })

    it('does nothing on Enter at You are here', async () => {
      mountMap()
      await flushPromises()
      await press('Enter')
      expect(travel).not.toHaveBeenCalled()
      expect(wrapper!.emitted('done')).toBeUndefined()
    })

    it('brings the ring back to You are here when an arrow is pressed away from the places', async () => {
      const w = mountMap()
      await flushPromises()
      for (const away of ['.lq-dialog-close', '[role="dialog"]']) {
        const el = w.get(away)
        ;(el.element as HTMLElement).focus()
        await el.trigger('keydown', { key: 'ArrowRight' })
        expect(ringed()).toBe('Village Well')
      }
    })

    it('leaves the places out of the Tab order', () => {
      const w = mountMap()
      for (const button of w.findAll('button[data-place]'))
        expect(button.attributes('tabindex')).toBe('-1')
    })
  })
})
