/**
 * The Steam art for Content Studio: the pictures the store page and the player's library need,
 * and one icon for each of the 30 achievements of `docs/steam-achievements.md`. They belong to no
 * act, so no act's light is added to them. `steamImages` is the list the studio reads
 * (`tts/steam/images.json`, written by `tts/extract-steam.ts`, shown on its Steam page): for
 * each picture, where the chosen take is saved in the top-level `steam/` folder and what the
 * studio lays on it as it writes it (the supplied lettering on the pictures that carry the
 * name; the disc and the kind's colour on an icon). The painter never writes the name.
 */
import type { GameImage } from './imageLists'

/** The kind of an achievement, which decides the colour its icon sits on. */
export type SteamKind = 'spells' | 'acts' | 'lore' | 'moments'

/** One achievement: its Steam API name, its name, its kind and what its icon is painted from. */
export interface SteamAchievement {
  /** The achievement's API name in Steamworks. */
  apiName: string
  /** The achievement's name, which titles its icon. */
  name: string
  /** The kind, deciding the colour of the ground. */
  kind: SteamKind
  /** What the icon is painted from: one thing; the style is added after it. */
  text: string
}

/** The flat colour each kind of achievement is laid on, behind the disc. */
export const STEAM_KIND_COLOURS: Readonly<Record<SteamKind, string>> = {
  spells: '#2f5488',
  acts: '#a8690f',
  lore: '#66748a',
  moments: '#4d7336',
}

/** The style every icon is painted in, added after its line: soft gouache on plain warm parchment, like the pictures of what Elior carries. */
export const STEAM_ICON_STYLE =
  'Painted storybook illustration of a single object from a small medieval ' +
  'fantasy world, soft gouache with visible brush texture, muted natural ' +
  'colours, soft even light, the object alone and centred on a plain warm ' +
  'parchment wash, square composition, no text, lettering or border.'

/** Builds one achievement entry. */
function achievement(
  apiName: string,
  name: string,
  kind: SteamKind,
  text: string,
): SteamAchievement {
  return { apiName, name, kind, text }
}

/** The 30 achievements, in the order of `docs/steam-achievements.md`. */
export const STEAM_ACHIEVEMENTS: readonly SteamAchievement[] = [
  achievement(
    'FIRST_WORD',
    'The First Word',
    'spells',
    'A small, warm ball of light above cupped hands.',
  ),
  achievement(
    'NINE_WORDS',
    'Nine Words',
    'spells',
    'Nine small lights in a ring above an open palm.',
  ),
  achievement(
    'EVERY_WORD',
    'Every Word Remembered',
    'spells',
    'An open old book, a crowd of small lights rising from its pages.',
  ),
  achievement(
    'ACT_1_FINISHED',
    'The First Mile',
    'acts',
    'A pair of worn walking boots.',
  ),
  achievement(
    'ACT_2_FINISHED',
    'Far From Home',
    'acts',
    'The stone gate of a walled town, seen from the road.',
  ),
  achievement(
    'ACT_3_FINISHED',
    'Tested',
    'acts',
    'A red and gold phoenix feather.',
  ),
  achievement(
    'ACT_4_FINISHED',
    'The Last Door',
    'acts',
    'A tall black iron door standing a hand’s breadth open, light in the gap.',
  ),
  achievement(
    'GAME_FINISHED',
    'Welcome Home',
    'acts',
    'A small thatched cottage with one warm window.',
  ),
  achievement(
    'LORE_ACT_1',
    'Two Moons',
    'lore',
    'A tree under two moons, carved in worn stone.',
  ),
  achievement(
    'LORE_ACT_2',
    'Kept Words',
    'lore',
    'Rolled parchment tied with a faded red ribbon.',
  ),
  achievement(
    'LORE_ACT_3',
    'Old Stones',
    'lore',
    'A standing stone carved with two moons, the lower one fainter.',
  ),
  achievement(
    'LORE_ACT_4',
    'Two Moons Again',
    'lore',
    'A full moon over dark moor water, and its double in the water.',
  ),
  achievement(
    'TILDA_TRUTH',
    'Credit Where It’s Due',
    'moments',
    'A stone well with a bucket of clear water on its rim.',
  ),
  achievement(
    'MERCHANT_BREAD',
    'Bread for the Road',
    'moments',
    'A golden loaf, still steaming.',
  ),
  achievement(
    'FOX_KIT_FREED',
    'Cut Loose',
    'moments',
    'A fox kit beside a cut wire snare.',
  ),
  achievement(
    'STRANGER_AT_MILL',
    'The Grey Cloak',
    'moments',
    'A figure in a grey cloak, seen from behind.',
  ),
  achievement(
    'CHILD_FLOWER',
    'A Flower for the Child',
    'moments',
    'A blue mountain flower.',
  ),
  achievement(
    'MARCUS_TRUTH',
    'Not Bad Luck',
    'moments',
    'An open wrist with a small, dark mark shaped like a mask.',
  ),
  achievement(
    'BRENN_FORGIVEN',
    'A Word for Brenn',
    'moments',
    'A caravan guard’s dented helmet.',
  ),
  achievement(
    'WARDEN_TRUTH',
    'The Hard Truth',
    'moments',
    'A broken stone arch standing in the sea.',
  ),
  achievement(
    'PHANTOMS_FREED',
    'Not Banished',
    'moments',
    'A pale wisp of mist shaped like a bowed, hooded figure.',
  ),
  achievement(
    'TOBIN_CHARM',
    'A Quiet Charm',
    'moments',
    'A small bell with wool in its mouth.',
  ),
  achievement(
    'PRISON_MENDED',
    'The Prison Mended',
    'moments',
    'A cracked ring of carved stone, the crack closed with gold light.',
  ),
  achievement(
    'NAME_RESTORED',
    'His Name Restored',
    'moments',
    'A scorched stone tablet, one worn line of it glowing gold.',
  ),
  achievement(
    'NOTEBOOK_READ',
    'In His Own Hand',
    'moments',
    'A small leather notebook, blackened at its edges.',
  ),
  achievement(
    'CAPTAIN_CHAIN',
    'The Long Way Home',
    'moments',
    'A heavy iron chain with a broken clasp.',
  ),
  achievement(
    'REFLECTION_TRUTH',
    'Face to Face',
    'moments',
    'A tall mirror with a boy’s dark outline in it.',
  ),
  achievement(
    'WARRIORS_REST',
    'Laid to Rest',
    'moments',
    'An old sword laid across a battered helm.',
  ),
  achievement(
    'BARGAIN',
    'The Bargain',
    'moments',
    'A bronze amulet lying in a dark-gloved hand.',
  ),
  achievement(
    'NYX_GIFTS',
    'Gifts Returned',
    'moments',
    'A green leaf token beside a green heart-shaped crystal.',
  ),
]

