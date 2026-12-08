/**
 * Packages the built desktop game for the Mac: `npm run desktop:mac` builds,
 * then runs this file with `node`, on a Mac. The result, `dist-desktop/mac/Tales
 * of Twinmoor/`, is what Steam uploads as a depot: `Tales of Twinmoor.app` at
 * the top, for Apple-chip and Intel Macs alike, and no installer. It is not
 * signed with Apple.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { packager, type Options } from '@electron/packager'
// With their extensions: `node` runs this file as it is.
import { GAME_NAME } from '../engine/gameName.ts'
import { COPYRIGHT } from './gameCredits.ts'
import { macIconset } from './macIcon.ts'
import { stageApp, versionOf } from './windowsPackage.ts'

/** What the app is called and what Finder's Get Info says, for `version`. */
export function macPackagerOptions(version: string): Omit<Options, 'dir'> {
  return {
    name: GAME_NAME,
    platform: 'darwin',
    arch: 'universal',
    appBundleId: 'se.kurelid.talesoftwinmoor',
    appCategoryType: 'public.app-category.adventure-games',
    appVersion: version,
    buildVersion: version,
    appCopyright: COPYRIGHT,
    asar: true,
    // The staged app has no dependencies: the shell is one built file.
    prune: false,
    overwrite: true,
  }
}

/** The `.icns` file of the game, made in `work`. */
async function macIcon(picture: string, work: string): Promise<string> {
  const iconset = join(work, 'icon.iconset')
  mkdirSync(iconset, { recursive: true })
  for (const { file, png } of await macIconset(picture)) {
    writeFileSync(join(iconset, file), png)
  }
  const icns = join(work, 'icon.icns')
  execFileSync('iconutil', ['-c', 'icns', '-o', icns, iconset])
  return icns
}

/** Builds the Mac folder of the game from the checkout's two builds. */
async function packageMac(): Promise<string> {
  const web = join(import.meta.dirname, '../..')
  const work = join(web, 'dist-desktop/mac-work')
  const stage = join(work, 'app')
  const version = versionOf(join(web, 'package.json'))
  const folder = join(web, 'dist-desktop/mac', GAME_NAME)
  try {
    stageApp(web, stage, version)
    const [packed] = await packager({
      ...macPackagerOptions(version),
      dir: stage,
      out: work,
      icon: await macIcon(join(web, 'public/icons/favicon.png'), work),
      electronVersion: versionOf(
        createRequire(import.meta.url).resolve('electron/package.json'),
      ),
    })
    // A seal with no identity: packaging broke Electron's, and without one an
    // Apple-chip Mac calls a downloaded app damaged, not just unidentified.
    execFileSync('codesign', [
      '--force',
      '--deep',
      '--sign',
      '-',
      join(packed!, `${GAME_NAME}.app`),
    ])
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
  console.log(`Mac build: ${await packageMac()}`)
}
