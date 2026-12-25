/**
 * The Steam art list: 37 pictures for Content Studio (7 store and library pictures, one icon
 * per achievement), the folder table they land in, and the committed lists a refresh writes.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACT_ACHIEVEMENTS } from '@/desktop/actAchievements'
import { HIDDEN_MOMENTS, loreAchievement } from '@/desktop/momentAchievements'
import { SPELL_ACHIEVEMENTS } from '@/desktop/spellAchievements'
import {
  STEAM_ACHIEVEMENTS,
  STEAM_ICON_STYLE,
  steamFiles,
  steamImages,
  type SteamFile,
} from './steamImages'
import { allImages, type GameImage } from './imageLists'
import { Act1 } from '@/act1/Act1'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Reads a file of the repository (relative to its root). */
function read(path: string): string {
  return readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')
}

describe('steamImages', () => {
  it('lists 37 pictures: seven store and library ones, then the 30 icons', () => {
    const images = steamImages()
    expect(images).toHaveLength(37)
    expect(images.slice(0, 7).map((i) => i.id)).toEqual([
      'steam-header',
      'steam-small',
      'steam-main',
      'steam-vertical',
      'steam-library-capsule',
      'steam-library-hero',
      'steam-library-icon',
    ])
    expect(new Set(images.map((i) => i.id)).size).toBe(37)
    for (const image of images) {
      expect(image.id).toMatch(SLUG)
      expect(image.text.length).toBeGreaterThan(0)
    }
  })

  it('titles the store pictures plainly and each icon with its achievement name', () => {
    const titles = steamImages().map((i) => i.title)
    expect(titles.slice(0, 3)).toEqual([
      'Store header',
      'Search picture',
      'Front page picture',
    ])
    expect(steamImages()[5]?.title).toBe('Library page')
    expect(titles[7]).toBe('The First Word')
    expect(titles[36]).toBe('Gifts Returned')
  })

  it('paints the pictures at the sizes Steam asks for', () => {
    const sizes = steamImages()
      .slice(0, 7)
      .map((i) => [i.width, i.height])
    expect(sizes).toEqual([
      [920, 430],
      [462, 174],
      [1232, 706],
      [748, 896],
      [600, 900],
      [3840, 1240],
      [184, 184],
    ])
    for (const icon of steamImages().slice(7)) {
      expect([icon.width, icon.height]).toEqual([256, 256])
    }
  })

  it('never asks the painter to write the name, or any words', () => {
    for (const image of steamImages()) {
      expect(image.text).not.toMatch(/twinmoor/i)
    }
    for (const image of steamImages().slice(0, 7)) {
      expect(image.text).toContain('No text, lettering or frame')
    }
  })

  it('paints every icon from its line followed by the parchment style', () => {
    const icons = steamImages().slice(7)
    expect(icons[0]?.text).toBe(
      `A small, warm ball of light above cupped hands. ${STEAM_ICON_STYLE}`,
    )
    for (const icon of icons)
      expect(icon.text.endsWith(STEAM_ICON_STYLE)).toBe(true)
  })

  it('leaves the acts’ own lists without Steam pictures', () => {
    const ids = allImages(new Act1()).map((i: GameImage) => i.id)
    expect(ids.filter((id) => id.startsWith('steam-'))).toEqual([])
  })
})

