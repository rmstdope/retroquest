/**
 * The Steam achievements for finishing the acts, in the main process: one for
 * each of the four acts and *Welcome Home* for the game.
 *
 * The page names the act the moment its closing page opens. The act's own
 * achievement is unlocked whatever came before it, and finishing the last act
 * unlocks the game's after its own, so Steam shows the two pop-ups in that
 * order. One already earned is left alone. What to enter in Steamworks is
 * `docs/steam-achievements.md`.
 *
 * Nothing here imports Electron, so the rules are tested in plain node.
 */
import { CHANNELS } from './channels'
import type { SteamAchievements } from './spellAchievements'

/** The achievements (Steam API names) earned by finishing each act, in order. */
export const ACT_ACHIEVEMENTS: Readonly<Record<number, readonly string[]>> = {
  1: ['ACT_1_FINISHED'],
  2: ['ACT_2_FINISHED'],
  3: ['ACT_3_FINISHED'],
  4: ['ACT_4_FINISHED', 'GAME_FINISHED'],
}

/**
 * Unlock what finishing act `act` earns and Steam does not yet have. A refused
 * unlock is not retried here: catching up on load (rq-e4ha.3) recovers it.
 */
export function unlockActAchievements(
  steam: SteamAchievements,
  act: number,
): void {
  for (const name of ACT_ACHIEVEMENTS[act] ?? []) {
    if (!steam.achievement.isActivated(name)) steam.achievement.activate(name)
  }
}

/** Something that tells of its events, as Electron's `ipcMain` does. */
interface Emitter {
  on(
    channel: string,
    listener: (event: unknown, ...args: unknown[]) => void,
  ): unknown
}

/**
 * Unlock the act the page names on `CHANNELS.actFinished` while `client` gives
 * a connected Steam. A failing Steam goes to the main process's log; the game
 * says nothing and plays on.
 */
export function serveActAchievements(
  ipc: Emitter,
  client: () => SteamAchievements | null,
): void {
  ipc.on(CHANNELS.actFinished, (_event, act) => {
    const steam = client()
    if (steam === null || typeof act !== 'number') return
    try {
      unlockActAchievements(steam, act)
    } catch (error) {
      console.error('Steam could not unlock the act achievements:', error)
    }
  })
}
