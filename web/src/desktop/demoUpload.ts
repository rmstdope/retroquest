/**
 * Puts the demo on a Steam branch: `npm run demo:upload` runs this file with
 * `node`, on a Mac. It signs in to Steam with `steamcmd`, packages the Mac and
 * Windows demo (`demo:mac`, `demo:windows`) with the App IDs in
 * `steam/demo.json`, writes SteamPipe's app build script and uploads both
 * packages to the demo's own app, live on the branch the file names.
 * `docs/steam-demo.md` says what is entered in Steamworks first.
 *
 * The account's name comes from `STEAM_ACCOUNT`, and `steamcmd` from `STEAMCMD`
 * when it is not on the path. `steamcmd` asks for the password and Steam Guard
 * itself, so neither is ever read here.
 */
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
// With their extensions: `node` runs this file as it is.
import { DEMO_NAME } from '../engine/gameName.ts'
import { versionOf } from './windowsPackage.ts'

/** What `steam/demo.json` holds: the numbers Steamworks gave, and the branch. */
export interface DemoSettings {
  /** The demo's own App ID. */
  appId: number
  /** The full game's App ID, whose store page the demo's last page opens. */
  fullGameAppId: number
  /** The demo's depot for Windows. */
  windowsDepotId: number
  /** The demo's depot for the Mac. */
  macDepotId: number
  /** The branch an upload is set live on; never Steam's `default`. */
  branch: string
}

/** Where an app build reads from and writes to, and what it is called. */
export interface AppBuild {
  /** The folder the depots' paths start in. */
  contentRoot: string
  /** Where `steamcmd` writes its logs and caches. */
  buildOutput: string
  /** What the build is called in Steamworks' list of builds. */
  description: string
}

/** Runs a program to its end, with `env` added; throws when it fails. */
export type Run = (
  command: string,
  args: readonly string[],
  env?: Record<string, string>,
) => void

/** All the upload step takes from the checkout and the machine. */
export interface UploadOptions {
  /** The checkout's `web` folder. */
  web: string
  /** The contents of `steam/demo.json`. */
  settings: string
  /** The game's version, for the build's description. */
  version: string
  /** The checkout's commit, for the build's description. */
  commit: string
  /** The machine's platform; the Mac package can only be made on a Mac. */
  platform: NodeJS.Platform
  /** The Steam account that uploads. */
  account: string | undefined
  /** The `steamcmd` program. */
  steamcmd: string
  /** Runs `npm` and `steamcmd`. */
  run: Run
}

const IDS = ['appId', 'fullGameAppId', 'windowsDepotId', 'macDepotId'] as const

/** The settings in `json`; throws naming what is missing or wrong. */
export function readDemoSettings(json: string): DemoSettings {
  const parsed: unknown = JSON.parse(json)
  const fields = (
    typeof parsed === 'object' && parsed !== null ? parsed : {}
  ) as Record<string, unknown>
  const wrong = IDS.filter((id) => {
    const value = fields[id]
    return !(Number.isInteger(value) && Number(value) > 0)
  })
  if (wrong.length > 0) {
    throw new Error(
      `Fill in ${wrong.join(', ')} in steam/demo.json (docs/steam-demo.md)`,
    )
  }
  if (new Set(IDS.map((id) => fields[id])).size < IDS.length) {
    throw new Error('The four IDs in steam/demo.json must all be different')
  }
  const { branch } = fields
  if (
    typeof branch !== 'string' ||
    !/^[\w-]+$/.test(branch) ||
    branch.toLowerCase() === 'default'
  ) {
    throw new Error(
      'The branch in steam/demo.json must be a beta branch: ' +
        'one word, and not "default"',
    )
  }
  return { ...(fields as Record<(typeof IDS)[number], number>), branch }
}

/** One depot of the app build: everything in `folder`, at the depot's top. */
function depot(id: number, folder: string): string[] {
  return [
    `    "${id}"`,
    '    {',
    '      "FileMapping"',
    '      {',
    `        "LocalPath" "${folder}/*"`,
    '        "DepotPath" "."',
    '        "Recursive" "1"',
    '      }',
    '    }',
  ]
}

