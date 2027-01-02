/**
 * Vue composable wrapping the TypeScript game engine. Provides typed access
 * to the game and its controller, and keeps saves in the browser's storage.
 */
import { isDemo } from '@/demo'
import { saveWords } from '@/desktop/saveWords'
import { Game, GameController, isOutdatedSave, type Act } from '@/engine'
import type { SaveSlot } from '@/types/bridge'
import { AUTOSAVE_SLOT, NAMED_SLOT, QUICK_SLOT } from '@/lantern/saveKind'
import { areaThingsOf } from '@/lantern/areaThings'
import {
  emptyPicture,
  readSavedPicture,
  savedPictureOf,
  type PictureState,
} from '@/lantern/pictureState'
import { appliedPatchIds } from '@/lantern/roomPatchState'
import { appStorage } from '@/storage/appStorage'
import {
  AUTOSAVE_KEY,
  NAMED_KEY,
  QUICK_KEY,
  QUICK_META_KEY,
  QUICK_STORY_KEY,
  SLOTS_KEY,
} from '@/storage/saveKeys'

/**
 * What every kind of save keeps, whichever way it is filed: the engine's save
 * data, when it was made, where the player was and the story so far. A new
 * fact kept with a save is a field here, a line in `buildStoredSave` and a
 * line in `cardOf`.
 */
