/**
 * Writes `tts/steam/images.json` (the Steam pictures Content Studio paints, see `steamImages`) and
 * `tts/steam/files.json` (where each chosen one lands in `steam/`, see `steamFiles`). It runs in the
 * `refresh.shared` command of `content-studio.json`.
 * Run from `web/`: `npx -y tsx@4.23.15 --tsconfig tsconfig.json ../tts/extract-steam.ts`.
 */
import { writeFileSync } from 'node:fs'
import { steamFiles, steamImages } from '../web/src/lantern/steamImages'

const images = steamImages()
writeFileSync(
  new URL('steam/images.json', import.meta.url),
  JSON.stringify(images, null, 2) + '\n',
)
writeFileSync(
  new URL('steam/files.json', import.meta.url),
  JSON.stringify(steamFiles(), null, 2) + '\n',
)
console.log(`${images.length} Steam pictures written to tts/steam/`)
