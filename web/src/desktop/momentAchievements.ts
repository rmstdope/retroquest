/**
 * The Steam achievements for the game's optional moments, in the main process:
 * 18 hidden ones (the 14 optional virtue moments and the four secrets) and one
 * per act for finding all of that act's lore of Twinmoor.
 *
 * The page names every optional moment found in the game being played after
 * every command and load. A hidden moment is unlocked the first time it is
 * named. Each lore find counts once, the first time it is found in any game on
 * this Steam account, so the count lives on Steam: for act `n` the stat
 * `LORE_<n>_COUNTED` holds which finds were counted (one bit each, in the
 * order of {@link LORE_FINDS}) and `LORE_<n>_FOUND` how many, which Steam's
 * progress bar shows ("3 / 5"). The count only ever grows. The game never asks
 * Steam for a progress pop-up, so a pop-up appears only when an achievement is
 * earned. What to enter in Steamworks is `docs/steam-achievements.md`.
 *
 * Nothing here imports Electron, so the rules are tested in plain node.
 */
import { CHANNELS } from './channels'
import type { SteamAchievements } from './spellAchievements'

/**
 * The hidden achievements, in the order a save unlocks them: the moment's id
 * (as the acts record it) and its Steam API name.
 */
export const HIDDEN_MOMENTS: readonly { id: string; name: string }[] = [
  { id: 'tilda_truth', name: 'TILDA_TRUTH' },
  { id: 'merchant_bread', name: 'MERCHANT_BREAD' },
  { id: 'fox_kit_freed', name: 'FOX_KIT_FREED' },
  { id: 'stranger_at_mill', name: 'STRANGER_AT_MILL' },
  { id: 'child_flower', name: 'CHILD_FLOWER' },
  { id: 'marcus_truth', name: 'MARCUS_TRUTH' },
  { id: 'brenn_forgiven', name: 'BRENN_FORGIVEN' },
  { id: 'warden_truth', name: 'WARDEN_TRUTH' },
  { id: 'phantoms_freed', name: 'PHANTOMS_FREED' },
  { id: 'tobin_charm', name: 'TOBIN_CHARM' },
  { id: 'prison_mended', name: 'PRISON_MENDED' },
  { id: 'name_restored', name: 'NAME_RESTORED' },
  { id: 'notebook_read', name: 'NOTEBOOK_READ' },
  { id: 'captain_chain', name: 'CAPTAIN_CHAIN' },
  { id: 'reflection_truth', name: 'REFLECTION_TRUTH' },
  { id: 'warriors_rest', name: 'WARRIORS_REST' },
  { id: 'bargain', name: 'BARGAIN' },
  { id: 'nyx_gifts', name: 'NYX_GIFTS' },
]

/**
 * The lore finds of each act (1 to 4), by id. A find's position is its bit in
 * the act's `LORE_<n>_COUNTED`, so a list is only ever added to at the end.
 */
export const LORE_FINDS: Readonly<Record<number, readonly string[]>> = {
  1: [
    'lore1_naming',
    'lore1_mark',
    'lore1_rumour',
    'lore1_grandmother',
    'lore1_road',
  ],
  2: ['lore2_grant', 'lore2_oath', 'lore2_librarian', 'lore2_cedric'],
  3: ['lore3_notebook', 'lore3_steles', 'lore3_dragon'],
  4: ['lore4_gates', 'lore4_king', 'lore4_moor'],
}

/** The Steam stat holding which of act `act`'s lore finds were counted. */
export function loreCountedStat(act: number): string {
  return `LORE_${act}_COUNTED`
}

/** The Steam stat holding how many of act `act`'s lore finds were counted. */
export function loreFoundStat(act: number): string {
  return `LORE_${act}_FOUND`
}

/** The Steam API name of act `act`'s lore achievement. */
export function loreAchievement(act: number): string {
  return `LORE_ACT_${act}`
}

/** How many bits of `mask` are set. */
function bitCount(mask: number): number {
  let count = 0
  for (let bit = 0; bit < 31; bit++) if (mask & (1 << bit)) count++
  return count
}

/** The bits of the finds of `act` that `ids` name; other ids add nothing. */
function loreMask(act: number, ids: ReadonlySet<string>): number {
  let mask = 0
  LORE_FINDS[act].forEach((id, bit) => {
    if (ids.has(id)) mask |= 1 << bit
  })
  return mask
}

/** The optional moments counted toward the achievements, for one run of the game. */
export class MomentRecord {
  /** The moment ids last handled by this run, so a repeat makes no Steam call. */
  private handled = new Set<string>()

  /** The acts whose lore count was set but not yet stored: the next call stores it again. */
  private unsaved = new Set<number>()

  /**
   * Handle `ids`, the moments found in the game being played: unlock each
   * hidden achievement not yet unlocked, count each lore find not counted
   * before and unlock an act's lore achievement once all its finds are
   * counted. Ids already handled make no Steam call. A lore count Steam
   * cannot take now (no stats yet, or a refused store) is tried again on the
   * next call.
   */
  note(steam: SteamAchievements, ids: readonly string[]): void {
    const fresh = ids.filter((id) => !this.handled.has(id))
    if (fresh.length === 0) return
    const named = new Set(fresh)
    const loreDone = new Set<string>()
    for (const act of Object.keys(LORE_FINDS).map(Number)) {
      if (this.countLore(steam, act, named)) {
        for (const id of LORE_FINDS[act]) loreDone.add(id)
      }
    }
    for (const { id, name } of HIDDEN_MOMENTS) {
      if (named.has(id) && !steam.achievement.isActivated(name)) {
        steam.achievement.activate(name)
      }
    }
    for (const id of fresh) {
      const isLore = Object.values(LORE_FINDS).some((l) => l.includes(id))
      if (!isLore || loreDone.has(id)) this.handled.add(id)
    }
  }

  /**
   * Count act `act`'s lore finds among `named` on Steam and unlock the act's
   * achievement when all are counted. True when Steam took the count (or had
   * nothing to add), false when it could not.
   */
  private countLore(
    steam: SteamAchievements,
    act: number,
    named: ReadonlySet<string>,
  ): boolean {
    const known = loreMask(act, named)
    if (known === 0) return true
    const before = steam.stats.getInt(loreCountedStat(act))
    if (before === null) return false
    const after = before | known
    const count = bitCount(after)
    if (after !== before || this.unsaved.has(act)) {
      steam.stats.setInt(loreCountedStat(act), after)
      steam.stats.setInt(loreFoundStat(act), count)
      if (!steam.stats.store()) {
        this.unsaved.add(act)
        return false
      }
      this.unsaved.delete(act)
    }
    const name = loreAchievement(act)
    if (
      count >= LORE_FINDS[act].length &&
      !steam.achievement.isActivated(name)
    ) {
      steam.achievement.activate(name)
    }
    return true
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
 * Handle the moments the page names on `CHANNELS.momentsFound` while `client`
 * gives a connected Steam. A failing Steam goes to the main process's log; the
 * game says nothing and plays on.
 */
export function serveMomentAchievements(
  ipc: Emitter,
  client: () => SteamAchievements | null,
  record: MomentRecord = new MomentRecord(),
): void {
  ipc.on(CHANNELS.momentsFound, (_event, ids) => {
    const steam = client()
    if (steam === null) return
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string')) {
      return
    }
    try {
      record.note(steam, ids)
    } catch (error) {
      console.error('Steam could not count the moments:', error)
    }
  })
}
