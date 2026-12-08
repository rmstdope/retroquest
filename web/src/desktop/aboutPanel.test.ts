import { describe, expect, it } from 'vitest'
import { aboutPanel } from './aboutPanel'

describe('aboutPanel', () => {
  it('says the name, the full title, the version and the copyright', () => {
    expect(aboutPanel('1.0.0')).toEqual({
      applicationName: 'Tales of Twinmoor\nWardens of the Dawn',
      applicationVersion: '1.0.0',
      // No build number in brackets after the version.
      version: '',
      copyright: '© 2026 Henrik Kurelid',
    })
  })
})
