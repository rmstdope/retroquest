/**
 * What the desktop game offers its page. The web game has none of it, so a
 * missing shell means "in a browser".
 */

/** The desktop game's window, as the page sees it. */
export interface DesktopShell {
  /** Whether the window is full screen now. */
  isFullscreen(): boolean
  /** Switch between full screen and a window. */
  toggleFullscreen(): void
  /** Hear of full screen going on or off; returns what stops the hearing. */
  onFullscreen(heard: (on: boolean) => void): () => void
  /** Whether closing from outside must ask first (a game is in progress). */
  setAskBeforeClose(ask: boolean): void
  /** Hear of a close held back; returns what stops the hearing. */
  onCloseRequest(heard: () => void): () => void
  /** Close the game at once. */
  quit(): void
}

declare global {
  interface Window {
    desktopShell?: DesktopShell
  }
}

/** The desktop game's shell, or undefined in a browser. */
export function desktopShell(): DesktopShell | undefined {
  return typeof window === 'undefined' ? undefined : window.desktopShell
}
