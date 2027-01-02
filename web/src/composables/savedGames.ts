/**
 * The stored saves, read from a given storage: the game's own (`appStorage`)
 * or the demo's, which the full game only reads. `useBridge` writes the game's
 * own and loads what these readers find; nothing here writes.
 */
import { isOutdatedSave } from '@/engine'
import {
  AUTOSAVE_SLOT,
  NAMED_SLOT,
  QUICK_SLOT,
  saveKind,
  type SaveRef,
} from '@/lantern/saveKind'
import { readSavedPicture } from '@/lantern/pictureState'
import type { AppStorage } from '@/storage/appStorage'
import {
  AUTOSAVE_KEY,
  NAMED_KEY,
  QUICK_KEY,
  QUICK_META_KEY,
  QUICK_STORY_KEY,
  SLOTS_KEY,
} from '@/storage/saveKeys'
import type { SaveSlot } from '@/types/bridge'

/** What a save is read from. */
export type SaveStore = Pick<AppStorage, 'getItem'>

/** The number of save slots. */
export const SLOT_COUNT = 8

/**
 * What every kind of save keeps, whichever way it is filed: the engine's save
 * data, when it was made, where the player was and the story so far. A new
 * fact kept with a save is a field here, a line in `buildStoredSave` and a
 * line in `cardOf`.
 */
export type StoredSave = {
  data: string
  /** When it was made; missing in a quick save whose details could not be kept. */
  timestamp?: string
  /** Where the player was; missing in saves made before the details were kept. */
  act?: string
  room?: string
  /** Missing in saves made before quest counts were kept. */
  quests?: SaveSlot['quests']
  /** The picture of the room as the player left it; missing in saves made before it was kept. */
  picture?: SaveSlot['picture']
  /** The story so far as the UI kept it; missing in saves made before it was kept. */
  story?: unknown
  /** True for a demo played to its end; `room` then says so. */
  finished?: true
}

/** A save made under a name: a stored save and the name it is filed under. */
export type StoredNamedSave = StoredSave & { name: string }

/** A save in a numbered slot: a stored save and the slot it is filed under. */
export type StoredSaveSlot = StoredSave & { slot: number }

/** The details stored beside the quick save's data (all optional). */
function readQuickMeta(storage: SaveStore): Partial<StoredSave> {
  try {
    const raw = storage.getItem(QUICK_META_KEY)
    const meta: unknown = raw ? JSON.parse(raw) : null
    return meta && typeof meta === 'object' ? (meta as Partial<StoredSave>) : {}
  } catch {
    return {}
  }
}

/** True for save data this engine wrote (JSON); saves of the Python engine are not. */
function isSaveData(data: unknown): data is string {
  return typeof data === 'string' && data.startsWith('{')
}

/**
 * The one reader of a stored save, whichever way it is filed: the entry as
 * stored when it is an object holding save data this engine wrote, else null.
 */
function readStoredSave<T extends StoredSave>(entry: unknown): T | null {
  if (typeof entry !== 'object' || entry === null) return null
  return isSaveData((entry as StoredSave).data) ? (entry as T) : null
}

/** The named saves `raw` holds; none when it holds nothing this engine can read. */
export function parseStoredNamedSaves(raw: string | null): StoredNamedSave[] {
  try {
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((entry: unknown) => readStoredSave<StoredNamedSave>(entry))
      .filter(
        (entry): entry is StoredNamedSave =>
          entry !== null && typeof entry.name === 'string',
      )
  } catch {
    return []
  }
}

/**
 * The named saves in `storage`, for showing and loading: a storage that
 * cannot be read shows none. A save must not write over them on that
 * account, so it reads with `parseStoredNamedSaves` and lets the failure stop it.
 */
function readStoredNamedSaves(storage: SaveStore): StoredNamedSave[] {
  try {
    return parseStoredNamedSaves(storage.getItem(NAMED_KEY))
  } catch {
    return []
  }
}

