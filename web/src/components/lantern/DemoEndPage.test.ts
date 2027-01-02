// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { setPictureProbe } from '@/lantern/roomPicture'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { fakeShell } from '@/testing/fakeShell'
import DemoEndPage from './DemoEndPage.vue'

const PROMISE = 'The full game picks up where you stopped, on this computer.'
const NOT_SAVED =
  "Your game could not be saved: this computer's storage is full or blocked."
const NO_STEAM =
  'Steam could not be opened. Look for Tales of Twinmoor in the Steam store.'

describe('DemoEndPage', () => {
  let wrapper: VueWrapper | undefined
  let shell: ReturnType<typeof fakeShell>['shell']

  beforeEach(() => {
    setActivePinia(createPinia())
    useSettingsStore().reduceMotion = 'on'
    setPictureProbe(() => Promise.resolve(true))
    shell = fakeShell().shell
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    setPictureProbe(null)
    delete window.desktopShell
  })

  async function mountPage(saved = true): Promise<VueWrapper> {
    wrapper = mount(DemoEndPage, {
      props: { saved },
      attachTo: document.body,
    })
    await flushPromises()
    return wrapper
  }

  const main = (w: VueWrapper) => w.get('.lq-demo-end-store')
  const back = (w: VueWrapper) => w.get('.lq-demo-end-menu')

  /** Press `key` on the focused element; true when the page left its default alone. */
  function key(name: string, repeat = false): boolean {
    return document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: name,
        repeat,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  it('says the story goes on, over the title painting, with both buttons', async () => {
    const w = await mountPage()
    const dialog = w.get('[role="dialog"]')

    expect(dialog.get(`#${dialog.attributes('aria-labelledby')}`).text()).toBe(
      "Elior's adventure continues",
    )
    expect(w.text()).toContain('The end of the demo')
    expect(w.text()).toContain(
      `Three more acts lie beyond Willowbrook. ${PROMISE}`,
    )
    expect(main(w).text()).toBe('See the full game on Steam')
    expect(back(w).text()).toBe('Back to the main menu')
    expect(w.find('.lq-title-picture').exists()).toBe(true)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(document.activeElement).toBe(main(w).element)
  })

  it('makes no promise when the game could not be saved, and says so', async () => {
    const w = await mountPage(false)

    expect(w.text()).toContain('Three more acts lie beyond Willowbrook.')
    expect(w.text()).not.toContain(PROMISE)
    expect(w.get('[role="alert"]').text()).toBe(NOT_SAVED)
  })

  it('opens the store page and stays, with the focus on the button', async () => {
    shell.openStore.mockResolvedValue(true)
    const w = await mountPage()

    await main(w).trigger('click')
    await flushPromises()

    expect(shell.openStore).toHaveBeenCalledOnce()
    expect(w.text()).not.toContain(NO_STEAM)
    expect(w.emitted('menu')).toBeUndefined()
    expect(document.activeElement).toBe(main(w).element)
  })

  it('says when Steam could not be opened, anew at each try', async () => {
    const w = await mountPage()
    await main(w).trigger('click')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toBe(NO_STEAM)

    let answer: (opened: boolean) => void = () => {}
    shell.openStore.mockReturnValue(
      new Promise<boolean>((resolve) => (answer = resolve)),
    )
    await main(w).trigger('click')
    expect(w.text()).not.toContain(NO_STEAM)
    answer(false)
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toBe(NO_STEAM)
    expect(document.activeElement).toBe(main(w).element)
  })

  it('says so when asking the shell fails', async () => {
    shell.openStore.mockRejectedValue(new Error('gone'))
    const w = await mountPage()

    await main(w).trigger('click')
    await flushPromises()

    expect(w.text()).toContain(NO_STEAM)
  })

  it('asks for the main menu', async () => {
    const w = await mountPage()

    await back(w).trigger('click')

    expect(w.emitted('menu')).toHaveLength(1)
  })

  it('walks between the buttons with the arrows, and Escape does nothing', async () => {
    const w = await mountPage()
    const heard = vi.fn()
    window.addEventListener('keydown', heard)

    key('ArrowRight')
    expect(document.activeElement).toBe(back(w).element)
    key('ArrowLeft')
    expect(document.activeElement).toBe(main(w).element)
    heard.mockClear()
    key('Escape')

    expect(heard).not.toHaveBeenCalled()
    expect(w.emitted('menu')).toBeUndefined()
    window.removeEventListener('keydown', heard)
  })

  it('takes no held Enter left over from the page before', async () => {
    await mountPage()

    expect(key('Enter', true)).toBe(false)
    expect(key('Enter')).toBe(true)
  })
})
