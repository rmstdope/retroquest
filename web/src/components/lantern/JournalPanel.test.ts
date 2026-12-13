// @vitest-environment jsdom
import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
  onTestFinished,
} from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import JournalPanel from './JournalPanel.vue'
import { useGameStore } from '@/stores/useGameStore'
import { useFlightStore } from '@/stores/useFlightStore'
import type { QuestSummary } from '@/types/bridge'

/** A journal quest as the engine's quest list hands it over. */
function quest(
  name: string,
  main: boolean,
  done: boolean,
  latest: string,
): QuestSummary {
  return { name, main, done, details: { kind: 'journal', latest, earlier: [] } }
}

describe('JournalPanel', () => {
  let wrapper: VueWrapper | undefined
  let submit: ReturnType<typeof vi.fn<(command: string) => void>>
  let markSeen: ReturnType<
    typeof vi.fn<(tab: 'bag' | 'spells' | 'quests') => void>
  >

  beforeEach(() => {
    setActivePinia(createPinia())
    const game = useGameStore()
    game.acceptInput = true
    game.rawInventory = [
      { name: '[item_name]bread[/item_name]', description: 'A small loaf.' },
      { name: '[item_name]2 apple[/item_name]', description: 'Crisp.' },
    ]
    game.rawSpells = [
      {
        name: '[spell_name]revive[/spell_name]',
        description: 'Restores life.',
      },
    ]
    game.activeQuests = [
      quest(
        'Shadows over Willowbrook',
        true,
        false,
        'Elior dreams of a [character_name]shadowy figure[/character_name].',
      ),
      quest('Know your village', false, false, 'Explore Willowbrook.'),
    ]
    game.completedQuests = [quest('Hint of magic', false, true, 'Done.')]
    submit = vi.fn<(command: string) => void>()
    markSeen = vi.fn<(tab: 'bag' | 'spells' | 'quests') => void>()
    vi.spyOn(game, 'submitCommand').mockImplementation(submit)
    vi.spyOn(game, 'markSeen').mockImplementation(markSeen)
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  function mountJournal(tab: 'bag' | 'spells' | 'quests' = 'bag') {
    wrapper = mount(JournalPanel, { props: { tab } })
    return wrapper
  }

  function rowToggle(w: VueWrapper, name: string) {
    const found = w
      .findAll('button[aria-expanded]')
      .find((b) => b.get('.lq-row-name').text().startsWith(name))
    if (!found) throw new Error(`No row toggle for ${name}`)
    return found
  }

  it('holds back a gained thing and a spell until their flights land', async () => {
    const flights = useFlightStore()
    flights.owe([
      { kind: 'item', name: 'bread', count: 1 },
      { kind: 'spell', name: 'revive', count: 1 },
    ])
    const names = (w: VueWrapper) =>
      w.findAll('.lq-row-name').map((n) => n.text())
    const bag = mountJournal('bag')
    const spells = mount(JournalPanel, { props: { tab: 'spells' } })
    onTestFinished(() => spells.unmount())
    expect(names(bag)).toEqual(['Apple ×2'])
    expect(names(spells)).toEqual([])

    flights.clear()
    await flushPromises()

    expect(names(bag)).toEqual(['Bread', 'Apple ×2'])
    expect(names(spells)).toEqual(['Revive'])
  })

  it('lists the bag with display names and stack counts', () => {
    const w = mountJournal()

    const names = w.findAll('.lq-row-name').map((n) => n.text())
    expect(names).toEqual(['Bread', 'Apple ×2'])
    expect(w.text()).toContain('A small loaf.')
  })

  it('uses a bag item from its row', async () => {
    const w = mountJournal()

    await w.get('button[aria-label="Use Apple"]').trigger('click')

    expect(submit).toHaveBeenCalledWith('use apple')
  })

  it('casts a spell from its row', async () => {
    const w = mountJournal('spells')

    await w.get('button[aria-label="Cast Revive"]').trigger('click')

    expect(submit).toHaveBeenCalledWith('cast revive')
  })

  it('marks the open tab seen when something new arrives in it', async () => {
    const w = mountJournal()

    useGameStore().bagHasNew = true
    await w.vm.$nextTick()

    expect(markSeen).toHaveBeenCalledWith('bag')
  })

  it('lists active quests with the main quest marked, then done ones', async () => {
    const w = mountJournal('quests')

    const names = w.findAll('.lq-quest-name').map((n) => n.text())
    expect(names).toEqual([
      'Shadows over Willowbrook',
      'Know your village',
      'Hint of magic',
    ])
    expect(w.findAll('.lq-badge-main')).toHaveLength(1)
    expect(w.findAll('.lq-badge-done')).toHaveLength(1)
  })

  it("opens a quest's details", async () => {
    const w = mountJournal('quests')
    const row = w.findAll('.lq-quest-row')[0]
    expect(row.attributes('aria-haspopup')).toBe('dialog')

    await row.trigger('click')

    expect(useGameStore().shownQuest).toBe('Shadows over Willowbrook')
  })

  it('disables the row actions while the game is not accepting input', () => {
    useGameStore().acceptInput = false
    const w = mountJournal()

    expect(w.get('button[aria-label="Use Bread"]').attributes()).toHaveProperty(
      'disabled',
    )
  })

  it('says when the bag is empty', () => {
    useGameStore().rawInventory = []
    expect(mountJournal().text()).toContain('Your bag is empty')
  })

  it('expands a bag row to show the whole description', async () => {
    const w = mountJournal()
    const toggle = rowToggle(w, 'Bread')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(w.find('.lq-row-note-full').exists()).toBe(false)

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(w.get('.lq-row-note-full').text()).toBe('A small loaf.')
  })

  it('expands a spell row too', async () => {
    const w = mountJournal('spells')

    await rowToggle(w, 'Revive').trigger('click')

    expect(w.get('.lq-row-note-full').text()).toBe('Restores life.')
  })

  it('names a row toggle by what it shows, so the description is read out', () => {
    const w = mountJournal()
    const apple = rowToggle(w, 'Apple')

    expect(apple.attributes('aria-label')).toBeUndefined()
    expect(apple.text()).toContain('×2')
    expect(apple.text()).toContain('Crisp.')
  })

  it('is headed by its tab', () => {
    const w = mountJournal('spells')

    expect(w.get('h2').text()).toBe('Spells')
  })

  it('marks the shown tab seen', () => {
    useGameStore().spellsHaveNew = true
    mountJournal('spells')

    expect(markSeen).toHaveBeenCalledWith('spells')
  })

  it('follows a change of tab', async () => {
    const w = mountJournal('bag')

    await w.setProps({ tab: 'quests' })

    expect(w.get('h2').text()).toBe('Quests')
    expect(w.findAll('.lq-quest-name')).toHaveLength(3)
  })

  it('opens a quest asked for from the story', async () => {
    wrapper = mount(JournalPanel, {
      props: { tab: 'quests' },
      attachTo: document.body,
    })
    const game = useGameStore()

    game.questToOpen = 'Know your village'
    await flushPromises()

    const row = wrapper
      .findAll('.lq-quest-row')
      .find((b) => b.text().includes('Know your village'))!
    // Focus on its row first, so closing the details comes back to it.
    expect(document.activeElement).toBe(row.element)
    expect(game.shownQuest).toBe('Know your village')
    expect(game.questToOpen).toBe(null)
  })
})