/** SteamPipe's app build script for both demo packages. */
export function appBuildScript(
  settings: DemoSettings,
  build: AppBuild,
): string {
  return [
    '"AppBuild"',
    '{',
    `  "AppID" "${settings.appId}"`,
    `  "Desc" "${build.description}"`,
    `  "ContentRoot" "${build.contentRoot}"`,
    `  "BuildOutput" "${build.buildOutput}"`,
    `  "SetLive" "${settings.branch}"`,
    '  "Depots"',
    '  {',
    ...depot(settings.windowsDepotId, `windows/${DEMO_NAME}`),
    ...depot(settings.macDepotId, `mac/${DEMO_NAME}`),
    '  }',
    '}',
    '',
  ].join('\n')
}

/** The two packages: the script that makes each, and the program it holds. */
const PACKAGES = [
  {
    name: 'Mac',
    script: 'demo:mac',
    program: join('mac', DEMO_NAME, `${DEMO_NAME}.app`),
  },
  {
    name: 'Windows',
    script: 'demo:windows',
    program: join('windows', DEMO_NAME, `${DEMO_NAME}.exe`),
  },
]

/**
 * Packages both demos and uploads them. Signs in first, so a missing
 * `steamcmd` or a wrong password is found before the long builds. Returns the
 * branch.
 */
export function uploadDemo(options: UploadOptions): string {
  const { web, steamcmd, run } = options
  if (options.platform !== 'darwin') {
    throw new Error('The demo is uploaded from a Mac, which packages both')
  }
  const account = options.account?.trim()
  if (!account) {
    throw new Error('Set STEAM_ACCOUNT to the Steam account that uploads')
  }
  const settings = readDemoSettings(options.settings)
  run(steamcmd, ['+login', account, '+quit'])

  const desktop = join(web, 'dist-desktop')
  // An earlier run's package must never be uploaded as this one's.
  for (const { program } of PACKAGES) {
    rmSync(join(desktop, program, '..'), { recursive: true, force: true })
  }
  const ids = {
    STEAM_APP_ID: String(settings.appId),
    FULL_GAME_STEAM_APP_ID: String(settings.fullGameAppId),
  }
  for (const { script } of PACKAGES) run('npm', ['run', script], ids)
  for (const { name, program } of PACKAGES) {
    if (!existsSync(join(desktop, program))) {
      throw new Error(`The ${name} demo was not packaged`)
    }
  }

  const work = join(desktop, 'steam')
  mkdirSync(work, { recursive: true })
  const file = join(work, `app_build_${settings.appId}.vdf`)
  writeFileSync(
    file,
    appBuildScript(settings, {
      contentRoot: desktop,
      buildOutput: join(work, 'output'),
      description: `${DEMO_NAME} ${options.version} (${options.commit})`,
    }),
  )
  run(steamcmd, ['+login', account, '+run_app_build', file, '+quit'])
  return settings.branch
}

if (process.argv[1] === import.meta.filename) {
  const web = join(import.meta.dirname, '../..')
  const branch = uploadDemo({
    web,
    settings: readFileSync(join(web, '../steam/demo.json'), 'utf8'),
    version: versionOf(join(web, 'package.json')),
    commit: execFileSync('git', ['describe', '--always', '--dirty'], {
      cwd: web,
      encoding: 'utf8',
    }).trim(),
    platform: process.platform,
    account: process.env.STEAM_ACCOUNT,
    steamcmd: process.env.STEAMCMD || 'steamcmd',
    run(command, args, env) {
      // The terminal is handed over: steamcmd asks for its own password.
      execFileSync(command, args, {
        cwd: web,
        stdio: 'inherit',
        env: { ...process.env, ...env },
      })
    },
  })
  console.log(
    `steamcmd is done. Check in Steamworks that the build is live on "${branch}".`,
  )
}
