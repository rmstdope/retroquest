// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import { useGameStore } from '@/stores/useGameStore'
import { startedHoldStore } from '@/testing/holdGame'

/**
 * The journal, the quests and the map over the real engine, opened from the
 * game by J, Q and M: one drawer at a time, a press outside closes it, and the
 * map is the bigger map's window.
 */
describe('LanternLayout: one thing open on the stage', () => {
  let w: VueWrapper

  beforeEach(async () => {
    setActivePinia(createPinia())
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('min-width'),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    await startedHoldStore()
    useGameStore().showTitle = false
    w = mount(LanternLayout, { attachTo: document.body })
    await w.vm.$nextTick()
  })
  afterEach(() => {
    w.unmount()
    vi.unstubAllGlobals()
  })

  /** A key pressed where focus is (the page when nothing has it). */
  const key = async (name: string): Promise<void> => {
    const target =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : document.body
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
      }),
    )
    await flushPromises()
  }
  const mapOpen = (): boolean =>
    document.querySelector('[role="dialog"] h2')?.textContent?.trim() === 'Map'

  it('opens the bigger map on M and closes it on M again', async () => {
    await key('m')
    expect(mapOpen()).toBe(true)
    await key('m')
    expect(mapOpen()).toBe(false)
  })

  it('keeps one window at a time, and M puts the drawer away for the map', async () => {
    await key('q')
    expect(w.find('.lq-quests-pane').exists()).toBe(true)
    await key('j')
    expect(w.find('.lq-quests-pane').exists()).toBe(false)
    expect(w.find('.lq-journal-pane').exists()).toBe(true)
    await key('q')
    expect(w.find('.lq-journal-pane').exists()).toBe(false)
    expect(w.find('.lq-quests-pane').exists()).toBe(true)
    await key('m')
    expect(w.find('.lq-quests-pane').exists()).toBe(false)
    expect(mapOpen()).toBe(true)
  })

  it('keeps what must cover the whole stage beside it, never inside it (layers.css, page group)', async () => {
    const outsideStage = (selector: string): void => {
      const found = w.get(selector).element
      expect(found.closest('.lq-stage')).toBeNull()
    }
    await key('q')
    outsideStage('.lq-quests-pane')
    await key('j')
    outsideStage('.lq-journal-pane')
  })

  it('shows the Quests alone in their window, and a second Q closes it', async () => {
    await key('q')
    expect(w.find('.lq-quests-pane [role="tab"]').exists()).toBe(false)
    expect(w.get('.lq-quests-pane').text()).toContain('Quests')
    await key('q')
    expect(w.find('.lq-quests-pane').exists()).toBe(false)
    await key('q')
    await w
      .get('.lq-quests-pane [role="dialog"]')
      .trigger('keydown', { key: 'Escape' })
    expect(w.find('.lq-quests-pane').exists()).toBe(false)
  })

  it('hands focus back to what had it when the window opened', async () => {
    const menu = w.get<HTMLElement>('[data-button="menu"]').element
    menu.focus()
    await key('q')
    await w.get('.lq-dialog-close').trigger('click')
    await flushPromises()
    expect(w.find('.lq-quests-pane').exists()).toBe(false)
    expect(document.activeElement).toBe(menu)

    menu.focus()
    await key('j')
    await w.get('.lq-journal-pane .lq-dialog-close').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(menu)
  })

  it('closes a window on a click on the dimmed game, but not on a press inside', async () => {
    for (const [letter, pane] of [
      ['q', '.lq-quests-pane'],
      ['j', '.lq-journal-pane'],
    ]) {
      await key(letter!)
      await w.get(`${pane} h2`).trigger('click')
      expect(w.find(pane!).exists()).toBe(true)
      await w.get(`${pane} .lq-dialog-scrim`).trigger('click')
      expect(w.find(pane!).exists()).toBe(false)
    }
  })

  it('closes the map on Escape and gives focus back to what had it', async () => {
    const menu = w.get<HTMLElement>('[data-button="menu"]').element
    menu.focus()
    await key('m')
    expect(mapOpen()).toBe(true)
    await key('Escape')
    expect(mapOpen()).toBe(false)
    expect(document.activeElement).toBe(menu)
  })
})
