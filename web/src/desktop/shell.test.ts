import { describe, expect, it } from 'vitest'
import { desktopSystem } from './shell'

describe('desktopSystem', () => {
  it('is mac on macOS and windows on Windows', () => {
    expect(desktopSystem('darwin')).toBe('mac')
    expect(desktopSystem('win32')).toBe('windows')
  })
})
