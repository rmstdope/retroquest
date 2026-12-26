/**
 * The Steam art list: 37 pictures for Content Studio (7 store and library pictures, one icon
 * per achievement), where each is saved and what is laid on it, the studio settings that show
 * them, and the written guides.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACT_ACHIEVEMENTS } from '@/desktop/actAchievements'
import { HIDDEN_MOMENTS, loreAchievement } from '@/desktop/momentAchievements'
import { SPELL_ACHIEVEMENTS } from '@/desktop/spellAchievements'
import {
  STEAM_ACHIEVEMENTS,
  STEAM_ICON_STYLE,
  steamImages,
  type SteamImage,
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

/** The pictures that carry the name. */
const NAMED = [
  'steam-header',
  'steam-small',
  'steam-main',
  'steam-vertical',
  'steam-library-capsule',
]

/** The picture of that id, as the list gives it. */
function picture(id: string): SteamImage {
  const found = steamImages().find((i) => i.id === id)
  if (!found) throw new Error(`no Steam picture ${id}`)
  return found
}

/**
 * Where Content Studio puts a name of the given shape (width over height) on a
 * picture: fitted whole inside the picture's box and centred there. `width` is
 * the share of the picture it fills; `top` and `bottom` are fractions down it.
 */
function laid(
  id: string,
  aspect: number,
): { width: number; top: number; bottom: number } {
  const { width, height, lettering } = picture(id)
  if (!lettering) throw new Error(`no lettering on ${id}`)
  const room = {
    width: lettering.width * width,
    height: lettering.height * height,
  }
  const wide = Math.min(room.width, room.height * aspect)
  const tall = wide / aspect
  const top = (lettering.y * height + (room.height - tall) / 2) / height
  return { width: wide / width, top, bottom: top + tall / height }
}

describe('where a chosen picture is saved', () => {
  it('lands each picture where Steamworks wants it', () => {
    const table = steamImages()
      .slice(0, 7)
      .map((i) => [i.id, i.saveTo])
    expect(table).toEqual([
      ['steam-header', 'steam/store/header.png'],
      ['steam-small', 'steam/store/small.png'],
      ['steam-main', 'steam/store/main.png'],
      ['steam-vertical', 'steam/store/vertical.png'],
      ['steam-library-capsule', 'steam/library/capsule.png'],
      ['steam-library-hero', 'steam/library/hero.png'],
      ['steam-library-icon', 'steam/library/icon.jpg'],
    ])
  })

  it('saves each icon under its achievement’s API name', () => {
    expect(
      steamImages()
        .slice(7)
        .map((i) => i.saveTo),
    ).toEqual(
      STEAM_ACHIEVEMENTS.map(
        (a) => `steam/achievements/${a.apiName}_ACHIEVED.png`,
      ),
    )
  })

  it('never saves over the lettering, and no two pictures in one file', () => {
    const places = steamImages().map((i) => i.saveTo)
    expect(new Set(places).size).toBe(places.length)
    expect(places).not.toContain('steam/library/logo.png')
  })
})

describe('what is laid on a chosen picture', () => {
  it('lays the name from the library logo on five pictures only', () => {
    const named = steamImages().filter((i) => i.lettering)
    expect(named.map((i) => i.id)).toEqual(NAMED)
    for (const image of named) {
      expect(image.lettering?.file).toBe('steam/library/logo.png')
      expect(image.disc).toBeUndefined()
    }
    for (const id of ['steam-library-hero', 'steam-library-icon']) {
      expect(picture(id).lettering).toBeUndefined()
      expect(picture(id).disc).toBeUndefined()
    }
  })

  it('puts the name where the agreed drawing has it', () => {
    const across = NAMED.map((id) => {
      const box = picture(id).lettering
      return [box?.x, box?.width]
    })
    expect(across).toEqual([
      [0.05, 0.48],
      [0.04, 0.61],
      [0.05, 0.48],
      [0.07, 0.86],
      [0.07, 0.86],
    ])
  })

  // 1280 × 412 is the agreed example of the lettering; 2.2:1 a squarer one.
  it.each([1280 / 412, 2.2])(
    'gives a name of shape %f its whole width on every picture',
    (aspect) => {
      for (const id of NAMED) {
        expect(laid(id, aspect).width).toBeCloseTo(
          picture(id).lettering?.width ?? 0,
          3,
        )
      }
    },
  )

  it('centres the name up and down on the wide pictures', () => {
    for (const id of NAMED.slice(0, 3)) {
      const { top, bottom } = laid(id, 1280 / 412)
      expect((top + bottom) / 2).toBeCloseTo(0.5)
    }
  })

  it('keeps the name near the top of the tall pictures, off the figure', () => {
    for (const id of NAMED.slice(3)) {
      expect(laid(id, 1280 / 412).top).toBeCloseTo(0.07, 2)
      expect(laid(id, 2.2).bottom).toBeLessThan(0.4)
    }
  })

  it('puts each icon in a disc on its kind’s colour', () => {
    const colours = {
      spells: '#2f5488',
      acts: '#a8690f',
      lore: '#66748a',
      moments: '#4d7336',
    }
    const icons = steamImages().slice(7)
    expect(icons.map((i) => i.disc)).toEqual(
      STEAM_ACHIEVEMENTS.map((a) => ({ colour: colours[a.kind] })),
    )
    for (const icon of icons) expect(icon.lettering).toBeUndefined()
  })
})

describe('the committed list and the studio’s settings', () => {
  it('tts/steam/images.json is what the game lists', () => {
    expect(JSON.parse(read('tts/steam/images.json'))).toEqual(steamImages())
  })

  it('content-studio.json gives the pictures a page named Steam, written by a refresh', () => {
    const project = JSON.parse(read('content-studio.json')) as {
      parts: { id: string }[]
      refresh: { shared: string }
      images: { from: { lists: unknown } }
    }
    expect(project.refresh.shared).toContain('tts/extract-steam.ts')
    expect(project.images.from.lists).toEqual([
      { id: 'steam', title: 'Steam', file: 'tts/steam/images.json' },
    ])
    expect(project.parts.map((p) => p.id)).not.toContain('steam')
  })
})

describe('the written guides', () => {
  const folder = read('steam/README.md')
  const studio = read('tts/README.md')
    .split('### Steam art')[1]
    ?.split('###')[0]

  it('say where to put the lettering, how to cut it, and that it is the logo', () => {
    for (const guide of [folder, studio ?? '']) {
      expect(guide).toContain('steam/library/logo.png')
      expect(guide).toContain('1280 wide')
      expect(guide).toContain('cut close around the name')
      expect(guide).toContain('nothing behind it')
      expect(guide).toContain('upload')
      expect(guide).not.toMatch(/cannot|does not point|1280 × 720/)
    }
  })

  it('steam/ is not shipped by the web or desktop game', () => {
    expect(folder).toContain('steam/store/header.png')
    expect(read('.dockerignore')).not.toMatch(/^!steam/m)
  })
})
