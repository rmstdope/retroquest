// @vitest-environment node
import {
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
  demoAssets,
  demoModule,
  pruneToDemo,
  type DemoAssets,
} from './demo.config.ts'

const dist = mkdtempSync(join(tmpdir(), 'rq-demo-'))
afterAll(() => rmSync(dist, { recursive: true, force: true }))

/** Write `file` under the fixture build. */
function write(file: string, text = ''): void {
  const path = join(dist, file)
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, text)
}

/** Every file under the fixture build, sorted. */
function files(): string[] {
  return (readdirSync(dist, { recursive: true }) as string[])
    .filter((file) => /\.\w+$/.test(file))
    .map((file) => file.replaceAll('\\', '/'))
    .sort()
}

describe('demoModule', () => {
  it("empties the later acts' room areas and scene mixes", () => {
    expect(demoModule('/web/src/lantern/roomAreas/act3RoomAreas.ts')).toBe(
      'export const ACT3_ROOM_AREAS = {}\n',
    )
    expect(
      JSON.parse(demoModule('/web/src/lantern/scenes/act2.mix.json')!),
    ).toEqual({ scenes: {} })
  })

  it('keeps Act I and everything else', () => {
    expect(demoModule('/web/src/lantern/roomAreas/act1RoomAreas.ts')).toBeNull()
    expect(demoModule('/web/src/lantern/scenes/act1.mix.json')).toBeNull()
    expect(demoModule('/web/src/lantern/roomAreas.ts')).toBeNull()
  })

  it.each(['src/lantern/roomAreas', 'src/lantern/scenes'])(
    'replaces every file of a later act in %s, as they are named today',
    (folder) => {
      const path = join(import.meta.dirname, folder)
      const files = readdirSync(path)
      expect(files).toHaveLength(4)
      for (const file of files)
        expect(demoModule(join(path, file)) === null, file).toBe(
          file.startsWith('act1'),
        )
    },
  )
})

describe('demoAssets', () => {
  const assets = demoAssets(import.meta.dirname)

  it("holds Act I's pictures and sounds and the interface's own", () => {
    expect(assets.images).toContain('act1-village-square')
    expect(assets.images).toContain('title-screen')
    expect(assets.music).toContain('new-quest')
    expect(assets.musicFiles).toContain('Conquest - Market (freetouse.com).mp3')
    expect(assets.effects).toContain('title-move')
  })

  it("keeps every effect and track that Act I's scene mix names", () => {
    const root = mkdtempSync(join(tmpdir(), 'rq-demo-lists-'))
    for (const [file, value] of [
      ['tts/act1/images.json', []],
      ['tts/act1/music.json', []],
      ['tts/stingers.json', []],
      [
        'web/src/lantern/scenes/act1.mix.json',
        {
          scenes: {
            Forge: {
              effects: [{ id: 'anvil' }],
              states: [{ music: { track: 'night' } }],
            },
          },
        },
      ],
    ] as const) {
      mkdirSync(join(root, file, '..'), { recursive: true })
      writeFileSync(join(root, file), JSON.stringify(value))
    }

    const made = demoAssets(join(root, 'web'))
    rmSync(root, { recursive: true, force: true })

    expect(made.effects).toContain('anvil')
    expect(made.music).toContain('night')
  })

  it("holds no room of a later act's", () => {
    for (const ids of [assets.images, assets.music])
      expect([...ids].filter((id) => /^act[234]/.test(id))).toEqual([])
  })
})

describe('pruneToDemo', () => {
  const assets: DemoAssets = {
    images: new Set(['act1-forge', 'item-bread']),
    music: new Set(['act1-forge']),
    musicFiles: new Set(['Market.mp3']),
    effects: new Set(['brook']),
  }

  it("leaves only the demo's pictures, sounds and their manifests", () => {
    for (const file of [
      'images/generated/act1-forge.webp',
      'images/generated/1920/act1-forge.horseshoe-taken.webp',
      'images/generated/thumbs/item-bread.webp',
      'images/generated/act2-grove.webp',
      'images/generated/1920/act3-cavern.webp',
      'images/generated/thumbs/item-sword-of-later.webp',
      'audio/music/Market.mp3',
      'audio/music/Storm.mp3',
      'audio/music/generated/act1-forge.mp3',
      'audio/music/generated/act2-grove.mp3',
      'audio/soundeffects/generated/brook.mp3',
      'audio/soundeffects/generated/dragon.mp3',
      'audio/soundeffects/Voicy_New Quest.mp3',
      'audio/narration/act1/manifest.json',
      'audio/narration/act2/line.mp3',
      'index.html',
    ])
      write(file)
    write(
      'images/generated/manifest.json',
      JSON.stringify({ 'act1-forge': 1, 'act2-grove': 2 }),
    )

    pruneToDemo(dist, assets)

    expect(files()).toEqual([
      'audio/music/Market.mp3',
      'audio/music/generated/act1-forge.mp3',
      'audio/narration/act1/manifest.json',
      'audio/soundeffects/Voicy_New Quest.mp3',
      'audio/soundeffects/generated/brook.mp3',
      'images/generated/1920/act1-forge.horseshoe-taken.webp',
      'images/generated/act1-forge.webp',
      'images/generated/manifest.json',
      'images/generated/thumbs/item-bread.webp',
      'index.html',
    ])
    expect(
      JSON.parse(
        readFileSync(join(dist, 'images/generated/manifest.json'), 'utf8'),
      ),
    ).toEqual({ 'act1-forge': 1 })
  })
})
