/**
 * Where the desktop game keeps what it stores. Its saves go to files of their
 * own (`saveFiles.ts`, through the shell), which Steam Cloud carries between a
 * player's computers; settings, the belt and the rest stay in the browser's
 * storage of this computer. The web game keeps everything in its browser's
 * storage, as before.
 *
 * The demo also keeps a copy of its settings for the full game, which takes
 * them over the first time it opens.
 */
import { isDemo } from '../demo'
import { setAppStorage, type AppStorage } from '../storage/appStorage'
import {
  isSaveKey,
  SAVE_GROUPS,
  SHARED_SETTING_KEYS,
} from '../storage/saveKeys'
import { desktopShell, type DesktopShell } from './shell'

/** Kept once the full game has had its one chance at the demo's settings. */
const SETTINGS_TAKEN_KEY = 'retroquest_demo_settings_taken'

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
 * The full game's first start: with no settings of its own, it takes over
 * those the demo kept. Later starts take nothing. A setting that cannot be
 * read is left as it is, and nothing is said.
 */
function takeDemoSettings(
  local: AppStorage,
  demo: Pick<AppStorage, 'getItem'>,
): void {
  try {
    if (local.getItem(SETTINGS_TAKEN_KEY) !== null) return
    local.setItem(SETTINGS_TAKEN_KEY, 'yes')
    if (SHARED_SETTING_KEYS.some((key) => local.getItem(key) !== null)) return
  } catch (error) {
    console.error(error)
    return
  }
  for (const key of SHARED_SETTING_KEYS) {
    try {
      const value = demo.getItem(key)
      if (value !== null) local.setItem(key, value)
    } catch (error) {
      console.error(error)
    }
  }
}

/**
 * Copy the demo's setting `key`, as `value` reads it, to where the full game
 * reads it; best effort.
 */
function copySetting(
  shell: DesktopShell,
  key: string,
  value: () => string | null,
): void {
  try {
    const kept = value()
    if (kept !== null) shell.keepSetting(key, kept)
  } catch (error) {
    console.error(error)
  }
}

/** The demo's storage: `storage`, with every change of a setting copied. */
function copyingSettings(storage: AppStorage, shell: DesktopShell): AppStorage {
  for (const key of SHARED_SETTING_KEYS)
    copySetting(shell, key, () => storage.getItem(key))
  return {
    ...storage,
    setItem: (key: string, value: string): void => {
      storage.setItem(key, value)
      if (SHARED_SETTING_KEYS.includes(key))
        copySetting(shell, key, () => value)
    },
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
  const storage = desktopStorage(shell.saves, local)
  if (isDemo()) {
    setAppStorage(copyingSettings(storage, shell))
    return
  }
  takeDemoSettings(local, shell.demoProgress)
  setAppStorage(storage)
}
