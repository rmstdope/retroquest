// @vitest-environment jsdom
/** The desktop game's ways out, on the real layout with a stand-in shell. */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import { useFeedbackStore } from '@/stores/useFeedbackStore'
import { useGameStore } from '@/stores/useGameStore'
import { useNarrationStore } from '@/stores/useNarrationStore'
import { fakeShell } from '@/testing/fakeShell'

describe('LanternLayout in the desktop game', () => {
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

  function mountLayout() {
    wrapper = mount(LanternLayout, { attachTo: document.body })
    return wrapper
  }

  const titles = (w: VueWrapper) =>
    w.findAll('[role="dialog"] h2').map((h) => h.text())
  const button = (w: VueWrapper, label: string) =>
    w.findAll('button').find((b) => b.text() === label)!

  it('asks first when closed from outside mid-game', async () => {
    const w = mountLayout()
    expect(desktop.shell.setAskBeforeClose).toHaveBeenLastCalledWith(true)

    desktop.close()
    await nextTick()

    expect(titles(w)).toEqual(['Quit Tales of Twinmoor?'])
    expect(desktop.shell.quit).not.toHaveBeenCalled()
    await button(w, 'Quit without saving').trigger('click')
    expect(desktop.shell.quit).toHaveBeenCalled()
  })

  it('closes at once on the title page', async () => {
    const game = useGameStore()
    game.showTitle = true
    mountLayout()
    expect(desktop.shell.setAskBeforeClose).toHaveBeenLastCalledWith(false)

    desktop.close()

    expect(desktop.shell.quit).toHaveBeenCalled()
    expect(game.quitAsked).toBe(false)
  })

  it('asks over a chapter page', async () => {
    const game = useGameStore()
    game.showModal = true
    const w = mountLayout()

    desktop.close()
    await nextTick()

    expect(titles(w)).toContain('Quit Tales of Twinmoor?')
  })

  it('stands over Send feedback', async () => {
    const w = mountLayout()
    useFeedbackStore().begin(Promise.resolve(null))
    await nextTick()

    desktop.close()
    await nextTick()

    expect(titles(w).at(-1)).toBe('Quit Tales of Twinmoor?')
  })

  it('replaces the main-menu question', async () => {
    const game = useGameStore()
    const w = mountLayout()
    game.askQuit('mainMenu')
    await nextTick()
    expect(titles(w)).toEqual(['Quit to the main menu?'])

    desktop.close()
    await nextTick()

    expect(titles(w)).toEqual(['Quit Tales of Twinmoor?'])
  })

  it('saves, then closes, and stays open when the save fails', async () => {
    const game = useGameStore()
    const save = vi.spyOn(game, 'saveGame').mockReturnValue(false)
    const w = mountLayout()
    desktop.close()
    await nextTick()

    await button(w, 'Save and quit').trigger('click')
    expect(desktop.shell.quit).not.toHaveBeenCalled()
    expect(w.get('[role="alert"]').text()).toContain('could not be saved')

    save.mockReturnValue(true)
    await button(w, 'Save and quit').trigger('click')
    expect(desktop.shell.quit).toHaveBeenCalled()
  })

  it.each([
    ['Main menu', 'Quit to the main menu?'],
    ['Quit game', 'Quit Tales of Twinmoor?'],
  ])(
    'the menu asks with %s and Cancel comes back to it',
    async (entry, title) => {
      const w = mountLayout()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await nextTick()
      expect(button(w, 'Quit')).toBeUndefined()

      await button(w, entry).trigger('click')
      expect(titles(w)).toEqual([title])

      await button(w, 'Cancel').trigger('click')
      await nextTick()
      expect(document.activeElement?.textContent?.trim()).toBe(entry)
    },
  )
  it('goes back to the game on Cancel', async () => {
    const game = useGameStore()
    const w = mountLayout()
    game.askQuit('game')
    await nextTick()

    await button(w, 'Cancel').trigger('click')

    expect(game.quitAsked).toBe(false)
    expect(titles(w)).toEqual([])
  })

  it("holds the narration while Steam's overlay is open, and lets it go on after", async () => {
    const pause = vi.spyOn(useNarrationStore(), 'pause')
    const resume = vi.spyOn(useNarrationStore(), 'resume')
    const w = mountLayout()

    desktop.overlay(true)
    await nextTick()
    expect(pause).toHaveBeenCalledOnce()
    // The game's own screen does not change for it.
    expect(titles(w)).toEqual([])

    desktop.overlay(false)
    await nextTick()
    expect(resume).toHaveBeenCalledOnce()
  })
})
