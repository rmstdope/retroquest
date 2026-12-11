// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import {
  packagedSteamAppId,
  startSteam,
  steamAppIdOf,
  steamClient,
} from './steam'
import type { SteamLibrary } from './steam'
import type { SteamAchievements } from './spellAchievements'

/** The client the fake library connects to. */
const CLIENT: SteamAchievements = {
  achievement: { activate: () => true, isActivated: () => false },
  stats: { getInt: () => 0, setInt: () => true, store: () => true },
}

/** A Steam library that answers as told, recording what it was asked. */
function fakeSteam(answers: {
  restart?: boolean
  initFails?: boolean
  restartFails?: boolean
  overlayFails?: boolean
}): SteamLibrary & {
  init: ReturnType<typeof vi.fn>
  electronEnableSteamOverlay: ReturnType<typeof vi.fn>
} {
  return {
    restartAppIfNecessary: vi.fn(() => {
      if (answers.restartFails) throw new Error('no steam_api')
      return answers.restart ?? false
    }),
    init: vi.fn(() => {
      if (answers.initFails) throw new Error('Steam is not running')
      return CLIENT
    }),
    electronEnableSteamOverlay: vi.fn(() => {
      if (answers.overlayFails) throw new Error('no electron')
    }),
  }
}

describe('steamAppIdOf', () => {
  it.each([undefined, '', '  '])(
    'makes no Steam copy when no App ID is given (%j)',
    (value) => {
      expect(steamAppIdOf(value)).toBeNull()
    },
  )

  it('reads the App ID the depot is packaged with', () => {
    expect(steamAppIdOf('1234560')).toBe(1234560)
    expect(steamAppIdOf(' 480 ')).toBe(480)
  })

  it.each(['abc', '12a', '-5', '0', '1.5'])(
    'refuses %j, so a typo never quietly packages a copy without Steam',
    (value) => {
      expect(() => steamAppIdOf(value)).toThrow(/STEAM_APP_ID/)
    },
  )
})

describe('packagedSteamAppId', () => {
  const folder = mkdtempSync(join(tmpdir(), 'rq-steam-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  /** Writes a manifest with `text` and returns its path. */
  function manifest(name: string, text: string): string {
    const file = join(folder, name)
    writeFileSync(file, text)
    return file
  }

  it('reads the App ID the Steam copy was packaged with', () => {
    const file = manifest('steam.json', '{"main":"x","steamAppId":480}')
    expect(packagedSteamAppId(file)).toBe(480)
  })

  it('finds none in a copy not packaged for Steam', () => {
    expect(packagedSteamAppId(manifest('plain.json', '{"main":"x"}'))).toBe(
      null,
    )
  })

  it('finds none when there is no manifest, as when run from a checkout', () => {
    expect(packagedSteamAppId(join(folder, 'missing.json'))).toBeNull()
    expect(packagedSteamAppId(manifest('broken.json', '{'))).toBeNull()
    expect(
      packagedSteamAppId(manifest('odd.json', '{"steamAppId":"480"}')),
    ).toBeNull()
  })
})

describe('startSteam', () => {
  afterEach(() => vi.restoreAllMocks())

  it('never loads the library in a copy that is not from Steam', () => {
    const load = vi.fn(() => fakeSteam({}))
    expect(startSteam(null, load)).toBe('not-steam')
    expect(load).not.toHaveBeenCalled()
  })

  it('connects when started from Steam, and keeps the client', () => {
    const steam = fakeSteam({})
    expect(startSteam(480, () => steam)).toBe('connected')
    expect(steam.restartAppIfNecessary).toHaveBeenCalledWith(480)
    expect(steam.init).toHaveBeenCalledWith(480)
    expect(steamClient()).toBe(CLIENT)
  })

  it('lets Steam draw its overlay over a copy that connected', () => {
    const steam = fakeSteam({})
    startSteam(480, () => steam)
    expect(steam.electronEnableSteamOverlay).toHaveBeenCalledOnce()
    expect(steam.init.mock.invocationCallOrder[0]).toBeLessThan(
      steam.electronEnableSteamOverlay.mock.invocationCallOrder[0],
    )
  })

  it('never turns the overlay on for a copy that did not connect', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const answers of [{ restart: true }, { initFails: true }]) {
      const steam = fakeSteam(answers)
      startSteam(480, () => steam)
      expect(steam.electronEnableSteamOverlay).not.toHaveBeenCalled()
    }
  })

  it('plays on, unconnected, when the overlay cannot be turned on', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(startSteam(480, () => fakeSteam({ overlayFails: true }))).toBe(
      'unreachable',
    )
    expect(steamClient()).toBeNull()
  })

  it('asks for a restart, without connecting, when opened outside Steam', () => {
    const steam = fakeSteam({ restart: true })
    expect(startSteam(480, () => steam)).toBe('restart')
    expect(steam.init).not.toHaveBeenCalled()
  })

  it('plays on when Steam cannot be reached', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(startSteam(480, () => fakeSteam({ initFails: true }))).toBe(
      'unreachable',
    )
    expect(steamClient()).toBeNull()
  })

  it('plays on when the library cannot load or answer', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(
      startSteam(480, () => {
        throw new Error('cannot find module')
      }),
    ).toBe('unreachable')
    expect(startSteam(480, () => fakeSteam({ restartFails: true }))).toBe(
      'unreachable',
    )
    // Out of the player's sight, but a broken Steam package leaves a trace.
    expect(logged).toHaveBeenCalledTimes(2)
    expect(String(logged.mock.calls[0])).toContain('cannot find module')
  })
})