/**
 * The 8 slots `raw` holds, always exactly 8 entries (null = empty slot); all
 * empty when it holds nothing this engine can read.
 */
export function parseStoredSaveSlots(
  raw: string | null,
): (StoredSaveSlot | null)[] {
  try {
    if (!raw) return Array(SLOT_COUNT).fill(null)
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length !== SLOT_COUNT) {
      return Array(SLOT_COUNT).fill(null)
    }
    return parsed.map((entry: unknown) => readStoredSave<StoredSaveSlot>(entry))
  } catch {
    return Array(SLOT_COUNT).fill(null)
  }
}

/**
 * The 8 slots in `storage`, for showing and loading: a storage that cannot
 * be read shows them empty. A save must not write over them on that account,
 * so it reads with `parseStoredSaveSlots` and lets the failure stop it.
 */
function readStoredSaveSlots(storage: SaveStore): (StoredSaveSlot | null)[] {
  try {
    return parseStoredSaveSlots(storage.getItem(SLOTS_KEY))
  } catch {
    return Array(SLOT_COUNT).fill(null)
  }
}

/** The one card a stored save is shown as, filed under `slot` (and `name` when it has one). */
function cardOf(stored: StoredSave, slot: number, name?: string): SaveSlot {
  return {
    slot,
    ...(name === undefined ? {} : { name }),
    act: stored.act ?? null,
    room: stored.room ?? null,
    timestamp: stored.timestamp ?? null,
    quests: stored.quests ?? null,
    ...(stored.picture ? { picture: readSavedPicture(stored.picture) } : {}),
    outdated: isOutdatedSave(stored.data),
    ...(stored.finished ? { finished: true } : {}),
  }
}

/** The quick save's story, or null when it has none that can be read. */
function readQuickStory(storage: SaveStore): unknown {
  try {
    const raw = storage.getItem(QUICK_STORY_KEY)
    return raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return null
  }
}

/** The quick save as one stored save, from the keys it is kept under; null when there is none this engine can read. */
function readQuickSave(storage: SaveStore): StoredSave | null {
  let data: string | null
  try {
    data = storage.getItem(QUICK_KEY)
  } catch {
    return null
  }
  if (!isSaveData(data)) return null
  const meta = readQuickMeta(storage)
  return {
    ...meta,
    data,
    story: readQuickStory(storage),
  }
}

