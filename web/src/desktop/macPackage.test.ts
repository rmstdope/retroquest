// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { macPackagerOptions } from './macPackage'

describe('macPackagerOptions', () => {
  it('names one app for both kinds of Mac, with the agreed version and copyright', () => {
    expect(macPackagerOptions('1.0.0')).toMatchObject({
      name: 'Tales of Twinmoor',
      platform: 'darwin',
      arch: 'universal',
      appBundleId: 'se.kurelid.talesoftwinmoor',
      appVersion: '1.0.0',
      buildVersion: '1.0.0',
      appCopyright: '© 2026 Henrik Kurelid',
    })
  })

  it("keeps Steam's native files outside the archive, and whole in both halves of the app", () => {
    const options = macPackagerOptions('1.0.0')
    expect(options.asar).toEqual({
      unpack: '**/node_modules/steamworks.js/dist/**',
    })
    expect(options.osxUniversal).toEqual({
      x64ArchFiles: '**/node_modules/steamworks.js/dist/**',
    })
  })
})

describe('macPackagerOptions for the demo', () => {
  it('is an app of its own', () => {
    expect(macPackagerOptions('1.0.0', true)).toMatchObject({
      name: 'Tales of Twinmoor Demo',
      appBundleId: 'se.kurelid.talesoftwinmoor.demo',
    })
  })
})
