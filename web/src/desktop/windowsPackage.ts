/**
 * Packages the built desktop game for Windows: `npm run desktop:windows` builds,
 * then runs this file with `node`. The result, `dist-desktop/windows/Tales of
 * Twinmoor/`, is what Steam uploads as a depot: the game's program at the top,
 * all it needs beside it, and no installer. It is not signed.
 *
 * With `STEAM_APP_ID` set (`STEAM_APP_ID=<id> npm run desktop:windows`) the
 * package is the Steam copy: it carries Steam's library and the App ID, and
 * connects to Steam (`steam.ts`). Without it, the copy knows nothing of Steam.
 *
 * `npm run demo:windows` packages the demo instead (`--demo`), under the
 * demo's name. Its web build and shell are made in `demo` mode; a Steam copy of
 * it also needs `FULL_GAME_STEAM_APP_ID`, the store page it leads to.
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
import { DEMO_NAME, GAME_FULL_NAME, GAME_NAME } from '../engine/gameName.ts'
import { SMALL_FOLDER } from '../lantern/pictureFiles.ts'
import { AUTHOR, COPYRIGHT } from './gameCredits.ts'
import { steamAppIdOf } from './steam.ts'
import { windowsIcon } from './windowsIcon.ts'

/**
 * Where Steam's native files sit in a package. Native files cannot load from
 * inside the app's archive, so these are left beside it.
 */
export const STEAM_NATIVE_FILES = '**/node_modules/steamworks.js/dist/**'

/** What makes a staged app the Steam copy: its App ID, and its platform's library. */
export interface SteamPackage {
  /** The game's Steam App ID. */
  appId: number
  /** The folder of `steamworks.js`'s `dist` the platform needs. */
  platform: 'osx' | 'win64'
}

/** What the program is called and what its Properties say, for `version`. */
export function packagerOptions(
  version: string,
  demo = false,
): Omit<Options, 'dir'> {
  const name = demo ? DEMO_NAME : GAME_NAME
  return {
    name,
    platform: 'win32',
    arch: 'x64',
    appVersion: version,
    buildVersion: version,
    appCopyright: COPYRIGHT,
    win32metadata: {
      CompanyName: AUTHOR,
      FileDescription: demo ? name : GAME_FULL_NAME,
      ProductName: demo ? name : GAME_FULL_NAME,
      InternalName: name,
      OriginalFilename: `${name}.exe`,
    },
    asar: { unpack: STEAM_NATIVE_FILES },
    // The staged app is already exactly what runs: the shell's two built files
    // and, in the Steam copy, Steam's library.
    prune: false,
    overwrite: true,
  }
}

/**
 * Fills `stage` with the app to package: the web build and the shell from `web`,
 * laid out as in a checkout, and a manifest naming the shell. Given `steam`, it
 * is the Steam copy: the manifest carries the App ID, and Steam's library is
 * copied for the one platform, without what only a compiler needs. The
 * half-size room pictures are for the web game and stay out: the desktop game
 * shows the full ones on every screen.
 */
export function stageApp(
  web: string,
  stage: string,
  version: string,
  steam?: SteamPackage,
  demo = false,
): void {
  rmSync(stage, { recursive: true, force: true })
  mkdirSync(join(stage, 'dist-desktop'), { recursive: true })
  const small = join(web, 'dist/images/generated', SMALL_FOLDER)
  cpSync(join(web, 'dist'), join(stage, 'dist'), {
    recursive: true,
    filter: (file) => file !== small,
  })
  for (const file of ['dist-desktop/main.js', 'dist-desktop/preload.cjs']) {
    cpSync(join(web, file), join(stage, file))
  }
  writeFileSync(
    join(stage, 'package.json'),
    JSON.stringify({
      name: demo ? 'tales-of-twinmoor-demo' : 'tales-of-twinmoor',
      version,
      type: 'module',
      main: 'dist-desktop/main.js',
      ...(steam ? { steamAppId: steam.appId } : {}),
    }),
  )
  if (steam) stageSteamworks(web, stage, steam.platform)
}

/** Copies `steamworks.js` into the stage's `node_modules`, for `platform` only. */
function stageSteamworks(
  web: string,
  stage: string,
  platform: SteamPackage['platform'],
): void {
  const from = join(web, 'node_modules/steamworks.js')
  const to = join(stage, 'node_modules/steamworks.js')
  for (const file of ['package.json', 'index.js']) {
    cpSync(join(from, file), join(to, file))
  }
  cpSync(join(from, 'dist', platform), join(to, 'dist', platform), {
    recursive: true,
    filter: (file) => !file.endsWith('.lib'),
  })
}

/** The Steam package for `platform`, when `STEAM_APP_ID` names an App ID. */
export function steamPackageOf(
  platform: SteamPackage['platform'],
): SteamPackage | undefined {
  const appId = steamAppIdOf(process.env.STEAM_APP_ID)
  return appId === null ? undefined : { appId, platform }
}

/** Whether this run packages the demo (`--demo`). */
export function demoAsked(args: readonly string[] = process.argv): boolean {
  return args.includes('--demo')
}

/**
 * Refuses a Steam copy of the demo made without the full game's App ID
 * (`fullGame`): its way to the store page would lead nowhere.
 */
export function checkDemo(
  demo: boolean,
  steam: SteamPackage | undefined,
  fullGame: string | undefined,
): void {
  if (demo && steam && !fullGame?.trim()) {
    throw new Error(
      'A Steam copy of the demo needs FULL_GAME_STEAM_APP_ID, ' +
        "the full game's App ID",
    )
  }
}

/** The `version` a `package.json` declares. */
export function versionOf(manifest: string): string {
  return (JSON.parse(readFileSync(manifest, 'utf8')) as { version: string })
    .version
}

/** Builds the Windows folder of the game from the checkout's two builds. */
async function packageWindows(): Promise<string> {
  const web = join(import.meta.dirname, '../..')
  const work = join(web, 'dist-desktop/windows-work')
  const stage = join(work, 'app')
  const version = versionOf(join(web, 'package.json'))
  const demo = demoAsked()
  const name = demo ? DEMO_NAME : GAME_NAME
  const folder = join(web, 'dist-desktop/windows', name)
  const steam = steamPackageOf('win64')
  checkDemo(demo, steam, process.env.FULL_GAME_STEAM_APP_ID)
  try {
    stageApp(web, stage, version, steam, demo)
    const icon = join(work, 'icon.ico')
    writeFileSync(icon, await windowsIcon(join(web, 'desktop-icon/cover.jpg')))
    const [packed] = await packager({
      ...packagerOptions(version, demo),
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
  const steam = steamPackageOf('win64')
  console.log(
    `Windows build${steam ? ` for Steam (App ID ${steam.appId})` : ''}: ` +
      (await packageWindows()),
  )
}
