// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useDialogFocus } from './useDialogFocus'

/** A dialog in the page holding the given markup, its focus placed. */
function open(html: string): HTMLElement {
  document.body.innerHTML = `<div tabindex="-1">${html}</div>`
  const root = document.body.firstElementChild as HTMLElement
  useDialogFocus(ref(root)).focusFirst()
  return root
}

describe('useDialogFocus', () => {
  const scrolled = vi.fn()
  HTMLElement.prototype.scrollIntoView = function (options): void {
    scrolled(this, options)
  }

  afterEach(() => {
    document.body.innerHTML = ''
    scrolled.mockClear()
  })

  it('scrolls the marked element into view, as far as it takes', () => {
    const root = open('<button>a</button><button data-autofocus>b</button>')
    const marked = root.querySelector('[data-autofocus]')
    expect(document.activeElement).toBe(marked)
    expect(scrolled).toHaveBeenCalledExactlyOnceWith(marked, {
      block: 'nearest',
    })
  })

  it('leaves the scroll alone when nothing is marked', () => {
    const root = open('<button>a</button>')
    expect(document.activeElement).toBe(root.querySelector('button'))
    expect(scrolled).not.toHaveBeenCalled()
  })
})
