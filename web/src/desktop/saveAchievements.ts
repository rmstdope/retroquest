/**
 * The Steam achievements a loaded save has already earned, in the main
 * process: the acts it has finished and the spells it knows.
 *
 * The page names both as a save loads. Everything the save has earned and
 * Steam does not have is unlocked at once, in the order it would have been
 * earned in play, so Steam shows its pop-ups one after another in that order.
 * A save does not say when each spell was learned, so the order is a fixed
 * one that holds for the game: Act I teaches seven of the 17 spells, so nine
 * is reached in Act II, and the last spell is learned in Act IV. Nothing
 * earned, or all of it already on Steam, makes no pop-up. What to enter in
 * Steamworks is `docs/steam-achievements.md`.
 *
 * Nothing here imports Electron, so the rules are tested in plain node.
 */
import { ACT_ACHIEVEMENTS } from './actAchievements'
import {
  SPELL_ACHIEVEMENTS,
  type SpellRecord,
  type SteamAchievements,
} from './spellAchievements'

/** Every achievement a save can earn, by Steam API name, in play order. */
export const PLAY_ORDER: readonly string[] = [
  'FIRST_WORD',
  'ACT_1_FINISHED',
  'NINE_WORDS',
  'ACT_2_FINISHED',
  'ACT_3_FINISHED',
  'EVERY_WORD',
  'ACT_4_FINISHED',
  'GAME_FINISHED',
]

/**
 * Unlock what a save that knows `spellIds` and has finished `finishedActs`
 * acts has earned and Steam does not yet have, in {@link PLAY_ORDER}. The
 * spells are counted through `record`, so a later count of the same spells
 * unlocks nothing twice. While Steam has no stats to give, only the acts are
 * unlocked; the spells are counted again on the next call.
 */
export function catchUpAchievements(
  steam: SteamAchievements,
  record: SpellRecord,
  spellIds: readonly string[],
  finishedActs: number,
): void {
  const earned = new Set<string>()
  for (let act = 1; act <= finishedActs; act++) {
    for (const name of ACT_ACHIEVEMENTS[act] ?? []) earned.add(name)
  }
  const count = record.count(steam, spellIds)
  for (const { name, spells } of SPELL_ACHIEVEMENTS) {
    if (count !== null && count >= spells) earned.add(name)
  }
  for (const name of PLAY_ORDER) {
    if (earned.has(name) && !steam.achievement.isActivated(name)) {
      steam.achievement.activate(name)
    }
  }
}
