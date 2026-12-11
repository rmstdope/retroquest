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
