// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import { useBridge, type ActClass } from '@/composables/useBridge'
import { Act1 } from '@/act1/Act1'
import { PANEL_GROUPS, useGameStore } from '@/stores/useGameStore'
import {
  useStageSpeechStore,
  type StageLine,
} from '@/stores/useStageSpeechStore'
import { useSceneStore } from '@/stores/useSceneStore'
import { useNarrationStore } from '@/stores/useNarrationStore'
import { useBeltStore } from '@/stores/useBeltStore'
import { setPictureProbe } from '@/lantern/roomPicture'
import type { GameState } from '@/engine'
import { LightSpell } from '@/act1/spells/LightSpell'
import { CarriedPatches } from '@/act1/items/CarriedPatches'

/** Act I with Light already known, so a real spell sits on the belt. */
class Act1KnowingLight extends Act1 {
  /** Act I's own setup, then Light learnt. */
  override setupGameState(gameState: GameState): void {
    super.setupGameState(gameState)
    gameState.learnSpell(new LightSpell())
  }
}

/** Act I with Patches already in Elior's arms, first in the bag. */
class Act1CarryingPatches extends Act1 {
  /** Act I's own setup, then Patches scooped up. */
  override setupGameState(gameState: GameState): void {
    super.setupGameState(gameState)
    gameState.inventory.unshift(new CarriedPatches())
  }
}

/**
 * The belt of pictures over the real engine, in Elior's cottage: the ring of a
 * carried thing, taking it in hand, what the next press sends, and what puts
 * it down again.
 */
