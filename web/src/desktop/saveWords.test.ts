import { afterEach, describe, expect, it, vi } from 'vitest'
import { saveWords } from './saveWords'

describe('saveWords', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('speaks of the browser in the web game', () => {
    expect(saveWords()).toEqual({
      footnote: 'Saves are kept in this browser only.',
      saveFailed:
        "Your game could not be saved: this browser's storage is full or blocked.",
      readFailed:
        "Your saves could not be read: this browser's storage is blocked.",
      commandFailed:
        "The game could not be saved: this browser's storage is full or blocked.",
    })
  })

  it('speaks of the computer in the desktop game', () => {
    vi.stubGlobal('window', { desktopShell: {} })

    expect(saveWords()).toEqual({
      footnote: 'Saves are kept on this computer.',
      saveFailed:
        "Your game could not be saved: this computer's storage is full or blocked.",
      readFailed:
        "Your saves could not be read: this computer's storage is blocked.",
      commandFailed:
        "The game could not be saved: this computer's storage is full or blocked.",
    })
  })
})
