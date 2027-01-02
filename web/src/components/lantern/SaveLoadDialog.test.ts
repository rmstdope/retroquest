// @vitest-environment jsdom
import type { DesktopShell } from '@/desktop/shell'
import { emptyPicture, savedPictureOf } from '@/lantern/pictureState'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import SaveLoadDialog from './SaveLoadDialog.vue'
import { useGameStore } from '@/stores/useGameStore'
import type { SaveSlot } from '@/types/bridge'
import { setPictureProbe } from '@/lantern/roomPicture'

function slot(n: number, filled: boolean): SaveSlot {
  return filled
    ? {
        slot: n,
        act: 'Act 2',
        room: 'Forest Path',
        timestamp: null,
        quests: { completed: 3, total: 12 },
      }
    : { slot: n, act: null, room: null, timestamp: null, quests: null }
}

describe('SaveLoadDialog', () => {
  let wrapper: VueWrapper | undefined
  let slots: SaveSlot[]
  let named: SaveSlot[]
  let demo: { cards: SaveSlot[]; unreadable: boolean }

  beforeEach(() => {
    setActivePinia(createPinia())
    const game = useGameStore()
    slots = Array.from({ length: 8 }, (_, i) => slot(i + 1, i === 1))
    vi.spyOn(game, 'getSaveSlots').mockImplementation(() => slots)
    named = []
    vi.spyOn(game, 'getNamedSaves').mockImplementation(() => named)
    vi.spyOn(game, 'getQuickSave').mockReturnValue({
      ...slot(0, true),
      room: 'Village Square',
    })
    vi.spyOn(game, 'getAutosave').mockReturnValue(null)
    demo = { cards: [], unreadable: false }
    vi.spyOn(game, 'getDemoSaves').mockImplementation(() => demo)
    vi.spyOn(game, 'saveToSlot').mockImplementation((n: number) => {
      slots[n - 1] = slot(n, true)
      return true
    })
    vi.spyOn(game, 'loadSave').mockImplementation(() => {})
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  function mountDialog(mode: 'save' | 'load') {
    wrapper = mount(SaveLoadDialog, {
      props: { mode },
      attachTo: document.body,
    })
    return wrapper
  }

  function card(w: VueWrapper, badge: string) {
    const found = w
      .findAll('.lq-slot')
      .find((c) => c.get('.lq-slot-badge').text() === badge)
    if (!found) throw new Error(`No slot ${badge}`)
    return found
  }

  it('shows each save with its act, room and quests', () => {
    const w = mountDialog('save')

    expect(w.get('[role="dialog"] h2').text()).toBe('Save game')
    expect(w.findAll('.lq-slot')).toHaveLength(8)
    const filled = card(w, '2')
    expect(filled.text()).toContain('Act II')
    expect(filled.text()).toContain('Forest Path')
    expect(filled.text()).toContain('3 of 12 quests')
    expect(card(w, '1').text()).toContain('Empty slot · tap to save here')
  })

  it('lists a finished demo as Act I complete, without the act over it', () => {
    slots[1] = {
      ...slot(2, true),
      act: 'Act 1',
      room: 'Act I complete',
      finished: true,
    }
    const filled = card(mountDialog('load'), '2')

    expect(filled.get('.lq-slot-room').text()).toBe('Act I complete')
    expect(filled.get('.lq-slot-act').text()).toBe('')
    expect(filled.get('button').attributes('aria-label')).not.toContain(
      'Act I, ',
    )
  })

  it('is a pane of frosted glass, saving or loading', () => {
    for (const mode of ['save', 'load'] as const) {
      const layer = mountDialog(mode).get('.lq-dialog-layer')
      expect(layer.classes()).toContain('lq-dialog-glass')
      expect(layer.classes()).not.toContain('lq-dialog-narrow')
      wrapper?.unmount()
    }
  })

  describe('the snapshot', () => {
    const picture = savedPictureOf('Act2', {
      ...emptyPicture(),
      roomKey: 'ForestPath',
    })

    beforeEach(() => setPictureProbe(() => Promise.resolve(true)))
    afterEach(() => setPictureProbe(null))

    it('shows the room a save was made in first on its card, with the slot number on it, saving or loading', async () => {
      slots[1] = { ...slot(2, true), picture }
      for (const mode of ['save', 'load'] as const) {
        const w = mountDialog(mode)
        await flushPromises()
        const filled = card(w, '2')
        const lead = filled.get('.lq-slot-lead')
        expect(lead.element).toBe(
          filled.get('.lq-slot-btn').element.firstElementChild,
        )
        expect(lead.get('.lq-slot-thumb img').attributes('src')).toContain(
          'act2-forest-path',
        )
        expect(lead.get('.lq-slot-badge').text()).toBe('2')
        w.unmount()
      }
    })

    it("keeps the picture's place on a save that kept one, while it loads and when it is not made yet", async () => {
      setPictureProbe(() => Promise.resolve(false))
      slots[1] = { ...slot(2, true), picture }
      const w = mountDialog('load')
      await flushPromises()
      expect(card(w, '2').get('.lq-slot-lead').classes()).toContain(
        'lq-slot-pictured',
      )
      expect(card(w, '1').get('.lq-slot-lead').classes()).not.toContain(
        'lq-slot-pictured',
      )
    })

    it('shows none on an empty slot, or for a save that kept no picture', async () => {
      const w = mountDialog('load')
      await flushPromises()
      expect(card(w, '1').find('.lq-slot-thumb').exists()).toBe(false)
      expect(card(w, '2').find('.lq-slot-thumb').exists()).toBe(false)
      expect(card(w, '2').get('.lq-slot-badge').text()).toBe('2')
    })

    it('leaves the slot named as before for a screen reader', async () => {
      const before = mountDialog('load')
      const label = card(before, '2')
        .get('.lq-slot-btn')
        .attributes('aria-label')
      before.unmount()
      slots[1] = { ...slot(2, true), picture }
      const w = mountDialog('load')
      await flushPromises()
      expect(card(w, '2').get('.lq-slot-btn').attributes('aria-label')).toBe(
        label,
      )
    })
  })

  it('saves to an empty slot at once and marks it', async () => {
    const w = mountDialog('save')

    await card(w, '1').get('button').trigger('click')

    expect(useGameStore().saveToSlot).toHaveBeenCalledWith(1)
    expect(card(w, '1').text()).toContain('Just saved')
    expect(w.emitted('close')).toBeUndefined()
  })

  it('says so, and marks nothing, when a save fails', async () => {
    vi.mocked(useGameStore().saveToSlot).mockReturnValue(false)
    const w = mountDialog('save')

    await card(w, '1').get('button').trigger('click')

    expect(card(w, '1').text()).not.toContain('Just saved')
    expect(card(w, '1').text()).toContain('Empty slot')
    expect(w.get('[role="alert"]').text()).toContain('could not be saved')
    expect(w.emitted('close')).toBeUndefined()
  })

  it('closes, with no failure, when the save opens the act page waiting for narration', async () => {
    const game = useGameStore()
    game.actEndPending = true
    vi.mocked(game.saveToSlot).mockReturnValue(false)
    const w = mountDialog('save')

    await card(w, '1').get('button').trigger('click')

    expect(game.saveToSlot).toHaveBeenCalledWith(1)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('asks in the card before replacing a save', async () => {
    const w = mountDialog('save')
    const filled = card(w, '2')

    await filled.get('button').trigger('click')
    const ask = filled.get('[role="group"]')
    expect(ask.attributes('aria-label')).toBe('Replace slot 2')
    expect(ask.text()).toContain('Replace this save with your current game?')
    expect(useGameStore().saveToSlot).not.toHaveBeenCalled()

    await ask
      .findAll('button')
      .find((b) => b.text() === 'Replace')!
      .trigger('click')
    expect(useGameStore().saveToSlot).toHaveBeenCalledWith(2)
  })

  it('puts focus on Cancel when it asks', async () => {
    const w = mountDialog('save')
    const filled = card(w, '2')

    await filled.get('button').trigger('click')
    await w.vm.$nextTick()

    expect(document.activeElement?.textContent?.trim()).toBe('Cancel')
  })

  it('keeps focus on the slot after replacing it', async () => {
    const w = mountDialog('save')
    await card(w, '2').get('button').trigger('click')
    await w.vm.$nextTick()

    await card(w, '2')
      .findAll('[role="group"] button')
      .find((b) => b.text() === 'Replace')!
      .trigger('click')
    await w.vm.$nextTick()

    expect(document.activeElement).toBe(card(w, '2').get('button').element)
  })

  it('cancels the question with Escape before closing', async () => {
    const w = mountDialog('save')
    const filled = card(w, '2')
    await filled.get('button').trigger('click')
    await w.vm.$nextTick()

    await filled.get('.lq-ask-cancel').trigger('keydown', { key: 'Escape' })

    expect(filled.find('[role="group"]').exists()).toBe(false)
    expect(w.emitted('close')).toBeUndefined()
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(card(w, '2').get('button').element)
  })

  it('cancels the question', async () => {
    const w = mountDialog('save')
    const filled = card(w, '2')
    await filled.get('button').trigger('click')

    await filled
      .findAll('[role="group"] button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')

    expect(filled.find('[role="group"]').exists()).toBe(false)
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(card(w, '2').get('button').element)
  })

  it('lists the quick save first when loading, and empty slots cannot be picked', () => {
    const w = mountDialog('load')

    expect(w.get('[role="dialog"] h2').text()).toBe('Load game')
    const badges = w.findAll('.lq-slot-badge').map((b) => b.text())
    expect(badges[0]).toBe('Q')
    expect(badges).toHaveLength(9)
    expect(card(w, '1').get('button').attributes()).toHaveProperty('disabled')
  })

  it('loads after asking, then closes', async () => {
    const w = mountDialog('load')
    const quick = card(w, 'Q')
    await quick.get('button').trigger('click')
    expect(quick.get('[role="group"]').text()).toContain(
      'Anything since your last save is lost.',
    )

    await quick
      .findAll('[role="group"] button')
      .find((b) => b.text() === 'Load')!
      .trigger('click')

    expect(useGameStore().loadSave).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ slot: 0 }),
    )
    expect(w.emitted('done')).toHaveLength(1)
  })

  it('loads a slot', async () => {
    const w = mountDialog('load')
    const filled = card(w, '2')
    await filled.get('button').trigger('click')

    await filled
      .findAll('[role="group"] button')
      .find((b) => b.text() === 'Load')!
      .trigger('click')

    expect(useGameStore().loadSave).toHaveBeenCalledWith(
      expect.objectContaining({ slot: 2 }),
    )
  })

  it('loads an older quick save that has no details', async () => {
    vi.mocked(useGameStore().getQuickSave).mockReturnValue(slot(0, false))
    const w = mountDialog('load')
    const quick = card(w, 'Q')

    expect(quick.get('button').attributes()).not.toHaveProperty('disabled')
    expect(quick.get('button').attributes('aria-label')).toBe(
      'Load the quick save',
    )
    await quick.get('button').trigger('click')
    await quick
      .findAll('[role="group"] button')
      .find((b) => b.text() === 'Load')!
      .trigger('click')

    expect(useGameStore().loadSave).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ slot: 0 }),
    )
  })

  it('names a card with its quests and time', () => {
    slots[1] = { ...slot(2, true), timestamp: new Date().toISOString() }
    const w = mountDialog('load')

    expect(card(w, '2').get('button').attributes('aria-label')).toMatch(
      /^Load slot 2: Act II, Forest Path, 3 of 12 quests, Today · \d\d:\d\d$/,
    )
  })

  it('says where the saves are kept', () => {
    expect(mountDialog('save').text()).toContain(
      'Saves are kept in this browser only.',
    )
  })

  describe('in the desktop game', () => {
    beforeEach(() => {
      window.desktopShell = {} as DesktopShell
    })
    afterEach(() => {
      delete window.desktopShell
    })

    it('says the saves are kept on this computer', () => {
      for (const mode of ['save', 'load'] as const) {
        const text = mountDialog(mode).text()
        expect(text).toContain('Saves are kept on this computer.')
        expect(text).not.toContain('browser')
      }
    })

    it("blames this computer's storage when a save fails", async () => {
      vi.mocked(useGameStore().saveToSlot).mockReturnValue(false)
      const w = mountDialog('save')

      await card(w, '1').get('button').trigger('click')

      expect(w.get('[role="alert"]').text()).toBe(
        "Your game could not be saved: this computer's storage is full or blocked.",
      )
    })
  })

  describe('a save from an older version', () => {
    const REASON = "Made by an older version · can't be loaded"

    beforeEach(() => {
      slots[2] = {
        slot: 3,
        act: 'Act 3',
        room: 'The Whispering Marsh',
        timestamp: null,
        quests: null,
        outdated: true,
      }
      vi.mocked(useGameStore().getQuickSave).mockReturnValue({
        ...slot(0, true),
        outdated: true,
      })
    })

    it('is dimmed with its reason and cannot be picked when loading', async () => {
      const w = mountDialog('load')
      const old = card(w, '3')

      expect(old.classes()).toContain('lq-slot-old')
      expect(old.text()).toContain('Act III')
      expect(old.text()).toContain('The Whispering Marsh')
      expect(old.get('.lq-slot-why').text()).toBe(REASON)
      expect(old.find('.lq-slot-lock').exists()).toBe(true)
      expect(old.get('button').attributes()).toHaveProperty('disabled')
      expect(old.get('button').attributes('aria-label')).toBe(
        `Load slot 3: Act III, The Whispering Marsh. ${REASON}`,
      )
      expect(card(w, 'Q').get('button').attributes()).toHaveProperty('disabled')
      expect(card(w, 'Q').get('.lq-slot-why').text()).toBe(REASON)

      await old.get('button').trigger('click')
      expect(old.find('[role="group"]').exists()).toBe(false)
      expect(useGameStore().loadSave).not.toHaveBeenCalled()
    })

    it('leaves loadable saves and the top line as they are', () => {
      const w = mountDialog('load')

      expect(w.get('.lq-intro').text()).toBe('Pick a save to go back to.')
      const good = card(w, '2')
      expect(good.classes()).not.toContain('lq-slot-old')
      expect(good.find('.lq-slot-why').exists()).toBe(false)
      expect(good.get('button').attributes()).not.toHaveProperty('disabled')
    })

    it('asks before replacing it when saving, and is a normal save after', async () => {
      const w = mountDialog('save')
      const old = card(w, '3')

      expect(old.get('.lq-slot-why').text()).toBe(REASON)
      expect(old.get('button').attributes()).not.toHaveProperty('disabled')
      await old.get('button').trigger('click')
      const ask = old.get('[role="group"]')
      expect(ask.text()).toContain('Replace this save with your current game?')
      expect(useGameStore().saveToSlot).not.toHaveBeenCalled()

      await ask
        .findAll('button')
        .find((b) => b.text() === 'Replace')!
        .trigger('click')

      expect(useGameStore().saveToSlot).toHaveBeenCalledWith(3)
      expect(card(w, '3').classes()).not.toContain('lq-slot-old')
      expect(card(w, '3').text()).toContain('Just saved')
    })
  })

  describe('opened from the title page', () => {
    it('loads a picked save at once, with no question', async () => {
      const game = useGameStore()
      const load = vi.spyOn(game, 'loadFromTitle').mockReturnValue(true)
      const w = mount(SaveLoadDialog, {
        props: { mode: 'load', fromTitle: true },
        attachTo: document.body,
      })
      wrapper = w
      await w.get('[data-slot="2"] .lq-slot-btn').trigger('click')

      expect(load).toHaveBeenCalledWith(expect.objectContaining({ slot: 2 }))
      expect(w.find('.lq-ask').exists()).toBe(false)
      expect(w.emitted('close')).toHaveLength(1)
    })

    it('loads the quick save as slot 0', async () => {
      const game = useGameStore()
      const load = vi.spyOn(game, 'loadFromTitle').mockReturnValue(true)
      const w = mount(SaveLoadDialog, {
        props: { mode: 'load', fromTitle: true },
        attachTo: document.body,
      })
      wrapper = w
      await w.get('[data-slot="0"] .lq-slot-btn').trigger('click')
      expect(load).toHaveBeenCalledWith(expect.objectContaining({ slot: 0 }))
    })

    it('stays open and says why when the load fails', async () => {
      const game = useGameStore()
      vi.spyOn(game, 'loadFromTitle').mockImplementation(() => {
        game.titleLoadError = 'No save file found.'
        return false
      })
      const w = mount(SaveLoadDialog, {
        props: { mode: 'load', fromTitle: true },
        attachTo: document.body,
      })
      wrapper = w
      await w.get('[data-slot="2"] .lq-slot-btn').trigger('click')

      expect(w.emitted('close')).toBeUndefined()
      expect(w.get('[role="alert"]').text()).toBe('No save file found.')
    })
  })
  describe('the autosave', () => {
    const auto = (more: Partial<SaveSlot> = {}): SaveSlot => ({
      slot: -2,
      act: 'Act 1',
      room: 'Village Chapel',
      timestamp: new Date().toISOString(),
      quests: { completed: 1, total: 11 },
      ...more,
    })

    beforeEach(() => {
      vi.mocked(useGameStore().getAutosave).mockReturnValue(auto())
    })

    it('is the first card when loading, ahead of the quick save and the slots', () => {
      const w = mountDialog('load')

      const badges = w.findAll('.lq-slot-badge').map((b) => b.text())
      expect(badges.slice(0, 2)).toEqual(['A', 'Q'])
      expect(badges).toHaveLength(10)
      const first = card(w, 'A')
      expect(first.get('.lq-slot-badge').classes()).toContain('lq-slot-quick')
      expect(first.get('.lq-slot-act').text()).toBe('Autosave · Act I')
      expect(first.get('.lq-slot-room').text()).toBe('Village Chapel')
      expect(first.text()).toContain('1 of 11 quests')
      expect(first.get('button').attributes('aria-label')).toMatch(
        /^Load the autosave: Act I, Village Chapel, 1 of 11 quests, Today · \d\d:\d\d$/,
      )
    })

    it('is never called the quick save, even with no room kept', () => {
      vi.mocked(useGameStore().getAutosave).mockReturnValue(
        auto({ room: null }),
      )
      const first = card(mountDialog('load'), 'A')
      expect(first.get('.lq-slot-room').text()).toBe('Autosave')
    })

    it('has the ring when it is the newest save', () => {
      const w = mountDialog('load')
      expect(
        card(w, 'A').get('button').attributes('data-autofocus'),
      ).toBeDefined()
    })

    it('is not listed when saving', () => {
      const w = mountDialog('save')
      expect(w.findAll('.lq-slot-badge').map((b) => b.text())).not.toContain(
        'A',
      )
      expect(w.findAll('.lq-slot')).toHaveLength(8)
    })

    it('asks before loading, as the quick save does', async () => {
      const w = mountDialog('load')
      const first = card(w, 'A')
      await first.get('button').trigger('click')
      expect(first.get('[role="group"]').text()).toContain(
        'Load this save? Anything since your last save is lost.',
      )
      await first
        .findAll('[role="group"] button')
        .find((b) => b.text() === 'Load')!
        .trigger('click')

      expect(useGameStore().loadSave).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ slot: -2 }),
      )
    })

    it('cannot be picked when an older version made it', () => {
      vi.mocked(useGameStore().getAutosave).mockReturnValue(
        auto({ outdated: true }),
      )
      const first = card(mountDialog('load'), 'A')
      expect(first.get('button').attributes()).toHaveProperty('disabled')
      expect(first.text()).toContain(
        "Made by an older version · can't be loaded",
      )
    })
  })

  describe('saves you named', () => {
    const mirrors: SaveSlot = {
      slot: -1,
      name: 'before-the-mirrors',
      act: 'Act 3',
      room: 'Mount Ember',
      timestamp: new Date(2026, 9, 19, 14, 51).toISOString(),
      quests: { completed: 5, total: 7 },
    }
    const oldrun: SaveSlot = {
      slot: -1,
      name: 'oldrun',
      act: null,
      room: null,
      timestamp: new Date(2026, 10, 3, 20, 5).toISOString(),
      quests: null,
    }

    function namedCard(w: VueWrapper, name: string) {
      const found = w
        .findAll('.lq-named .lq-slot')
        .find((c) => c.text().includes(name))
      if (!found) throw new Error(`No named save ${name}`)
      return found
    }

    it('shows no heading and no list when there are none', () => {
      const w = mountDialog('load')
      expect(w.find('.lq-named').exists()).toBe(false)
      expect(w.text()).not.toContain('Saves you named')
    })

    it('lists them under a heading, in the order given, below the slots', () => {
      named = [mirrors, oldrun]
      const w = mountDialog('load')
      expect(w.get('h3').text()).toBe('Saves you named')
      const cards = w.findAll('.lq-named .lq-slot')
      expect(cards).toHaveLength(2)
      expect(cards[0].get('.lq-slot-badge').text()).toBe('✎')
      expect(cards[0].text()).toContain('before-the-mirrors')
      expect(cards[0].text()).toContain('Act III · Mount Ember')
      expect(cards[0].text()).toContain('5 of 7 quests')
      expect(cards[0].text()).toContain('14:51')
      expect(w.findAll('.lq-slots')[0].findAll('.lq-slot')).toHaveLength(9)
    })

    it('names the card for screen readers, with and without details', () => {
      named = [mirrors, oldrun]
      const w = mountDialog('load')
      expect(
        namedCard(w, 'before-the-mirrors')
          .get('button')
          .attributes('aria-label'),
      ).toMatch(
        /^Load before-the-mirrors: Act III, Mount Ember, 5 of 7 quests, .*14:51$/,
      )
      expect(
        namedCard(w, 'oldrun').get('button').attributes('aria-label'),
      ).toMatch(/^Load oldrun: 3 Nov · 20:05$/)
    })

    it('shows the name and the time only for a save made before details were kept', () => {
      named = [oldrun]
      const w = mountDialog('load')
      const c = namedCard(w, 'oldrun')
      expect(c.findAll('.lq-slot-meta')).toHaveLength(1)
      expect(c.get('.lq-slot-meta').text()).toBe('3 Nov · 20:05')
      expect(c.find('.lq-track').exists()).toBe(false)
    })

    it('puts focus back on the card when its question is cancelled', async () => {
      named = [mirrors]
      const w = mountDialog('load')
      const c = namedCard(w, 'before-the-mirrors')
      await c.get('button').trigger('click')
      await c.get('.lq-ask-cancel').trigger('click')
      await flushPromises()
      expect(document.activeElement).toBe(c.get('.lq-slot-btn').element)
    })

    it('is not listed when saving', () => {
      named = [mirrors]
      const w = mountDialog('save')
      expect(w.find('.lq-named').exists()).toBe(false)
    })

    it('asks first in the game, with focus on Cancel, then loads by name', async () => {
      named = [mirrors]
      const w = mountDialog('load')
      const c = namedCard(w, 'before-the-mirrors')
      await c.get('button').trigger('click')
      expect(c.get('[role="group"]').attributes('aria-label')).toBe(
        'Load before-the-mirrors',
      )
      expect(c.get('.lq-ask-text').text()).toBe(
        'Load this save? Anything since your last save is lost.',
      )
      expect(document.activeElement?.textContent?.trim()).toBe('Cancel')
      await c
        .findAll('[role="group"] button')
        .find((b) => b.text() === 'Load')!
        .trigger('click')
      expect(useGameStore().loadSave).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'before-the-mirrors' }),
      )
      expect(w.emitted('done')).toHaveLength(1)
    })

    it('cancels the question with Escape before closing', async () => {
      named = [mirrors]
      const w = mountDialog('load')
      const c = namedCard(w, 'before-the-mirrors')
      await c.get('button').trigger('click')
      await c.get('[role="group"]').trigger('keydown', { key: 'Escape' })
      expect(c.find('[role="group"]').exists()).toBe(false)
      expect(w.emitted('close')).toBeUndefined()
    })

    it('loads at once from the title page, by name', async () => {
      named = [mirrors]
      const game = useGameStore()
      const load = vi.spyOn(game, 'loadFromTitle').mockReturnValue(true)
      const w = mount(SaveLoadDialog, {
        props: { mode: 'load', fromTitle: true },
        attachTo: document.body,
      })
      wrapper = w
      await namedCard(w, 'before-the-mirrors').get('button').trigger('click')
      expect(load).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'before-the-mirrors' }),
      )
      expect(w.find('.lq-ask').exists()).toBe(false)
      expect(w.emitted('close')).toHaveLength(1)
    })

    it('stays open and shows the line when a title load fails', async () => {
      named = [mirrors]
      const game = useGameStore()
      vi.spyOn(game, 'loadFromTitle').mockImplementation(() => {
        game.titleLoadError = 'No save file found.'
        return false
      })
      const w = mount(SaveLoadDialog, {
        props: { mode: 'load', fromTitle: true },
        attachTo: document.body,
      })
      wrapper = w
      await namedCard(w, 'before-the-mirrors').get('button').trigger('click')
      expect(w.emitted('close')).toBeUndefined()
      expect(w.get('[role="alert"]').text()).toBe('No save file found.')
    })

    it('dims one from an older version, with its reason, and cannot be picked', () => {
      named = [{ ...mirrors, outdated: true }]
      const w = mountDialog('load')
      const c = namedCard(w, 'before-the-mirrors')
      expect(c.classes()).toContain('lq-slot-old')
      expect(c.text()).toContain("Made by an older version · can't be loaded")
      expect(c.text()).toContain('⊘')
      expect(c.get('button').attributes()).toHaveProperty('disabled')
      expect(c.get('button').attributes('aria-label')).toMatch(
        /\. Made by an older version · can't be loaded$/,
      )
    })
  })

  describe("the demo's saves", () => {
    const finished: SaveSlot = {
      slot: -2,
      act: 'Act 1',
      room: 'Act I complete',
      timestamp: '2026-10-18T21:14:00.000Z',
      quests: { completed: 11, total: 11 },
      demo: true,
      finished: true,
    }
    const first: SaveSlot = {
      slot: 1,
      act: 'Act 1',
      room: "Blacksmith's Forge",
      timestamp: '2026-10-17T20:02:00.000Z',
      quests: null,
      demo: true,
    }

    /** The headings of the window's groups, top to bottom. */
    const headings = (w: VueWrapper): string[] =>
      w.findAll('h3').map((h) => h.text())

    it('come last, under their own heading', () => {
      named = [{ ...slot(-1, true), name: 'mine' }]
      demo.cards = [finished, first]
      const w = mountDialog('load')

      expect(headings(w)).toEqual(['Saves you named', 'From the demo'])
      const cards = w.findAll('ul').at(-1)!.findAll('.lq-slot')
      expect(cards.map((c) => c.get('.lq-slot-badge').text())).toEqual([
        'A',
        '1',
      ])
      expect(cards[0].get('.lq-slot-act').text()).toBe('Autosave')
      expect(cards[0].get('.lq-slot-room').text()).toBe('Act I complete')
      expect(cards[1].text()).not.toContain('From the demo')
    })

    it('are told apart from the own saves by a screen reader', () => {
      demo.cards = [first]
      const w = mountDialog('load')

      const labels = w
        .findAll('.lq-slot-btn')
        .map((b) => b.attributes('aria-label'))
      expect(labels.at(-1)).toContain('Load slot 1 from the demo:')
      expect(labels.filter((l) => l?.includes('from the demo'))).toHaveLength(1)
      expect(w.findAll('ul').at(-1)!.attributes('aria-label')).toBe(
        'From the demo',
      )
    })

    it('load as the demo card they are', async () => {
      demo.cards = [first]
      const w = mountDialog('load')

      await w.findAll('.lq-slot-btn').at(-1)!.trigger('click')
      expect(w.get('.lq-ask').attributes('aria-label')).toBe(
        'Load slot 1 from the demo',
      )
      await w.get('.lq-ask-ok').trigger('click')

      expect(useGameStore().loadSave).toHaveBeenCalledWith(first)
    })

    it('are never offered to be saved over', () => {
      demo = { cards: [first], unreadable: true }
      const w = mountDialog('save')

      expect(headings(w)).toEqual([])
      expect(w.text()).not.toContain('demo')
    })

    it('say nothing when there are none', () => {
      const w = mountDialog('load')

      expect(headings(w)).toEqual([])
    })

    it.each([[[]], [[first]]])(
      'say under the heading that something could not be read',
      (cards: SaveSlot[]) => {
        demo = { cards, unreadable: true }
        const w = mountDialog('load')

        expect(headings(w)).toEqual(['From the demo'])
        expect(w.get('h3 + p').text()).toBe(
          "The demo's progress could not be read.",
        )
        expect(w.findAll('.lq-slot')).toHaveLength(9 + cards.length)
      },
    )
  })
})
