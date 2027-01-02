// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  checkDemo,
  demoAsked,
  packagerOptions,
  stageApp,
} from './windowsPackage'

const web = mkdtempSync(join(tmpdir(), 'rq-package-'))
mkdirSync(join(web, 'dist'))
mkdirSync(join(web, 'dist-desktop'))
writeFileSync(join(web, 'dist', 'index.html'), 'game')
// The room pictures as the build writes them: full ones and half-size copies.
const pictures = join(web, 'dist', 'images', 'generated')
mkdirSync(join(pictures, '1920'), { recursive: true })
writeFileSync(join(pictures, 'act1-forge.webp'), 'full')
writeFileSync(join(pictures, '1920', 'act1-forge.webp'), 'half')
writeFileSync(join(web, 'dist-desktop', 'main.js'), 'main')
writeFileSync(join(web, 'dist-desktop', 'preload.cjs'), 'preload')
// Steam's library as npm installs it, with every platform's files.
const library = join(web, 'node_modules', 'steamworks.js')
for (const folder of ['osx', 'win64', 'linux64']) {
  mkdirSync(join(library, 'dist', folder), { recursive: true })
}
writeFileSync(join(library, 'package.json'), '{}')
writeFileSync(join(library, 'index.js'), 'steam')
writeFileSync(join(library, 'client.d.ts'), 'types')
writeFileSync(join(library, 'dist', 'osx', 'libsteam_api.dylib'), 'lib')
writeFileSync(
  join(library, 'dist', 'osx', 'steamworksjs.darwin-arm64.node'),
  'n',
)
writeFileSync(join(library, 'dist', 'win64', 'steam_api64.dll'), 'dll')
writeFileSync(join(library, 'dist', 'win64', 'steam_api64.lib'), 'lib')
writeFileSync(
  join(library, 'dist', 'win64', 'steamworksjs.win32-x64-msvc.node'),
  'n',
)
writeFileSync(join(library, 'dist', 'linux64', 'libsteam_api.so'), 'so')
afterAll(() => rmSync(web, { recursive: true, force: true }))

describe('packagerOptions', () => {
  it('names the file and gives its Properties the agreed words', () => {
    expect(packagerOptions('1.0.0')).toMatchObject({
      name: 'Tales of Twinmoor',
      platform: 'win32',
      arch: 'x64',
      appVersion: '1.0.0',
      buildVersion: '1.0.0',
      appCopyright: '© 2026 Henrik Kurelid',
      win32metadata: {
        CompanyName: 'Henrik Kurelid',
        FileDescription: 'Tales of Twinmoor: Wardens of the Dawn',
        ProductName: 'Tales of Twinmoor: Wardens of the Dawn',
        OriginalFilename: 'Tales of Twinmoor.exe',
      },
    })
  })

  it("leaves Steam's native files outside the archive, where they can load", () => {
    expect(packagerOptions('1.0.0').asar).toEqual({
      unpack: '**/node_modules/steamworks.js/dist/**',
    })
  })
})

describe('stageApp', () => {
  it('gathers only what the game runs from, where the shell looks for it', () => {
    const stage = join(web, 'stage')
    stageApp(web, stage, '1.0.0')
    expect(readdirSync(stage).sort()).toEqual([
      'dist',
      'dist-desktop',
      'package.json',
    ])
    expect(existsSync(join(stage, 'dist', 'index.html'))).toBe(true)
    expect(readdirSync(join(stage, 'dist-desktop')).sort()).toEqual([
      'main.js',
      'preload.cjs',
    ])
    const manifest = JSON.parse(
      readFileSync(join(stage, 'package.json'), 'utf8'),
    ) as unknown
    expect(manifest).toMatchObject({
      version: '1.0.0',
      type: 'module',
      main: 'dist-desktop/main.js',
    })
    expect(manifest).not.toHaveProperty('steamAppId')
  })

  it('ships the full room pictures and leaves the half-size copies out', () => {
    const stage = join(web, 'picture-stage')
    stageApp(web, stage, '1.0.0')
    expect(readdirSync(join(stage, 'dist', 'images', 'generated'))).toEqual([
      'act1-forge.webp',
    ])
  })

  it("makes the Steam copy: the App ID in the manifest and only its platform's library", () => {
    const stage = join(web, 'steam-stage')
    stageApp(web, stage, '1.0.0', { appId: 480, platform: 'win64' })
    expect(readdirSync(stage).sort()).toEqual([
      'dist',
      'dist-desktop',
      'node_modules',
      'package.json',
    ])
    const manifest = JSON.parse(
      readFileSync(join(stage, 'package.json'), 'utf8'),
    ) as unknown
    expect(manifest).toMatchObject({ steamAppId: 480 })
    const copied = join(stage, 'node_modules', 'steamworks.js')
    expect(readdirSync(copied).sort()).toEqual([
      'dist',
      'index.js',
      'package.json',
    ])
    expect(readdirSync(join(copied, 'dist'))).toEqual(['win64'])
    expect(readdirSync(join(copied, 'dist', 'win64')).sort()).toEqual([
      'steam_api64.dll',
      'steamworksjs.win32-x64-msvc.node',
    ])
  })
})

describe('the demo', () => {
  it('is packaged under its own name', () => {
    expect(packagerOptions('1.0.0', true)).toMatchObject({
      name: 'Tales of Twinmoor Demo',
      win32metadata: {
        ProductName: 'Tales of Twinmoor Demo',
        OriginalFilename: 'Tales of Twinmoor Demo.exe',
      },
    })
    const stage = join(web, 'demo-stage')
    stageApp(web, stage, '1.0.0', undefined, true)
    expect(readFileSync(join(stage, 'package.json'), 'utf8')).toContain(
      '"name":"tales-of-twinmoor-demo"',
    )
  })

  it('is asked for with --demo', () => {
    expect(demoAsked(['node', 'package.ts', '--demo'])).toBe(true)
    expect(demoAsked(['node', 'package.ts'])).toBe(false)
  })

  it("needs the full game's App ID for its Steam copy", () => {
    const steam = { appId: 480, platform: 'win64' as const }
    expect(() => checkDemo(true, steam, undefined)).toThrow(
      'FULL_GAME_STEAM_APP_ID',
    )
    expect(() => checkDemo(true, steam, '481')).not.toThrow()
    expect(() => checkDemo(true, undefined, undefined)).not.toThrow()
    expect(() => checkDemo(false, steam, undefined)).not.toThrow()
  })
})
