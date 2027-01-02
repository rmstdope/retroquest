/**
 * The two ways the desktop game reaches the demo's folder on this computer:
 * the full game reads the demo's saves and settings there, never changing
 * them, and the demo keeps a copy of its settings there for it to find. The
 * demo's saves are its own save files (`saveFiles.ts`); the settings copy
 * lies beside them, where Steam Cloud does not carry it.
 */
import { join } from 'node:path'
// The file itself, not '@/engine': the main process needs none of the engine.
import { DEMO_NAME } from '../engine/gameName'
import { SHARED_SETTING_KEYS } from '../storage/saveKeys'
import { CHANNELS } from './channels'
import {
  readIfThere,
  readSaveFile,
  reply,
  text,
  writeWhole,
  type Emitter,
} from './saveFiles'

/** The demo's folder under the system's application data. */
export function demoFolder(appData: string): string {
  return join(appData, DEMO_NAME)
}

/** The folder of the settings copy in the demo's folder `demo`. */
function settingsFolder(demo: string): string {
  return join(demo, 'settings')
}

/** The settings copy of `key` in `demo`; any other key throws. */
function settingFile(demo: string, key: string): string {
  if (!SHARED_SETTING_KEYS.includes(key))
    throw new Error(`Not a shared setting: ${key}`)
  return join(settingsFolder(demo), `${key}.json`)
}

/**
 * What the demo keeps under `key`, a save or a shared setting, or null when
 * there is none.
 */
export function readDemoFile(demo: string, key: string): string | null {
  return SHARED_SETTING_KEYS.includes(key)
    ? readIfThere(settingFile(demo, key))
    : readSaveFile(join(demo, 'saves'), key)
}

/** Answer the full game's reads of the demo's folder `demo`. */
export function serveDemoFiles(ipc: Emitter, demo: string): void {
  ipc.on(CHANNELS.demoRead, (event, key) => {
    event.returnValue = reply(() => readDemoFile(demo, text(key)))
  })
}

/** Answer the demo's writes of its settings copy into its folder `demo`. */
export function serveSettingsCopy(ipc: Emitter, demo: string): void {
  ipc.on(CHANNELS.settingKeep, (event, key, value) => {
    event.returnValue = reply(() =>
      writeWhole(
        settingsFolder(demo),
        settingFile(demo, text(key)),
        text(value),
      ),
    )
  })
}
