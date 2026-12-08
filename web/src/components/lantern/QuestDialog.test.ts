// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import QuestDialog from './QuestDialog.vue'
import LanternDialog from './LanternDialog.vue'
import type { QuestView } from './QuestDialog.vue'

describe('QuestDialog', () => {
  let wrapper: VueWrapper | undefined
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  function mountQuest(quest: QuestView) {
    wrapper = mount(QuestDialog, { props: { quest }, attachTo: document.body })
    return wrapper
  }

  const JOURNAL = {
    name: 'Shadows over Willowbrook',
    main: true,
    done: false,
    details: {
      kind: 'journal' as const,
      earlier: ['Elior dreams.', 'The crops wilt.'],
      latest: 'Villagers whisper of [character_name]Mira[/character_name].',
    },
  }

  it('is a pane of frosted glass, like the menus', () => {
    const layer = mountQuest(JOURNAL).get('.lq-dialog-layer')

    expect(layer.classes()).toContain('lq-dialog-glass')
    expect(layer.classes()).not.toContain('lq-dialog-narrow')
  })

  it('is centred on every screen, with its key at the foot', () => {
    const w = mountQuest(JOURNAL)

    expect(w.get('.lq-dialog-layer').classes()).toContain('lq-dialog-centered')
    expect(
      w
        .getComponent(LanternDialog)
        .props('keyLine')!
        .map((hint) => hint.word),
    ).toEqual(['back'])
  })

  it('names the quest and tells what kind it is', () => {
    const w = mountQuest(JOURNAL)

    expect(w.get('[role="dialog"] h2').text()).toBe('Shadows over Willowbrook')
    const tags = w.findAll('.lq-tag').map((t) => t.text())
    expect(tags).toEqual(['Main quest', '3 entries'])
  })

  it('shows the latest entry and folds the earlier ones', async () => {
    const w = mountQuest(JOURNAL)
    expect(w.get('.lq-latest .theme-character_name').text()).toBe('Mira')
    const toggle = w.get('button.lq-earlier-toggle')
    expect(toggle.text()).toContain('Earlier entries (2)')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(w.find('.lq-timeline').exists()).toBe(false)

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.text()).toContain('Hide earlier entries')
    expect(w.findAll('.lq-timeline li').map((li) => li.text())).toEqual([
      'Entry 1Elior dreams.',
      'Entry 2The crops wilt.',
    ])
  })

  it('has nothing to unfold for a one-entry quest', () => {
    const w = mountQuest({
      ...JOURNAL,
      details: { kind: 'journal', earlier: [], latest: 'Explore Willowbrook.' },
    })

    expect(w.find('button.lq-earlier-toggle').exists()).toBe(false)
    expect(w.findAll('.lq-tag').map((t) => t.text())).toEqual(['Main quest'])
  })

  it('shows a checklist with what is done and what is not yet', () => {
    const w = mountQuest({
      name: 'Preparing for the Road',
      main: false,
      done: false,
      details: {
        kind: 'checklist',
        intro: 'Mira says you will need:',
        items: [
          { done: true, text: 'Warm clothing' },
          { done: false, text: 'A map' },
        ],
      },
    })

    expect(w.get('.lq-intro').text()).toBe('Mira says you will need:')
    expect(w.get('.lq-check-count').text()).toBe('1 of 2 done')
    const rows = w.findAll('.lq-check')
    expect(rows.map((r) => r.text())).toEqual([
      '✓Warm clothing (done)',
      '○A map (not yet)',
    ])
    expect(rows[0].get('.lq-check-mark').attributes('aria-hidden')).toBe('true')
  })

  it('shows a finished checklist: outcome first, then lead-in, full bar and ticked items', () => {
    const w = mountQuest({
      name: 'Echoes',
      main: false,
      done: true,
      details: {
        kind: 'checklist',
        intro: 'Words left behind.',
        items: [
          { done: true, text: 'By the sea' },
          { done: true, text: 'Under the hills' },
        ],
        outcome: 'They are warded away.',
      },
    })

    expect(w.findAll('.lq-tag').map((t) => t.text())).toEqual([
      'Side quest',
      'Done',
    ])
    expect(w.get('.lq-label').text()).toBe('Outcome')
    expect(w.get('.lq-latest').text()).toBe('They are warded away.')
    expect(w.get('.lq-intro').text()).toBe('Words left behind.')
    expect(w.get('.lq-check-count').text()).toBe('2 of 2 done')
    expect(w.findAll('.lq-check').map((r) => r.text())).toEqual([
      '✓By the sea (done)',
      '✓Under the hills (done)',
    ])
    const order = w.html()
    expect(order.indexOf('lq-latest')).toBeLessThan(order.indexOf('lq-intro'))
  })

  it('gives an open checklist no outcome', () => {
    const w = mountQuest({
      name: 'Echoes',
      main: false,
      done: false,
      details: {
        kind: 'checklist',
        intro: 'Words.',
        items: [{ done: false, text: 'By the sea' }],
      },
    })
    expect(w.find('.lq-label').exists()).toBe(false)
  })

  it('marks a completed quest', () => {
    const w = mountQuest({
      ...JOURNAL,
      done: true,
      details: { kind: 'journal', earlier: [], latest: 'You did it.' },
    })

    expect(w.findAll('.lq-tag').map((t) => t.text())).toEqual([
      'Main quest',
      'Done',
    ])
  })

  it("calls a completed quest's text its outcome", () => {
    const w = mountQuest({
      ...JOURNAL,
      done: true,
      details: { kind: 'journal', earlier: [], latest: 'You did it.' },
    })

    expect(w.get('.lq-label').text()).toBe('Outcome')
  })

  it('closes', async () => {
    const w = mountQuest(JOURNAL)

    await w.get('button[aria-label="Close"]').trigger('click')

    expect(w.emitted('close')).toHaveLength(1)
  })
})
