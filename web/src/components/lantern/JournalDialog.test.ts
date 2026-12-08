// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import JournalDialog from './JournalDialog.vue'
import { useGameStore } from '@/stores/useGameStore'

const TURN = {
  command: 'look',
  text: 'Hi',
  room: 'Square',
  description: null,
  gained: [],
  lost: [],
  arrival: null,
}

/** Give the scrolling story a size jsdom does not compute. */
function size(w: VueWrapper, scrollTop: number): HTMLElement {
  const body = w.get('.lq-journal-body').element as HTMLElement
  Object.defineProperty(body, 'clientHeight', {
    value: 300,
    configurable: true,
  })
  Object.defineProperty(body, 'scrollHeight', {
    value: 1000,
    configurable: true,
  })
  body.scrollTop = scrollTop
  return body
}

describe('JournalDialog', () => {
  let w: VueWrapper | undefined
  beforeEach(() => {
    setActivePinia(createPinia())
    useGameStore().turns = [
      { ...TURN, id: 1, command: 'look' },
      { ...TURN, id: 2, command: 'take bread' },
    ]
  })
  afterEach(() => w?.unmount())

  const open = () => (w = mount(JournalDialog, { attachTo: document.body }))

  it('is headed "Journal" and holds every turn, oldest first', () => {
    const drawer = open()
    expect(drawer.get('h2').text()).toBe('Journal')
    expect(
      drawer.findAll('[data-testid="command"]').map((c) => c.text()),
    ).toEqual(['› look', '› take bread'])
  })

  it("keeps a learned spell's line, which the card leaves out", () => {
    useGameStore().turns = [
      {
        ...TURN,
        id: 1,
        text: 'She nods.',
        fullText:
          'She nods.\nYou have learned [spell_name]Revive[/spell_name].',
        spells: [{ name: 'Revive', text: 'Calls back.' }],
      },
    ]
    expect(open().text()).toContain('You have learned Revive.')
  })

  it('opens at the newest and moves focus into the story', async () => {
    const drawer = open()
    await nextTick()
    await nextTick()
    const body = drawer.get('.lq-journal-body').element
    expect(document.activeElement).toBe(body)
  })

  it('asks to close on ✕ and on Escape, and keeps Escape to itself, with its keys at the foot', async () => {
    const drawer = open()
    await drawer.get('[aria-label="Close"]').trigger('click')
    const escape = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    })
    const outside = vi.fn()
    document.addEventListener('keydown', outside)
    drawer.get('[role="dialog"]').element.dispatchEvent(escape)
    document.removeEventListener('keydown', outside)
    expect(outside).not.toHaveBeenCalled()
    expect(drawer.emitted('close')).toHaveLength(2)
  })

  it('shows "Newest ↓" only while scrolled up, and pressing it goes to the newest', async () => {
    const drawer = open()
    const body = size(drawer, 0)
    await drawer.get('.lq-journal-body').trigger('scroll')
    const pill = drawer.get('.lq-newest')
    expect(pill.text()).toBe('Newest ↓')

    await pill.trigger('click')
    expect(body.scrollTop).toBe(1000)
    await drawer.get('.lq-journal-body').trigger('scroll')
    expect(drawer.find('.lq-newest').exists()).toBe(false)
  })

  it('has no pill at the end of the story', async () => {
    const drawer = open()
    size(drawer, 700)
    await drawer.get('.lq-journal-body').trigger('scroll')
    expect(drawer.find('.lq-newest').exists()).toBe(false)
  })

  it('opens scrolled to the end of the story', () => {
    const proto = HTMLElement.prototype
    const spy = vi.spyOn(proto, 'scrollHeight', 'get').mockReturnValue(1000)
    const drawer = open()
    expect(drawer.get('.lq-journal-body').element.scrollTop).toBe(1000)
    spy.mockRestore()
  })

  it('cancels the narration follow, so an older turn can be reread', () => {
    const drawer = open()
    const follow = new CustomEvent('lq-follow', {
      bubbles: true,
      cancelable: true,
    })
    drawer.get('[data-testid="turn"]').element.dispatchEvent(follow)
    expect(follow.defaultPrevented).toBe(true)
  })

  it('keeps focus in the window when the pill it was pressed on goes', async () => {
    const drawer = open()
    size(drawer, 0)
    await drawer.get('.lq-journal-body').trigger('scroll')
    ;(drawer.get('.lq-newest').element as HTMLElement).focus()
    await drawer.get('.lq-newest').trigger('click')
    expect(document.activeElement).toBe(drawer.get('.lq-journal-body').element)
  })
})
