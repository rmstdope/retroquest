import { EventEmitter } from 'node:events'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CHANNELS } from './channels'
import {
  readSaveFile,
  removeSaveFile,
  saveFolder,
  serveSaveFiles,
  writeSaveFile,
} from './saveFiles'
import { APP_NAME } from './windowOptions'

describe('saveFiles', () => {
  let root: string
  let folder: string

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'rq-saves-'))
    folder = join(root, 'saves')
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it("keeps saves in the game's own folder of the system's application data", () => {
    expect(saveFolder('/appdata')).toBe(join('/appdata', APP_NAME, 'saves'))
  })

  it('reads back what was written, one file per save key', () => {
    writeSaveFile(folder, 'retroquest_save_slots', '[1,2]')
    expect(readSaveFile(folder, 'retroquest_save_slots')).toBe('[1,2]')
    expect(readdirSync(folder)).toEqual(['retroquest_save_slots.json'])
  })

  it('reads nothing where no save was written', () => {
    expect(readSaveFile(folder, 'retroquest_save')).toBeNull()
  })

  it('removes a save, and removing a missing one is no failure', () => {
    writeSaveFile(folder, 'retroquest_save', '{}')
    removeSaveFile(folder, 'retroquest_save')
    removeSaveFile(folder, 'retroquest_save')
    expect(readSaveFile(folder, 'retroquest_save')).toBeNull()
  })

  it('replaces a save whole, leaving no half-written file behind', () => {
    writeSaveFile(folder, 'retroquest_save', 'first')
    writeSaveFile(folder, 'retroquest_save', 'second')
    expect(readSaveFile(folder, 'retroquest_save')).toBe('second')
    expect(readdirSync(folder)).toEqual(['retroquest_save.json'])
  })

  it('refuses a key no save is kept under', () => {
    expect(() => writeSaveFile(folder, '../settings', 'x')).toThrow()
    expect(() => readSaveFile(folder, 'retroquest_settings')).toThrow()
    expect(() => removeSaveFile(folder, 'retroquest_belt')).toThrow()
  })

  describe('serveSaveFiles', () => {
    let ipc: EventEmitter

    beforeEach(() => {
      ipc = new EventEmitter()
      serveSaveFiles(ipc, folder)
    })

    /** Ask on `channel` as the page's synchronous send does; the reply. */
    function ask(channel: string, ...args: unknown[]): unknown {
      const event: { returnValue?: unknown } = {}
      ipc.emit(channel, event, ...args)
      return event.returnValue
    }

    it('writes, reads and removes for the page', () => {
      expect(ask(CHANNELS.saveWrite, 'retroquest_save', 'data')).toEqual({
        ok: true,
      })
      expect(ask(CHANNELS.saveRead, 'retroquest_save')).toEqual({
        ok: true,
        value: 'data',
      })
      expect(ask(CHANNELS.saveRemove, 'retroquest_save')).toEqual({ ok: true })
      expect(ask(CHANNELS.saveRead, 'retroquest_save')).toEqual({
        ok: true,
        value: null,
      })
    })

    it('answers a failure as one, for the page to throw', () => {
      // A file where the folder should be: nothing can be written in it.
      writeFileSync(folder, '')
      const reply = ask(CHANNELS.saveWrite, 'retroquest_save', 'data')
      expect(reply).toMatchObject({ ok: false })
      expect(typeof (reply as { error: unknown }).error).toBe('string')
    })

    it('refuses what is not a save key or not text', () => {
      expect(ask(CHANNELS.saveRead, 'retroquest_settings')).toMatchObject({
        ok: false,
      })
      expect(ask(CHANNELS.saveWrite, 'retroquest_save', 42)).toMatchObject({
        ok: false,
      })
    })
  })
})
