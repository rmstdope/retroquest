// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { effectScope } from 'vue'
import { useFullscreen } from './useFullscreen'
import { fakeShell } from '@/testing/fakeShell'

function browser(enabled: boolean) {
  Object.defineProperty(document, 'fullscreenEnabled', {
    configurable: true,
    value: enabled,
  })
  let element: Element | null = null
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => element,
  })
  const enter = vi.fn(() => {
    element = document.documentElement
    document.dispatchEvent(new Event('fullscreenchange'))
    return Promise.resolve()
  })
  const exit = vi.fn(() => {
    element = null
    document.dispatchEvent(new Event('fullscreenchange'))
    return Promise.resolve()
  })
  document.documentElement.requestFullscreen = enter
  document.exitFullscreen = exit
  return { enter, exit }
}

describe('useFullscreen in the desktop game', () => {
  const scope = effectScope()
  afterEach(() => {
    delete window.desktopShell
  })

  it("follows and switches the window's own full screen", () => {
    const page = browser(false)
    const desktop = fakeShell({ fullscreen: true })
    const fullscreen = scope.run(() => useFullscreen())!

    expect(fullscreen.supported).toBe(true)
    expect(fullscreen.active.value).toBe(true)

    fullscreen.toggle()

    expect(fullscreen.active.value).toBe(false)
    expect(page.enter).not.toHaveBeenCalled()
    scope.stop()
    expect(desktop.fullscreenHeard()).toBe(0)
  })
})

describe('useFullscreen', () => {
  let scope = effectScope()
  afterEach(() => {
    scope.stop()
    scope = effectScope()
  })

  it('knows whether the browser can go full screen', () => {
    browser(false)
    expect(scope.run(() => useFullscreen())!.supported).toBe(false)
  })

  it('goes full screen and back', () => {
    const { enter, exit } = browser(true)
    const fullscreen = scope.run(() => useFullscreen())!
    expect(fullscreen.supported).toBe(true)
    expect(fullscreen.active.value).toBe(false)

    fullscreen.toggle()
    expect(enter).toHaveBeenCalledOnce()
    expect(fullscreen.active.value).toBe(true)

    fullscreen.toggle()
    expect(exit).toHaveBeenCalledOnce()
    expect(fullscreen.active.value).toBe(false)
  })
})