describe('STEAM_ACHIEVEMENTS', () => {
  const documented = [
    ...read('docs/steam-achievements.md').matchAll(/^\| `([A-Z0-9_]+)` \|/gm),
  ]
    .map((m) => m[1])
    .filter((name) => !name.startsWith('SPELLS_') && !name.includes('_FOUND'))

  it('names every achievement of docs/steam-achievements.md', () => {
    const names = STEAM_ACHIEVEMENTS.map((a) => a.apiName)
    expect(names).toHaveLength(30)
    for (const name of documented.filter((n) => !/_(FOUND|COUNTED)$/.test(n))) {
      expect(names).toContain(name)
    }
  })

  it('names every achievement the game unlocks', () => {
    const names = STEAM_ACHIEVEMENTS.map((a) => a.apiName).sort()
    const unlocked = [
      ...SPELL_ACHIEVEMENTS.map((a) => a.name),
      ...Object.values(ACT_ACHIEVEMENTS).flat(),
      ...[1, 2, 3, 4].map(loreAchievement),
      ...HIDDEN_MOMENTS.map((m) => m.name),
    ].sort()
    expect(names).toEqual(unlocked)
  })

  it('titles each with the name the documentation gives it', () => {
    const doc = read('docs/steam-achievements.md')
    for (const a of STEAM_ACHIEVEMENTS) {
      const row = doc
        .split('\n')
        .find((l) => l.startsWith(`| \`${a.apiName}\``))
      const name = row?.split('|')[2]?.trim().replace(/'/g, '’')
      expect(a.name.replace(/'/g, '’')).toBe(name?.replace(/'/g, '’'))
    }
  })
})

describe('steamFiles', () => {
  const files = steamFiles()
  const byId = new Map(files.map((f) => [f.id, f]))

  it('lands each picture where Steamworks wants it', () => {
    const table = files
      .slice(0, 7)
      .map((f) => [f.id, f.path, f.width, f.height])
    expect(table).toEqual([
      ['steam-header', 'steam/store/header.png', 920, 430],
      ['steam-small', 'steam/store/small.png', 462, 174],
      ['steam-main', 'steam/store/main.png', 1232, 706],
      ['steam-vertical', 'steam/store/vertical.png', 748, 896],
      ['steam-library-capsule', 'steam/library/capsule.png', 600, 900],
      ['steam-library-hero', 'steam/library/hero.png', 3840, 1240],
      ['steam-library-icon', 'steam/library/icon.jpg', 184, 184],
    ])
  })

  it('lays the name on the four store pictures and the library capsule only', () => {
    const named = files.filter((f) => f.lettering).map((f) => f.id)
    expect(named).toEqual([
      'steam-header',
      'steam-small',
      'steam-main',
      'steam-vertical',
      'steam-library-capsule',
    ])
  })

  it('gives each icon an _ACHIEVED file, a kind and its colour', () => {
    const icon = byId.get('steam-icon-first-word') as SteamFile
    expect(icon.path).toBe('steam/achievements/FIRST_WORD_ACHIEVED.png')
    expect(icon.colour).toBe('#2f5488')
    const colours = new Set(files.filter((f) => f.colour).map((f) => f.colour))
    expect([...colours].sort()).toEqual(
      ['#2f5488', '#4d7336', '#66748a', '#a8690f'].sort(),
    )
    expect(files.filter((f) => f.path.includes('/achievements/'))).toHaveLength(
      30,
    )
    for (const a of STEAM_ACHIEVEMENTS) {
      expect(files.map((f) => f.path)).toContain(
        `steam/achievements/${a.apiName}_ACHIEVED.png`,
      )
    }
  })

  it('lists exactly the images', () => {
    expect(files.map((f) => f.id)).toEqual(steamImages().map((i) => i.id))
  })
})

describe('the committed lists', () => {
  it('tts/steam/images.json and files.json are what the game lists', () => {
    expect(JSON.parse(read('tts/steam/images.json'))).toEqual(steamImages())
    expect(JSON.parse(read('tts/steam/files.json'))).toEqual(steamFiles())
  })

  it('a refresh runs the extractor, and the studio’s settings are untouched', () => {
    const project = JSON.parse(read('content-studio.json')) as {
      refresh: { shared: string }
      images: { from: unknown }
    }
    expect(project.refresh.shared).toContain('tts/extract-steam.ts')
    expect(project.images.from).toEqual({ part: 'tts/{part}/images.json' })
  })

  it('steam/ holds no pictures yet and is not shipped by the web or desktop game', () => {
    expect(read('steam/README.md')).toContain('steam/store/header.png')
    expect(read('.dockerignore')).not.toMatch(/^!steam/m)
  })
})
