import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHANNELS } from './channels'
import { controlWindow } from './windowControl'
import type { WindowState } from './windowState'

/** A window that records what is done to it. */
function fakeWindow() {
  const contents = Object.assign(new EventEmitter(), {
    send: vi.fn(),
    session: { flushStorageData: vi.fn() },
  })
  let fullscreen = false
  return Object.assign(new EventEmitter(), {
    webContents: contents,
    isFullScreen: () => fullscreen,
    setFullScreen: vi.fn((on: boolean) => {
      fullscreen = on
    }),
    isMaximized: () => false,
    isMinimized: vi.fn(() => false),
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
    getNormalBounds: () => ({ width: 900, height: 700 }),
  })
}

describe('controlWindow', () => {
  let window: ReturnType<typeof fakeWindow>
  let ipc: EventEmitter
  let saved: WindowState[]
  let quit: () => void

  beforeEach(() => {
    window = fakeWindow()
    ipc = new EventEmitter()
    saved = []
    quit = vi.fn()
    controlWindow(window, ipc, { save: (s) => saved.push(s), quit })
  })

  const say = (channel: string, value?: unknown) =>
    ipc.emit(channel, { sender: window.webContents }, value)

  /** Press the window's close; true when it was held back. */
  function close(): boolean {
    const event = { preventDefault: vi.fn() }
    window.emit('close', event)
    return event.preventDefault.mock.calls.length > 0
  }

  it('closes at once until the game asks to be asked', () => {
    expect(close()).toBe(false)
  })

  it('holds a close back mid-game and asks the game, in front', () => {
    say(CHANNELS.askBeforeClose, true)
    window.isMinimized.mockReturnValue(true)

    expect(close()).toBe(true)
    expect(window.restore).toHaveBeenCalled()
    expect(window.show).toHaveBeenCalled()
    expect(window.focus).toHaveBeenCalled()
    expect(window.webContents.send).toHaveBeenCalledWith(CHANNELS.closeRequest)
  })

  it('closes at once again back on the title page', () => {
    say(CHANNELS.askBeforeClose, true)
    say(CHANNELS.askBeforeClose, false)

    expect(close()).toBe(false)
  })

  it.each(['render-process-gone', 'did-start-loading'])(
    'closes at once after %s',
    (event) => {
      say(CHANNELS.askBeforeClose, true)
      window.webContents.emit(event)

      expect(close()).toBe(false)
    },
  )

  it('quits when the game says so, with its storage written', () => {
    say(CHANNELS.askBeforeClose, true)
    say(CHANNELS.quit)

    expect(window.webContents.session.flushStorageData).toHaveBeenCalled()
    expect(quit).toHaveBeenCalled()
    expect(close()).toBe(false)
  })

  it('switches full screen and tells the game', () => {
    say(CHANNELS.toggleFullscreen)
    expect(window.setFullScreen).toHaveBeenCalledWith(true)

    window.emit('enter-full-screen')
    expect(window.webContents.send).toHaveBeenCalledWith(
      CHANNELS.fullscreen,
      true,
    )
    say(CHANNELS.toggleFullscreen)
    window.emit('leave-full-screen')
    expect(window.webContents.send).toHaveBeenLastCalledWith(
      CHANNELS.fullscreen,
      false,
    )
  })

  it('answers whether it is full screen', () => {
    window.setFullScreen(true)
    const event = { returnValue: false }
    ipc.emit(CHANNELS.isFullscreen, event)

    expect(event.returnValue).toBe(true)
  })

  it('remembers how it was left', () => {
    window.setFullScreen(true)
    window.emit('enter-full-screen')
    close()

    expect(saved.at(-1)).toEqual({
      fullscreen: true,
      maximized: false,
      width: 900,
      height: 700,
    })
  })

  it('keeps that memory through the closing of the window', () => {
    window.setFullScreen(true)
    close()
    window.setFullScreen(false)
    window.emit('leave-full-screen')

    expect(saved.at(-1)?.fullscreen).toBe(true)
  })
})
