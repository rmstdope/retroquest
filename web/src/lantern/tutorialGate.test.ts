// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { applyGate } from './tutorialGate'

/** A small page: a plate with the name, a picture with a thing, and the story. */
function page(): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML =
    '<header id="plate"><button id="name">Dream</button><button id="journal">J</button></header>' +
    '<div id="picture"><img id="img"><button id="man">Man</button></div>' +
    '<div class="story" id="story"><button id="more">more</button></div>'
  document.body.appendChild(root)
  return root
}

const el = (id: string): HTMLElement => document.getElementById(id)!
const dimmed = (id: string): boolean => el(id).hasAttribute('data-tutorial-dim')
const shut = (id: string): boolean => el(id).hasAttribute('inert')

describe('applyGate', () => {
  afterEach(() => (document.body.innerHTML = ''))

  it('shuts and dims all but the way to what is open', () => {
    applyGate(page(), { open: ['#man'], read: ['.story'] })
    expect([dimmed('plate'), shut('plate')]).toEqual([true, true])
    expect([dimmed('img'), shut('img')]).toEqual([true, true])
    expect([dimmed('man'), shut('man')]).toEqual([false, false])
    expect([dimmed('picture'), shut('picture')]).toEqual([false, false])
    expect([dimmed('story'), shut('story')]).toEqual([true, false])
  })

  it('follows what is added later', async () => {
    const root = page()
    applyGate(root, { open: ['#man'], read: [] })
    const late = document.createElement('button')
    late.id = 'late'
    root.appendChild(late)
    await Promise.resolve()
    expect(shut('late')).toBe(true)
  })

  it('shuts again what the page opens by itself', async () => {
    applyGate(page(), { open: ['#man'], read: [] })
    el('plate').removeAttribute('inert')
    await Promise.resolve()
    expect(shut('plate')).toBe(true)
  })

  it('releases only what it did', () => {
    const root = page()
    el('journal').setAttribute('inert', '')
    const release = applyGate(root, { open: ['#name'], read: [] })
    release()
    expect(shut('journal')).toBe(true)
    expect(shut('picture')).toBe(false)
    expect(root.querySelector('[data-tutorial-dim]')).toBeNull()
  })
})