/**
 * The name, supplied by the navigator: the studio reads it and lays it on the pictures that
 * carry it, and the same file is uploaded to Steam as the library logo.
 */
export const STEAM_LETTERING_FILE = 'steam/library/logo.png'

/**
 * The room the name is fitted into, as fractions of the picture. The studio keeps the name's
 * shape and centres it there.
 */
export interface LetteringBox {
  /** The left edge. */
  x: number
  /** The top edge. */
  y: number
  /** The width. */
  width: number
  /** The height. */
  height: number
}

/** One picture of Content Studio's Steam page, with where it is saved and what is laid on it. */
export interface SteamImage extends GameImage {
  /** The file a chosen take is saved as, relative to the project root. */
  saveTo: string
  /** The supplied lettering and its box; absent for a picture without the name. */
  lettering?: LetteringBox & { file: string }
  /** An icon's disc, on the flat colour of its kind; absent for a store picture. */
  disc?: { colour: string }
}

// The name's boxes, measured from `docs/ui/rq-etps-layout.html`, A. Each is tall
// enough that a name 2.2 times as wide as it is high, or wider, fills its width.

/** Beside the figure on the wide pictures: the full height, so the name is centred up and down. */
const BESIDE: LetteringBox = { x: 0.05, y: 0, width: 0.48, height: 1 }

/** Beside the figure on the search picture, where the name is larger. */
const BESIDE_SMALL: LetteringBox = { x: 0.04, y: 0, width: 0.61, height: 1 }

/** Above the figure on the sale picture: a name 1280 × 412 starts about 7% down. */
const ABOVE_SALE: LetteringBox = { x: 0.07, y: 0.02, width: 0.86, height: 0.33 }

/** Above the figure on the library capsule, which is taller than the sale picture. */
const ABOVE_CAPSULE: LetteringBox = {
  x: 0.07,
  y: 0.03,
  width: 0.86,
  height: 0.265,
}

/** One picture of the store page or the library, to be painted. */
interface StorePicture {
  /** The picture's id in the list. */
  id: string
  /** Shown in the studio. */
  title: string
  /** Width in pixels of the file. */
  width: number
  /** Height in pixels of the file. */
  height: number
  /** What it is painted from. */
  text: string
  /** The file, relative to the project root. */
  saveTo: string
  /** Where the supplied lettering is laid on it; absent for a picture without the name. */
  name?: LetteringBox
}

