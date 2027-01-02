/**
 * Starts the built desktop game from a checkout: `npm run desktop` builds, then
 * runs this file with `node`. Nothing is installed or packaged.
 *
 * On a Mac the dock takes its name from the program's bundle, so Electron's own
 * would say "Electron". A copy named for the game is made in `dist-desktop/` and
 * run in its place. `npm run demo` starts the demo, named for it (`--demo`).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
// With its extension: `node` runs this file as it is.
import { DEMO_NAME, GAME_NAME } from '../engine/gameName.ts'

/** The `Info.plist` text with the bundle's names set to `name`. */
export function namedPlist(plist: string, name: string): string {
  return plist.replace(
    /(<key>CFBundle(?:DisplayName|Name)<\/key>\s*<string>)[^<]*(<\/string>)/g,
    `$1${name}$2`,
  )
}

/** The program to run: Electron's, or on a Mac its copy named for the game. */
function program(): string {
  const web = join(import.meta.dirname, '../..')
  const require = createRequire(import.meta.url)
  // Electron's package downloads its program the first time it is asked for.
  execFileSync(
    process.execPath,
    [join(dirname(require.resolve('electron')), 'install.js')],
    { stdio: 'inherit' },
  )
  const binary = require('electron') as string
  if (process.platform !== 'darwin') return binary

  const name = process.argv.includes('--demo') ? DEMO_NAME : GAME_NAME
  const bundle = join(web, `dist-desktop/${name}.app`)
  rmSync(bundle, { recursive: true, force: true })
  // The frameworks inside link to one another relatively: copied as they are.
  cpSync(join(binary, '../../..'), bundle, {
    recursive: true,
    verbatimSymlinks: true,
  })
  const plist = join(bundle, 'Contents/Info.plist')
  writeFileSync(plist, namedPlist(readFileSync(plist, 'utf8'), name))
  return join(bundle, 'Contents/MacOS/Electron')
}

if (process.argv[1] === import.meta.filename) {
  const main = join(import.meta.dirname, '../../dist-desktop/main.js')
  const run = spawnSync(program(), [main], { stdio: 'inherit' })
  process.exitCode = run.status ?? 1
}
