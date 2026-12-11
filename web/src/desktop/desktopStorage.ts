/**
 * Where the desktop game keeps what it stores. Its saves go to files of their
 * own (`saveFiles.ts`, through the shell), which Steam Cloud carries between a
 * player's computers; settings, the belt and the rest stay in the browser's
 * storage of this computer. The web game keeps everything in its browser's
 * storage, as before.
 */
import { setAppStorage, type AppStorage } from '../storage/appStorage'
import { isSaveKey, SAVE_GROUPS } from '../storage/saveKeys'
import { desktopShell } from './shell'

/** Storage that sends the save keys to `files` and every other key to `local`. */
export function desktopStorage(
  files: AppStorage,
  local: AppStorage,
): AppStorage {
  const pick = (key: string): AppStorage => (isSaveKey(key) ? files : local)
  return {
    getItem: (key: string): string | null => pick(key).getItem(key),
    setItem: (key: string, value: string): void =>
      pick(key).setItem(key, value),
    removeItem: (key: string): void => pick(key).removeItem(key),
  }
}

/**
 * Move the saves kept in `local` (where the desktop game kept them before)
 * into `files`, one group of keys at a time (`SAVE_GROUPS`): a group moves
 * whole, and only when no file holds any of its keys yet; otherwise both stay
 * as they are, so two quick saves are never mixed. A group whose files
 * cannot all be written stays in `local`, to be moved next time; once they
 * are written, an old copy that cannot be cleared from `local` stays behind.
 */
export function moveSavesToFiles(files: AppStorage, local: AppStorage): void {
  for (const group of SAVE_GROUPS) {
    const written: string[] = []
    try {
      if (group.some((key) => files.getItem(key) !== null)) continue
      for (const key of group) {
        const kept = local.getItem(key)
        if (kept === null) continue
        files.setItem(key, kept)
        written.push(key)
      }
    } catch (error) {
      console.error(error)
      undo(files, written)
      continue
    }
    // Every file is written, so the move is done: an old copy that cannot be
    // cleared only stays behind, unread.
    for (const key of written) {
      try {
        local.removeItem(key)
      } catch (error) {
        console.error(error)
      }
    }
  }
}

/** Take back the files of a group whose move failed part-way; best effort. */
function undo(files: AppStorage, written: readonly string[]): void {
  for (const key of written) {
    try {
      files.removeItem(key)
    } catch (error) {
      console.error(error)
    }
  }
}

/**
 * In the desktop game, move the saves into their files and keep them there
 * from now on; in a browser, change nothing. Called once, before the game
 * starts.
 */
export function installDesktopSaves(
  local: AppStorage = globalThis.localStorage,
): void {
  const shell = desktopShell()
  if (!shell) return
  moveSavesToFiles(shell.saves, local)
  setAppStorage(desktopStorage(shell.saves, local))
}
