// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import BeltOfPictures from './BeltOfPictures.vue'
import DragGhost from './DragGhost.vue'
import { useBridge } from '@/composables/useBridge'
import { useGameStore } from '@/stores/useGameStore'
import { useTutorialSwitchStore } from '@/stores/useTutorialSwitchStore'
import { appStorage } from '@/storage/appStorage'
import { useArrivalStore } from '@/stores/useArrivalStore'
import { useSceneStore } from '@/stores/useSceneStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'
import { useBeltStore } from '@/stores/useBeltStore'

/** A laptop (a wide window with a mouse) or a tall screen. */
function screen(wide: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches:
        query.includes('reduce') ||
        query.includes('pointer: fine') ||
        (wide && query.includes('min-width')),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

/** The tutorial of a new game, over the real first act. */
describe('LanternLayout: the tutorial', () => {
  let w: VueWrapper

  beforeEach(() => {
    appStorage.removeItem('retroquest_tutorial')
    setActivePinia(createPinia())
    // jsdom plays no sound.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  })
  afterEach(() => {
    w.unmount()
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const settle = async (): Promise<void> => {
    await flushPromises()
    const speech = useStageSpeechStore()
    const arrival = useArrivalStore()
    // As a press does: the room's title settles, and what is told is read on.
    window.dispatchEvent(new Event('pointerdown'))
    const scene = useSceneStore()
    for (let i = 0; i < 20; i++) {
      if (speech.sceneChange) speech.changeSceneNow()
      else if (scene.turn !== null)
        // Enter brings the new room up at once.
        document.body.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
        )
      else if (arrival.active || arrival.holding) arrival.clear()
      else break
      await flushPromises()
    }
    await flushPromises()
  }

  async function newGame(wide: boolean): Promise<void> {
    screen(wide)
    const game = useGameStore()
    game.setBridge(useBridge())
    await game.initGame()
    w = mount(LanternLayout, { attachTo: document.body })
    await flushPromises()
    await w.get('.lq-title-start, [data-start]').trigger('click')
    await flushPromises()
    game.continueChapter()
    await settle()
  }

  const note = (): string =>
    document.querySelector('.lq-tutorial-note')?.textContent ?? ''
  const shut = (selector: string): boolean =>
    !!document.querySelector(selector)?.closest('[inert]')
  const press = async (key: string): Promise<void> => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
    await settle()
  }
  const command = async (text: string): Promise<void> => {
    useGameStore().submitCommand(text)
    await settle()
  }

  /** Through the Dream's three notes. */
  async function wake(): Promise<void> {
    await command('examine man')
    await command('look')
    await command('talk to voice')
  }

  it('opens the first note in the Dream and shuts all but what it points at', async () => {
    await newGame(true)
    expect(note()).toContain('Tutorial · looking')
    expect(shut('[data-button="menu"]')).toBe(true)
    expect(shut('.lq-name-btn')).toBe(true)
    expect(shut('.lq-tutorial-off')).toBe(false)
    expect(document.querySelector('.lq-f1-note')).toBeNull()
  })

  it('does nothing on F1, Escape, J, Q or M under a picture note', async () => {
    await newGame(true)
    for (const key of ['F1', 'Escape', 'j', 'q', 'm', 'F2']) await press(key)
    expect(document.querySelector('.lq-type-input')).toBeNull()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.querySelector('.lq-quests-pane')).toBeNull()
  })

  it('moves on from looking to the place name to talking, and to quests on waking', async () => {
    await newGame(true)
    await command('examine man')
    expect(note()).toContain('Tutorial · the place name')
    expect(shut('.lq-name-btn')).toBe(false)
    await command('hint')
    expect(note()).toContain('Tutorial · talking')
    await command('talk to voice')
    expect(note()).toContain('Open the menu at the top')
  })

  it('leads to Quests through the menu, then waits for the menu to close', async () => {
    await newGame(true)
    await wake()
    expect(shut('[data-button="menu"]')).toBe(false)
    await press('Escape')
    expect(shut('[data-entry="quests"]')).toBe(false)
    expect(shut('[data-entry="journal"]')).toBe(true)
    expect(document.querySelector('.lq-tutorial-left')).not.toBeNull()
    await press('q')
    expect(document.querySelector('.lq-quests-pane')).not.toBeNull()
    expect(note()).toBe('')
    expect(document.querySelector('[data-tutorial-dim]')).toBeNull()
  })

  it('rings the Quests tab on a tall screen', async () => {
    await newGame(false)
    await wake()
    expect(note()).toContain('Press Quests to see')
    expect(shut('[data-section="quests"]')).toBe(false)
    expect(shut('[data-section="map"]')).toBe(true)
  })

  it('turns off from a note, opening everything', async () => {
    await newGame(true)
    await w.get('.lq-tutorial-off').trigger('click')
    await flushPromises()
    expect(note()).toBe('')
    expect(document.querySelector('.lq-toast')?.textContent).toContain(
      'Tutorial turned off. You can turn it back on in Settings.',
    )
    expect(useTutorialSwitchStore().on).toBe(false)
    expect(document.querySelector('[data-tutorial-dim]')).toBeNull()
    expect(document.querySelector('[inert]')).toBeNull()
    await press('F1')
    expect(document.querySelector('.lq-type-input')).not.toBeNull()
  })

  it('tells the settings that a game turned off mid-way waits for the next one', async () => {
    await newGame(true)
    await w.get('.lq-tutorial-off').trigger('click')
    await flushPromises()
    useTutorialSwitchStore().on = true
    await w.get('[data-button="menu"]').trigger('click')
    await settle()
    await w
      .findAll('.lq-menu-entry')
      .find((entry) => entry.text().includes('Settings'))!
      .trigger('click')
    await flushPromises()
    expect(
      document.querySelector('[data-stop="tutorial"]')?.textContent,
    ).toContain('From your next new game')
  })

  /** Wait for the note headed `heading`, reading on meanwhile (a gain flies first). */
  async function noteUp(heading: string): Promise<void> {
    await vi.waitFor(
      async () => {
        // jsdom tells no line on the picture by itself.
        useStageSpeechStore().revealAll()
        await settle()
        expect(note()).toContain(heading)
      },
      { timeout: 8000, interval: 200 },
    )
  }
  const gotIt = async (): Promise<void> => {
    await w.get('.lq-tutorial-got').trigger('click')
    await settle()
  }
  const picture = (key: string): string => `[data-belt-pic="${key}"]`

  it('explains items, then casting, switching and folding', async () => {
    await newGame(false)
    await wake()
    await w.get('[data-section="quests"]').trigger('click')
    await settle()
    await w.get('[data-section="story"]').trigger('click')
    await settle()
    expect(note()).toContain('Tutorial · taking')
    const belt = useBeltStore()
    belt.putAway()
    await command('take bread')
    await noteUp('Tutorial · using items')
    expect(belt.away).toBe(false)
    expect(belt.list).toBe('bag')
    expect(shut(picture('item:bread'))).toBe(false)
    expect(shut('[data-belt-switch="spells"]')).toBe(true)
    await press('b')
    await press('b')
    expect(belt.list).toBe('bag')
    // A drag would be Use with… by another way.
    const strap = w.findComponent(BeltOfPictures)
    strap.vm.$emit('lift', strap.vm.pictureFor('item:bread'), {
      x: 10,
      y: 10,
      pointerType: 'mouse',
    })
    await flushPromises()
    expect(w.findComponent(DragGhost).exists()).toBe(false)
    await gotIt()
    expect(note()).toBe('')
    // Folded again: the casting note unfolds it on the Spells.
    belt.putAway()

    for (const text of [
      'use lantern',
      'talk to grandmother',
      "use Elior's Journal",
      'talk to grandmother',
    ])
      await command(text)
    // No note while the quest update that follows her words is still shown.
    const arrival = useArrivalStore()
    await vi.waitFor(
      async () => {
        useStageSpeechStore().revealAll()
        await flushPromises()
        // The spell's own news comes first.
        if (arrival.newsUp?.spell) {
          expect(note()).toBe('')
          arrival.next()
          await flushPromises()
        }
        expect(arrival.newsUp?.spell).toBe(false)
      },
      { timeout: 8000, interval: 50 },
    )
    expect(note()).toBe('')
    await noteUp('Tutorial · casting spells')
    expect(belt.away).toBe(false)
    expect(belt.list).toBe('spells')
    expect(shut(picture('spell:revive'))).toBe(false)
    expect(shut('[data-belt-switch="spells"]')).toBe(true)
    await press('b')
    await press('b')
    expect(belt.list).toBe('spells')

    await gotIt()
    expect(note()).toContain('Tutorial · Bag and Spells')
    expect(shut('[data-belt-switch="bag"]')).toBe(false)
    expect(shut('[data-belt-switch="spells"]')).toBe(false)
    expect(shut(picture('spell:revive'))).toBe(true)
    // The strap folds and unfurls in its own time, and takes no press meanwhile.
    const still = (): Promise<void> =>
      new Promise((done) => setTimeout(done, 700))
    await still()
    await w.get('[data-belt-switch="bag"]').trigger('click')
    await vi.waitFor(() => expect(belt.list).toBe('bag'), { timeout: 3000 })
    await still()
    await w.get('[data-belt-switch="bag"]').trigger('click')
    await settle()
    expect(belt.away).toBe(true)
    expect(note()).toContain('Tutorial · Bag and Spells')

    // Folded under the second note: the third unfolds it on the list last shown.
    await gotIt()
    expect(note()).toContain('Tutorial · folding away')
    expect(belt.away).toBe(false)
    expect(belt.list).toBe('bag')
    await still()
    await w.get('[data-belt-switch="bag"]').trigger('click')
    await settle()
    expect(belt.away).toBe(true)
    expect(note()).toContain('Tutorial · folding away')

    await gotIt()
    expect(note()).toContain('Tutorial · moving')
    expect(belt.away).toBe(true)
  }, 40_000)
})
