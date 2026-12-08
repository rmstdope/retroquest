import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  parseWindowState,
  readWindowState,
  writeWindowState,
} from './windowState'

const FIRST_START = { fullscreen: true, maximized: false }

describe('window state', () => {
  let folder: string
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'window-state-'))
  })
  afterEach(() => rmSync(folder, { recursive: true, force: true }))

  it('is full screen on the first start', () => {
    expect(readWindowState(join(folder, 'window.json'))).toEqual(FIRST_START)
  })

  it('reads back what was written', () => {
    const file = join(folder, 'window.json')
    const left = {
      fullscreen: false,
      maximized: true,
      width: 900,
      height: 700,
    }
    writeWindowState(file, left)

    expect(readWindowState(file)).toEqual(left)
  })

  it.each(['', 'null', '[]', '{"fullscreen":"no"}', 'not json'])(
    'falls back to the first start on %j',
    (text) => {
      expect(parseWindowState(text)).toEqual(FIRST_START)
    },
  )

  it('drops a size that is no size', () => {
    expect(
      parseWindowState('{"fullscreen":false,"width":-1,"height":"9"}'),
    ).toEqual({ fullscreen: false, maximized: false })
  })

  it('does not throw when the file cannot be written', () => {
    expect(() =>
      writeWindowState(join(folder, 'no/such/window.json'), FIRST_START),
    ).not.toThrow()
  })
})
