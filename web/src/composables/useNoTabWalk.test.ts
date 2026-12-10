// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useNoTabWalk } from './useNoTabWalk'

const Host = defineComponent({
  setup() {
    useNoTabWalk()
    return () =>
      h('div', [
        h('button', { id: 'plain' }, 'plain'),
        h('form', [h('input', { id: 'typed' })]),
      ])
  },
})

let wrapper: VueWrapper | null = null

/** Press `key` on the element with `id`; whether the press was taken. */
function press(id: string, shiftKey = false): boolean {
  const event = new KeyboardEvent('keydown', {
    key: 'Tab',
    shiftKey,
    bubbles: true,
    cancelable: true,
  })
  document.getElementById(id)?.dispatchEvent(event)
  return event.defaultPrevented
}

describe('useNoTabWalk', () => {
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('takes Tab and Shift-Tab anywhere, so focus never walks', () => {
    wrapper = mount(Host, { attachTo: document.body })
    expect(press('plain')).toBe(true)
    expect(press('plain', true)).toBe(true)
  })

  it('takes Tab in the typing box too, whose own handler still sees it', () => {
    wrapper = mount(Host, { attachTo: document.body })
    let seen = false
    document.getElementById('typed')?.addEventListener('keydown', () => {
      seen = true
    })
    expect(press('typed')).toBe(true)
    expect(seen).toBe(true)
  })

  it('lets Tab go again once unmounted', () => {
    wrapper = mount(Host, { attachTo: document.body })
    const button = document.createElement('button')
    button.id = 'after'
    document.body.append(button)
    wrapper.unmount()
    wrapper = null
    expect(press('after')).toBe(false)
    button.remove()
  })
})
