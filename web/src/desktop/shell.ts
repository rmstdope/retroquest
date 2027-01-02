/**
 * What the desktop game offers its page. The web game has none of it, so a
 * missing shell means "in a browser".
 */
import type { AppStorage } from '../storage/appStorage'
import type { ShellProgress } from './progress'

/** The systems the desktop game is built for. */
export type DesktopSystem = 'windows' | 'mac'

/**
 * The system the desktop game runs on, from Node's `process.platform`. No build
 * ships for anything but Windows and the Mac, so what is not a Mac is Windows.
 */
export function desktopSystem(platform: string): DesktopSystem {
  return platform === 'darwin' ? 'mac' : 'windows'
}

/** The desktop game's window, as the page sees it. */
export interface DesktopShell {
  /** The system the game runs on. */
  readonly system: DesktopSystem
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
  /**
   * Open the full game's store page in Steam (the demo); false when it cannot
   * be opened.
   */
  openStore(): Promise<boolean>
  /**
   * Hear of Steam's overlay opening (`true`) or closing over the window, in
   * the Steam copy; returns what stops the hearing.
   */
  onSteamOverlay(heard: (open: boolean) => void): () => void
  /**
   * The game's saves, kept in files of their own that Steam Cloud can carry
   * between computers. A failure throws, as the browser's storage does.
   */
  readonly saves: AppStorage
  /**
   * What the demo on this computer has kept, its saves and its settings, for
   * the full game to read; null for what is not there, a throw for what cannot
   * be read. Never written through.
   */
  readonly demoProgress: Pick<AppStorage, 'getItem'>
  /**
   * Keep a copy of a setting for the full game to take over (the demo). A
   * failure throws.
   */
  keepSetting(key: string, value: string): void
  /**
   * Tell the game's shell what the player has reached; the Steam copy counts
   * it toward its achievements, any other copy ignores it.
   */
  note(progress: ShellProgress): void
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
