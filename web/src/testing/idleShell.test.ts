// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { installIdleShell } from './idleShell'

describe('installIdleShell', () => {
  afterEach(() => {
    delete window.desktopShell
  })

  it('puts a shell for the named system on the window', () => {
    const shell = installIdleShell('mac')
    expect(window.desktopShell).toBe(shell)
    expect(shell.system).toBe('mac')
    expect(shell.saves).toBe(localStorage)
    expect(shell.isFullscreen()).toBe(false)
    expect(() => shell.onFullscreen(() => {})()).not.toThrow()
  })

  // The e2e specs hand the function's source to the browser, where nothing
  // outside it exists.
  it('runs from its own source alone', () => {
    const rebuilt = new Function(
      `return (${installIdleShell.toString()})`,
    )() as typeof installIdleShell
    rebuilt('windows')
    expect(window.desktopShell?.system).toBe('windows')
  })
})
