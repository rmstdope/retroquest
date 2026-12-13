// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import QuestsDialog from './QuestsDialog.vue'
import { useGameStore } from '@/stores/useGameStore'

const quest = (name: string) => ({ name, main: false, done: false })

describe('QuestsDialog', () => {
  let w: VueWrapper | undefined
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => w?.unmount())

  /** Mount and let the first focus land. */
  async function open(focus?: string): Promise<VueWrapper> {
    w = mount(QuestsDialog, { props: { focus }, attachTo: document.body })
    await nextTick()
    await nextTick()
    return w
  }

  /** Give the store some open quests. */
  function quests(...names: string[]): void {
    useGameStore().activeQuests = names.map(quest) as ReturnType<
      typeof useGameStore
    >['activeQuests']
  }

  const focused = () => (document.activeElement as HTMLElement).dataset.quest

  it('is a window headed "Quests", with no tab row and one heading', async () => {
    const pane = await open()
    expect(pane.findAll('h2').map((h) => h.text())).toEqual(['Quests'])
    expect(pane.findAll('[role="tab"]')).toHaveLength(0)
    expect(pane.text()).toContain('No quests yet.')
    expect(pane.text()).not.toContain('Your bag is empty.')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close')
  })

  it('starts on the first quest, and up and down stop at the first and the last', async () => {
    quests('One', 'Two')
    await open()
    expect(focused()).toBe('One')
    const press = async (key: string) => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      )
      await nextTick()
    }
    await press('ArrowUp')
    expect(focused()).toBe('One')
    await press('ArrowDown')
    expect(focused()).toBe('Two')
    await press('ArrowDown')
    expect(focused()).toBe('Two')
    await press('ArrowLeft')
    expect(focused()).toBe('Two')
    await press('ArrowUp')
    expect(focused()).toBe('One')
  })

  it('passes over a quest row in a shut part of the screen', async () => {
    quests('One', 'Two', 'Three', 'Four')
    const pane = await open()
    const shut = (name: string) =>
      pane.get(`[data-quest="${name}"]`).element.setAttribute('inert', '')
    shut('Three')
    const press = async (key: string) => {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      )
      await nextTick()
    }
    await press('ArrowDown')
    expect(focused()).toBe('Two')
    await press('ArrowDown')
    expect(focused()).toBe('Four')
    await press('ArrowUp')
    expect(focused()).toBe('Two')
  })

  it('does not start on a quest row in a shut part of the screen', async () => {
    quests('One', 'Two')
    w = mount(QuestsDialog, { attachTo: document.body })
    w.get('[data-quest="One"]').element.setAttribute('inert', '')
    await nextTick()
    await nextTick()
    expect(focused()).toBe('Two')
  })

  it('starts on the quest it is told to', async () => {
    quests('One', 'Two')
    await open('Two')
    expect(focused()).toBe('Two')
  })

  it('asks to close on ✕ and on Escape', async () => {
    const pane = await open()
    await pane.get('[aria-label="Close"]').trigger('click')
    await pane.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(pane.emitted('close')).toHaveLength(2)
  })
})
