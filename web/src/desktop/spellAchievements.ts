/**
 * The Steam achievements for learning spells, in the main process: *The First
 * Word* (one spell), *Nine Words* (nine) and *Every Word Remembered* (all 17).
 *
 * The page names the spells known in the game being played after every
 * command, load and new game. Each of the 17 counts once, the first time it is
 * met in any game on this Steam account, so the count lives on Steam: the stat
 * `SPELLS_COUNTED` holds which spells were counted (one bit each, in the order
 * of {@link SPELL_IDS}), and `SPELLS_LEARNED` how many, which Steam's progress
 * bars show ("6 / 9", "6 / 17"). The count only ever grows. The game never asks
 * Steam for a progress pop-up, so Steam's pop-up appears only when one is
 * earned. What to enter in Steamworks is `docs/steam-achievements.md`.
 *
 * Nothing here imports Electron, so the rules are tested in plain node.
 */
import { CHANNELS } from './channels'

/**
 * Every different spell of the game, by id. A spell's position is its bit in
 * `SPELLS_COUNTED`, so the list is only ever added to at the end.
 */
export const SPELL_IDS: readonly string[] = [
  'light',
  'grow',
  'heal',
  'bless',
  'purify',
  'unlock',
  'revive',
  'dispel',
  'mend',
  'prophetic_vision',
  'forest_speech',
  'greater_heal',
  'nature_sense',
  'truth_sight',
  'redemptions_light',
  'hearts_truth',
  'forgiveness',
]

/** The Steam stat holding which spells were counted, one bit each. */
export const SPELLS_COUNTED = 'SPELLS_COUNTED'

/** The Steam stat holding how many spells were counted: the bars' stat. */
export const SPELLS_LEARNED = 'SPELLS_LEARNED'

/** The milestones, by Steam API name, in the order they are earned. */
export const SPELL_ACHIEVEMENTS: readonly { name: string; spells: number }[] = [
  { name: 'FIRST_WORD', spells: 1 },
  { name: 'NINE_WORDS', spells: 9 },
  { name: 'EVERY_WORD', spells: SPELL_IDS.length },
]

/** The part of Steam's connected client (`steamworks.js`) these use. */
export interface SteamAchievements {
  achievement: {
    /** Unlocks an achievement; Steam shows its pop-up. */
    activate(name: string): boolean
    /** Whether the achievement is already unlocked. */
    isActivated(name: string): boolean
  }
  stats: {
    /** A stat's value, or null while Steam has none to give. */
    getInt(name: string): number | null
    /** Sets a stat, kept until `store`. */
    setInt(name: string, value: number): boolean
    /** Sends the set stats to Steam. */
    store(): boolean
  }
}

/** How many bits of `mask` are set. */
function bitCount(mask: number): number {
  let count = 0
  for (let bit = 0; bit < SPELL_IDS.length; bit++) {
    if (mask & (1 << bit)) count++
  }
  return count
}

/** The bits of the spells in `spellIds`; ids not in the list add nothing. */
function maskOf(spellIds: readonly string[]): number {
  let mask = 0
  for (const id of spellIds) {
    const bit = SPELL_IDS.indexOf(id)
    if (bit >= 0) mask |= 1 << bit
  }
  return mask
}

/** The spells counted toward the achievements, for one run of the game. */
export class SpellRecord {
  /** The bits last stored on Steam by this run. */
  private counted = 0

  /**
   * Count `spellIds`, the spells known in the game being played: add those
   * not counted before to Steam's stats and return how many spells Steam has
   * counted now. Spells already counted make no Steam call. Null while Steam
   * has no stats to give, or refuses to store them: nothing is counted then,
   * and the next call tries again.
   */
  count(steam: SteamAchievements, spellIds: readonly string[]): number | null {
    const known = maskOf(spellIds)
    const before = steam.stats.getInt(SPELLS_COUNTED)
    if (before === null) return null
    const after = before | known
    const count = bitCount(after)
    if (after !== before) {
      steam.stats.setInt(SPELLS_COUNTED, after)
      steam.stats.setInt(SPELLS_LEARNED, count)
      // Refused (the stats not yet published, say): the next call tries again.
      if (!steam.stats.store()) return null
    }
    this.counted = after
    return count
  }

  /**
   * Count `spellIds` (see {@link count}) and unlock, in order, each milestone
   * reached and not yet unlocked. Spells already counted make no Steam call.
   */
  note(steam: SteamAchievements, spellIds: readonly string[]): void {
    if ((maskOf(spellIds) & ~this.counted) === 0) return
    const count = this.count(steam, spellIds)
    if (count === null) return
    for (const { name, spells } of SPELL_ACHIEVEMENTS) {
      if (count >= spells && !steam.achievement.isActivated(name)) {
        steam.achievement.activate(name)
      }
    }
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
 * Count the spells the page names on `CHANNELS.spellsKnown` while `client`
 * gives a connected Steam. A failing Steam goes to the main process's log; the
 * game says nothing and plays on. `record` is shared with a save's catch-up.
 */
export function serveSpellAchievements(
  ipc: Emitter,
  client: () => SteamAchievements | null,
  record: SpellRecord = new SpellRecord(),
): void {
  ipc.on(CHANNELS.spellsKnown, (_event, spellIds) => {
    const steam = client()
    if (steam === null) return
    if (
      !Array.isArray(spellIds) ||
      !spellIds.every((id) => typeof id === 'string')
    ) {
      return
    }
    try {
      record.note(steam, spellIds)
    } catch (error) {
      console.error('Steam could not count the spells:', error)
    }
  })
}