type StoredSave = {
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
type StoredNamedSave = StoredSave & { name: string }

/** A save in a numbered slot: a stored save and the slot it is filed under. */
type StoredSaveSlot = StoredSave & { slot: number }

const SLOT_COUNT = 8

/** What a demo played to its end is filed under, where a place's name would stand. */
const FINISHED_DEMO_PLACE = 'Act I complete'

/** The story's line for a save that could not be kept (storage full or blocked). */
function saveFailedLine(): string {
  return `[failure]${saveWords().commandFailed}[/failure]`
}
const NO_SAVE = '[failure]No save file found.[/failure]'
const SAVED = 'Game saved.'

/** The details stored beside the quick save's data (all optional). */
function readQuickMeta(): Partial<StoredSave> {
  try {
    const raw = appStorage.getItem(QUICK_META_KEY)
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
function parseStoredNamedSaves(raw: string | null): StoredNamedSave[] {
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
 * The named saves in `appStorage`, for showing and loading: a storage that
 * cannot be read shows none. A save must not write over them on that
 * account, so it reads with `parseStoredNamedSaves` and lets the failure stop it.
 */
function readStoredNamedSaves(): StoredNamedSave[] {
  try {
    return parseStoredNamedSaves(appStorage.getItem(NAMED_KEY))
  } catch {
    return []
  }
}

/**
 * The 8 slots `raw` holds, always exactly 8 entries (null = empty slot); all
 * empty when it holds nothing this engine can read.
 */
function parseStoredSaveSlots(raw: string | null): (StoredSaveSlot | null)[] {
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
 * The 8 slots in `appStorage`, for showing and loading: a storage that cannot
 * be read shows them empty. A save must not write over them on that account,
 * so it reads with `parseStoredSaveSlots` and lets the failure stop it.
 */
function readStoredSaveSlots(): (StoredSaveSlot | null)[] {
  try {
    return parseStoredSaveSlots(appStorage.getItem(SLOTS_KEY))
  } catch {
    return Array(SLOT_COUNT).fill(null)
  }
}

/** The one writer of a stored save's content: the data, its details and, when there is one, the story. */
function buildStoredSave(
  data: string,
  details: Omit<StoredSave, 'data' | 'story'>,
  story: unknown,
): StoredSave {
  return { data, ...details, ...(story === null ? {} : { story }) }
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

/** An act the bridge can play. */
export type ActClass = new () => Act

/**
 * The acts, loaded on demand so each is its own chunk of the build. The demo
 * has Act I only: `__DEMO__` is tested here, and not `isDemo()`, so that the
 * build drops the other acts altogether.
 */
async function loadActs(): Promise<ActClass[]> {
  if (__DEMO__) {
    const { Act1 } = await import('@/act1/Act1')
    return [Act1]
  }
  const [{ Act1 }, { Act2 }, { Act3 }, { Act4 }] = await Promise.all([
    import('@/act1/Act1'),
    import('@/act2/Act2'),
    import('@/act3/Act3'),
    import('@/act4/Act4'),
  ])
  return [Act1, Act2, Act3, Act4]
}

/**
 * The game the UI plays. `controller` is the engine's read model of the
 * running game (it changes when `newGame` starts a fresh one); the rest is
 * what only the browser can do: loading the acts and keeping saves in storage.
 *
 * @param loader Loads the acts to play; the real acts unless a test injects its own.
 */
export function useBridge(loader: () => Promise<ActClass[]> = loadActs) {
  let acts: ActClass[] = []
  let game: Game | null = null
  let controller: GameController | null = null
  /** The story kept with the save loaded last, until `takeLoadedStory` takes it. */
  let loadedStory: unknown = null

  function requireGame(): { game: Game; controller: GameController } {
    if (!game || !controller) throw new Error('Game not started')
    return { game, controller }
  }

  async function init(
    onProgress: (status: string) => void = () => {},
  ): Promise<void> {
    onProgress('Loading the acts...')
    acts = await loader()
    onProgress('Starting game...')
    newGame()
    onProgress('Ready!')
  }

  function isReady(): boolean {
    return game !== null
  }

  /** Throw the running game away and start a fresh one from Act I. */
  function newGame(): void {
    if (acts.length === 0) throw new Error('Game not started')
    game = new Game(
      acts.map((ActClass) => new ActClass()),
      { storyContinues: isDemo() },
    )
    controller = new GameController(game)
  }

  /** The act's quests done/total for a save card, or null if unreadable. */
  function readQuests(): SaveSlot['quests'] {
    try {
      const { completed, total } = requireGame().controller.getQuestProgress()
      return { completed, total }
    } catch {
      return null
    }
  }

  /** The details stored next to a save: where the player was and when. */
  function saveDetails(): Omit<StoredSave, 'data' | 'story'> {
    const { controller, game } = requireGame()
    const { actName } = game.currentMusicPlace()
    const picture = pictureState()
    const finished = isDemo() && controller.finishedActs() > 0
    return {
      act: controller.getActName(),
      room: finished ? FINISHED_DEMO_PLACE : controller.getRoomName(),
      ...(finished ? { finished: true as const } : {}),
      timestamp: new Date().toISOString(),
      quests: readQuests(),
      ...(picture.roomKey ? { picture: savedPictureOf(actName, picture) } : {}),
    }
  }

  /**
   * Load save data into the game, keeping `story` (the story stored with it)
   * for `takeLoadedStory` when it loads; a failed load keeps none.
   */
  function loadWithStory(data: string, story: unknown): string {
    loadedStory = null
    const result = requireGame().game.loadSaveData(data)
    if (!result.includes('[failure]')) loadedStory = story ?? null
    return result
  }

  /** The story kept with the save loaded last (null when it has none), once. */
  function takeLoadedStory(): unknown {
    const story = loadedStory
    loadedStory = null
    return story
  }

  /**
   * The room the player is in, the ids of the patches of its picture that
   * apply to the story now and the things and ways out in it that its
   * picture's areas can mark; empty while no room is known. Read from the game
   * each time, so a loaded game answers as the played one did.
   */
  function pictureState(): PictureState {
    const { game } = requireGame()
    const { roomKey, pictureVariant } = game.currentMusicPlace()
    if (!roomKey) return emptyPicture()
    return {
      roomKey,
      variant: pictureVariant,
      things: areaThingsOf(
        game.acts[game.currentAct],
        roomKey,
        game.state,
        pictureVariant,
      ),
      patchIds: appliedPatchIds(
        game.acts[game.currentAct],
        roomKey,
        game.state,
        pictureVariant,
      ),
      patchAreas: Object.fromEntries(
        game.acts[game.currentAct]
          .roomPatches(roomKey, pictureVariant)
          .flatMap((patch) =>
            patch.area === undefined ? [] : [[patch.id, patch.area]],
          ),
      ),
    }
  }

  /** The running game as save data (JSON), as a feedback report carries it. */
  function saveData(): string {
    return requireGame().game.toSaveData()
  }

  /** The quick save, with `story` (the UI's story so far) stored beside it. */
  function quickSaveGame(story: unknown = null): string {
    const { game } = requireGame()
    try {
      const stored = buildStoredSave(game.toSaveData(), saveDetails(), story)
      appStorage.setItem(QUICK_KEY, stored.data)
      try {
        appStorage.setItem(
          QUICK_META_KEY,
          JSON.stringify({ ...stored, data: undefined, story: undefined }),
        )
      } catch {
        // No details rather than the previous save's.
        appStorage.removeItem(QUICK_META_KEY)
      }
      try {
        if (stored.story === undefined) appStorage.removeItem(QUICK_STORY_KEY)
        else appStorage.setItem(QUICK_STORY_KEY, JSON.stringify(stored.story))
      } catch {
        // No story rather than the previous save's.
        appStorage.removeItem(QUICK_STORY_KEY)
      }
    } catch {
      return saveFailedLine()
    }
    return SAVED
  }

  /** The quick save's story, or null when it has none that can be read. */
  function readQuickStory(): unknown {
    try {
      const raw = appStorage.getItem(QUICK_STORY_KEY)
      return raw ? (JSON.parse(raw) as unknown) : null
    } catch {
      return null
    }
  }

  /** The quick save as one stored save, from the keys it is kept under; null when there is none this engine can read. */
  function readQuickSave(): StoredSave | null {
    let data: string | null
    try {
      data = appStorage.getItem(QUICK_KEY)
    } catch {
      return null
    }
    if (!isSaveData(data)) return null
    const meta = readQuickMeta()
    return {
      ...meta,
      data,
      story: readQuickStory(),
    }
  }

  function quickLoadGame(): string {
    const stored = readQuickSave()
    return stored ? loadWithStory(stored.data, stored.story) : NO_SAVE
  }

  /**
   * The quick save as a card (`QUICK_SLOT`), or null when there is none this engine
   * can read. A save from an older version is a card marked `outdated`.
   */
  function getQuickSave(): SaveSlot | null {
    const stored = readQuickSave()
    return stored ? cardOf(stored, QUICK_SLOT) : null
  }

  /**
   * Write the game into the one autosave, over the last one, with `story` beside
   * it when there is room. A failed write leaves the last one as it was.
   */
  function autosaveGame(story: unknown = null): string {
    const { game } = requireGame()
    return withStoryIfRoom(story, (told) => {
      appStorage.setItem(
        AUTOSAVE_KEY,
        JSON.stringify(buildStoredSave(game.toSaveData(), saveDetails(), told)),
      )
    })
  }

  /** The autosave as stored, or null when there is none this engine can read. */
  function readAutosave(): StoredSave | null {
    try {
      const raw = appStorage.getItem(AUTOSAVE_KEY)
      return raw ? readStoredSave<StoredSave>(JSON.parse(raw)) : null
    } catch {
      return null
    }
  }

  /** The autosave as a card (`AUTOSAVE_SLOT`), or null when there is none this engine can read. */
  function getAutosave(): SaveSlot | null {
    const stored = readAutosave()
    return stored ? cardOf(stored, AUTOSAVE_SLOT) : null
  }

  /** Load the autosave; the no-save line when there is none. */
  function loadAutosave(): string {
    const stored = readAutosave()
    return stored ? loadWithStory(stored.data, stored.story) : NO_SAVE
  }

  /** The 8 slots as cards; a save from an older version is marked `outdated`. */
  function getSaveSlots(): SaveSlot[] {
    const stored = readStoredSaveSlots()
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
   * The named saves as cards (`NAMED_SLOT`), newest first; one from an older
   * version is marked `outdated`, and one made before the details were kept
   * has only its name and time.
   */
  function getNamedSaves(): SaveSlot[] {
    return readStoredNamedSaves()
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

  /**
   * Run `write` with the story, and when the storage cannot hold it, again
   * without: the game is kept even when its story is not. SAVED, or
   * the failure line when even the game cannot be stored.
   */
  function withStoryIfRoom(
    story: unknown,
    write: (story: unknown) => void,
  ): string {
    try {
      write(story)
    } catch {
      if (story === null) return saveFailedLine()
      try {
        write(null)
      } catch {
        return saveFailedLine()
      }
    }
    return SAVED
  }

  /** Save to slot `slot` (1–8), with `story` (the UI's story so far) beside it when there is room. */
  function saveToSlot(slot: number, story: unknown = null): string {
    if (slot < 1 || slot > SLOT_COUNT)
      return '[failure]Invalid save slot.[/failure]'
    const { game } = requireGame()
    return withStoryIfRoom(story, (told) => {
      // A failed read stops the save: the other slots are never written over.
      const stored = parseStoredSaveSlots(appStorage.getItem(SLOTS_KEY))
      stored[slot - 1] = {
        slot,
        ...buildStoredSave(game.toSaveData(), saveDetails(), told),
      }
      appStorage.setItem(SLOTS_KEY, JSON.stringify(stored))
    })
  }

  function loadFromSlot(slot: number): string {
    if (slot < 1 || slot > SLOT_COUNT) return NO_SAVE
    const entry = readStoredSaveSlots()[slot - 1]
    if (!entry) return NO_SAVE
    return loadWithStory(entry.data, entry.story)
  }

  /** Save under `name`, with `story` (the UI's story so far) beside it when there is room. */
  function saveNamedGame(name: string, story: unknown = null): string {
    const { game } = requireGame()
    return withStoryIfRoom(story, (told) => {
      // A failed read stops the save: the other named saves are never written over.
      const saves = parseStoredNamedSaves(appStorage.getItem(NAMED_KEY))
      const entry: StoredNamedSave = {
        name,
        ...buildStoredSave(game.toSaveData(), saveDetails(), told),
      }
      const existing = saves.findIndex((s) => s.name === name)
      if (existing >= 0) saves[existing] = entry
      else saves.push(entry)
      appStorage.setItem(NAMED_KEY, JSON.stringify(saves))
    })
  }

  function loadNamedGame(name: string): string {
    const entry = readStoredNamedSaves().find((s) => s.name === name)
    if (!entry) return NO_SAVE
    return loadWithStory(entry.data, entry.story)
  }

  return {
    init,
    isReady,
    newGame,
    /** The read model of the running game; throws before `init`. */
    get controller(): GameController {
      return requireGame().controller
    },
    pictureState,
    saveData,
    quickSaveGame,
    quickLoadGame,
    autosaveGame,
    loadAutosave,
    getAutosave,
    saveNamedGame,
    loadNamedGame,
    getSaveSlots,
    getNamedSaves,
    getQuickSave,
    saveToSlot,
    loadFromSlot,
    takeLoadedStory,
  }
}