/** What every store picture is about, without the name, which is laid on later. */
const STORE_SUBJECT =
  'A hooded figure in a dark cloak holds a sleeping fair-haired child in the ' +
  'rain, a dark tower and lightning behind them, village rooftops at the foot. '

/** What ends every store picture: nothing written, nothing framed. */
const STORE_END = 'No text, lettering or frame.'

/** The seven pictures of the store page and the library, in the order the studio lists them. */
const STORE_PICTURES: readonly StorePicture[] = [
  {
    id: 'steam-header',
    title: 'Store header',
    width: 920,
    height: 430,
    text:
      STORE_SUBJECT +
      'A wide picture: the figure and child at the right, at nearly full ' +
      'height; at the left painted sky, rain and rooftops, calm and open, ' +
      "with the centre left clear for the game's name. " +
      STORE_END,
    saveTo: 'steam/store/header.png',
    name: BESIDE,
  },
  {
    id: 'steam-small',
    title: 'Search picture',
    width: 462,
    height: 174,
    text:
      STORE_SUBJECT +
      'The hooded figure and the child, close, at the right, at nearly full ' +
      'height; at the left simple painted sky and rain, open for a very ' +
      'large name that must read when small. ' +
      STORE_END,
    saveTo: 'steam/store/small.png',
    name: BESIDE_SMALL,
  },
  {
    id: 'steam-main',
    title: 'Front page picture',
    width: 1232,
    height: 706,
    text:
      STORE_SUBJECT +
      'A wide picture: the figure and child at the right, at nearly full ' +
      'height; at the left painted sky, rain and rooftops, with the centre ' +
      "left clear for the game's name. " +
      STORE_END,
    saveTo: 'steam/store/main.png',
    name: BESIDE,
  },
  {
    id: 'steam-vertical',
    title: 'Sale picture',
    width: 748,
    height: 896,
    text:
      STORE_SUBJECT +
      'A tall picture: open stormy sky across the top, clear for the ' +
      "game's name; the figure and child below it, in the middle. " +
      STORE_END,
    saveTo: 'steam/store/vertical.png',
    name: ABOVE_SALE,
  },
  {
    id: 'steam-library-capsule',
    title: 'Library capsule',
    width: 600,
    height: 900,
    text:
      STORE_SUBJECT +
      'A tall picture: open stormy sky across the top, clear for the ' +
      "game's name; the figure and child below it, in the middle. " +
      STORE_END,
    saveTo: 'steam/library/capsule.png',
    name: ABOVE_CAPSULE,
  },
  {
    id: 'steam-library-hero',
    title: 'Library page',
    width: 3840,
    height: 1240,
    text:
      'The hooded figure and the child in the middle of a wide village ' +
      'street in the rain, a dark tower and lightning behind, rooftops on ' +
      'both sides, the figure and child within the middle of the picture. ' +
      STORE_END,
    saveTo: 'steam/library/hero.png',
  },
  {
    id: 'steam-library-icon',
    title: 'Library icon',
    width: 184,
    height: 184,
    text:
      'The hooded figure and the sleeping fair-haired child close up in the ' +
      'rain, filling the picture, a dark sky behind them. ' +
      STORE_END,
    saveTo: 'steam/library/icon.jpg',
  },
]

/** The id of the icon of an achievement: `steam-icon-<API name, lower case, hyphens>`. */
function iconId(apiName: string): string {
  return `steam-icon-${apiName.toLowerCase().replace(/_/g, '-')}`
}

/** The 37 pictures Content Studio shows on its Steam page: the seven store and library pictures, then the 30 icons. */
export function steamImages(): SteamImage[] {
  const store = STORE_PICTURES.map(({ name, ...picture }): SteamImage =>
    name
      ? { ...picture, lettering: { file: STEAM_LETTERING_FILE, ...name } }
      : picture,
  )
  const icons = STEAM_ACHIEVEMENTS.map((a): SteamImage => ({
    id: iconId(a.apiName),
    title: a.name,
    width: 256,
    height: 256,
    text: `${a.text} ${STEAM_ICON_STYLE}`,
    saveTo: `steam/achievements/${a.apiName}_ACHIEVED.png`,
    disc: { colour: STEAM_KIND_COLOURS[a.kind] },
  }))
  return [...store, ...icons]
}
