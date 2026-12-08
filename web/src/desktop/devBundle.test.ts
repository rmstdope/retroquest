import { describe, expect, it } from 'vitest'
import { namedPlist } from './devBundle'

const PLIST =
  '<dict>\n' +
  '\t<key>CFBundleDisplayName</key>\n\t<string>Electron</string>\n' +
  '\t<key>CFBundleExecutable</key>\n\t<string>Electron</string>\n' +
  '\t<key>CFBundleIdentifier</key>\n\t<string>com.github.Electron</string>\n' +
  '\t<key>CFBundleName</key>\n\t<string>Electron</string>\n' +
  '</dict>\n'

describe('namedPlist', () => {
  it('names the bundle for the dock and leaves its program alone', () => {
    const named = namedPlist(PLIST, 'Tales of Twinmoor')
    expect(named).toContain(
      '<key>CFBundleDisplayName</key>\n\t<string>Tales of Twinmoor</string>',
    )
    expect(named).toContain(
      '<key>CFBundleName</key>\n\t<string>Tales of Twinmoor</string>',
    )
    expect(named).toContain(
      '<key>CFBundleExecutable</key>\n\t<string>Electron</string>',
    )
  })
})
