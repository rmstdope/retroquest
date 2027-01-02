/**
 * Vue composable wrapping the TypeScript game engine. Provides typed access
 * to the game and its controller, and keeps saves in the browser's storage.
 */
import { isDemo } from '@/demo'
import { desktopShell } from '@/desktop/shell'
import { saveWords } from '@/desktop/saveWords'
import { Game, GameController, type Act } from '@/engine'
import type { SaveSlot } from '@/types/bridge'
import {
  AUTOSAVE_SLOT,
  NAMED_SLOT,
  QUICK_SLOT,
  type SaveRef,
} from '@/lantern/saveKind'
import { areaThingsOf } from '@/lantern/areaThings'
import {
  emptyPicture,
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
import {
  autosaveCard,
  demoSavesOf,
  namedCards,
  parseStoredNamedSaves,
  parseStoredSaveSlots,
  quickSaveCard,
  readSave,
  slotCards,
  SLOT_COUNT,
  type DemoSaves,
  type SaveStore,
  type StoredNamedSave,
  type StoredSave,
} from './savedGames'

/** What a demo played to its end is filed under, where a place's name would stand. */
const FINISHED_DEMO_PLACE = 'Act I complete'

/** The story's line for a save that could not be kept (storage full or blocked). */
function saveFailedLine(): string {
  return `[failure]${saveWords().commandFailed}[/failure]`
}
const NO_SAVE = '[failure]No save file found.[/failure]'
const SAVED = 'Game saved.'

/** The one writer of a stored save's content: the data, its details and, when there is one, the story. */
function buildStoredSave(
  data: string,
  details: Omit<StoredSave, 'data' | 'story'>,
  story: unknown,
): StoredSave {
  return { data, ...details, ...(story === null ? {} : { story }) }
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

  /** Load the save `ref` stands for in `storage`; the no-save line when there is none. */
  function loadStored(storage: SaveStore, ref: SaveRef): string {
    const stored = readSave(storage, ref)
    return stored ? loadWithStory(stored.data, stored.story) : NO_SAVE
  }

  function quickLoadGame(): string {
    return loadStored(appStorage, { slot: QUICK_SLOT })
  }

  /** The quick save as a card, or null when there is none this engine can read. */
  function getQuickSave(): SaveSlot | null {
    return quickSaveCard(appStorage)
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

  /** The autosave as a card, or null when there is none this engine can read. */
  function getAutosave(): SaveSlot | null {
    return autosaveCard(appStorage)
  }

  /** Load the autosave; the no-save line when there is none. */
  function loadAutosave(): string {
    return loadStored(appStorage, { slot: AUTOSAVE_SLOT })
  }

  /** The 8 slots as cards. */
  function getSaveSlots(): SaveSlot[] {
    return slotCards(appStorage)
  }

  /** The named saves as cards, newest first. */
  function getNamedSaves(): SaveSlot[] {
    return namedCards(appStorage)
  }

  /**
   * The demo's storage as the full game reads it, or undefined in the demo
   * itself and in a browser.
   */
  function demoStorage(): SaveStore | undefined {
    return isDemo() ? undefined : desktopShell()?.demoProgress
  }

  /** The demo's saves on this computer, read afresh; none when there is no demo. */
  function getDemoSaves(): DemoSaves {
    const storage = demoStorage()
    return storage ? demoSavesOf(storage) : { cards: [], unreadable: false }
  }

  /** Load the demo's save `ref` stands for; it stays as it is. */
  function loadDemoSave(ref: SaveRef): string {
    const storage = demoStorage()
    return storage ? loadStored(storage, ref) : NO_SAVE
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
    return loadStored(appStorage, { slot })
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
    return loadStored(appStorage, { slot: NAMED_SLOT, name })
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
    getDemoSaves,
    loadDemoSave,
    takeLoadedStory,
  }
}
