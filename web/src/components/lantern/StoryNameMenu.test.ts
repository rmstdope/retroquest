// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import StoryNameMenu from './StoryNameMenu.vue'

/** Wait for the next animation frame. */
function nextFrame(): Promise<void> {
  return new Promise((done) => requestAnimationFrame(() => done()))
}

const ACTIONS = [
  { label: 'Take', command: 'take bread' },
  { label: 'Examine', command: 'examine bread' },
]

describe('StoryNameMenu', () => {
  let wrapper: VueWrapper | undefined
  afterEach(() => wrapper?.unmount())

  function menuAt(name: { x: number; top: number; bottom: number }) {
    wrapper = mount(StoryNameMenu, {
      props: { actions: ACTIONS, ...name },
      attachTo: document.body,
    })
    const style = (wrapper.get('[role="menu"]').element as HTMLElement).style
    return { left: parseFloat(style.left), top: parseFloat(style.top) }
  }

  it('opens just below the name when there is room', () => {
    window.innerHeight = 800
    expect(menuAt({ x: 100, top: 200, bottom: 218 }).top).toBe(222)
  })

  it('opens above a name near the bottom instead of covering it', () => {
    window.innerHeight = 390
    const { top } = menuAt({ x: 100, top: 280, bottom: 298 })
    // Two 44px actions plus padding end above the name.
    expect(top + 2 * 44 + 10).toBeLessThanOrEqual(280)
  })

  it('closes when the story scrolls under it', async () => {
    menuAt({ x: 100, top: 200, bottom: 218 })
    await nextFrame()

    document.body.dispatchEvent(new Event('scroll'))

    expect(wrapper!.emitted('close')).toEqual([[]])
  })

  it('stays open for a scroll reported only after it opened (focus scrolling the name into view)', async () => {
    menuAt({ x: 100, top: 200, bottom: 218 })

    // The browser reports a scroll at the next frame, before its callbacks.
    document.body.dispatchEvent(new Event('scroll'))
    await nextFrame()

    expect(wrapper!.emitted('close')).toBeUndefined()
  })

  it('listens for no scroll when it is gone before its first frame', async () => {
    const listen = vi.spyOn(document, 'addEventListener')
    menuAt({ x: 100, top: 200, bottom: 218 })
    wrapper!.unmount()
    wrapper = undefined
    await nextFrame()

    expect(listen.mock.calls.map(([type]) => type)).not.toContain('scroll')
    listen.mockRestore()
  })

  it('stays inside a short window when the choices are many, and scrolls', async () => {
    window.innerHeight = 390
    const bag = Array.from({ length: 16 }, (_, i) => ({
      label: `Thing ${i}`,
      command: `cast thing ${i} on elena`,
    }))
    wrapper = mount(StoryNameMenu, {
      props: {
        actions: [{ label: 'Cast…', choices: bag }],
        x: 100,
        top: 180,
        bottom: 198,
      },
      attachTo: document.body,
    })
    await wrapper.get('[role="menuitem"]').trigger('click')
    await nextTick()

    const style = (wrapper.get('[role="menu"]').element as HTMLElement).style
    const top = parseFloat(style.top)
    expect(top).toBeGreaterThanOrEqual(8)
    expect(top + parseFloat(style.maxHeight)).toBeLessThanOrEqual(390 - 8)
  })

  it('stays open while its own list scrolls', () => {
    menuAt({ x: 100, top: 200, bottom: 218 })

    wrapper!.get('[role="menu"]').element.dispatchEvent(new Event('scroll'))

    expect(wrapper!.emitted('close')).toBeUndefined()
  })

  it('moves down and up the actions, stopping at the first and the last', async () => {
    menuAt({ x: 100, top: 200, bottom: 218 })
    await nextTick()
    const menu = wrapper!.get('[role="menu"]')
    const ringed = (): string | undefined =>
      document.activeElement?.textContent?.trim()
    expect(ringed()).toBe('Take')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(ringed()).toBe('Take')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(ringed()).toBe('Examine')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(ringed()).toBe('Examine')
    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(ringed()).toBe('Take')
  })

  it('opens the choices of an action that has them, and picks one', async () => {
    wrapper = mount(StoryNameMenu, {
      props: {
        actions: [
          {
            label: 'Cast…',
            choices: [
              { label: 'Light', command: 'cast light on grandmother' },
              { label: 'Heal', command: 'cast heal on grandmother' },
            ],
          },
          { label: 'Examine', command: 'examine grandmother' },
        ],
        x: 100,
        top: 200,
        bottom: 218,
      },
      attachTo: document.body,
    })

    await wrapper.get('[role="menuitem"]').trigger('click')
    await nextTick()

    expect(wrapper.emitted('pick')).toBeUndefined()
    const menu = wrapper.get('[role="menu"]')
    expect(menu.attributes('aria-label')).toBe('Cast')
    expect(menu.findAll('[role="menuitem"]').map((m) => m.text())).toEqual([
      'Light',
      'Heal',
    ])
    expect(document.activeElement?.textContent?.trim()).toBe('Light')

    await menu.findAll('[role="menuitem"]')[1].trigger('click')
    expect(wrapper.emitted('pick')).toEqual([['cast heal on grandmother']])
  })

  it('goes back to the actions with Escape in a list of choices', async () => {
    wrapper = mount(StoryNameMenu, {
      props: {
        actions: [
          { label: 'Talk to', command: 'talk to grandmother' },
          {
            label: 'Cast…',
            choices: [{ label: 'Light', command: 'cast light on grandmother' }],
          },
        ],
        x: 100,
        top: 200,
        bottom: 218,
      },
      attachTo: document.body,
    })
    await wrapper.findAll('[role="menuitem"]')[1].trigger('click')
    await nextTick()

    await wrapper.get('[role="menu"]').trigger('keydown', { key: 'Escape' })
    await nextTick()

    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.findAll('[role="menuitem"]').map((m) => m.text())).toEqual([
      'Talk to',
      'Cast…',
    ])
    expect(document.activeElement?.textContent?.trim()).toBe('Cast…')

    await wrapper.get('[role="menu"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('close')).toEqual([[]])
  })
})
