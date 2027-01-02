/**
 * Vite plugin for the demo build (`--mode demo`), which holds Act I and
 * nothing of the later acts. The later acts' classes are left out by the game
 * itself (`loadActs` in `src/composables/useBridge.ts`); this empties the
 * shared modules that list things of theirs, and takes their pictures and
 * sounds out of what was built. What belongs to Act I is read from the lists
 * the game keeps for Content Studio (`tts/act1/`, `tts/stingers.json`) and
 * from Act I's scene mix.
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { Plugin } from 'vite'
// With its extension: `node` loads this file's imports as they are.
import { UI_EFFECT_IDS } from './src/lantern/effectLists.ts'

/** What of the game's pictures and sounds belongs to the demo. */
export interface DemoAssets {
  /** Image ids: a picture's file is its id, with its patch's name after a dot. */
  images: Set<string>
  /** Ids of the generated music and stingers. */
  music: Set<string>
  /** Names of the music files that are not generated. */
  musicFiles: Set<string>
  /** Ids of the sound effects. */
  effects: Set<string>
}

/** A later act's room areas, and its act number. */
const LATER_AREAS = /[\\/]lantern[\\/]roomAreas[\\/]act([234])RoomAreas\.ts$/
/** A later act's scene mix. */
const LATER_MIX = /[\\/]lantern[\\/]scenes[\\/]act[234]\.mix\.json$/

/** What stands in for the module `id` in the demo, or null to keep it. */
export function demoModule(id: string): string | null {
  const areas = LATER_AREAS.exec(id)
  if (areas) return `export const ACT${areas[1]}_ROOM_AREAS = {}\n`
  return LATER_MIX.test(id) ? '{ "scenes": {} }' : null
}

/** A JSON file's contents. */
function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** An entry of one of the studio's lists. */
interface ListEntry {
  id: string
  file?: string
}

/** Every effect and music track a scene mix names, wherever it stands in it. */
function mixNames(value: unknown, assets: DemoAssets): void {
  if (typeof value !== 'object' || value === null) return
  for (const [key, inner] of Object.entries(value)) {
    if (key === 'track' && typeof inner === 'string') assets.music.add(inner)
    if (key === 'effects' && Array.isArray(inner))
      for (const effect of inner as ListEntry[]) assets.effects.add(effect.id)
    mixNames(inner, assets)
  }
}

/** What belongs to the demo, from the lists of the web project in `web`. */
export function demoAssets(web: string): DemoAssets {
  const tts = resolve(web, '../tts')
  const list = (file: string): ListEntry[] =>
    readJson(join(tts, file)) as ListEntry[]
  const music = [...list('act1/music.json'), ...list('stingers.json')]
  const assets: DemoAssets = {
    images: new Set(list('act1/images.json').map((entry) => entry.id)),
    music: new Set(music.map((entry) => entry.id)),
    musicFiles: new Set(
      music.flatMap((entry) => (entry.file ? [basename(entry.file)] : [])),
    ),
    effects: new Set(UI_EFFECT_IDS),
  }
  mixNames(readJson(join(web, 'src/lantern/scenes/act1.mix.json')), assets)
  return assets
}

/** Removes from `folder`, and the folders in it, each file `keep` refuses. */
function prune(folder: string, keep: (id: string) => boolean): void {
  if (!existsSync(folder)) return
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) prune(path, keep)
    else if (entry.name !== 'manifest.json' && !keep(entry.name.split('.')[0]))
      rmSync(path)
  }
}

/** Prunes a folder of files named by id, and its manifest, to the ids `keep`. */
function pruneListed(folder: string, keep: Set<string>): void {
  prune(folder, (id) => keep.has(id))
  const manifest = join(folder, 'manifest.json')
  if (!existsSync(manifest)) return
  const entries = Object.entries(readJson(manifest) as Record<string, unknown>)
  writeFileSync(
    manifest,
    JSON.stringify(Object.fromEntries(entries.filter(([id]) => keep.has(id)))),
  )
}

/** Takes out of the build in `dist` every picture and sound that is not the demo's. */
export function pruneToDemo(dist: string, assets: DemoAssets): void {
  pruneListed(join(dist, 'images/generated'), assets.images)
  const music = join(dist, 'audio/music')
  if (existsSync(music))
    for (const entry of readdirSync(music, { withFileTypes: true }))
      if (entry.isFile() && !assets.musicFiles.has(entry.name))
        rmSync(join(music, entry.name))
  pruneListed(join(music, 'generated'), assets.music)
  pruneListed(join(dist, 'audio/soundeffects/generated'), assets.effects)
  const narration = join(dist, 'audio/narration')
  if (existsSync(narration))
    for (const act of readdirSync(narration))
      if (act !== 'act1')
        rmSync(join(narration, act), { recursive: true, force: true })
}

/** The plugin that makes a build of the web project in `web` the demo's. */
export function demoPlugin(web: string): Plugin {
  let dist = ''
  let built = false
  return {
    name: 'retroquest-demo',
    enforce: 'pre',
    configResolved(config) {
      dist = resolve(config.root, config.build.outDir)
    },
    load: (id) => demoModule(id),
    generateBundle() {
      built = true
    },
    closeBundle: {
      // After the other plugins have written theirs.
      order: 'post',
      sequential: true,
      handler() {
        // Also called when the dev server stops, which built nothing.
        if (built) pruneToDemo(dist, demoAssets(web))
      },
    },
  }
}
