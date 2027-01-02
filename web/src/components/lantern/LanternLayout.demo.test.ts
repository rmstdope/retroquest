// @vitest-environment jsdom
/** The demo's last page on the real layout, with a stand-in desktop shell. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import { useGameStore } from '@/stores/useGameStore'
import { fakeShell } from '@/testing/fakeShell'

vi.mock('@/demo', () => ({ isDemo: (): boolean => true }))

describe('LanternLayout at the end of the demo', () => {
  let wrapper: VueWrapper | undefined
  let desktop: ReturnType<typeof fakeShell>

  beforeEach(() => {
    setActivePinia(createPinia())
    desktop = fakeShell()
    vi.spyOn(useGameStore(), 'getAutosave').mockReturnValue(null)
    vi.spyOn(useGameStore(), 'getQuickSave').mockReturnValue(null)
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    delete window.desktopShell
  })

  async function atTheEnd(saved = true): Promise<VueWrapper> {
    wrapper = mount(LanternLayout, { attachTo: document.body })
    useGameStore().demoEnd = { saved }
    await nextTick()
    await nextTick()
    return wrapper
  }

  it('lays the last page over a game that is out of reach, with no end screen', async () => {
    const w = await atTheEnd()

    expect(w.find('.lq-demo-end').exists()).toBe(true)
    expect(w.find('.lq-end').exists()).toBe(false)
    expect(w.get('main').attributes('inert')).toBeDefined()
    expect(document.activeElement?.textContent?.trim()).toBe(
      'See the full game on Steam',
    )
  })

  it('opens no menu on Escape', async () => {
    const w = await atTheEnd()

    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()

    expect(w.findAll('[role="dialog"]')).toHaveLength(1)
  })

  it('goes back to the main menu', async () => {
    const restart = vi
      .spyOn(useGameStore(), 'restartGame')
      .mockImplementation(() => {})
    const w = await atTheEnd()

    await w.get('.lq-demo-end-menu').trigger('click')

    expect(restart).toHaveBeenCalledOnce()
  })

  it('closes at once when the window is closed there', async () => {
    await atTheEnd()

    desktop.close()

    expect(desktop.shell.quit).toHaveBeenCalled()
    expect(useGameStore().quitAsked).toBe(false)
  })
})
