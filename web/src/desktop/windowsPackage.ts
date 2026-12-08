/**
 * Packages the built desktop game for Windows: `npm run desktop:windows` builds,
 * then runs this file with `node`. The result, `dist-desktop/windows/Tales of
 * Twinmoor/`, is what Steam uploads as a depot: the game's program at the top,
 * all it needs beside it, and no installer. It is not signed.
 */
import {
  cpSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { packager, type Options } from '@electron/packager'
// With their extensions: `node` runs this file as it is.
import { GAME_FULL_NAME, GAME_NAME } from '../engine/gameName.ts'
import { windowsIcon } from './windowsIcon.ts'

/** Who the program's Properties say it belongs to. */
const AUTHOR = 'Henrik Kurelid'
const COPYRIGHT = `© 2026 ${AUTHOR}`

/** What the program is called and what its Properties say, for `version`. */
export function packagerOptions(version: string): Omit<Options, 'dir'> {
  return {
    name: GAME_NAME,
    platform: 'win32',
    arch: 'x64',
    appVersion: version,
    buildVersion: version,
    appCopyright: COPYRIGHT,
    win32metadata: {
      CompanyName: AUTHOR,
      FileDescription: GAME_FULL_NAME,
      ProductName: GAME_FULL_NAME,
      InternalName: GAME_NAME,
      OriginalFilename: `${GAME_NAME}.exe`,
    },
    asar: true,
    // The staged app has no dependencies: the shell is one built file.
    prune: false,
    overwrite: true,
  }
}

/**
 * Fills `stage` with the app to package: the web build and the shell from `web`,
 * laid out as in a checkout, and a manifest naming the shell.
 */
export function stageApp(web: string, stage: string, version: string): void {
  rmSync(stage, { recursive: true, force: true })
  mkdirSync(join(stage, 'dist-desktop'), { recursive: true })
  cpSync(join(web, 'dist'), join(stage, 'dist'), { recursive: true })
  cpSync(join(web, 'dist-desktop/main.js'), join(stage, 'dist-desktop/main.js'))
  writeFileSync(
    join(stage, 'package.json'),
    JSON.stringify({
      name: 'tales-of-twinmoor',
      version,
      type: 'module',
      main: 'dist-desktop/main.js',
    }),
  )
}

/** The `version` a `package.json` declares. */
function versionOf(manifest: string): string {
  return (JSON.parse(readFileSync(manifest, 'utf8')) as { version: string })
    .version
}

/** Builds the Windows folder of the game from the checkout's two builds. */
async function packageWindows(): Promise<string> {
  const web = join(import.meta.dirname, '../..')
  const work = join(web, 'dist-desktop/windows-work')
  const stage = join(work, 'app')
  const version = versionOf(join(web, 'package.json'))
  const folder = join(web, 'dist-desktop/windows', GAME_NAME)
  try {
    stageApp(web, stage, version)
    const icon = join(work, 'icon.ico')
    writeFileSync(
      icon,
      await windowsIcon(join(web, 'public/icons/favicon.png')),
    )
    const [packed] = await packager({
      ...packagerOptions(version),
      dir: stage,
      out: work,
      icon,
      electronVersion: versionOf(
        createRequire(import.meta.url).resolve('electron/package.json'),
      ),
    })
    // Steam's folder carries the game's name alone.
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(join(folder, '..'), { recursive: true })
    renameSync(packed!, folder)
  } finally {
    // The staged copy of the game is large: not left behind, even on failure.
    rmSync(work, { recursive: true, force: true })
  }
  return folder
}

if (process.argv[1] === import.meta.filename) {
  console.log(`Windows build: ${await packageWindows()}`)
}
