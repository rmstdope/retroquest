/**
 * What the main process does with the game's window while it is open: holds a
 * close back so the game can ask about saving, switches full screen, quits when
 * the game says so, and remembers how the window was left.
 */
import { CHANNELS } from './channels'
import type { WindowState } from './windowState'

/** A listener that may name the arguments its event brings (as a method may). */
type Listener = { heard(...args: unknown[]): void }['heard']

/** Something that tells of its events, as Electron's objects do. */
interface Emitter {
  on(event: string, listener: Listener): unknown
}

/** What is used of a `BrowserWindow`. */
export interface ControlledWindow extends Emitter {
  webContents: Emitter & {
    send(channel: string, ...args: unknown[]): void
    session: { flushStorageData(): void }
  }
  isFullScreen(): boolean
  setFullScreen(on: boolean): void
  isMaximized(): boolean
  isMinimized(): boolean
  restore(): void
  show(): void
  focus(): void
  getNormalBounds(): { width: number; height: number }
}

/** Wire `window` to the page's messages on `ipc`. */
export function controlWindow(
  window: ControlledWindow,
  ipc: Emitter,
  app: { save(state: WindowState): void; quit(): void },
): void {
  // Only a game in progress asks to be asked: while the page loads, and on the
  // title page, closing closes.
  let ask = false
  // Once the window is going, what it does on the way out is not remembered.
  let closing = false

  const remember = (): void => {
    if (closing) return
    const { width, height } = window.getNormalBounds()
    app.save({
      fullscreen: window.isFullScreen(),
      maximized: window.isMaximized(),
      width,
      height,
    })
  }

  window.on('close', (event: { preventDefault(): void }) => {
    remember()
    if (!ask) {
      closing = true
      return
    }
    event.preventDefault()
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
    window.webContents.send(CHANNELS.closeRequest)
  })
  for (const [event, on] of [
    ['enter-full-screen', true],
    ['leave-full-screen', false],
  ] as const) {
    window.on(event, () => {
      remember()
      if (!closing) window.webContents.send(CHANNELS.fullscreen, on)
    })
  }
  // A page that is gone or starting over cannot answer.
  for (const event of ['render-process-gone', 'did-start-loading']) {
    window.webContents.on(event, () => {
      ask = false
    })
  }

  ipc.on(CHANNELS.askBeforeClose, (_event: unknown, value: unknown) => {
    ask = value === true
  })
  ipc.on(CHANNELS.quit, () => {
    ask = false
    window.webContents.session.flushStorageData()
    app.quit()
  })
  ipc.on(CHANNELS.isFullscreen, (event: { returnValue: unknown }) => {
    event.returnValue = window.isFullScreen()
  })
  ipc.on(CHANNELS.toggleFullscreen, () => {
    window.setFullScreen(!window.isFullScreen())
  })
}
