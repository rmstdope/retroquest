/**
 * What the page tells the desktop game's shell about the player's progress: one
 * message with a kind. The Steam copy counts it toward its achievements, any
 * other copy ignores it. A new kind is a member of {@link ProgressFacts}, a
 * reader here and a handler in `serveProgress.ts`; the type check asks for
 * both.
 *
 * Nothing here imports Electron, so the page, the preload and the main process
 * can all share it.
 */

/** What each kind of progress carries. */
export interface ProgressFacts {
  /** The spells (by id) known in the game being played. */
  spellsKnown: { spellIds: readonly string[] }
  /** The optional moments (virtue moments, secrets and lore finds) found. */
  momentsFound: { ids: readonly string[] }
  /** Act `act` (1 to 4) has just ended. */
  actFinished: { act: number }
  /** A save has just been loaded: what it knows and has finished. */
  saveLoaded: { spellIds: readonly string[]; finishedActs: number }
}

/** A kind of progress. */
export type ProgressKind = keyof ProgressFacts

/** One message of progress: its kind and what that kind carries. */
export type ShellProgress<K extends ProgressKind = ProgressKind> = {
  [P in K]: { readonly kind: P } & Readonly<ProgressFacts[P]>
}[K]

/** Whether `value` is a list of ids. */
function isIds(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === 'string')
}

/** How each kind's facts are read from a message, or null when they are not there. */
const READERS: {
  [K in ProgressKind]: (
    message: Record<string, unknown>,
  ) => ProgressFacts[K] | null
} = {
  spellsKnown: ({ spellIds }) => (isIds(spellIds) ? { spellIds } : null),
  momentsFound: ({ ids }) => (isIds(ids) ? { ids } : null),
  actFinished: ({ act }) => (typeof act === 'number' ? { act } : null),
  saveLoaded: ({ spellIds, finishedActs }) =>
    isIds(spellIds) && typeof finishedActs === 'number'
      ? { spellIds, finishedActs }
      : null,
}

/** Whether `kind` names a kind of progress. */
function isKind(kind: unknown): kind is ProgressKind {
  return typeof kind === 'string' && Object.hasOwn(READERS, kind)
}

/** The progress in a message from the page, or null when it is not one. */
export function readProgress(message: unknown): ShellProgress | null {
  if (typeof message !== 'object' || message === null) return null
  const fields = message as Record<string, unknown>
  const { kind } = fields
  if (!isKind(kind)) return null
  const facts = READERS[kind](fields)
  return facts === null ? null : ({ kind, ...facts } as ShellProgress)
}