describe('LanternLayout: the belt of pictures', () => {
  let w: VueWrapper
  const PLACED = {
    'act1-eliors-cottage': {
      width: 1920,
      height: 1080,
      areas: {
        bread: { x: 0.6, y: 0.6, width: 0.1, height: 0.1 },
        grandmother: { x: 0.8, y: 0.3, width: 0.1, height: 0.2 },
      },
    },
    'act1-chicken-coop': {
      width: 1920,
      height: 1080,
      areas: { chicken: { x: 0.3, y: 0.6, width: 0.1, height: 0.2 } },
    },
  }

  async function cottage(
    act: ActClass = Act1,
    walk: string[] = [],
  ): Promise<ReturnType<typeof useGameStore>> {
    setActivePinia(createPinia())
    setPictureProbe(() => Promise.resolve(true))
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('min-width'),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(960)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(540)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 960,
      height: 540,
      right: 960,
      bottom: 540,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })
    const store = useGameStore()
    store.setBridge(useBridge(async (): Promise<ActClass[]> => [act]))
    await store.initGame()
    store.dismissModal()
    store.showTitle = false
    store.setPanelHold(true)
    store.setScenePicture(true)
    store.submitCommand('talk to voice')
    store.submitCommand('take bread')
    walk.forEach((command) => store.submitCommand(command))
    store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
    store.imageManifest = PLACED
    w = mount(LanternLayout, { attachTo: document.body })
    await w.vm.$nextTick()
    // The turn's words are settled (a press while they are told only hurries them).
    useNarrationStore().skipAll()
    useStageSpeechStore().revealAll()
    await flushPromises()
    return store
  }

  const tile = (key: string): ReturnType<VueWrapper['find']> =>
    w.find(`[data-belt-pic="${key}"]`)
  const hit = (id: string): ReturnType<VueWrapper['find']> =>
    w.find(`[data-area-press="${id}"]`)
  const ring = (): ReturnType<VueWrapper['find']> => w.find('.lq-press-ring')
  const coin = (id: string): ReturnType<VueWrapper['find']> =>
    w.find(`.lq-press-ring [data-ring-action="${id}"]`)
  const click = async (
    el: EventTarget,
    at: { x: number; y: number } = { x: 400, y: 300 },
  ): Promise<void> => {
    el.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        detail: 1,
        clientX: at.x,
        clientY: at.y,
      }),
    )
    await flushPromises()
  }
  const key = async (k: string): Promise<void> => {
    ;(document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
    )
    await flushPromises()
  }
  const strip = (): string =>
    w.find('.lq-hand-text').exists() ? w.get('.lq-hand-text').text() : ''

  beforeEach(() => {
    const memory: Record<string, string> = {}
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory[key] ?? null,
      setItem: (key: string, value: string) => {
        memory[key] = value
      },
      clear: () => undefined,
    })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  })
  afterEach(() => {
    w.unmount()
    setPictureProbe(null)
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows what is carried as pictures on the belt, and no Bag or Spells button at the top', async () => {
    await cottage()
    expect(tile('item:bread').exists()).toBe(true)
    expect(w.find('.lq-stage-buttons [data-button="bag"]').exists()).toBe(false)
    expect(w.find('[data-belt-switch="bag"]').attributes('aria-pressed')).toBe(
      'true',
    )
  })

  it('carries Patches first on the belt, with a ring of only Use with… and Examine, and a hand strip naming her', async () => {
    await cottage(Act1CarryingPatches)
    const pictures = w.findAll('[data-belt-pic]')
    expect(pictures[0].attributes('data-belt-pic')).toBe('item:Patches')
    await click(tile('item:Patches').element)
    expect(w.get('.lq-ring-name').text()).toBe('Patches')
    expect(
      w
        .findAll('.lq-press-ring .lq-ring-coin')
        .map((c) => c.attributes('data-ring-action')),
    ).toEqual(['usewith', 'examine'])
    await click(coin('usewith').element)
    expect(strip()).toContain('Use Patches with…')
  })

  it('opens the ring of a carried thing: Use, Use with…, Examine (no Open or Close on bread)', async () => {
    await cottage()
    await click(tile('item:bread').element)
    expect(w.get('.lq-ring-name').text()).toBe('Bread')
    expect(
      w
        .findAll('.lq-press-ring .lq-ring-coin')
        .map((c) => c.attributes('data-ring-action')),
    ).toEqual(['use', 'usewith', 'examine'])
    expect(w.get('.lq-belt-caption').text()).toContain('Bread')
  })

  it('keeps a bag ring as it lies on the bag when the typing box goes, the spot moving with it (rq-l42n)', async () => {
    await cottage()
    // The bag stands higher while the typing box is up.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const bagTop = document.querySelector('.lq-stage-box') ? 380 : 444
        const [top, height] = this.matches('.lq-belt, .lq-belt-bar')
          ? [bagTop, 90]
          : this.matches('.lq-stage-box')
            ? [476, 64]
            : [0, 540]
        return {
          left: 0,
          top,
          width: 960,
          height,
          right: 960,
          bottom: top + height,
          x: 0,
          y: top,
          toJSON: () => ({}),
        }
      },
    )
    const discs = (): number[][] =>
      w.findAll('.lq-press-ring .lq-ring-coin').map((c) => {
        const style = (c.element as HTMLElement).style
        return [parseFloat(style.left), parseFloat(style.top)]
      })
    await key('F1')
    // Near the picture's left edge the ring is slid sideways, so a spot left behind would turn it.
    await click(tile('item:bread').element, { x: 41, y: 390 })
    const before = discs()
    expect(before).toHaveLength(3)
    await key('F1')
    expect(discs()).toEqual(before.map(([x, y]) => [x, y! + 64]))
  })

  /** The bag's bar across the foot of a 540px picture, and everything else the whole picture. */
  function bagAtTheFoot(): void {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const [top, height] = this.matches('.lq-belt, .lq-belt-bar')
          ? [450, 90]
          : [0, 540]
        return {
          left: 0,
          top,
          width: 960,
          height,
          right: 960,
          bottom: top + height,
          x: 0,
          y: top,
          toJSON: () => ({}),
        }
      },
    )
  }
  const layerHeight = (): string =>
    (w.find('.lq-ring-layer').element as HTMLElement).style.height

  it('keeps a ring opened from the bag above it while the strap is still folding (rq-qq00)', async () => {
    await cottage()
    bagAtTheFoot()
    await click(w.get('.lq-belt-bar [aria-pressed="true"]').element)
    expect(useBeltStore().away).toBe(true)
    await click(tile('item:bread').element, { x: 100, y: 500 })
    expect(layerHeight()).toBe('450px')
  })

  it('moves an open room ring above the bag when the bag comes back under it (rq-qq00)', async () => {
    await cottage()
    bagAtTheFoot()
    useBeltStore().putAway()
    await flushPromises()
    await click(hit('grandmother').element, { x: 400, y: 300 })
    expect(layerHeight()).toBe('540px')
    useBeltStore().bringBack()
    await flushPromises()
    expect(layerHeight()).toBe('450px')
  })

  it('closes a bag ring with Escape after F1 has shown and hidden the typing box (rq-r4n1)', async () => {
    await cottage()
    await click(tile('item:bread').element)
    await key('F1')
    await key('F1')
    expect(ring().exists()).toBe(true)
    await key('Escape')
    expect(ring().exists()).toBe(false)
    expect(document.activeElement).toBe(tile('item:bread').element)
    expect(w.find('.lq-dialog-layer').exists()).toBe(false)
  })

  it('closes a bag ring on a second Escape, the first having hidden the typing box (rq-r4n1)', async () => {
    await cottage()
    await click(tile('item:bread').element)
    await key('F1')
    await key('Escape')
    expect(w.find('.lq-type-input').exists()).toBe(false)
    expect(ring().exists()).toBe(true)
    await key('Escape')
    expect(ring().exists()).toBe(false)
  })

  it('draws the caption over the words, outside the picture that lies beneath them, and drops it when focus leaves', async () => {
    await cottage()
    expect(w.find('.lq-belt-caption').exists()).toBe(false)
    await tile('item:bread').trigger('focus')
    const caption = w.get('.lq-belt-caption')
    expect(caption.text()).toContain('Bread')
    expect(caption.element.closest('.lq-stage')).toBeNull()
    await tile('item:bread').trigger('blur')
    expect(w.find('.lq-belt-caption').exists()).toBe(false)
  })

  it('sends Use at once, as if typed', async () => {
    const store = await cottage()
    await click(tile('item:bread').element)
    await coin('use').trigger('click')
    await flushPromises()
    expect(ring().exists()).toBe(false)
    expect(store.turns.at(-1)?.command).toBe('use bread')
  })

  it('takes the thing in hand for Use with…, sending nothing, and the next press on a thing decides', async () => {
    const store = await cottage()
    const before = store.turns.length
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    expect(ring().exists()).toBe(false)
    expect(strip()).toBe('Use Bread with…')
    expect(tile('item:bread').classes()).toContain('lq-lit')
    expect(store.turns.length).toBe(before)
    expect(useBeltStore().hand?.verb).toBe('usewith')

    await click(hit('grandmother').element)
    expect(store.turns.at(-1)?.command).toBe('use bread with grandmother')
    expect(useBeltStore().hand).toBeNull()
    expect(strip()).toBe('')
  })

  it('hands to a person with Use with…', async () => {
    const store = await cottage()
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    expect(strip()).toBe('Use Bread with…')
    await click(hit('grandmother').element)
    expect(store.turns.at(-1)?.command).toBe('use bread with grandmother')
  })

  it("leaves the chickens' answer to the bread to be told, not hurried by the press that sent it (rq-7lyw)", async () => {
    const store = await cottage(Act1, [
      'use lantern',
      'take lantern',
      'talk to grandmother',
      'use journal',
      'talk to grandmother',
      'go south',
      'go south',
    ])
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    const tap = vi.spyOn(useNarrationStore(), 'tap')
    await click(hit('chicken').element)
    expect(store.turns.at(-1)?.command).toBe('use bread with chicken')
    expect(tap).not.toHaveBeenCalled()
    // The next press on the picture hurries as before.
    await click(w.get('.lq-stage-picture').element)
    expect(tap).toHaveBeenCalledOnce()
  })

  it("leaves Grandmother's answer to the read photograph to be told from its first line (rq-11t0)", async () => {
    const store = await cottage(Act1, [
      'search',
      'examine faded photograph',
      'take faded photograph',
    ])
    await click(tile('item:faded photograph').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    const tap = vi.spyOn(useNarrationStore(), 'tap')
    await click(hit('grandmother').element)
    expect(store.turns.at(-1)?.command).toBe(
      'use faded photograph with grandmother',
    )
    expect(JSON.stringify(store.turns.at(-1))).toContain(
      'turns the photograph over',
    )
    expect(tap).not.toHaveBeenCalled()
  })

  it("moves focus to the hand's Cancel when something is taken in hand, not onto the picture", async () => {
    await cottage()
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.get('[data-hand-cancel]').element)
  })

  it('puts the hand down when any other command is sent', async () => {
    const store = await cottage()
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    store.submitCommand('look')
    await flushPromises()
    expect(useBeltStore().hand).toBeNull()
  })

  it('puts the hand down when what is in hand is lost', async () => {
    const store = await cottage()
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    store.rawInventory = []
    store.bagEntries = []
    await flushPromises()
    expect(useBeltStore().hand).toBeNull()
  })

  it('keeps the thing in hand when the picture in hand itself is pressed', async () => {
    const store = await cottage()
    const before = store.turns.length
    await click(tile('item:bread').element)
    await coin('usewith').trigger('click')
    await flushPromises()
    await click(tile('item:bread').element)
    expect(useBeltStore().hand).not.toBeNull()
    expect(store.turns.length).toBe(before)
    expect(ring().exists()).toBe(false)
  })

  it('opens no ring while the game takes no move', async () => {
    const store = await cottage()
    store.acceptInput = false
    await click(tile('item:bread').element)
    expect(ring().exists()).toBe(false)
  })

  it('puts the hand down with ✕ Cancel or Escape, focus back on the picture', async () => {
    await cottage()
    for (const putDown of [
      () => w.get('[data-hand-cancel]').trigger('click'),
      () => key('Escape'),
    ]) {
      await click(tile('item:bread').element)
      await coin('usewith').trigger('click')
      await flushPromises()
      await putDown()
      await flushPromises()
      expect(useBeltStore().hand).toBeNull()
      expect(document.activeElement).toBe(tile('item:bread').element)
    }
  })

  it('goes to the belt with B, switches lists with B again, and Escape goes back', async () => {
    await cottage()
    const before = hit('grandmother').element as HTMLElement
    before.focus()
    await key('b')
    expect(document.activeElement).toBe(tile('item:bread').element)
    await key('b')
    expect(useBeltStore().list).toBe('spells')
    await key('b')
    expect(useBeltStore().list).toBe('bag')
    await key('Escape')
    expect(document.activeElement).toBe(before)
  })

  it('goes to the first picture with B even after another picture was used', async () => {
    const store = await cottage()
    store.rawInventory = [
      ...store.rawInventory,
      { name: '[item_name]Egg[/item_name]', description: 'An egg.' },
    ]
    await flushPromises()
    const pictures = w.findAll('[data-belt-pic]')
    expect(pictures.length).toBeGreaterThan(1)
    const first = pictures[0].element as HTMLElement
    const last = pictures[pictures.length - 1].element as HTMLElement
    last.focus()
    expect(document.activeElement).toBe(last)
    ;(hit('grandmother').element as HTMLElement).focus()
    await key('b')
    expect(document.activeElement).toBe(first)
  })

  it('folds the strap with the lit stud, and has no ▾ button', async () => {
    await cottage()
    expect(w.find('[data-belt-away]').exists()).toBe(false)
    await w.get('[data-belt-switch="bag"]').trigger('click')
    expect(useBeltStore().away).toBe(true)
    await vi.waitFor(() => expect(tile('item:bread').exists()).toBe(false))
  })

  it('brings the belt back with B when it was put away', async () => {
    await cottage()
    useBeltStore().putAway()
    await vi.waitFor(() => expect(tile('item:bread').exists()).toBe(false))
    ;(hit('grandmother').element as HTMLElement).focus()
    await key('b')
    expect(useBeltStore().away).toBe(false)
    expect(document.activeElement).toBe(tile('item:bread').element)
  })

  it('opens the ring from the keyboard with Enter on a picture, focus on the first action', async () => {
    await cottage()
    ;(tile('item:bread').element as HTMLElement).focus()
    await click(tile('item:bread').element, { x: 0, y: 0 })
    expect(document.activeElement).toBe(coin('use').element)
  })

  it('does nothing for B while typing in a text box', async () => {
    await cottage()
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    await key('b')
    expect(document.activeElement).toBe(input)
  })

  it('closes the ring when its picture leaves the belt', async () => {
    const store = await cottage()
    await click(tile('item:bread').element)
    store.rawInventory = []
    store.bagEntries = []
    await flushPromises()
    expect(ring().exists()).toBe(false)
  })

  /** Carry a lantern as well as the bread, and know the Light spell. */
  function carryMore(store: Awaited<ReturnType<typeof cottage>>): void {
    store.rawInventory = [
      ...store.rawInventory,
      { name: '[item_name]lantern[/item_name]', description: 'A lamp.' },
    ]
    store.bagEntries = store.rawInventory.map((entry) => entry.name)
    store.rawSpells = [
      { name: '[spell_name]light[/spell_name]', description: 'Glow.' },
    ]
    store.spellEntries = store.rawSpells.map((entry) => entry.name)
  }
  const takeBreadIn = async (id: string): Promise<void> => {
    await click(tile('item:bread').element)
    await coin(id).trigger('click')
    await flushPromises()
  }

  it('puts focus back on the picture in hand after sending, not on what was pressed', async () => {
    await cottage()
    await takeBreadIn('usewith')
    await click(hit('grandmother').element)
    await flushPromises()
    expect(w.get('.lq-belt').element.contains(document.activeElement)).toBe(
      true,
    )
  })

  it('sends one carried thing on another from the belt', async () => {
    const store = await cottage()
    carryMore(store)
    await flushPromises()
    await takeBreadIn('usewith')
    await click(tile('item:lantern').element)
    expect(store.turns.at(-1)?.command).toBe('use bread with lantern')
    expect(useBeltStore().hand).toBeNull()
  })

  it('does nothing when a spell on the belt is pressed with something in hand', async () => {
    const store = await cottage()
    carryMore(store)
    await flushPromises()
    await takeBreadIn('usewith')
    const before = store.turns.length
    useBeltStore().show('spells')
    await flushPromises()
    await click(tile('spell:light').element)
    expect(store.turns.length).toBe(before)
    expect(useBeltStore().hand).not.toBeNull()
    expect(ring().exists()).toBe(false)
  })

  it('casts a spell on a thing: Cast on… takes it in hand and the next press sends cast <spell> on <thing>', async () => {
    const store = await cottage()
    carryMore(store)
    await flushPromises()
    useBeltStore().show('spells')
    useNarrationStore().skipAll()
    useStageSpeechStore().revealAll()
    await flushPromises()
    // The belt may be drawn again while the picture settles, which drops a press on the old one: press until the ring is up.
    await vi.waitFor(async () => {
      if (!ring().exists()) await click(tile('spell:light').element)
      expect(ring().exists()).toBe(true)
    })

    expect(
      w
        .findAll('.lq-press-ring .lq-ring-coin')
        .map((c) => c.attributes('data-ring-action')),
    ).toEqual(['cast', 'caston'])
    await coin('caston').trigger('click')
    await flushPromises()
    expect(strip()).toBe('Cast Light on…')
    await click(hit('grandmother').element)
    expect(store.turns.at(-1)?.command).toBe('cast light on grandmother')
  })

  it("drops the spell's caption with its ring as Cast is pressed, though focus goes back to the picture", async () => {
    const store = await cottage(Act1KnowingLight)
    useBeltStore().show('spells')
    useNarrationStore().skipAll()
    useStageSpeechStore().revealAll()
    await flushPromises()
    await vi.waitFor(async () => {
      if (!ring().exists()) await click(tile('spell:light').element)
      expect(ring().exists()).toBe(true)
    })
    expect(w.get('.lq-belt-caption').text()).toContain('Light')
    await coin('cast').trigger('click')
    await flushPromises()
    expect(store.turns.at(-1)?.command).toBe('cast light')
    expect(ring().exists()).toBe(false)
    expect(w.find('.lq-belt-caption').exists()).toBe(false)
    expect(document.activeElement).toBe(tile('spell:light').element)
  })

  it("drops a thing's caption with its ring as an action is pressed, and shows it again when the picture is next walked to", async () => {
    await cottage()
    await click(tile('item:bread').element)
    await coin('examine').trigger('click')
    await flushPromises()
    expect(ring().exists()).toBe(false)
    expect(w.find('.lq-belt-caption').exists()).toBe(false)
    await tile('item:bread').trigger('blur')
    await tile('item:bread').trigger('focus')
    expect(w.get('.lq-belt-caption').text()).toContain('Bread')
  })

  it('raises no caption when the ring goes from under a still mouse, only once the mouse moves on the picture', async () => {
    await cottage()
    await click(tile('item:bread').element)
    await coin('examine').trigger('click')
    await flushPromises()
    const mouse = (type: string, movementX = 0): PointerEvent =>
      new PointerEvent(type, { pointerType: 'mouse', movementX })
    tile('item:bread').element.dispatchEvent(mouse('pointerenter'))
    tile('item:bread').element.dispatchEvent(mouse('pointermove'))
    await flushPromises()
    expect(w.find('.lq-belt-caption').exists()).toBe(false)
    tile('item:bread').element.dispatchEvent(mouse('pointermove', 3))
    await flushPromises()
    expect(w.get('.lq-belt-caption').text()).toContain('Bread')
  })

  it('drops the caption when what is in hand is sent, focus back on its picture', async () => {
    await cottage()
    await takeBreadIn('usewith')
    await click(hit('grandmother').element)
    await flushPromises()
    expect(document.activeElement).toBe(tile('item:bread').element)
    expect(w.find('.lq-belt-caption').exists()).toBe(false)
  })

  it('fans the spells known for Cast on… on a carried thing', async () => {
    const store = await cottage()
    carryMore(store)
    await flushPromises()
    await click(tile('item:bread').element)
    await coin('caston').trigger('click')
    await w.get('.lq-ring-fan [role="menuitem"]').trigger('click')
    await flushPromises()
    expect(store.turns.at(-1)?.command).toBe('cast light on bread')
  })

  it('keeps the thing in hand when the bare picture is pressed', async () => {
    const store = await cottage()
    await takeBreadIn('usewith')
    const before = store.turns.length
    await click(w.get('.lq-stage-picture').element, { x: 5, y: 5 })
    expect(useBeltStore().hand).not.toBeNull()
    expect(store.turns.length).toBe(before)
  })

  it('walks through a way out and empties the hand', async () => {
    const store = await cottage()
    await takeBreadIn('usewith')
    const submit = vi.spyOn(store, 'submitCommand')
    const picture = w.get('.lq-stage-picture').element
    picture.setAttribute('data-way', 'east')
    await click(picture)
    expect(submit).toHaveBeenCalledWith('go east')
    expect(useBeltStore().hand).toBeNull()
  })

  it('only hurries the words while they are told when a picture on the belt is pressed', async () => {
    await cottage()
    const speech = useStageSpeechStore()
    const line = {
      shown: false,
      turnId: 1,
      key: 1,
      narrated: false,
      seen: false,
      carried: false,
      speaker: 'Grandmother',
      markup: 'Mind the bread.',
    } as unknown as StageLine
    speech.conversation = { with: 'grandmother', lines: [line] }
    await w.vm.$nextTick()
    await click(tile('item:bread').element)
    expect(ring().exists()).toBe(false)
    expect(line.shown).toBe(true)
    await click(tile('item:bread').element)
    expect(ring().exists()).toBe(true)
  })

  it('hurries a narrated look with no conversation when a picture on the belt is pressed', async () => {
    await cottage()
    expect(useStageSpeechStore().conversation).toBeNull()
    const narration = useNarrationStore()
    // A voice that plays until it is stopped.
    narration.setAudioFactory(() => ({
      volume: 1,
      currentTime: 0,
      onended: null,
      onerror: null,
      play: () => Promise.resolve(),
      pause: () => {},
    }))
    const voiced = (markup: string) => ({
      kind: 'block' as const,
      parts: [
        {
          markup,
          clip: {
            file: 'x.mp3',
            speaker: 'narrator',
            duration: 5,
            words: [],
          },
        },
      ],
    })
    narration.begin(77, [voiced('A table.'), voiced('A bed.')], 'act1')
    await w.vm.$nextTick()
    expect(narration.speaking(77)?.unit).toBe(0)
    await click(tile('item:bread').element)
    // The next block is read after the hurried one's short pause.
    await vi.waitFor(() => expect(narration.speaking(77)?.unit).toBe(1))
    expect(ring().exists()).toBe(false)
  })

  it.each([
    ['a change of scene', () => (useSceneStore().phase = 'out')],
    ['a pop-up', () => (useGameStore().showModal = true)],
    ['a new act', () => (useGameStore().musicActName = 'Act2')],
  ])('puts the hand down for %s', async (_name, change) => {
    await cottage()
    await takeBreadIn('usewith')
    expect(useBeltStore().hand).not.toBeNull()
    change()
    await flushPromises()
    expect(useBeltStore().hand).toBeNull()
  })

  it('lets focus go when Escape leaves a belt that had no focus before, not onto the picture', async () => {
    await cottage()
    ;(document.activeElement as HTMLElement | null)?.blur()
    await key('b')
    expect(document.activeElement).toBe(tile('item:bread').element)
    await key('Escape')
    expect(w.get('.lq-belt').element.contains(document.activeElement)).toBe(
      false,
    )
  })

  it('gives Escape on a belt reached by Tab the same way out, and forgets a stale place', async () => {
    await cottage()
    ;(hit('grandmother').element as HTMLElement).focus()
    await key('b')
    // Focus goes elsewhere, then back to the belt by Tab: the old place is forgotten.
    ;(w.get('.lq-stage-btn').element as HTMLElement).focus()
    ;(tile('item:bread').element as HTMLElement).focus()
    await key('Escape')
    expect(w.get('.lq-belt').element.contains(document.activeElement)).toBe(
      false,
    )
  })
})
