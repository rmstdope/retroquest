// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { canTakeFocus, takeFocusStops } from './canTakeFocus'

/** A button inside `html`, mounted in the document. */
function mount(html: string): HTMLButtonElement {
  document.body.innerHTML = html
  return document.querySelector('button') as HTMLButtonElement
}

describe('canTakeFocus', () => {
  it('accepts a plain button', () => {
    expect(canTakeFocus(mount('<button>a</button>'))).toBe(true)
  })

  it('refuses a disabled button', () => {
    expect(canTakeFocus(mount('<button disabled>a</button>'))).toBe(false)
  })

  it('refuses a button inside an inert part', () => {
    expect(canTakeFocus(mount('<div inert><button>a</button></div>'))).toBe(
      false,
    )
  })

  it('refuses a button the browser says is not rendered', () => {
    const button = mount('<button>a</button>')
    button.checkVisibility = () => false
    expect(canTakeFocus(button)).toBe(false)
  })
})

describe('takeFocusStops', () => {
  it('keeps the stops that can take focus, in order', () => {
    mount(
      '<button id="a">a</button><div inert><button id="b">b</button></div>' +
        '<button id="c">c</button>',
    )
    const all = [...document.querySelectorAll<HTMLElement>('button')]
    expect(takeFocusStops(all).map((el) => el.id)).toEqual(['a', 'c'])
  })
})
