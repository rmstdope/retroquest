/**
 * What the desktop game offers its page. The web game has none of it, so a
 * missing shell means "in a browser".
 */
import type { AppStorage } from '../storage/appStorage'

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
   * Tell the game's shell which spells (by id) are known in the game being
   * played; the Steam copy counts them toward its achievements, any other
   * copy ignores them.
   */
  noteSpells(spellIds: readonly string[]): void
  /**
   * Tell the game's shell which optional moments (virtue moments, secrets and
   * lore finds, by id) have been found in the game being played; the Steam
   * copy counts them toward its achievements, any other copy ignores them.
   */
  noteMoments(ids: readonly string[]): void
  /**
   * Tell the game's shell that act `act` (1 to 4) has just ended; the Steam
   * copy earns that act's achievements (the last act's also the game's), any
   * other copy ignores it.
   */
  noteActFinished(act: number): void
  /**
   * Tell the game's shell that a save has just been loaded: the spells (by
   * id) it knows and how many acts it has finished. The Steam copy unlocks
   * what that progress has earned, any other copy ignores it.
   */
  noteSaveLoaded(spellIds: readonly string[], finishedActs: number): void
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
