import { describe, expect, it } from 'vitest'
import { windowOptions } from './windowOptions'

describe('windowOptions', () => {
  it('opens a centred, resizable laptop-sized window called Tales of Twinmoor', () => {
    const options = windowOptions({ width: 2560, height: 1415 }, true)
    expect(options).toMatchObject({
      title: 'Tales of Twinmoor',
      width: 1280,
      height: 800,
      center: true,
    })
    expect(options.resizable).not.toBe(false)
  })

  it('is no larger than a small screen', () => {
    expect(windowOptions({ width: 1024, height: 740 }, true)).toMatchObject({
      width: 1024,
      height: 740,
    })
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
    const options = windowOptions({ width: 1440, height: 900 }, true)
    expect(options.webPreferences?.autoplayPolicy).toBe(
      'document-user-activation-required',
    )
  })
})
