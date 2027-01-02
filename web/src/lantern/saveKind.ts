/**
 * The kinds of save (autosave, quick save, numbered slot, named save) and what
 * differs between them. A card's kind is read off its `slot` and `name` here
 * and nowhere else; how a kind is loaded and what it is called are its entry in
 * `SAVE_KINDS`, so a new kind does not type-check until all of it is said.
 */
import type { SaveSlot } from '@/types/bridge'

/** The `slot` of the quick save's card (1 and up are the numbered slots). */
export const QUICK_SLOT = 0
/** The `slot` of a card for a save made under a name. */
export const NAMED_SLOT = -1
/** The `slot` of the autosave's card. */
export const AUTOSAVE_SLOT = -2

/** Which kind of save a card is. */
export type SaveKind = 'autosave' | 'quick' | 'slot' | 'named'

/** What picks out one save: its slot and, for a named save, its name. */
export type SaveRef = Pick<SaveSlot, 'slot' | 'name' | 'demo' | 'finished'>

/** The loads a save can ask for; each answers with the engine's line. */
export interface SaveLoader {
  loadAutosave: () => string
  quickLoadGame: () => string
  loadFromSlot: (slot: number) => string
  loadNamedGame: (name: string) => string
}

/** What one kind of save is called and how it is loaded. */
export interface SaveKindFacts {
  /** What the card's badge shows. */
  badge: (save: SaveRef) => string
  /** True for the badge of the game's own saves, drawn unlike a slot's number. */
  plainBadge: boolean
  /** What the card is called after "Load" or "Save to". */
  name: (save: SaveRef) => string
  /** The word put before the act on its card and on Continue, or ''. */
  tag: string
  /** The headline of a card that kept no room (a named save uses its name). */
  headline: string
  /** True when the card is only listed if there is a save, so it always holds one. */
  alwaysHeld: boolean
  /** The note shown once it is loaded. */
  loadedNote: (save: SaveRef) => string
  /** Load it. */
  load: (from: SaveLoader, save: SaveRef) => string
}

/** Every kind of save. */
export const SAVE_KINDS: Record<SaveKind, SaveKindFacts> = {
  autosave: {
    badge: () => 'A',
    plainBadge: true,
    name: () => 'the autosave',
    tag: 'Autosave',
    headline: 'Autosave',
    alwaysHeld: true,
    loadedNote: () => 'Game loaded',
    load: (from) => from.loadAutosave(),
  },
  quick: {
    badge: () => 'Q',
    plainBadge: true,
    name: () => 'the quick save',
    tag: '',
    headline: 'Quick save',
    alwaysHeld: true,
    loadedNote: () => 'Game loaded',
    load: (from) => from.quickLoadGame(),
  },
  slot: {
    badge: (save) => String(save.slot),
    plainBadge: false,
    name: (save) => `slot ${save.slot}`,
    tag: '',
    // A slot with no room is an empty one, which shows no headline.
    headline: '',
    alwaysHeld: false,
    loadedNote: (save) => `Game loaded · Slot ${save.slot}`,
    load: (from, save) => from.loadFromSlot(save.slot),
  },
  named: {
    badge: () => '✎',
    plainBadge: false,
    name: (save) => save.name ?? '',
    tag: '',
    headline: '',
    alwaysHeld: true,
    loadedNote: (save) => `Game loaded · ${save.name ?? ''}`,
    load: (from, save) => from.loadNamedGame(save.name ?? ''),
  },
}

/** The kind of `save`. */
export function saveKind(save: SaveRef): SaveKind {
  if (save.name !== undefined) return 'named'
  if (save.slot === AUTOSAVE_SLOT) return 'autosave'
  return save.slot === QUICK_SLOT ? 'quick' : 'slot'
}

/** What is said about `save`'s kind. */
export function saveFacts(save: SaveRef): SaveKindFacts {
  return SAVE_KINDS[saveKind(save)]
}
