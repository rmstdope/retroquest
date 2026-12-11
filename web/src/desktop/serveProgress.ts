/**
 * The main process's one ear for the player's progress: each message the page
 * sends on `CHANNELS.progress` goes to the achievements its kind counts
 * toward.
 *
 * Nothing here imports Electron, so the rules are tested in plain node.
 */
import { unlockActAchievements } from './actAchievements'
import { CHANNELS } from './channels'
import { MomentRecord } from './momentAchievements'
import { readProgress, type ProgressKind, type ShellProgress } from './progress'
import { catchUpAchievements } from './saveAchievements'
import { SpellRecord, type SteamAchievements } from './spellAchievements'

/** Something that tells of its events, as Electron's `ipcMain` does. */
interface Emitter {
  on(
    channel: string,
    listener: (event: unknown, ...args: unknown[]) => void,
  ): unknown
}

/** What each kind of progress does on Steam. */
type Handlers = {
  [K in ProgressKind]: (
    steam: SteamAchievements,
    progress: ShellProgress<K>,
  ) => void
}

/**
 * Handle the progress the page names while `client` gives a connected Steam. A
 * failing Steam goes to the main process's log; the game says nothing and
 * plays on. What was counted is remembered for this run of the game.
 */
export function serveProgress(
  ipc: Emitter,
  client: () => SteamAchievements | null,
): void {
  // Shared, so the spells a save's catch-up counted are not counted again.
  const spells = new SpellRecord()
  const moments = new MomentRecord()
  const handlers: Handlers = {
    spellsKnown: (steam, { spellIds }) => spells.note(steam, spellIds),
    momentsFound: (steam, { ids }) => moments.note(steam, ids),
    actFinished: (steam, { act }) => unlockActAchievements(steam, act),
    saveLoaded: (steam, { spellIds, finishedActs }) =>
      catchUpAchievements(steam, spells, spellIds, finishedActs),
  }
  const hand = <K extends ProgressKind>(
    steam: SteamAchievements,
    progress: ShellProgress<K>,
  ): void => handlers[progress.kind](steam, progress)

  ipc.on(CHANNELS.progress, (_event, message) => {
    const steam = client()
    const progress = readProgress(message)
    if (steam === null || progress === null) return
    try {
      hand(steam, progress)
    } catch (error) {
      console.error(`Steam could not note ${progress.kind}:`, error)
    }
  })
}
