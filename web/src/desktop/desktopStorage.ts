/**
 * Where the desktop game keeps what it stores. Its saves go to files of their
 * own (`saveFiles.ts`, through the shell), which Steam Cloud carries between a
 * player's computers; settings, the belt and the rest stay in the browser's
 * storage of this computer. The web game keeps everything in its browser's
 * storage, as before.
 */
import { setAppStorage, type AppStorage } from '../storage/appStorage'
import { isSaveKey, SAVE_KEYS } from '../storage/saveKeys'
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
 * Move each save kept in `local` (where the desktop game kept them before)
 * into `files`, unless a file already holds that save: then both stay as they
 * are. A save that cannot be moved stays in `local`, to be moved next time.
 */
export function moveSavesToFiles(files: AppStorage, local: AppStorage): void {
  for (const key of SAVE_KEYS) {
    try {
      const kept = local.getItem(key)
      if (kept === null || files.getItem(key) !== null) continue
      files.setItem(key, kept)
      local.removeItem(key)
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
