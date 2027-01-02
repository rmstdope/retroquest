/**
 * The desktop game's link to Steam, in the main process.
 *
 * A copy is the Steam copy when it was packaged with a Steam App ID
 * (`STEAM_APP_ID`, read by {@link steamAppIdOf}); any other copy never loads
 * Steam's library. The Steam copy, opened outside Steam, asks Steam to start it
 * again and quits; started from Steam, it connects, Steam shows the player in
 * game, and Steam may draw its overlay (Shift+Tab, its achievement pop-ups)
 * over the window. When Steam cannot be reached the game plays on and says
 * nothing.
 *
 * Nothing here imports Electron, so the decisions are tested in plain node.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { SteamAchievements } from './spellAchievements'

/** The part of Steam's library (`steamworks.js`) the game starts with. */
export interface SteamLibrary {
  /** True when this copy was not started by Steam and Steam will start it. */
  restartAppIfNecessary(appId: number): boolean
  /** Connects to the running Steam client; throws when there is none. */
  init(appId: number): SteamAchievements
  /**
   * Lets Steam draw its overlay over the Electron window: it changes how the
   * window is drawn, so it runs before the app is ready.
   */
  electronEnableSteamOverlay(): void
}

/**
 * How starting Steam went: `not-steam` for a copy not packaged for Steam,
 * `restart` when Steam starts the game again (this copy must quit at once),
 * `connected`, or `unreachable` when Steam could not be reached.
 */
export type SteamStart = 'not-steam' | 'restart' | 'connected' | 'unreachable'

let client: SteamAchievements | null = null

/**
 * An App ID given to a build, from the setting `setting` (`STEAM_APP_ID` unless
 * named): `null` when none is given (a copy without Steam). Anything but a
 * positive whole number throws, so a typo never quietly packages a copy without Steam.
 */
export function steamAppIdOf(
  value: string | undefined,
  setting = 'STEAM_APP_ID',
): number | null {
  const text = value?.trim() ?? ''
  if (text === '') return null
  if (!/^[1-9]\d*$/.test(text)) {
    throw new Error(`${setting} must be a Steam App ID, not "${text}"`)
  }
  return Number(text)
}

/**
 * The App ID in the app's own manifest (`steamAppId`, written by `stageApp` for
 * the Steam copy), or `null`: no App ID, or no manifest at all, as when the
 * shell runs from a checkout.
 */
export function packagedSteamAppId(manifestFile: string): number | null {
  try {
    const manifest: unknown = JSON.parse(readFileSync(manifestFile, 'utf8'))
    const appId =
      typeof manifest === 'object' &&
      manifest !== null &&
      'steamAppId' in manifest
        ? manifest.steamAppId
        : null
    return Number.isInteger(appId) && Number(appId) > 0 ? Number(appId) : null
  } catch {
    return null
  }
}

/**
 * Starts Steam for a copy packaged with `appId` (`null`: not the Steam copy),
 * loading Steam's library with `load` only for the Steam copy. A copy that
 * connects also lets Steam draw its overlay; one that cannot is unreachable.
 */
export function startSteam(
  appId: number | null,
  load: () => SteamLibrary,
): SteamStart {
  client = null
  if (appId === null) return 'not-steam'
  try {
    const steam = load()
    if (steam.restartAppIfNecessary(appId)) return 'restart'
    const connected = steam.init(appId)
    steam.electronEnableSteamOverlay()
    client = connected
    return 'connected'
  } catch (error) {
    // The agreed experience: the game says nothing and plays on. The main
    // process's log is out of the player's sight, so a broken Steam package
    // still leaves a trace there.
    console.error('Steam could not be reached:', error)
    return 'unreachable'
  }
}

/** The connected Steam client, or `null` when the game is not connected. */
export function steamClient(): SteamAchievements | null {
  return client
}

/**
 * Steam's library, `steamworks.js`, loaded at run time from beside the shell:
 * only a package made for Steam carries it.
 */
export function loadSteamworks(): SteamLibrary {
  return createRequire(import.meta.url)('steamworks.js') as SteamLibrary
}
