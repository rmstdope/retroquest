// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEMO_NAME } from '../engine/gameName'
import { SETTINGS_KEY, SLOTS_KEY, TUTORIAL_KEY } from '../storage/saveKeys'
import { CHANNELS } from './channels'
import {
  demoFolder,
  readDemoFile,
  serveDemoFiles,
  serveSettingsCopy,
} from './demoFiles'
import type { SaveReply } from './saveFiles'

let appData: string

beforeEach(() => {
  appData = mkdtempSync(join(tmpdir(), 'demo-files-'))
})
afterEach(() => {
  rmSync(appData, { recursive: true, force: true })
})

type Listener = (event: { returnValue: unknown }, ...args: unknown[]) => void

/** An ipcMain that answers a synchronous send, as Electron's does. */
function fakeIpc() {
  const heard = new Map<string, Listener>()
  return {
    on: (channel: string, listener: Listener) => heard.set(channel, listener),
    ask: (channel: string, ...args: unknown[]): SaveReply => {
      const event = { returnValue: undefined as unknown }
      heard.get(channel)?.(event, ...args)
      return event.returnValue as SaveReply
    },
  }
}

describe("reading the demo's files", () => {
  it("reads the demo's saves from the demo's own saves folder", () => {
    const saves = join(appData, DEMO_NAME, 'saves')
    mkdirSync(saves, { recursive: true })
    writeFileSync(join(saves, `${SLOTS_KEY}.json`), 'slots')

    expect(readDemoFile(demoFolder(appData), SLOTS_KEY)).toBe('slots')
  })

  it('finds nothing when there is no demo on the computer', () => {
    expect(readDemoFile(demoFolder(appData), SLOTS_KEY)).toBeNull()
    expect(readDemoFile(demoFolder(appData), SETTINGS_KEY)).toBeNull()
  })

  it('refuses a key that is neither a save nor a shared setting', () => {
    expect(() => readDemoFile(demoFolder(appData), '../x')).toThrow()
  })

  it('answers the page, and a file that cannot be read is a failure', () => {
    const ipc = fakeIpc()
    mkdirSync(join(appData, DEMO_NAME, 'saves', `${SLOTS_KEY}.json`), {
      recursive: true,
    })
    serveDemoFiles(ipc, demoFolder(appData))

    expect(ipc.ask(CHANNELS.demoRead, SLOTS_KEY).ok).toBe(false)
  })
})

describe("the demo's copy of its settings", () => {
  it('is kept where the full game reads it, apart from the saves', () => {
    const ipc = fakeIpc()
    serveSettingsCopy(ipc, demoFolder(appData))

    expect(ipc.ask(CHANNELS.settingKeep, TUTORIAL_KEY, 'off').ok).toBe(true)

    expect(readDemoFile(demoFolder(appData), TUTORIAL_KEY)).toBe('off')
  })

  it('takes only the shared settings', () => {
    const ipc = fakeIpc()
    serveSettingsCopy(ipc, demoFolder(appData))

    expect(ipc.ask(CHANNELS.settingKeep, SLOTS_KEY, 'x').ok).toBe(false)
  })
})
