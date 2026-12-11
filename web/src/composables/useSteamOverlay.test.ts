// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { effectScope } from 'vue'
import { useSteamOverlay } from './useSteamOverlay'
import { fakeShell } from '@/testing/fakeShell'

describe('useSteamOverlay', () => {
  let scope = effectScope()
  afterEach(() => {
    scope.stop()
    scope = effectScope()
    delete window.desktopShell
  })

  it('is never open in a browser', () => {
    expect(scope.run(() => useSteamOverlay())!.value).toBe(false)
  })

  it("follows Steam's overlay opening and closing in the desktop game", () => {
    const desktop = fakeShell()
    const open = scope.run(() => useSteamOverlay())!
    expect(open.value).toBe(false)

    desktop.overlay(true)
    expect(open.value).toBe(true)

    desktop.overlay(false)
    expect(open.value).toBe(false)
  })

  it('stops listening when its scope ends', () => {
    const desktop = fakeShell()
    scope.run(() => useSteamOverlay())
    expect(desktop.overlayHeard()).toBe(1)
    scope.stop()
    expect(desktop.overlayHeard()).toBe(0)
  })
})
