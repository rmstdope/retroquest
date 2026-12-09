import { describe, expect, it } from 'vitest'
import { windowOptions as options } from './windowOptions'
import type { WindowState } from './windowState'

const FIRST_START: WindowState = { fullscreen: true, maximized: false }
const windowOptions = (
  workArea: { width: number; height: number },
  dark: boolean,
  left = FIRST_START,
) => options(workArea, dark, left, '/app/preload.cjs')

describe('windowOptions', () => {
  it('opens a centred, resizable laptop-sized window called Tales of Twinmoor', () => {
    const made = windowOptions({ width: 2560, height: 1415 }, true)
    expect(made).toMatchObject({
      title: 'Tales of Twinmoor',
      width: 1280,
      height: 800,
      center: true,
    })
    expect(made.resizable).not.toBe(false)
  })

  it('is no larger than a small screen', () => {
    expect(windowOptions({ width: 1024, height: 740 }, true)).toMatchObject({
      width: 1024,
      height: 740,
    })
  })

  it('opens a window of the size it was left in', () => {
    const left = { ...FIRST_START, width: 900, height: 700 }
    expect(
      windowOptions({ width: 2560, height: 1415 }, true, left),
    ).toMatchObject({ width: 900, height: 700 })
  })

  it('gives the page its desktop shell', () => {
    const made = windowOptions({ width: 1440, height: 900 }, true)
    expect(made.webPreferences?.preload).toBe('/app/preload.cjs')
  })

  it('stays unshown until painted, over the colour of the theme', () => {
    const screen = { width: 1440, height: 900 }
    expect(windowOptions(screen, true)).toMatchObject({
      show: false,
      backgroundColor: '#10151a',
    })
    expect(windowOptions(screen, false).backgroundColor).toBe('#f5f0e6')
  })

  it('holds sound back until a key or click, as a browser does', () => {
    const made = windowOptions({ width: 1440, height: 900 }, true)
    expect(made.webPreferences?.autoplayPolicy).toBe(
      'document-user-activation-required',
    )
  })
})
