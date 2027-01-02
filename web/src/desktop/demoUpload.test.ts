// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  appBuildScript,
  readDemoSettings,
  uploadDemo,
  type UploadOptions,
} from './demoUpload'

const settings = {
  appId: 111,
  fullGameAppId: 222,
  windowsDepotId: 112,
  macDepotId: 113,
  branch: 'beta',
}

const roots: string[] = []
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

/** A fresh checkout's `web` folder, holding nothing yet. */
function checkout(): string {
  const web = mkdtempSync(join(tmpdir(), 'rq-upload-'))
  roots.push(web)
  return web
}

/** The two packaged demo folders, as the packagers leave them. */
function packaged(web: string, platform: 'mac' | 'windows'): void {
  const program =
    platform === 'mac'
      ? 'Tales of Twinmoor Demo.app'
      : 'Tales of Twinmoor Demo.exe'
  mkdirSync(
    join(web, 'dist-desktop', platform, 'Tales of Twinmoor Demo', program),
    { recursive: true },
  )
}

interface Call {
  command: string
  args: readonly string[]
  env: Record<string, string>
}

/** Options whose commands are only noted; packaging makes the folders. */
function fake(web: string, calls: Call[]): UploadOptions {
  return {
    web,
    settings: JSON.stringify(settings),
    version: '1.2.3',
    commit: 'abc1234',
    platform: 'darwin',
    account: 'builder',
    steamcmd: 'steamcmd',
    run(command, args, env = {}) {
      calls.push({ command, args, env })
      if (args.includes('demo:mac')) packaged(web, 'mac')
      if (args.includes('demo:windows')) packaged(web, 'windows')
    },
  }
}

describe('the demo settings', () => {
  it('are read from the file', () => {
    expect(readDemoSettings(JSON.stringify(settings))).toEqual(settings)
  })

  it('name every App ID and depot ID that is not filled in', () => {
    const unfilled = { ...settings, appId: 0, macDepotId: undefined }
    expect(() => readDemoSettings(JSON.stringify(unfilled))).toThrow(
      'appId, macDepotId',
    )
  })

  it('refuse an ID that is not a whole positive number', () => {
    for (const appId of ['111', 1.5, -1, null]) {
      expect(() =>
        readDemoSettings(JSON.stringify({ ...settings, appId })),
      ).toThrow('appId')
    }
  })

  it('refuse two IDs that are the same number', () => {
    for (const twice of [{ macDepotId: 112 }, { fullGameAppId: 111 }]) {
      expect(() =>
        readDemoSettings(JSON.stringify({ ...settings, ...twice })),
      ).toThrow('different')
    }
  })

  it('refuse a file that holds no settings', () => {
    expect(() => readDemoSettings('[]')).toThrow('appId')
    expect(() => readDemoSettings('null')).toThrow('appId')
  })

  it('refuse a branch Steam cannot set live by upload', () => {
    for (const branch of ['', 'default', 'Default', 'my branch', 'a"b', 5]) {
      expect(() =>
        readDemoSettings(JSON.stringify({ ...settings, branch })),
      ).toThrow('branch')
    }
  })
})

describe('the app build script', () => {
  it('sends both packages to their depots and sets the branch live', () => {
    const script = appBuildScript(settings, {
      contentRoot: '/game/dist-desktop',
      buildOutput: '/game/dist-desktop/steam/output',
      description: 'Demo 1.2.3',
    })
    expect(script).toBe(
      [
        '"AppBuild"',
        '{',
        '  "AppID" "111"',
        '  "Desc" "Demo 1.2.3"',
        '  "ContentRoot" "/game/dist-desktop"',
        '  "BuildOutput" "/game/dist-desktop/steam/output"',
        '  "SetLive" "beta"',
        '  "Depots"',
        '  {',
        '    "112"',
        '    {',
        '      "FileMapping"',
        '      {',
        '        "LocalPath" "windows/Tales of Twinmoor Demo/*"',
        '        "DepotPath" "."',
        '        "Recursive" "1"',
        '      }',
        '    }',
        '    "113"',
        '    {',
        '      "FileMapping"',
        '      {',
        '        "LocalPath" "mac/Tales of Twinmoor Demo/*"',
        '        "DepotPath" "."',
        '        "Recursive" "1"',
        '      }',
        '    }',
        '  }',
        '}',
        '',
      ].join('\n'),
    )
  })
})

describe('the upload step', () => {
  it('signs in, packages both demos, and uploads them', () => {
    const web = checkout()
    const calls: Call[] = []
    uploadDemo(fake(web, calls))

    const script = join(web, 'dist-desktop/steam/app_build_111.vdf')
    const ids = { STEAM_APP_ID: '111', FULL_GAME_STEAM_APP_ID: '222' }
    expect(calls).toEqual([
      { command: 'steamcmd', args: ['+login', 'builder', '+quit'], env: {} },
      { command: 'npm', args: ['run', 'demo:mac'], env: ids },
      { command: 'npm', args: ['run', 'demo:windows'], env: ids },
      {
        command: 'steamcmd',
        args: ['+login', 'builder', '+run_app_build', script, '+quit'],
        env: {},
      },
    ])
    const written = readFileSync(script, 'utf8')
    expect(written).toContain('"Desc" "Tales of Twinmoor Demo 1.2.3 (abc1234)"')
    expect(written).toContain(`"ContentRoot" "${join(web, 'dist-desktop')}"`)
  })

  it('runs nothing when it cannot upload', () => {
    const refusals: [Partial<UploadOptions>, string][] = [
      [{ platform: 'win32' }, 'Mac'],
      [{ account: undefined }, 'STEAM_ACCOUNT'],
      [{ account: '  ' }, 'STEAM_ACCOUNT'],
      [{ settings: JSON.stringify({ ...settings, appId: 0 }) }, 'appId'],
    ]
    for (const [change, reason] of refusals) {
      const calls: Call[] = []
      expect(() =>
        uploadDemo({ ...fake(checkout(), calls), ...change }),
      ).toThrow(reason)
      expect(calls).toEqual([])
    }
  })

  it('uploads nothing when packaging leaves a demo out', () => {
    const web = checkout()
    // A Mac package from an earlier run must not stand in for a missing one.
    packaged(web, 'mac')
    const calls: Call[] = []
    const options = fake(web, calls)
    expect(() =>
      uploadDemo({
        ...options,
        run(command, args, env = {}) {
          calls.push({ command, args, env })
          if (args.includes('demo:windows')) packaged(web, 'windows')
        },
      }),
    ).toThrow('Mac')
    expect(calls.some((call) => call.args.includes('+run_app_build'))).toBe(
      false,
    )
  })

  it('stops at the first command that fails', () => {
    const calls: Call[] = []
    const options = fake(checkout(), calls)
    expect(() =>
      uploadDemo({
        ...options,
        run(command, args, env = {}) {
          calls.push({ command, args, env })
          throw new Error('steamcmd failed')
        },
      }),
    ).toThrow('steamcmd failed')
    expect(calls).toHaveLength(1)
  })
})