/** The autosave as stored, or null when there is none this engine can read. */
function readAutosave(storage: SaveStore): StoredSave | null {
  try {
    const raw = storage.getItem(AUTOSAVE_KEY)
    return raw ? readStoredSave<StoredSave>(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

/** The stored save `ref` stands for in `storage`, or null when there is none this engine can read. */
export function readSave(storage: SaveStore, ref: SaveRef): StoredSave | null {
  switch (saveKind(ref)) {
    case 'autosave':
      return readAutosave(storage)
    case 'quick':
      return readQuickSave(storage)
    case 'named':
      return (
        readStoredNamedSaves(storage).find((s) => s.name === ref.name) ?? null
      )
    case 'slot':
      return readStoredSaveSlots(storage)[ref.slot - 1] ?? null
  }
}

/** The autosave in `storage` as a card (`AUTOSAVE_SLOT`), or null when there is none this engine can read. */
export function autosaveCard(storage: SaveStore): SaveSlot | null {
  const stored = readAutosave(storage)
  return stored ? cardOf(stored, AUTOSAVE_SLOT) : null
}

/**
 * The quick save in `storage` as a card (`QUICK_SLOT`), or null when there is
 * none this engine can read. A save from an older version is a card marked
 * `outdated`.
 */
export function quickSaveCard(storage: SaveStore): SaveSlot | null {
  const stored = readQuickSave(storage)
  return stored ? cardOf(stored, QUICK_SLOT) : null
}

/** The 8 slots in `storage` as cards; a save from an older version is marked `outdated`. */
export function slotCards(storage: SaveStore): SaveSlot[] {
  const stored = readStoredSaveSlots(storage)
  return Array.from({ length: SLOT_COUNT }, (_, i) => {
    const entry = stored[i]
    return entry
      ? cardOf(entry, i + 1)
      : {
          slot: i + 1,
          act: null,
          room: null,
          timestamp: null,
          quests: null,
        }
  })
}

/**
 * The named saves in `storage` as cards (`NAMED_SLOT`), newest first; one from
 * an older version is marked `outdated`, and one made before the details were
 * kept has only its name and time.
 */
export function namedCards(storage: SaveStore): SaveSlot[] {
  return readStoredNamedSaves(storage)
    .map((entry, index) => ({
      entry,
      index,
      at: Date.parse(entry.timestamp ?? ''),
    }))
    .sort((a, b) => {
      const byTime =
        (Number.isNaN(b.at) ? -Infinity : b.at) -
        (Number.isNaN(a.at) ? -Infinity : a.at)
      return byTime === 0 || Number.isNaN(byTime) ? a.index - b.index : byTime
    })
    .map(({ entry }) => cardOf(entry, NAMED_SLOT, entry.name))
}

/** What the full game finds of the demo's saves. */
export interface DemoSaves {
  /** The saves there are, as cards marked `demo`: autosave, quick save, slots, named saves. */
  cards: SaveSlot[]
  /** True when some, or all, of what the demo kept cannot be read. */
  unreadable: boolean
}

/** Whether `entry` is a stored save whose data is whole. */
function isWhole(entry: unknown): boolean {
  const stored = readStoredSave<StoredSave>(entry)
  if (!stored) return false
  try {
    JSON.parse(stored.data)
    return true
  } catch {
    return false
  }
}

/** Whether each key the demo keeps saves under holds something damaged. */
const DAMAGED: readonly [string, (raw: string) => boolean][] = [
  [AUTOSAVE_KEY, (raw) => !isWhole(JSON.parse(raw))],
  [QUICK_KEY, (raw) => !isWhole({ data: raw })],
  [
    SLOTS_KEY,
    (raw) => {
      const parsed: unknown = JSON.parse(raw)
      return (
        !Array.isArray(parsed) ||
        parsed.length !== SLOT_COUNT ||
        parsed.some((entry) => entry !== null && !isWhole(entry))
      )
    },
  ],
  [
    NAMED_KEY,
    (raw) => {
      const parsed: unknown = JSON.parse(raw)
      return (
        !Array.isArray(parsed) ||
        parsed.some(
          (entry) =>
            !isWhole(entry) ||
            typeof (entry as StoredNamedSave).name !== 'string',
        )
      )
    },
  ],
]

/** Whether anything the demo kept in `storage` cannot be read. */
function damaged(storage: SaveStore): boolean {
  return DAMAGED.some(([key, isDamaged]) => {
    try {
      const raw = storage.getItem(key)
      return raw !== null && isDamaged(raw)
    } catch {
      return true
    }
  })
}

/**
 * `storage` with each key read from it once: on the desktop a read is a file,
 * asked of the main process. A failed read is asked again, and fails again.
 */
function readOnce(storage: SaveStore): SaveStore {
  const read: Record<string, string | null> = {}
  return {
    getItem: (key: string): string | null =>
      key in read ? read[key] : (read[key] = storage.getItem(key)),
  }
}

/**
 * The demo's saves in `kept`, only those that are there and can be read, and
 * whether any cannot.
 */
export function demoSavesOf(kept: SaveStore): DemoSaves {
  const storage = readOnce(kept)
  const cards = [
    autosaveCard(storage),
    quickSaveCard(storage),
    ...slotCards(storage).filter((card) => card.room !== null),
    ...namedCards(storage),
  ]
    .filter((card) => card !== null)
    .filter((card) => {
      const stored = readSave(storage, card)
      return stored !== null && isWhole(stored)
    })
    .map((card) => ({ ...card, demo: true as const }))
  return { cards, unreadable: damaged(storage) }
}
