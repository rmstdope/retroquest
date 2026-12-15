import { afterEach, beforeEach } from 'vitest'
import { disposePinia, getActivePinia } from 'pinia'
import { createMemoryStorage, setAppStorage } from '@/storage/appStorage'

/**
 * Vitest setup: gives jsdom the layout API it lacks. jsdom does no layout, so
 * `Range.getClientRects` is missing; an empty list ("no boxes") is the honest
 * answer and lets components that measure text run under test.
 */
if (typeof Range !== 'undefined' && !Range.prototype.getClientRects) {
  Range.prototype.getClientRects = (): DOMRectList =>
    [] as unknown as DOMRectList
}

/**
 * jsdom 31.1 started to report a 1024 px wide screen, which the game reads as
 * a small one and so serves the half-size pictures. Tests get the screen that
 * says nothing, as before, and the full pictures; a test that cares about the
 * screen sets its own width.
 */
if (typeof window !== 'undefined' && window.screen?.width) {
  Object.defineProperty(window.screen, 'width', {
    value: 0,
    configurable: true,
    writable: true,
  })
}

/**
 * jsdom 31.1 also started to answer `matchMedia`, for a 1024 x 768 window, so
 * every wide-screen query matched. Tests get no `matchMedia`, as before (the
 * components then take the narrow layout); a test that cares for a query
 * installs its own.
 */
if (typeof window !== 'undefined') {
  Reflect.deleteProperty(window, 'matchMedia')
  Reflect.deleteProperty(globalThis, 'matchMedia')
}

/**
 * Every test starts with an empty in-memory storage behind `appStorage` and
 * hands it back afterwards, so a saved setting never leaks from one test into
 * the next, locally or in CI.
 */
beforeEach(() => setAppStorage(createMemoryStorage()))
afterEach(() => setAppStorage(null))

/**
 * Every test ends with the active pinia disposed, which stops every store's
 * scope and so every timer a store armed: a store callback never fires into a
 * later test.
 */
afterEach(() => {
  const pinia = getActivePinia()
  if (pinia) disposePinia(pinia)
})
