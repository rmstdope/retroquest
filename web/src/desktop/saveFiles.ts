/**
 * The desktop game's saves, kept by the main process as one JSON file per save
 * key in a fixed folder: `<application data>/<game name>/saves`. Steam Cloud's
 * Auto-Cloud carries that folder between a player's computers (see
 * `docs/steam-cloud.md`). The page reaches the files through the channels
 * `serveSaveFiles` answers.
 */
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
// The file itself, not '@/storage': the main process needs nothing else.
import { isSaveKey } from '../storage/saveKeys'
import { CHANNELS } from './channels'
import { APP_NAME } from './windowOptions'

/** The folder the saves are kept in, under the system's application data. */
export function saveFolder(appData: string): string {
  return join(appData, APP_NAME, 'saves')
}

/** The file of save key `key` in `folder`; a key no save is kept under throws. */
function saveFile(folder: string, key: string): string {
  if (!isSaveKey(key)) throw new Error(`Not a save key: ${key}`)
  return join(folder, `${key}.json`)
}

/** The save kept under `key`, or null when there is none. */
export function readSaveFile(folder: string, key: string): string | null {
  const file = saveFile(folder, key)
  try {
    return readFileSync(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

/**
 * Keep `value` under `key`. It is written beside the file and renamed into
 * place, so the file is always whole, whenever Steam reads it.
 */
export function writeSaveFile(
  folder: string,
  key: string,
  value: string,
): void {
  const file = saveFile(folder, key)
  mkdirSync(folder, { recursive: true })
  const partial = `${file}.tmp`
  writeFileSync(partial, value, 'utf8')
  renameSync(partial, file)
}

/** Remove the save kept under `key`; none there is no failure. */
export function removeSaveFile(folder: string, key: string): void {
  rmSync(saveFile(folder, key), { force: true })
}

/** The main process's reply to the page: what was read, or why it failed. */
export type SaveReply =
  { ok: true; value?: string | null } | { ok: false; error: string }

/** Something that tells of its events, as Electron's `ipcMain` does. */
interface Emitter {
  on(
    event: string,
    listener: (event: { returnValue: unknown }, ...args: unknown[]) => void,
  ): unknown
}

/** The reply for `act`: its result, or the failure it threw. */
function reply(act: () => string | null | void): SaveReply {
  try {
    const value = act()
    return value === undefined ? { ok: true } : { ok: true, value }
  } catch (error) {
    return { ok: false, error: String(error) }
  }
}

/** The text `value` must be, or a throw. */
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('A save must be text')
  return value
}

/** Answer the page's synchronous reads, writes and removals of saves in `folder`. */
export function serveSaveFiles(ipc: Emitter, folder: string): void {
  ipc.on(CHANNELS.saveRead, (event, key) => {
    event.returnValue = reply(() => readSaveFile(folder, text(key)))
  })
  ipc.on(CHANNELS.saveWrite, (event, key, value) => {
    event.returnValue = reply(() =>
      writeSaveFile(folder, text(key), text(value)),
    )
  })
  ipc.on(CHANNELS.saveRemove, (event, key) => {
    event.returnValue = reply(() => removeSaveFile(folder, text(key)))
  })
}
