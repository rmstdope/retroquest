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
import { packagerOptions, stageApp } from './windowsPackage'

const web = mkdtempSync(join(tmpdir(), 'rq-package-'))
mkdirSync(join(web, 'dist'))
mkdirSync(join(web, 'dist-desktop'))
writeFileSync(join(web, 'dist', 'index.html'), 'game')
writeFileSync(join(web, 'dist-desktop', 'main.js'), 'main')
writeFileSync(join(web, 'dist-desktop', 'preload.cjs'), 'preload')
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
  })
})
