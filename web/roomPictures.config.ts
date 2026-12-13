/**
 * Vite plugin that serves the room pictures, their patches and the title
 * picture as WebP in two sizes. The studio writes them as PNG, several
 * megabytes each; the game asks for `images/generated/<name>.webp` (up to 3840
 * wide) or `images/generated/1920/<name>.webp` (`roomFileUrl` in
 * `src/lantern/roomPicture.ts`). A build writes both and leaves the PNGs out;
 * the dev server converts one as it is asked for. The copies are the
 * navigator's pictures re-encoded and scaled down, never drawn or chosen here.
 */
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import type { Plugin } from 'vite'
// With its extension: `node` loads this file's imports as they are.
import {
  FULL_FILE_WIDTH,
  SMALL_FILE_WIDTH,
  SMALL_FOLDER,
  isRoomPictureName,
} from './src/lantern/pictureFiles.ts'

/** How hard the pictures are compressed (transparency is kept exactly). */
const QUALITY = 90

/** How many pictures are converted at a time in a build. */
const BATCH = 8

/** The WebP of the picture at `file`, at most `width` wide, never enlarged. */
function webp(file: string, width: number): Promise<Buffer> {
  return sharp(file)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toBuffer()
}

/** The names (no extension) of the room pictures in `dir`. */
function roomPictureNames(dir: string): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.png'))
    .map((file) => file.slice(0, -'.png'.length))
    .filter(isRoomPictureName)
    .sort()
}

/** The address of a room picture: its size folder and its name. */
const ADDRESS = new RegExp(
  `/images/generated/(${SMALL_FOLDER}/)?([a-z0-9.-]+)\\.webp$`,
)

/**
 * Answers an address of the dev server with the WebP made from the PNG in
 * `dir`, or null when it asks for no room picture there is. A conversion is
 * kept until the PNG is written again.
 */
export function roomPictureServer(
  dir: string,
): (url: string) => Promise<Buffer | null> {
  const made = new Map<string, { at: number; bytes: Promise<Buffer> }>()
  return async (url) => {
    const path = url.split('?')[0]
    const match = ADDRESS.exec(path)
    if (!match || !isRoomPictureName(match[2])) return null
    const source = join(dir, `${match[2]}.png`)
    if (!existsSync(source)) return null
    const at = statSync(source).mtimeMs
    let kept = made.get(path)
    if (kept?.at !== at) {
      const width = match[1] ? SMALL_FILE_WIDTH : FULL_FILE_WIDTH
      kept = { at, bytes: webp(source, width) }
      made.set(path, kept)
    }
    return kept.bytes
  }
}

/** The plugin over the generated pictures in `dir`. */
export function roomPicturesPlugin(dir: string): Plugin {
  let outDir = ''
  let built = false
  return {
    name: 'retroquest-room-pictures',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      const serve = roomPictureServer(dir)
      server.middlewares.use((request, response, next) => {
        serve(request.url ?? '').then((bytes) => {
          if (!bytes) return next()
          response.setHeader('Content-Type', 'image/webp')
          response.setHeader('Cache-Control', 'no-cache')
          response.end(bytes)
        }, next)
      })
    },
    async generateBundle() {
      built = true
      const names = roomPictureNames(dir)
      const sizes = [
        ['', FULL_FILE_WIDTH],
        [`${SMALL_FOLDER}/`, SMALL_FILE_WIDTH],
      ] as const
      for (let at = 0; at < names.length; at += BATCH) {
        await Promise.all(
          names.slice(at, at + BATCH).flatMap((name) =>
            sizes.map(async ([folder, width]) => {
              this.emitFile({
                type: 'asset',
                fileName: `images/generated/${folder}${name}.webp`,
                source: await webp(join(dir, `${name}.png`), width),
              })
            }),
          ),
        )
      }
    },
    closeBundle() {
      // Also called when the dev server stops, which built nothing.
      if (!built) return
      // The public folder is copied whole: the PNGs the WebPs replace go again.
      for (const name of roomPictureNames(dir)) {
        rmSync(join(outDir, 'images/generated', `${name}.png`), { force: true })
      }
    },
  }
}
