import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { isDemo } from '@/demo'
import { desktopShell } from '@/desktop/shell'
import { saveWords } from '@/desktop/saveWords'
import type {
  NamedItem,
  RoomExits,
  CompletionTree,
  MapPlace,
  SaveSlot,
  QuestProgress,
  QuestSummary,
  RoomWare,
  SayWord,
} from '@/types/bridge'
import { closedWayThings } from '@/lantern/areaNames'
import type { AreaThing } from '@/lantern/areaThings'
import { declaredAreas } from '@/lantern/roomAreas'
import type { useBridge } from '@/composables/useBridge'
import {
  formOf,
  debugScriptName,
  typedAs,
  LOADED_ROOM,
  normalizeSaveName,
  type RoomDescription,
  type SoundFiring,
} from '@/engine'
import { withHeldAreas } from '@/lantern/heldPicture'
import { emptyPicture, type PictureState } from '@/lantern/pictureState'
import {
  inventoryChanges,
  renamedItems,
  type Change,
  type Chip,
} from '@/lantern/inventoryChanges'
import { routeTo } from '@/lantern/mapRoute'
import { toQuestNews, type QuestNews } from '@/lantern/questNews'
import {
  toSpellNews,
  withoutLearnedLines,
  type SpellNews,
} from '@/lantern/spellNews'
import { parseActIntro, type ActIntro } from '@/lantern/parseActIntro'
import { failureReason } from '@/lantern/failure'
import { actFolder } from '@/lantern/narrationManifest'
import { roomTrackId } from '@/lantern/musicLists'
import {
  NAMED_SLOT,
  QUICK_SLOT,
  saveFacts,
  type SaveRef,
} from '@/lantern/saveKind'
import {
  eliorPortraitUrl,
  portraitUrl,
  pictureExists,
  madePatches,
  roomPatchUrl,
  roomPictureUrl,
} from '@/lantern/roomPicture'
import {
  appliedMotion,
  madeAreaBoxes,
  madeEffects,
  madeZoom,
  type AreaBox,
  type ImageZoom,
  type MotionSpec,
} from '@/lantern/roomMotion'
import { TITLE_IMAGE_ID } from '@/lantern/imageLists'
import { usePassageStore } from './usePassageStore'
import { useSettingsStore } from './useSettingsStore'
import { ELIOR } from '@/lantern/stageSpeech'
import type { Chapter, DemoEnd } from '@/lantern/chapter'

/**
 * The bridge injected via setBridge(): the type `useBridge()` returns, so a new
 * `GameController` member reaches the store without being declared again.
 */
export type GameBridge = ReturnType<typeof useBridge>

/** Minimal interface required for quest sound-effect playback. */
export interface QuestAudioPlayer {
  playNewQuest(): void
  playQuestComplete(): void
  playNewSpell(): void
}

/** Most recent turns kept for the story view; older ones are dropped. */
export const MAX_TURNS = 200

/** Key in the completion tree marking that the command can be sent here. */
const SENDABLE_MARKER = '@'

/** What the Type mode word list shows for the text in the command box. */
export interface CompletionState {
  kind: 'matches' | 'none' | 'complete'
  candidates: string[]
  sendable: boolean
  /** The last word as typed ('' after a space); for `none` the last non-empty word. */
  word: string
}

/** A point the walk of the completion tree reached, and the typed word it stood at. */
interface TreePoint {
  start: number
  node: CompletionTree
}

/** What a typed `map` or `inventory` asks the screen to show. */
export type LookKind = 'map' | 'bag'

/** One entry in the story: what the player did and what the game answered. */
export interface Turn {
  /** Increasing id, unique for the session (stable key for rendering). */
  id: number
  /** The typed or built command; null for system output (arrival, load…). */
  command: string | null
  /** The engine's answer as raw markup (rendered by the story view). */
  text: string
  /** Room the player is in after this turn. */
  room: string
  /**
   * How the engine described the room this turn: null when the room block is
   * not shown, otherwise whether the player moved and whether it is a first
   * visit. The story, the narration and the arrival block all read this.
   */
  description: RoomDescription | null
  /** Items and spells this command added (none for system output). */
  gained: Chip[]
  /** Items and spells this command removed (none for system output). */
  lost: Chip[]
  /** Carried things that turned into another state of themselves (the bucket filling): told as one change, not in `gained` and `lost`; absent (not empty) when none, as in turns saved before changes existed. */
  changed?: Change[]
  /** The room as found on arrival or on a look, kept for the story (null otherwise). */
  arrival: Arrival | null
  /** Quests that started, moved on or were completed with this turn. */
  quests?: QuestNews[]
  /** Spells this turn taught, in the order learned: told in the middle of the picture before any quest news. */
  spells?: SpellNews[]
  /**
   * The answer as the engine wrote it, kept only when `text` had the learned
   * spells' lines taken off because they are told in the middle
   * (`tellSpellsInMiddle`); the journal shows this one.
   */
  fullText?: string
  /** Set on a player's command and on the arrival that opens an act: its answer is narrated (never on a load). */
  narrate?: true
  /** The room character a player's command was for (talk to, say … to, give … to), when it was for one. */
  addressed?: string
  /**
   * Set on a player's command that changed which picture its own room shows
   * (the shed's door opening): the picture follows where the answer says it
   * changes (`sceneBlock`), not at the press.
   */
  pictureChanged?: true
  /**
   * Set on a turn a load brought back from the save's story: the stage shows
   * it as it stood, telling no news again and flying nothing.
   */
  restored?: true
}

/**
 * Whether a save's story (unknown JSON) reads as turns: an array of entries
 * with the fields every turn has. Anything else is treated as no story.
 */
function isStory(value: unknown): value is Turn[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry: unknown) =>
        typeof entry === 'object' &&
        entry !== null &&
        'text' in entry &&
        typeof entry.text === 'string' &&
        'room' in entry &&
        typeof entry.room === 'string' &&
        'gained' in entry &&
        Array.isArray(entry.gained) &&
        'lost' in entry &&
        Array.isArray(entry.lost) &&
        'command' in entry &&
        (entry.command === null || typeof entry.command === 'string') &&
        'description' in entry &&
        typeof entry.description === 'object' &&
        'arrival' in entry &&
        typeof entry.arrival === 'object',
    )
  )
}

/** What the player found on entering a room (engine markup / names). */
export interface Arrival {
  room: string
  description: string
  characters: string[]
  items: string[]
  /** Direction → destination room name. */
  exits: RoomExits
}

/** Journal tabs that show a dot when something new arrived. */
export type JournalTab = 'bag' | 'spells' | 'quests'

/**
 * The side panels that wait for a narrated turn, in groups that switch
 * together: `place` (room card, Here, map, header room and act), `quests`
 * (the quest count, progress and dot), `stock` (Bag and Spells with their dots)
 * and `picture` (the patches laid over the room's picture).
 */
export type PanelGroup = 'place' | 'quests' | 'stock' | 'picture'

/** Every panel group. */
export const PANEL_GROUPS: readonly PanelGroup[] = [
  'place',
  'quests',
  'stock',
  'picture',
]

/** What the engine says the panels of each group show right now. */
interface PanelSnapshot {
  place: {
    roomName: string
    roomDescription: string
    characters: string[]
    items: string[]
    exits: RoomExits
    /** The act's map: visited places and those seen from them. */
    mapPlaces: MapPlace[]
    roomWares: RoomWare[]
    /** What Say… offers: Yes, No and the words met in the act. */
    sayWords: SayWord[]
    actNumber: number | null
    /** What the command box offers: words of this place. */
    completions: CompletionTree
  }
  quests: {
    activeQuests: QuestSummary[]
    completedQuests: QuestSummary[]
    progress: QuestProgress
  }
  stock: {
    bag: NamedItem[]
    spells: NamedItem[]
  }
  /** The room the picture is of, and the ids of its patches that apply. */
  picture: PictureState
}

/** The parts of a place that a command can be built from. */
type CommandPlace = Pick<
  PanelSnapshot['place'],
  'roomName' | 'characters' | 'items' | 'exits' | 'roomWares' | 'completions'
>

export const useGameStore = defineStore('game', () => {
  // --- Bridge reference ---
  let bridge: GameBridge | null = null

  // --- The passage into a started or loaded game ---
  const passage = usePassageStore()
  const passageSettings = useSettingsStore()

  /** Whether a passage goes straight through, with no fade: Reduce motion on, or the device asks for less. */
  function passageInstant(): boolean {
    if (passageSettings.reduceMotion === 'on') return true
    if (passageSettings.reduceMotion === 'off') return false
    return (
      typeof globalThis.matchMedia !== 'function' ||
      globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }

  /** The screen is fading into a started or loaded game: its music goes through the dark too. */
  const passageThrough = computed(
    () => passage.phase !== 'idle' && !passageInstant(),
  )

  /**
   * Go into a started or loaded game through the dark: the screen fades out,
   * `apply` swaps the game in, and `up` runs once the new screen is fully up.
   */
  function passInto(apply: () => void, up: () => void): void {
    passage.begin(apply, up, true, passageInstant())
  }

  // --- Audio player reference ---
  let audioPlayer: QuestAudioPlayer | null = null

  // --- Loading ---
  const loading = ref(true)
  const loadingStatus = ref('Initializing...')
  /** The engine could not start (loadingStatus says why). */
  const loadFailed = ref(false)

  // --- Room data ---
  const roomName = ref('')
  const roomDescription = ref('')
  const characters = ref<string[]>([])
  const items = ref<string[]>([])
  /** Short item names the story uses ("journal") → full names (room and bag). */
  const shortNames = ref<Record<string, string>>({})
  const exits = ref<RoomExits>({})
  /** The act's map (visited places, and those seen from them), as the place panels show it. */
  const mapPlaces = ref<MapPlace[]>([])
  /** What merchants in the room sell (for the Buy action). */
  const roomWares = ref<RoomWare[]>([])
  /** What Say… offers; only Yes and No until a word is met. */
  const sayWords = ref<SayWord[]>([])

  // --- Journal ---
  /** Bag and spell names as the bridge lists them (markup, not HTML), for commands. */
  const bagEntries = ref<string[]>([])
  const spellEntries = ref<string[]>([])
  /** Journal data as the bridge delivers it (markup, not HTML). */
  const rawInventory = ref<NamedItem[]>([])
  const rawSpells = ref<NamedItem[]>([])
  const activeQuests = ref<QuestSummary[]>([])
  const completedQuests = ref<QuestSummary[]>([])
  /** Quests done / total in the current act (null until the game starts). */
  const questProgress = ref<QuestProgress | null>(null)

  // --- Story ---
  const turns = ref<Turn[]>([])
  let nextTurnId = 1
  let lastTurnRoom = ''
  // Bag and spells as the bridge listed them after the previous turn
  let lastBag: string[] = []
  // Each carried item's identity and name, to tell a rename from a loss and a gain
  let lastIdentities: { id: number; name: string }[] = []
  let lastSpells: string[] = []
  const bagHasNew = ref(false)
  const spellsHaveNew = ref(false)
  const questsHaveNew = ref(false)

  // --- Panels held while a turn is narrated ---
  /** Whether a narrated command holds the panels (the layout turns it on). */
  let panelHoldEnabled = false
  /** The turn whose panels are held, or null. */
  const heldTurn = ref<number | null>(null)
  const held = ref<Record<PanelGroup, boolean>>({
    place: false,
    quests: false,
    stock: false,
    picture: false,
  })
  /** Counts each group's switches that should light up (a new value lights again). */
  const panelFlash = ref<Record<PanelGroup, number>>({
    place: 0,
    quests: 0,
    stock: 0,
    picture: 0,
  })
  /** The room the picture shows and the patches that apply there, as the held `picture` group lets them be seen. */
  const shownPicture = ref<PictureState>(emptyPicture())
  /** The same as the engine says now, which `shownPicture` takes on release. */
  const latestPicture = ref<PictureState>(emptyPicture())
  /**
   * The areas of the room picture whose things the player has gained this turn
   * and whose names have not come up yet: they stay painted, with their own
   * patches, until `releaseGain`. Only a narrated command holds any.
   */
  const heldGains = ref<string[]>([])
  /** Lets a command wait for the gains still to fly (`setGainFlusher`). */
  let gainFlusher: ((then: () => void) => boolean) | null = null
  /** The picture shown before the turn that holds `heldGains`. */
  let heldBase: PictureState | null = null
  /** What the engine showed at the last refresh; held groups apply it on release. */
  let latest: PanelSnapshot | null = null
  /** Tells whether a gain for this tab will fly (`setDotGate`): its dot waits for the landing. */
  let dotGate: ((tab: JournalTab) => boolean) | null = null
  /** Dots whose gain is still flying: they light when it lands (`showLandedDots`). */
  let landingDots: Record<JournalTab, boolean> = {
    bag: false,
    spells: false,
    quests: false,
  }
  /** Dots earned while their group is held. */
  let pendingDots: Record<JournalTab, boolean> = {
    bag: false,
    spells: false,
    quests: false,
  }
  /**
   * True while a narrated turn holds some panel a player can press in. The
   * room picture's patches wait too, but they are not a panel: a press never
   * has to bring them up first.
   */
  const panelsHeld = computed(() =>
    PANEL_GROUPS.some((g) => g !== 'picture' && held.value[g]),
  )
  /** The place as the engine last said it is, whatever the panels show. */
  const latestPlace = shallowRef<PanelSnapshot['place'] | null>(null)
  /**
   * The place commands are built from. It is what the panels show, except
   * while a turn that moved the player is read: then the room on the panels is
   * the one just left, and nothing there can be addressed any more, so this is
   * the room the player is in.
   */
  const commandPlace = computed<CommandPlace>(() => {
    const engine = latestPlace.value
    if (held.value.place && engine && engine.roomName !== roomName.value)
      return engine
    return {
      roomName: roomName.value,
      characters: characters.value,
      items: items.value,
      exits: exits.value,
      roomWares: roomWares.value,
      completions: completionTree.value,
    }
  })
  /** A quest the story asked the journal to open ("Open in journal"). */
  const questToOpen = ref<string | null>(null)
  /** The quest whose details dialog is open, by name. */
  const shownQuest = ref<string | null>(null)

  // --- Input ---
  const acceptInput = ref(false)

  // --- Completion tree (refreshed after every command / panel refresh) ---
  const completionTree = ref<CompletionTree>({})

  // --- Modal ---
  const showModal = ref(false)
  /** The chapter page that is open (act intro / complete), else null. */
  const modalChapter = ref<Chapter | null>(null)
  /** The running act's heading, kept for its act-complete page. */
  let currentAct: ActIntro | null = null
  /** The answer to the player's latest command (the end screen's text). */
  let lastAnswer = ''
  /** What the game refused in the last turn, or null: the press ring shows it (rq-doxb). */
  const lastTurnFailure = ref<string | null>(null)

  // --- The end of the game (after the last act) ---
  /** The save dialog over the last act's chapter page is open. */
  const finishAsked = ref(false)
  /** The end screen: the final answer and whether the game was saved. */
  const ending = ref<{ text: string; saved: boolean } | null>(null)
  /** The demo's last page, after Act I: nothing is played any more. */
  const demoEnd = ref<DemoEnd | null>(null)
  /** Play is over: the end screen or the demo's last page shows. */
  const over = computed(() => !!ending.value || !!demoEnd.value)

  /** The running act's heading label ("Act I"), empty before an act has started. */
  const actLabel = ref('')
  /** The folder of the running act's recordings (`act1`...), or null before an act has started. */
  const narrationFolder = computed(() => actFolder(actLabel.value))

  /** A loaded save may be in another act: keep its heading instead. */
  function rememberLoadedAct(b: GameBridge): void {
    currentAct = parseActIntro(b.controller.getActIntro())
    actLabel.value = currentAct.act
  }

  /** Queue an act intro pop-up, with its chapter page. */
  function queueActIntro(raw: string): void {
    currentAct = parseActIntro(raw)
    actLabel.value = currentAct.act
    modalQueue.value.push({ kind: 'intro', ...currentAct })
  }
  /**
   * Chapter pages (act intros and completions) wait here. Quest news is never
   * a page: it goes in the story, on the turn that caused it.
   */
  const modalQueue = ref<Chapter[]>([])
  /**
   * The latest passing notice (a toast: a save, a load, the tutorial turned
   * off); a new id shows it again. `ms` is how long it stays, if not as usual.
   */
  const notice = ref<{ id: number; text: string; ms?: number } | null>(null)
  let nextNoticeId = 1
  /** The latest typed `map` or `inventory` for the layout to answer; a new id asks again. */
  const lookRequest = ref<{ id: number; kind: LookKind } | null>(null)
  let nextLookId = 1

  /** Show `text` as a passing notice, for `ms` if given. */
  function announce(text: string, ms?: number): void {
    notice.value = { id: nextNoticeId++, text, ms }
  }

  /** A successful save or load is a notice, not a story line; true if shown so. */
  function showNotice(result: string, text: string): boolean {
    if (result.includes('[failure]')) return false
    announce(text)
    return true
  }
  /**
   * The act intro that waits to be dismissed, which then opens the act's first
   * room: a new game's, or the next act's (only that one is autosaved).
   */
  let pendingLookOnDismiss: 'newGame' | 'nextAct' | null = null

  /** The latest autosave, for the corner mark: whether it was written; a new id shows the mark again. */
  const autosaved = ref<{ id: number; ok: boolean } | null>(null)
  let nextAutosaveId = 1

  /** The player has walked into a room: write the autosave. It adds nothing to the story. */
  function autosave(): void {
    const result = writeSave((b, story) => b.autosaveGame(story))
    autosaved.value = { id: nextAutosaveId++, ok: saved(result) }
  }

  // --- Music (exposed for useMusic composable) ---
  const musicFile = ref('')
  const musicInfo = ref('')
  /** The act and room the music plays in (see `getMusicPlace`), '' while nothing plays. */
  const musicActName = ref('')
  const musicRoomKey = ref('')
  /** The sound state of the music's room (see `getMusicPlace`), held and released with it. */
  const musicSoundState = ref('')
  /** Which of the music room's pictures shows (`Room.pictureVariant`), '' for its one picture. */
  const musicPicture = ref('')
  /** The picture variant the engine shows now, which `musicPicture` takes on release. */
  let latestVariant = ''
  /**
   * Whether a command that changes its own room's picture keeps the old
   * picture until the answer reaches the change (`releasePicture`).
   */
  let pictureHeld = false
  /** Which pictures are known to exist, by URL; one not asked about yet is absent (`pictureExists`). */
  const paintedPictures = ref<Record<string, boolean>>({})
  /**
   * Whether a narrated command keeps the room's music at the room it started
   * in, until the narration reaches the new scene (`releaseMusic`).
   */
  let musicHeld = false
  /** Whether the picture and music follow the room at once (see `setScenePicture`). */
  const scenePicture = ref(false)
  /** The room key the engine plays in now, which `musicRoomKey` takes on release. */
  let latestRoomKey = ''
  /** That room's sound state now, which `musicSoundState` takes on release. */
  let latestSoundState = ''

  /** The sound triggers the game fired and the music's room has not taken yet. */
  let latestSoundFirings: SoundFiring[] = []
  /**
   * The sound triggers fired by the latest commands, each with its room's
   * key, published as the music moves to the room (a new list each time, never
   * repeated).
   */
  const musicSoundFirings = ref<SoundFiring[]>([])

  /** The music moves to the room the engine plays in now, with its sound state and the triggers fired. */
  function moveMusic(): void {
    musicRoomKey.value = latestRoomKey
    musicSoundState.value = latestSoundState
    if (!pictureHeld) musicPicture.value = latestVariant
    if (latestSoundFirings.length > 0) {
      musicSoundFirings.value = latestSoundFirings
      latestSoundFirings = []
    }
  }

  /** The picture of the room the player is in (follows the held music room, so it changes as the narration reaches the new scene). */
  const roomPicture = computed(() => {
    const own = roomPictureUrl(musicActName.value, musicRoomKey.value)
    if (!musicPicture.value) return own
    // Another picture of the room shows once it is known to exist, so one not
    // painted yet never blanks the stage.
    const other = roomPictureUrl(
      musicActName.value,
      musicRoomKey.value,
      musicPicture.value,
    )
    return paintedPictures.value[other] ? other : own
  })

  /** Ask once whether the picture at `url` exists; `roomPicture` takes it up when it does. */
  function checkPicture(url: string): void {
    if (!url || url in paintedPictures.value) return
    paintedPictures.value[url] = false
    void pictureExists(url).then((exists) => {
      paintedPictures.value[url] = exists
    })
  }

  /** The images manifest as fetched (null until it is, or when it cannot be). */
  const imageManifest = ref<unknown>(null)

  /** Fetch the images manifest, which lists the patches that have been made; a failure leaves none, silently. */
  async function loadImageManifest(): Promise<void> {
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}images/generated/manifest.json`,
      )
      if (response.ok) imageManifest.value = await response.json()
    } catch {
      imageManifest.value = null
    }
  }

  /** The picture state of the room the player is in: what the held group shows, or, after a move to another room, that room's at once; null when no room's state is there. */
  const roomPictureState = computed(() => {
    const room = musicRoomKey.value
    if (!room) return null
    const shown =
      shownPicture.value.roomKey === room
        ? shownPicture.value
        : latestPicture.value
    return shown.roomKey === room ? shown : null
  })

  /** The manifest id of the picture the player sees: the room's own, or `<room>-<variant>`, or the room's own while its other picture is not made yet and the stage falls back to it; null while the held picture and the room's picture are not the same one. */
  const shownPictureId = computed<string | null>(() => {
    const room = musicRoomKey.value
    const shown = roomPictureState.value
    if (!room || !shown) return null
    // The patches and the movement belong to one picture: they show only over that picture.
    const variant = shown.variant
    if (variant !== musicPicture.value) return null
    const id = roomTrackId(musicActName.value, room)
    // The other picture is not made yet: the room's own shows, with its areas and movement.
    if (
      variant &&
      roomPicture.value !== roomPictureUrl(musicActName.value, room, variant)
    )
      return id
    return variant ? `${id}-${variant}` : id
  })

  /**
   * The movement over the room's painting that applies to the story as it
   * stands (the effects the images manifest lists for it whose patch
   * condition holds, the spots with the shape the navigator drew for them; a
   * spot not drawn is left out).
   */
  const roomMotion = computed<MotionSpec[]>(() => {
    const shown = roomPictureState.value
    const id = shownPictureId.value
    if (!shown || id === null) return []
    const effects = madeEffects(imageManifest.value, id)
    if (effects.length === 0) return []
    return appliedMotion(effects, shown.patchIds)
  })

  /** The movement over the title picture: the effects the team saved for it, none until it has. */
  const titleMotion = computed<MotionSpec[]>(() =>
    appliedMotion(madeEffects(imageManifest.value, TITLE_IMAGE_ID), []),
  )

  /** How the title picture zooms (16 s and 3% until the team saves another), null when saved as off. */
  const titleZoom = computed<ImageZoom | null>(() =>
    madeZoom(imageManifest.value, TITLE_IMAGE_ID),
  )

  /** The size of the title picture as the manifest lists it; undefined while it is not known. */
  const titlePictureSize = computed(() => pictureSizeOf(TITLE_IMAGE_ID))

  /**
   * What the room's picture can name right now: the things and ways out in
   * the room (as the held `picture` group lets them be seen) that the studio
   * has placed on the picture, with their boxes, and the placed ways out that
   * are closed right now (plain painting, they only answer a press). Empty while there is no
   * picture, no manifest or nothing placed, so there is nothing to show.
   */
  const roomAreas = computed<{
    things: AreaThing[]
    boxes: Record<string, AreaBox>
    closedWays: AreaThing[]
  }>(() => {
    const shown = roomPictureState.value
    const id = shownPictureId.value
    if (!shown || id === null) return { things: [], boxes: {}, closedWays: [] }
    const boxes = madeAreaBoxes(imageManifest.value, id)
    const declared = declaredAreas(
      musicActName.value,
      shown.roomKey,
      shown.variant,
    ).map((area) => area.id)
    return {
      things: shown.things.filter((thing) => thing.areaId in boxes),
      boxes,
      closedWays: closedWayThings(declared, shown.things, boxes),
    }
  })

  /** The size of image `id` as the manifest lists it; undefined while it is not known. */
  function pictureSizeOf(
    id: string | null,
  ): { width: number; height: number } | undefined {
    const manifest = imageManifest.value
    if (id === null || typeof manifest !== 'object' || manifest === null)
      return undefined
    const image: unknown = (manifest as Record<string, unknown>)[id]
    if (typeof image !== 'object' || image === null) return undefined
    const { width, height } = image as Record<string, unknown>
    return typeof width === 'number' &&
      typeof height === 'number' &&
      width > 0 &&
      height > 0
      ? { width, height }
      : undefined
  }

  /** The size of the room's picture as the manifest lists it, for the boxes laid on it; absent while it is not known. */
  const roomPictureSize = computed(() => pictureSizeOf(shownPictureId.value))

  /**
   * The URLs of the patches laid over the room's picture: the ones that apply
   * to the story (what the held `picture` group shows; after a move to
   * another room, that room's at once) and that the manifest lists as made.
   */
  const roomPatchUrls = computed<string[]>(() => {
    const room = musicRoomKey.value
    const shown = roomPictureState.value
    const id = shownPictureId.value
    if (!room || !shown || id === null) return []
    const variant = shown.variant
    // Patches belong to their own picture: none lie over the room's own while it stands in for a variant not made yet.
    if (variant && id === roomTrackId(musicActName.value, room)) return []
    const made = madePatches(imageManifest.value, id)
    return shown.patchIds
      .filter((patch) => made.includes(patch))
      .map((patch) => roomPatchUrl(musicActName.value, room, patch, variant))
  })

  /** The running act's characters by class key and name, for their portraits. */
  const actCast = ref<{ key: string; name: string }[]>([])

  /** The portrait of Elior, or of a character of the running act; '' when the name is not on its list (a name the act does not register). */
  function portraitFor(name: string): string {
    if (name.toLowerCase() === ELIOR.toLowerCase()) return eliorPortraitUrl()
    const entry = actCast.value.find(
      (cast) => cast.name.toLowerCase() === name.toLowerCase(),
    )
    return entry ? portraitUrl(musicActName.value, entry.key) : ''
  }

  function setBridge(b: GameBridge) {
    bridge = b
  }

  function setAudioPlayer(player: QuestAudioPlayer) {
    audioPlayer = player
  }

  /**
   * Show an engine answer: record it as a turn in the story log.
   *
   * A command that completes an act already swaps in the next act's state, so
   * while the act is not running the answer stays in the previous turn's room.
   * `description` is the engine's word on whether the room is shown (see
   * `RoomDescription`); it is ignored while no act runs.
   */
  function showOutput(
    command: string | null,
    raw: string,
    {
      chips = command !== null,
      description = null,
      narrate = false,
      hold = false,
      addressed = null,
    }: {
      chips?: boolean
      description?: RoomDescription | null
      narrate?: boolean
      hold?: boolean
      addressed?: string | null
    } = {},
  ): void {
    const b = requireBridge()
    const turnId = nextTurnId++
    // A player's command in a narrated game keeps the panels as they were
    // until the narration reaches them (see `releasePanels`).
    if (hold)
      startHold(turnId, addressed !== null && description?.moved === true)
    // A command that changes the picture of the room it stays in holds the
    // old picture until the answer reaches the change.
    const place = b.controller.getMusicPlace()
    const pictureChanged =
      hold &&
      panelHoldEnabled &&
      description?.moved !== true &&
      place.roomKey === musicRoomKey.value &&
      place.pictureVariant !== musicPicture.value
    if (pictureChanged) pictureHeld = true
    // The command that ends the game keeps its room and chips.
    const actRunning = b.controller.isActRunning() || b.controller.isGameOver()
    const room = actRunning ? b.controller.getRoomName() : lastTurnRoom
    const bag = b.controller.getInventory().map((entry) => entry.name)
    const spellList = b.controller.getSpells().map((entry) => entry.name)
    // Only a player's command changes the bag; arrivals, loads and act
    // changes just set the new starting point.
    const showChips = chips && actRunning
    const identities = b.controller.getInventoryIdentities()
    const changed = showChips ? renamedItems(lastIdentities, identities) : []
    const itemChanges = withoutChanges(
      inventoryChanges(lastBag, bag, 'item'),
      changed,
    )
    const spellChanges = inventoryChanges(lastSpells, spellList, 'spell')
    const itemsGained =
      showChips && hold && panelHoldEnabled
        ? holdGainAreas(itemChanges.gained, b)
        : itemChanges.gained
    const gained = showChips ? [...itemsGained, ...spellChanges.gained] : []
    // A carried animal handed to someone is in that room's picture now, not lost.
    const handedOver = b.controller
      .getRoomCharacters()
      .map((n) => n.toLowerCase())
    const lost = showChips
      ? [
          ...itemChanges.lost.filter(
            (chip) => !handedOver.includes(chip.name.toLowerCase()),
          ),
          ...spellChanges.lost,
        ]
      : []
    // A new act starts a new bag: nothing in it is "new" yet.
    if (!actRunning) clearNewDots()
    if (showChips && (itemChanges.gained.length || changed.length))
      markNew('bag')
    if (showChips && spellChanges.gained.length) markNew('spells')
    lastBag = bag
    lastIdentities = identities
    lastSpells = spellList

    const shown = actRunning ? description : null
    const spells = showChips ? learnedSpells(spellChanges.gained, b) : []
    turns.value.push({
      id: turnId,
      command,
      text: raw,
      room,
      description: shown,
      gained,
      lost,
      ...(changed.length ? { changed } : {}),
      // The engine only says "You move north to …"; keep what the room looked
      // like now so the story can show it later.
      ...(spells.length ? { spells } : {}),
      ...(narrate ? { narrate: true as const } : {}),
      ...(addressed ? { addressed } : {}),
      ...(pictureChanged ? { pictureChanged: true as const } : {}),
      // A look shows the room again without having moved.
      arrival: shown
        ? {
            room,
            description: b.controller.getRoomDescription(),
            characters: b.controller.getRoomCharacters(),
            items: b.controller.getRoomItems(),
            exits: b.controller.getRoomExits(),
          }
        : null,
    })
    lastTurnRoom = room
    if (turns.value.length > MAX_TURNS) {
      turns.value.splice(0, turns.value.length - MAX_TURNS)
    }
  }

  /** The item changes without one of the old name lost and one of the new name gained for each change (`renamedItems`). */
  function withoutChanges(
    changes: { gained: Chip[]; lost: Chip[] },
    changed: Change[],
  ): { gained: Chip[]; lost: Chip[] } {
    const take = (chips: Chip[], name: string): Chip[] =>
      chips
        .map((chip) =>
          chip.name.toLowerCase() === name.toLowerCase()
            ? { ...chip, count: chip.count - 1 }
            : chip,
        )
        .filter((chip) => chip.count > 0)
    let { gained, lost } = changes
    for (const { from, to } of changed) {
      lost = take(lost, from)
      gained = take(gained, to)
    }
    return { gained, lost }
  }

  /**
   * The gained items that lay in the room picture (a carried animal such as
   * Patches lay there as a character), each tagged with the area it
   * lay in (the shown picture had a thing of that name that the engine's has
   * not), and those areas held painted until their names come up
   * (`releaseGain`); the rest are returned as they are.
   */
  function holdGainAreas(items: Chip[], b: GameBridge): Chip[] {
    const before = shownPicture.value
    const after = b.pictureState()
    const left = before.things.filter(
      (thing) =>
        (thing.kind === 'item' || thing.kind === 'character') &&
        !after.things.some((now) => now.areaId === thing.areaId),
    )
    const taken: string[] = []
    const tagged = items.map((chip) => {
      const thing = left.find(
        (entry) =>
          !taken.includes(entry.areaId) &&
          entry.name.toLowerCase() === chip.name.toLowerCase(),
      )
      if (!thing) return chip
      taken.push(thing.areaId)
      return { ...chip, areaId: thing.areaId }
    })
    if (taken.length) {
      heldBase = before
      heldGains.value = taken
    }
    return tagged
  }

  /** The picture group shows the latest picture, but for the areas still held. */
  function showPicture(): void {
    if (!latest) return
    shownPicture.value = heldBase
      ? withHeldAreas(latest.picture, heldBase, heldGains.value)
      : latest.picture
  }

  /**
   * The name of the thing in `areaId` comes up: it leaves the picture now,
   * with its patches (unless the narration has not yet released the picture
   * group, which then shows it as it releases).
   */
  function releaseGain(areaId: string): void {
    if (!heldGains.value.includes(areaId)) return
    heldGains.value = heldGains.value.filter((id) => id !== areaId)
    if (!held.value.picture) showPicture()
  }

  /** Every held gain leaves the picture at once (a new command, a load, a skip). */
  function releaseGains(): void {
    if (!heldGains.value.length) return
    heldGains.value = []
    if (!held.value.picture) showPicture()
  }

  /** The news of the spells a command taught: their names as the bag lists them, with the descriptions. */
  function learnedSpells(gained: Chip[], b: GameBridge): SpellNews[] {
    const known = b.controller.getSpells()
    return gained.flatMap((chip) => {
      const spell = known.find(
        (entry) => entry.name.replace(/\[\/?spell_name\]/g, '') === chip.name,
      )
      return spell ? [toSpellNews(spell.name, spell.description)] : []
    })
  }

  /**
   * The turn's learned spells are told in the middle of the picture: take
   * their "You have learned …" lines off the turn the narrator's card shows
   * and keep the whole text for the journal. Once is enough.
   */
  function tellSpellsInMiddle(turnId: number): void {
    const turn = turns.value.find((entry) => entry.id === turnId)
    if (!turn?.spells?.length || turn.fullText !== undefined) return
    const text = withoutLearnedLines(turn.text, turn.spells)
    if (text === turn.text) return
    turn.fullText = turn.text
    turn.text = text
  }

  /** The spell sound as a piece of spell news comes up. */
  function ringSpellSound(): void {
    audioPlayer?.playNewSpell()
  }

  /**
   * Let a command's panels wait (applying an older turn's first). The music
   * waits too, except on a picture stage, where it moves at the press; a talk
   * that moves Elior (`movingTalk`) is told over the old picture first, so
   * there it waits for its scene even on the stage.
   */
  function startHold(turnId: number, movingTalk: boolean): void {
    if (!panelHoldEnabled) return
    if (heldTurn.value !== null)
      releasePanels(heldTurn.value, [...PANEL_GROUPS], false)
    releaseGains()
    // A newer command brings the older one's picture up at once.
    releasePicture()
    heldTurn.value = turnId
    held.value = { place: true, quests: true, stock: true, picture: true }
    musicHeld = !scenePicture.value || movingTalk
  }

  /** Whether the panels of `group` are in the hold. */
  function groupOf(tab: JournalTab): PanelGroup {
    return tab === 'quests' ? 'quests' : 'stock'
  }

  /** Something new for a journal tab: its dot shows now, or when its group is released. */
  function markNew(tab: JournalTab): void {
    if (held.value[groupOf(tab)]) pendingDots[tab] = true
    else setDot(tab, true)
  }

  /** Set a journal tab's dot. */
  function setDot(tab: JournalTab, on: boolean): void {
    if (tab === 'bag') bagHasNew.value = on
    else if (tab === 'spells') spellsHaveNew.value = on
    else questsHaveNew.value = on
  }

  /** What the panels of `group` show now, to tell whether a release changed them. */
  function shownState(group: PanelGroup): string {
    if (group === 'place')
      return JSON.stringify([
        roomName.value,
        roomDescription.value,
        characters.value,
        items.value,
        exits.value,
        questProgress.value?.actNumber,
      ])
    if (group === 'quests')
      return JSON.stringify([
        activeQuests.value,
        completedQuests.value,
        questProgress.value?.completed,
        questProgress.value?.total,
        questsHaveNew.value,
      ])
    if (group === 'picture')
      return JSON.stringify([
        shownPicture.value.variant,
        shownPicture.value.patchIds,
        shownPicture.value.things.map((thing) => [thing.areaId, thing.label]),
      ])
    return JSON.stringify([
      rawInventory.value,
      rawSpells.value,
      bagHasNew.value,
      spellsHaveNew.value,
    ])
  }

  /** Put a group's latest values on the panels. */
  function applyGroup(group: PanelGroup): void {
    if (!latest) return
    if (group === 'place') {
      const place = latest.place
      roomName.value = place.roomName
      roomDescription.value = place.roomDescription
      characters.value = place.characters
      items.value = place.items
      exits.value = place.exits
      mapPlaces.value = place.mapPlaces
      roomWares.value = place.roomWares
      sayWords.value = place.sayWords
      completionTree.value = place.completions
      if (questProgress.value && place.actNumber !== null)
        questProgress.value = {
          ...questProgress.value,
          actNumber: place.actNumber,
        }
    } else if (group === 'quests') {
      const quests = latest.quests
      activeQuests.value = quests.activeQuests
      completedQuests.value = quests.completedQuests
      questProgress.value = {
        ...quests.progress,
        actNumber: questProgress.value?.actNumber ?? quests.progress.actNumber,
      }
    } else if (group === 'picture') {
      showPicture()
    } else {
      const stock = latest.stock
      rawInventory.value = stock.bag
      rawSpells.value = stock.spells
      bagEntries.value = stock.bag.map((entry) => entry.name)
      spellEntries.value = stock.spells.map((entry) => entry.name)
    }
  }

  /**
   * While Bag and Spells are held, a thing they already show takes the
   * description the engine gives it now at once (after an Examine, what it
   * told): the hold keeps back what was gained or lost, not a changed
   * description of what is carried. An entry is matched by its listed name,
   * count included; its name and ring verbs stay held. The release then finds
   * the description already shown, so it does not flash the Bag for it.
   */
  function applyHeldNotes(): void {
    if (!latest) return
    rawInventory.value = withLatestNotes(rawInventory.value, latest.stock.bag)
    rawSpells.value = withLatestNotes(rawSpells.value, latest.stock.spells)
  }

  /** `shown` with each entry's description taken from the entry of the same name in `now`; `shown` itself when nothing differs. */
  function withLatestNotes(shown: NamedItem[], now: NamedItem[]): NamedItem[] {
    let changed = false
    const next = shown.map((entry) => {
      const current = now.find((candidate) => candidate.name === entry.name)
      if (!current || current.description === entry.description) return entry
      changed = true
      return { ...entry, description: current.description }
    })
    return changed ? next : shown
  }

  /**
   * The narration of turn `turnId` has reached `groups`: they show the
   * engine's state now (and their dots), lighting up when `flash` is set. Does
   * nothing for another turn than the one held, or for a group already released.
   */
  function releasePanels(
    turnId: number,
    groups: PanelGroup[],
    flash: boolean,
  ): void {
    if (turnId !== heldTurn.value) return
    // The room's music is never later than the room card.
    if (groups.includes('place')) {
      releaseMusic(turnId)
      releasePicture(turnId)
    }
    for (const group of groups) {
      if (!held.value[group]) continue
      held.value[group] = false
      const before = shownState(group)
      applyGroup(group)
      for (const tab of ['bag', 'spells', 'quests'] as const)
        if (groupOf(tab) === group && pendingDots[tab]) {
          pendingDots[tab] = false
          if (dotGate?.(tab)) landingDots[tab] = true
          else setDot(tab, true)
        }
      // Only a panel that changed lights up.
      if (flash && shownState(group) !== before) panelFlash.value[group]++
    }
    if (!PANEL_GROUPS.some((g) => held.value[g])) heldTurn.value = null
  }

  /** Whether the panels of `group` still show the state from before the narrated turn. */
  function groupHeld(group: PanelGroup): boolean {
    return held.value[group]
  }

  /** Forget a hold without applying it (a load or a new game refreshes the panels itself). */
  function dropHold(): void {
    heldTurn.value = null
    held.value = {
      place: false,
      quests: false,
      stock: false,
      picture: false,
    }
    pendingDots = { bag: false, spells: false, quests: false }
    heldGains.value = []
    heldBase = null
    musicHeld = false
    pictureHeld = false
    // The firings of an abandoned turn never sound.
    latestSoundFirings = []
    moveMusic()
  }

  /**
   * The narration of turn `turnId` has reached the new scene: the music moves
   * to the room the player is in now. Does nothing for another turn than the
   * one held, or once the music has moved.
   */
  function releaseMusic(turnId: number): void {
    if (turnId !== heldTurn.value || !musicHeld) return
    musicHeld = false
    moveMusic()
  }

  /**
   * The answer of turn `turnId` has reached the change of its room's picture
   * (or it is brought up at once): the picture follows the room's state now.
   * Without a turn it lets go whatever is held. Does nothing for another turn
   * than the one held, or when nothing is held.
   */
  function releasePicture(turnId?: number): void {
    if (!pictureHeld) return
    if (turnId !== undefined && turnId !== heldTurn.value) return
    pictureHeld = false
    musicPicture.value = latestVariant
  }

  /**
   * The layout plays the room on its picture stage: the picture and music move
   * at the press (the change of scene), so a narrated command no longer holds
   * the music's room back for the narrator, unless it is a talk (which the
   * layout releases where the talk's scene changes). Off: it does, as before.
   */
  function setScenePicture(enabled: boolean): void {
    scenePicture.value = enabled
  }

  /** Let the layout hold the panels of narrated commands (off: they change at once). */
  function setPanelHold(enabled: boolean): void {
    panelHoldEnabled = enabled
    if (!enabled && heldTurn.value !== null)
      releasePanels(heldTurn.value, [...PANEL_GROUPS], false)
  }

  /** A loaded save or a new act: no item or spell is "new" any more. */
  function clearNewDots(): void {
    pendingDots = { bag: false, spells: false, quests: false }
    landingDots = { bag: false, spells: false, quests: false }
    bagHasNew.value = false
    spellsHaveNew.value = false
    questsHaveNew.value = false
  }

  /** The player opened a journal tab: clear its "new" dot. */
  function markSeen(tab: JournalTab): void {
    if (tab === 'bag') bagHasNew.value = false
    else if (tab === 'spells') spellsHaveNew.value = false
    else questsHaveNew.value = false
  }

  /** Open a quest's details (QuestDialog). */
  function showQuest(name: string): void {
    shownQuest.value = name
  }

  /** Show a quest in the journal (its Quests tab), then its details. */
  function openQuestInJournal(name: string): void {
    questToOpen.value = name
  }

  /**
   * Whether the action ring offers Open on the carried or room item `name`;
   * a fact of the item, so the ring reads it live as the lists change.
   */
  function canOpen(name: string): boolean {
    return bridge ? bridge.controller.canOpenItem(name) : false
  }

  function requireBridge(): GameBridge {
    if (!bridge) throw new Error('Bridge not initialized')
    return bridge
  }

  async function initGame(): Promise<void> {
    try {
      const b = requireBridge()
      await b.init((status: string) => {
        loadingStatus.value = status
      })

      openFirstAct(b)
      loading.value = false
    } catch (err) {
      console.error(err)
      loadingStatus.value = `Error: ${(err as Error).message}`
      loadFailed.value = true
    }
  }

  /** The game's opening screen (logo + music credits) for the Lantern title page. */
  const titleText = ref('')
  const showTitle = ref(false)

  /** Why the last load from the title page failed (the engine's line, plain), else ''. */
  const titleLoadError = ref('')

  function dismissTitle(): void {
    showTitle.value = false
    titleLoadError.value = ''
  }

  /**
   * Load a save of any kind from the title page. No game is in
   * play, so the title page and the opening chapter page give way at once and
   * the player lands in the saved room. A failed load changes nothing but
   * `titleLoadError`; true when the game was loaded.
   */
  function loadFromTitle(save: SaveRef): boolean {
    const b = requireBridge()
    const facts = saveFacts(save)
    titleLoadError.value = ''
    let result: string
    try {
      result = readAndLoad(b, save)
    } catch {
      titleLoadError.value = saveWords().readFailed
      return false
    }
    if (result.includes('[failure]')) {
      titleLoadError.value = result.replace(/\[[^\]]*\]/g, '').trim()
      return false
    }
    const text = facts.loadedNote(save)
    passInto(
      () => {
        modalQueue.value = []
        showModal.value = false
        modalChapter.value = null
        pendingLookOnDismiss = null
        applyLoad(b, null, goesOnToNextAct(save))
        acceptInput.value =
          !demoEnd.value && !showModal.value && b.controller.isAcceptingInput()
        dismissTitle()
      },
      () => noteLoaded(result, text, goesOnToNextAct(save)),
    )
    return true
  }

  /**
   * New game from the title page: the title fades out and the first act's
   * intro rises; `up` runs once it is fully up (focus lands then).
   */
  function startFromTitle(up: () => void): void {
    passInto(dismissTitle, up)
  }

  /** Load `save`, from the demo's storage when it is the demo's. */
  function readAndLoad(b: GameBridge, save: SaveRef): string {
    return save.demo ? b.loadDemoSave(save) : saveFacts(save).load(b, save)
  }

  /**
   * Whether loading `save` goes on past its act: a demo played to its end, in
   * the full game.
   */
  function goesOnToNextAct(save: SaveRef): boolean {
    return !!save.finished && !isDemo()
  }

  /** From the game's logo to the first act's intro pop-up (input waits for it). */
  function openFirstAct(b: GameBridge): void {
    // Advance SHOW_LOGO → ACT_INTRO: get the logo/splash text for the title page
    const logoRaw = b.controller.advanceTurn()
    titleText.value = logoRaw
    showTitle.value = true

    // Advance ACT_INTRO → ACT_RUNNING: get the act intro text
    const actIntroRaw = b.controller.advanceTurn()
    refreshPanels()

    // Block input until the player dismisses the act intro modal
    acceptInput.value = false
    pendingLookOnDismiss = 'newGame'
    queueActIntro(actIntroRaw)
    if (!showModal.value) {
      showNextModal()
    }
  }

  /**
   * Play the sound owed by quest cards `cards` (indices into turn `turnId`'s
   * quests) as they show, once for all of them so cards shown together do not
   * stack: the fanfare when one of them completes a quest, else the chime.
   * Cards with nothing owed play nothing.
   */
  function ringQuestSounds(turnId: number, cards: number[]): void {
    const quests = turns.value.find((entry) => entry.id === turnId)?.quests
    const owed = cards
      .map((index) => quests?.[index])
      .filter((news): news is QuestNews => !!news?.chime || !!news?.fanfare)
    if (!owed.length) return
    const fanfare = owed.some((news) => news.fanfare)
    for (const news of owed) {
      delete news.chime
      delete news.fanfare
    }
    if (fanfare) audioPlayer?.playQuestComplete()
    else audioPlayer?.playNewQuest()
  }

  /**
   * Whether the act-complete page must wait for turn `turn` (the act's last)
   * to be read aloud; set by the story view (`setActEndGate`). With no gate,
   * the page opens at once.
   */
  let actEndGate: ((turn: Turn) => boolean) | null = null
  /** The act has ended and its page waits for the last turn's narration. */
  const actEndPending = ref(false)

  /** Let the story view hold the act-complete page while the act's last turn is read. */
  function setActEndGate(gate: ((turn: Turn) => boolean) | null): void {
    actEndGate = gate
  }

  /** The last turn has been read: open the act-complete page that was held. */
  function resumeActEnd(): void {
    if (!actEndPending.value) return
    actEndPending.value = false
    afterActEnds()
  }

  /**
   * A save asked for while the act-complete page is held opens the page and
   * saves nothing (true then): the act is over, so there is nothing to save
   * until the next act begins.
   */
  function openHeldActEnd(): boolean {
    if (!actEndPending.value) return false
    resumeActEnd()
    return true
  }

  /** The UI asks before `quit` / `exit` (see QuitDialog). */
  const quitAsked = ref(false)
  /** What the question quits: to the main menu, or (desktop only) the game itself. */
  const quitKind = ref<'mainMenu' | 'game'>('mainMenu')

  /** Ask before quitting to the main menu, or before closing the desktop game. */
  function askQuit(kind: 'mainMenu' | 'game'): void {
    quitKind.value = kind
    quitAsked.value = true
  }
  /** Counts restarts, so views can start afresh with a new game. */
  const gameNumber = ref(0)
  /** Counts loads, so views that hold open panels (the journey's windows) close them. */
  const loadNumber = ref(0)

  /** Start a new game from Act I: the story, dots and pop-ups start empty. */
  function restartGame(): void {
    const b = requireBridge()
    quitAsked.value = false
    finishAsked.value = false
    actEndPending.value = false
    ending.value = null
    demoEnd.value = null
    lastAnswer = ''
    gameNumber.value++
    b.newGame()
    dropHold()
    turns.value = []
    lastTurnRoom = ''
    lastBag = []
    lastIdentities = []
    lastSpells = []
    currentAct = null
    actLabel.value = ''
    clearNewDots()
    questToOpen.value = null
    shownQuest.value = null
    modalQueue.value = []
    showModal.value = false
    modalChapter.value = null
    openFirstAct(b)
  }

  /**
   * A command typed or pressed: it goes once no gain is left to fly. Clears `lastTurnFailure`
   * first. `onRefused` hears the game's refusal when the command is played, whether that is
   * now or, held back behind a gain still flying, later (rq-pj11).
   */
  function submitCommand(
    cmd: string,
    onRefused?: (reason: string) => void,
  ): void {
    lastTurnFailure.value = null
    // Gained things still to fly (their narration is cut short) go first; a
    // load replaces the game they belong to, so it does not wait for them.
    const isLoad = typedAs(cmd, 'load') !== null
    if (!isLoad && gainFlusher?.(() => submitNow(cmd, onRefused))) return
    submitNow(cmd, onRefused)
  }

  /**
   * Register what lets a typed command wait for the gains still to fly: it
   * returns true when it took the command (it cuts the telling short, flies
   * every gain at once and calls `then`), false when nothing is pending.
   */
  function setGainFlusher(
    flusher: ((then: () => void) => boolean) | null,
  ): void {
    gainFlusher = flusher
  }

  /**
   * Register what tells whether a gain for a tab will fly to its button: that
   * tab's new-thing dot then waits for `showLandedDots`, so it never gives the
   * thing away before its picture arrives.
   */
  function setDotGate(gate: ((tab: JournalTab) => boolean) | null): void {
    dotGate = gate
  }

  /** The gains of a tab that were flying have landed (or will not fly): light the dot held back for it; with no tab, every held dot. */
  function showLandedDots(only?: JournalTab): void {
    for (const tab of ['bag', 'spells', 'quests'] as const)
      if (landingDots[tab] && (only === undefined || only === tab)) {
        landingDots[tab] = false
        setDot(tab, true)
      }
  }

  /** Run a typed command now, whatever is still told, as the passage allows; `onRefused` as for `submitCommand`. */
  function submitNow(cmd: string, onRefused?: (reason: string) => void): void {
    passage.typed(cmd, () => runCommand(cmd, onRefused))
  }

  /** Run a typed command once no passage holds it back; a played command the game refused is told to `onRefused`. */
  function runCommand(cmd: string, onRefused?: (reason: string) => void): void {
    if (!acceptInput.value) return
    if (!cmd || !cmd.trim()) return

    requireBridge()
    const command = cmd.trim()
    if (routeSaveOrLoad(command)) return
    if (routeLook(command)) return
    if (typedAs(command, 'quit') !== null) {
      askQuit(desktopShell() ? 'game' : 'mainMenu')
      return
    }
    if (import.meta.env.DEV) {
      const script = debugScriptName(command)
      if (script !== null) {
        void runDebugScript(script)
        return
      }
    }
    playCommand(command)
    if (lastTurnFailure.value !== null) onRefused?.(lastTurnFailure.value)
  }

  /**
   * Walk to a place on the map: one `go` per step of the route through the
   * visited places (the last step may enter a seen one), each played and
   * shown as if typed. The trip stops where walking would: when a step is
   * refused, leaves the player elsewhere than the route says, or the game
   * stops taking input (a pop-up, the end of the act). Does nothing while the
   * game is busy, for the place the player is in, or for an unknown place.
   */
  function travelTo(targetKey: string): void {
    if (!acceptInput.value) return
    const b = requireBridge()
    const places = b.controller.getMapPlaces()
    const route = routeTo(places, targetKey)
    if (route === null) return
    let here = places.find((place) => place.current)
    for (const direction of route) {
      const next = here?.exits[direction]
      if (!next) return
      const answer = playCommand(`go ${direction}`)
      if (answer.includes('[failure]') || !acceptInput.value) return
      // A scene on entering, or news of a quest, is where walking would stop to read.
      if (b.controller.lastTurnHadArrivalScene()) return
      if (turns.value.at(-1)?.quests?.length) return
      here = b.controller.getMapPlaces().find((place) => place.current)
      if (here?.key !== next.to) return
    }
  }

  /** Run one command as the player typed it: log it, refresh, raise quest news. */
  function playCommand(command: string): string {
    const b = requireBridge()
    const result = b.controller.takeTurn(command)
    lastAnswer = result
    lastTurnFailure.value = failureReason(result)
    showOutput(command, result, {
      description: b.controller.lastTurnRoomDescription(),
      narrate: true,
      hold: true,
      addressed: b.controller.lastTurnAddressee(),
    })
    refreshPanels()
    pollQuestEvents()
    refreshPanels()
    // Walking into a room (never a look or a refused way) autosaves; a move
    // that ends the act is left to the next act's first room.
    if (
      b.controller.lastTurnRoomDescription()?.moved &&
      b.controller.isActRunning()
    )
      autosave()
    if (
      !acceptInput.value &&
      !showModal.value &&
      !b.controller.isActRunning()
    ) {
      const last = turns.value.at(-1)
      if (last && actEndGate?.(last)) actEndPending.value = true
      else afterActEnds()
    }
    return result
  }

  /**
   * Dev only (`debug <name>`): play the dev server's script `<name>` as
   * typed commands (see `@/utils/debugScript`). The module is imported under
   * the DEV flag only, so a production build carries none of it. When the
   * script ends the panels show the engine's state at once, not after the
   * last command's narration.
   */
  async function runDebugScript(name: string): Promise<void> {
    if (!import.meta.env.DEV) return
    const { playDebugScript } = await import('@/utils/debugScript')
    try {
      await playDebugScript(name, {
        play: playCommand,
        running: () => requireBridge().controller.isActRunning(),
        goldenPath: (n) => requireBridge().controller.goldenPath(n),
        show: (text) => showOutput(`debug ${name}`, text, { chips: false }),
      })
    } finally {
      // The last command's narration would hold the panels on the room the
      // script started in; show where it ended.
      if (heldTurn.value !== null)
        releasePanels(heldTurn.value, [...PANEL_GROUPS], false)
    }
  }

  /**
   * An act has ended: the desktop game is told (the Steam copy earns the
   * act's achievements as its closing page opens), then the last act closes
   * the game and any other leads on.
   */
  function afterActEnds(): void {
    desktopShell()?.note({
      kind: 'actFinished',
      act: requireBridge().controller.getQuestProgress().actNumber,
    })
    if (requireBridge().controller.isGameOver()) queueGameOver()
    else triggerActTransitionModals()
  }

  /**
   * The last act's chapter page, whose button finishes the game. In the demo
   * the act is not the story's last: the finished game is saved by itself,
   * with no word about it, and the button goes on to the demo's last page.
   */
  function queueGameOver(): void {
    const b = requireBridge()
    modalQueue.value.push({
      kind: 'complete',
      act: currentAct?.act ?? '',
      title: currentAct?.title ?? '',
      body: b.controller.getActCompleteText() ?? '',
      stats: b.controller.getActStats(),
      ...(isDemo()
        ? {
            demoEnd: {
              saved: saved(
                writeSave((bridge, story) => bridge.autosaveGame(story)),
              ),
            },
          }
        : { final: true }),
    })
    if (!showModal.value) showNextModal()
  }

  /**
   * A chapter page's button: the final one asks to save, the demo's leads to
   * its last page, others go on.
   */
  function continueChapter(): void {
    const chapter = modalChapter.value
    if (chapter?.final) finishAsked.value = true
    else if (chapter?.demoEnd) showDemoEnd(chapter.demoEnd)
    else dismissModal()
  }

  /** Leave whatever is open for the demo's last page. */
  function showDemoEnd(end: DemoEnd): void {
    modalQueue.value = []
    showModal.value = false
    modalChapter.value = null
    demoEnd.value = end
    acceptInput.value = false
  }

  /** Close the save dialog: back to the last act's chapter page. */
  function cancelFinish(): void {
    finishAsked.value = false
  }

  /**
   * Finish the game, after a quick save when `save` is set (no notice: the
   * end screen says it). A failed save changes nothing and returns false.
   */
  function finishGame(save: boolean): boolean {
    if (save && !saved(writeSave((b, story) => b.quickSaveGame(story))))
      return false
    finishAsked.value = false
    modalQueue.value = []
    showModal.value = false
    modalChapter.value = null
    ending.value = { text: lastAnswer, saved: save }
    return true
  }

  /**
   * Queue the finished act's closing page and the next act's intro pop-up.
   * The engine stays in the finished act, so the controller still answers for
   * the act on screen; it moves on when the pop-up shows (`showNextModal`).
   */
  function triggerActTransitionModals(): void {
    const b = requireBridge()
    const introText = b.controller.getNextActIntro()
    if (introText === null) return
    modalQueue.value.push({
      kind: 'complete',
      act: currentAct?.act ?? '',
      title: currentAct?.title ?? '',
      body: b.controller.getActCompleteText() ?? '',
      stats: b.controller.getActStats(),
      nextAct: parseActIntro(introText).act || undefined,
    })
    modalQueue.value.push({ kind: 'intro', ...parseActIntro(introText) })
    pendingLookOnDismiss = 'nextAct'
    if (!showModal.value) {
      showNextModal()
    }
  }

  /**
   * Read the room, journal, music, input state and completions from the
   * bridge, and hand the desktop game the known spells.
   */
  function refreshPanels(): void {
    const b = requireBridge()
    const bag = b.controller.getInventory()
    const spellList = b.controller.getSpells()
    const progress = b.controller.getQuestProgress()
    latest = {
      place: {
        roomName: b.controller.getRoomName(),
        roomDescription: b.controller.getRoomDescription(),
        characters: b.controller.getRoomCharacters(),
        items: b.controller.getRoomItems(),
        exits: b.controller.getRoomExits(),
        mapPlaces: b.controller.getMapPlaces(),
        roomWares: b.controller.getRoomWares(),
        sayWords: b.controller.getSayWords(),
        actNumber: progress ? progress.actNumber : null,
        completions: b.controller.getCommandCompletions(),
      },
      quests: {
        activeQuests: b.controller.getActiveQuests(),
        completedQuests: b.controller.getCompletedQuests(),
        progress,
      },
      stock: { bag, spells: spellList },
      picture: b.pictureState(),
    }
    latestPicture.value = latest.picture
    latestPlace.value = latest.place
    for (const group of PANEL_GROUPS) if (!held.value[group]) applyGroup(group)
    if (held.value.stock) applyHeldNotes()
    syncMusic(b)
    acceptInput.value = b.controller.isAcceptingInput()
    shortNames.value = b.controller.getShortNames()
    // The desktop game counts the known spells toward its Steam achievements.
    desktopShell()?.note({
      kind: 'spellsKnown',
      spellIds: b.controller.getSpellIds(),
    })
    desktopShell()?.note({
      kind: 'momentsFound',
      ids: b.controller.getMoments(),
    })
  }

  /**
   * Play what the engine says is playing now: under a finished act's closing
   * page that is still the finished act's track, and the next act's starts
   * once its intro pop-up has moved the engine on (`showNextModal`). Under an
   * act's intro pop-up the player is not in a room yet, so the act's own loop
   * plays there; the first room's track starts when the pop-up is dismissed.
   * A narrated command keeps the room it started in until the narration
   * reaches the new scene (`releaseMusic`).
   */
  function syncMusic(b: GameBridge): void {
    const m = b.controller.getCurrentMusic()
    musicFile.value = m.musicFile
    musicInfo.value = m.musicInfo
    const place = b.controller.getMusicPlace()
    musicActName.value = place.actName
    actCast.value = b.controller.getActCharacters()
    latestRoomKey = isIntroShowing() ? '' : place.roomKey
    latestSoundState = isIntroShowing() ? '' : place.soundState
    latestVariant = isIntroShowing() ? '' : place.pictureVariant
    // Every other picture of the act's rooms is asked about as the act runs, so
    // each is known by the time a move or a command brings it up.
    for (const other of b.controller.getPictureVariants())
      checkPicture(roomPictureUrl(place.actName, other.roomKey, other.variant))
    latestSoundFirings = [
      ...latestSoundFirings,
      ...b.controller.takeSoundFirings(),
    ]
    if (!musicHeld) moveMusic()
  }

  /** Whether an act's intro pop-up is on screen. */
  function isIntroShowing(): boolean {
    return showModal.value && modalChapter.value?.kind === 'intro'
  }

  /**
   * Typed `map`, and `inventory` (or `i`, `inv`) with things in the bag, open
   * the screen that already shows it instead of writing a turn: the layout
   * answers the `lookRequest`. Only the bare word is routed; with an empty
   * bag the game answers as an ordinary turn. True when handled here.
   */
  function routeLook(command: string): boolean {
    const word = command.toLowerCase()
    let kind: LookKind
    if (formOf('map').verbs.includes(word)) kind = 'map'
    else if (
      formOf('inventory').verbs.includes(word) &&
      requireBridge().controller.getInventory().length > 0
    )
      kind = 'bag'
    else return false
    lookRequest.value = { id: nextLookId++, kind }
    return true
  }

  /**
   * Typed `save` / `load` (optionally with a name) behave exactly like the
   * buttons, so saves reach browser storage and loads reset chips and dots.
   * Names are lowercased like the game does; a name the game would reject
   * (spaces, slashes, dots…) is left to the game so it answers with its own
   * error. Returns true when the command was handled here.
   */
  function routeSaveOrLoad(command: string): boolean {
    const saveName = typedAs(command, 'save')
    const rawName = saveName ?? typedAs(command, 'load')
    if (rawName === null) return false
    const name = rawName === '' ? null : normalizeSaveName(rawName)
    if (rawName !== '' && name === null) return false
    const isSave = saveName !== null
    if (isSave && name) saveNamedGame(name, command)
    else if (isSave) saveGame(command)
    else if (name) loadNamedGame(name, command)
    else loadGame(command)
    return true
  }

  /**
   * The one save path: every save is written here, so `write` is handed the
   * story to keep with it, and answers as the bridge does.
   */
  function writeSave(write: (b: GameBridge, story: Turn[]) => string): string {
    return write(requireBridge(), turns.value)
  }

  /**
   * A save the player asks for: the notice or the failure goes in the story,
   * and the answer says whether the game was saved. Nothing is saved while an
   * act's end is held.
   */
  function saveWith(
    write: (b: GameBridge, story: Turn[]) => string,
    notice: string,
    command: string | null,
    options?: { chips: false },
  ): boolean {
    if (openHeldActEnd()) return false
    const result = writeSave(write)
    if (!showNotice(result, notice)) showOutput(command, result, options)
    return saved(result)
  }

  /** The running game as save data (JSON), for a feedback report. */
  function saveData(): string {
    return requireBridge().saveData()
  }

  /** Quick save; true when the game was saved (a failure goes in the story). */
  function saveGame(command: string | null = null): boolean {
    return saveWith(
      (b, story) => b.quickSaveGame(story),
      'Game saved',
      command,
      { chips: false },
    )
  }

  /** A save's answer says it worked (not a failure). */
  function saved(result: string): boolean {
    return !result.includes('[failure]')
  }

  /**
   * Load a save of any kind into the game in play; `command` is what was
   * typed to ask for it, if anything.
   */
  function loadSave(save: SaveRef, command: string | null = null): void {
    const b = requireBridge()
    const result = readAndLoad(b, save)
    const note = saveFacts(save).loadedNote(save)
    afterLoad(b, command, result, note, goesOnToNextAct(save))
  }

  /** Load the quick save. */
  function loadGame(command: string | null = null): void {
    loadSave({ slot: QUICK_SLOT }, command)
  }

  function saveNamedGame(name: string, command: string | null = null): boolean {
    return saveWith(
      (b, story) => b.saveNamedGame(name, story),
      `Game saved · ${name}`,
      command,
      { chips: false },
    )
  }

  /** Load the save made under `name`. */
  function loadNamedGame(name: string, command: string | null = null): void {
    loadSave({ slot: NAMED_SLOT, name }, command)
  }

  /**
   * After a load. A failed one (no save, or a save too old to load) only
   * shows the engine's line under the command, and the game, the room and the
   * turn stay as they were. A loaded game starts afresh (hold, act, music,
   * dots and panels) with a notice, and the story is the save's story so far,
   * as it stood when the game was saved (`restoreStory`), followed by the
   * room told as a first visit is (rq-fl1v). A save made before the story was
   * kept has only that, under the command when one was typed. It plays on in
   * the loaded act, so an act-complete page still held for narration is
   * dropped. With `onward` the loaded act is over and the next one opens
   * instead (`openNextAct`).
   */
  function afterLoad(
    b: GameBridge,
    command: string | null,
    result: string,
    text: string,
    onward: boolean,
  ): void {
    if (result.includes('[failure]')) {
      showOutput(command, result, { chips: false })
      return
    }
    passInto(
      () => applyLoad(b, command, onward),
      () => noteLoaded(result, text, onward),
    )
  }

  /**
   * Tell of a load, but not over the demo's last page or an act's opening page,
   * which say enough.
   */
  function noteLoaded(result: string, text: string, onward: boolean): void {
    if (!demoEnd.value && !onward) showNotice(result, text)
  }

  /** The saved game goes in, in the dark: the story, panels and dots are the save's. */
  function applyLoad(
    b: GameBridge,
    command: string | null,
    onward: boolean,
  ): void {
    dropHold()
    rememberLoadedAct(b)
    // The desktop game unlocks what the save has already earned (Steam).
    desktopShell()?.note({
      kind: 'saveLoaded',
      spellIds: b.controller.getSpellIds(),
      finishedActs: b.controller.finishedActs(),
    })
    desktopShell()?.note({
      kind: 'momentsFound',
      ids: b.controller.getMoments(),
    })
    loadNumber.value++
    clearNewDots()
    actEndPending.value = false
    const story = b.takeLoadedStory()
    // A demo played to its end has nothing left to play: straight to the
    // last page, which also leaves any open last page behind otherwise.
    demoEnd.value = null
    if (isDemo() && b.controller.finishedActs() > 0) {
      turns.value = []
      refreshPanels()
      showDemoEnd({ saved: true })
      return
    }
    if (onward) {
      openNextAct(b, story)
      return
    }
    // The room is told as a first visit is, narrated, whether the save kept
    // its story or not; the typed word stays on the turn (the narration card's command line).
    const told = { chips: false, description: LOADED_ROOM, narrate: true }
    if (isStory(story)) {
      restoreStory(b, story)
      showOutput(null, '', told)
    } else {
      turns.value = []
      showOutput(command, '', told)
    }
    refreshPanels()
  }

  /**
   * A loaded demo played to its end: the story so far is its story, and the
   * next act opens on its page, as when the act ends in play, with neither the
   * act's complete page nor the demo's last page again.
   */
  function openNextAct(b: GameBridge, story: unknown): void {
    if (isStory(story)) restoreStory(b, story)
    else turns.value = []
    refreshPanels()
    // The finished act's turn passes, leaving the game between the acts.
    b.controller.advanceTurn()
    const intro = b.controller.getNextActIntro()
    if (intro === null) return
    pendingLookOnDismiss = 'nextAct'
    acceptInput.value = false
    queueActIntro(intro)
    showNextModal()
  }

  /**
   * The story of a loaded save, as it stood when it was saved: each turn
   * numbered afresh for this session and marked `restored`, and nothing
   * owed by it (narration, a chime or fanfare) is owed again. The next
   * command's chips compare with the loaded bag and spells.
   */
  function restoreStory(b: GameBridge, story: Turn[]): void {
    turns.value = story.map((turn) => {
      const { narrate: _narrate, ...kept } = turn
      return {
        ...kept,
        id: nextTurnId++,
        ...(turn.quests
          ? {
              quests: turn.quests.map(
                ({ chime: _chime, fanfare: _fanfare, ...news }) => news,
              ),
            }
          : {}),
        restored: true as const,
      }
    })
    lastTurnRoom = b.controller.getRoomName()
    lastBag = b.controller.getInventory().map((entry) => entry.name)
    lastIdentities = b.controller.getInventoryIdentities()
    lastSpells = b.controller.getSpells().map((entry) => entry.name)
  }

  /** The engine's stats or help text, for a dialog (adds nothing to the story). */
  function readInfo(kind: 'stats' | 'help'): string {
    return requireBridge().controller.handleCommand(kind)
  }

  function getQuickSave(): SaveSlot | null {
    return requireBridge().getQuickSave()
  }

  /** The saves made under a name, as cards, newest first. */
  function getNamedSaves(): SaveSlot[] {
    return requireBridge().getNamedSaves()
  }

  function getSaveSlots(): SaveSlot[] {
    const b = requireBridge()
    return b.getSaveSlots()
  }

  function saveToSlot(slot: number): boolean {
    return saveWith(
      (b, story) => b.saveToSlot(slot, story),
      `Game saved · Slot ${slot}`,
      null,
    )
  }

  /** The demo's saves on this computer, and whether any cannot be read. */
  function getDemoSaves(): ReturnType<GameBridge['getDemoSaves']> {
    // Asked of a window opened before the game started: there is nothing yet.
    return bridge?.getDemoSaves() ?? { cards: [], unreadable: false }
  }

  /** The autosave as a card, or null when there is none. */
  function getAutosave(): SaveSlot | null {
    return requireBridge().getAutosave()
  }

  /**
   * Collect the engine's quest events into the story on the latest turn:
   * completions first (what was done comes before what it starts), then new
   * and updated quests.
   */
  function pollQuestEvents(): void {
    const b = requireBridge()
    const news: QuestNews[] = []

    const settled = b.controller.settleQuests()
    const completions = settled.completed

    // Each completion is a record with the act's quest count as it stood once
    // that quest was done.
    if (completions.length) {
      const { completed: done, total } = b.controller.getQuestProgress()
      completions.forEach((completion, index) => {
        news.push({
          ...toQuestNews('completed', completion),
          progress: {
            completed: done - (completions.length - 1 - index),
            total,
          },
        })
      })
    }
    for (const report of settled.activated) {
      news.push(toQuestNews('new', report))
    }
    for (const report of settled.updated) {
      news.push(toQuestNews('updated', report))
    }

    // Each card's sound waits for the card to show (the story view rings it):
    // the fanfare for a completion, the chime for a new or updated quest.
    const turn = turns.value.at(-1)
    if (news.length && turn) {
      turn.quests = [...(turn.quests ?? []), ...news]
      markNew('quests')
      for (const item of news)
        if (item.kind === 'completed') item.fanfare = true
        else item.chime = true
    }
  }

  /**
   * The next act's intro pop-up shows: the engine leaves the finished act's
   * closing pages for the new act, whose heading and music start with it.
   */
  function startQueuedAct(b: GameBridge): void {
    if (!b.controller.isActRunning()) {
      b.controller.advanceToRunning()
      rememberLoadedAct(b)
    }
    syncMusic(b)
  }

  function showNextModal(): void {
    if (modalQueue.value.length === 0) {
      showModal.value = false
      modalChapter.value = null
      return
    }
    modalChapter.value = modalQueue.value.shift()!
    showModal.value = true
    if (modalChapter.value.kind === 'intro') startQueuedAct(requireBridge())
  }

  function dismissModal(): void {
    showNextModal()
    // When the last modal is dismissed, restore input acceptance from the bridge
    if (!showModal.value) {
      const b = requireBridge()
      acceptInput.value = b.controller.isAcceptingInput()
      // If this was the act intro modal, fire a look to trigger quest start
      if (pendingLookOnDismiss) {
        const opening = pendingLookOnDismiss
        pendingLookOnDismiss = null
        // The act's first room is read aloud like any first visit.
        showOutput(null, b.controller.openRoom(), {
          narrate: true,
          description: b.controller.lastTurnRoomDescription(),
        })
        refreshPanels()
        pollQuestEvents()
        // The look may start quests: list them (as submitCommand does).
        refreshPanels()
        // The first room of a new act is walked into; a new game's is not.
        if (opening === 'nextAct') autosave()
      }
    }
  }

  /**
   * Perform Tab completion on the current command input.
   *
   * Walks the engine's completion tree (`Game.getCommandCompletions`):
   * - Splits the input into previously-completed tokens and a partial last token.
   * - Traverses the completion tree for the completed tokens.
   * - Collects candidates that match the partial last token as a prefix
   *   (the `@` "can be sent here" marker is never a candidate).
   * - When exactly one candidate is found, auto-expands and keeps going while
   *   each subsequent level also has exactly one option (chain expansion). The
   *   expansion stops where the command can already be sent (a `@` marker).
   *
   * Returns an object with:
   *   - `newInput`: the expanded command string (unchanged if ambiguous / no match)
   *   - `candidates`: the list of matching next tokens (empty if no match)
   */
  function tabComplete(input: string): {
    newInput: string
    candidates: string[]
  } {
    const tokens = input.toLowerCase().split(' ')
    const lastToken = tokens[tokens.length - 1]
    const prevTokens = tokens.slice(0, -1)

    let node: CompletionTree | null = commandPlace.value.completions
    for (const token of prevTokens) {
      if (node && token !== SENDABLE_MARKER && Object.hasOwn(node, token)) {
        node = node[token]
      } else {
        return { newInput: input, candidates: [] }
      }
    }

    if (!node || typeof node !== 'object') {
      return { newInput: input, candidates: [] }
    }

    const candidates = Object.keys(node).filter(
      (k) => k !== SENDABLE_MARKER && k.startsWith(lastToken),
    )
    const sendableHere = lastToken === '' && SENDABLE_MARKER in node

    if (candidates.length === 1 && !sendableHere) {
      const words = [...prevTokens, candidates[0]]
      let currentNode: CompletionTree | null = node[candidates[0]]

      while (currentNode && typeof currentNode === 'object') {
        const keys = Object.keys(currentNode)
        if (keys.length === 1) {
          words.push(keys[0])
          currentNode = currentNode[keys[0]]
        } else {
          break
        }
      }

      return { newInput: words.join(' ') + ' ', candidates }
    }

    return { newInput: input, candidates }
  }

  /**
   * What the word list shows for the command box text: the words that could
   * come next for the word being typed, whether the text can already be sent
   * as a command, and which of three states the list is in — `matches` (some
   * words to offer), `none` (an earlier word is unknown, or the last word
   * matches nothing) or `complete` (the command needs no more words: a name
   * typed in full, or any words after a verb that takes free text or nothing,
   * which are the player's own; a word after a finished name is `none`). Text
   * the tree cannot follow is `complete` when, from where the tree offers a
   * character, it names one here: the tree holds only full names and a
   * character answers to more. An item answers to more as well: its other
   * name is read as its full name (`readItemName`).
   * Matching ignores case; `word` is the last word as typed.
   */
  function completionState(input: string): CompletionState {
    const typed = input.trimStart().toLowerCase()
    const tokens = typed.split(/ +/)
    const last = tokens[tokens.length - 1]
    const typedWords = input.trim().split(/ +/)
    const word = typed.endsWith(' ') ? '' : typedWords[typedWords.length - 1]
    // An unknown word is quoted even when a space follows it.
    const none: CompletionState = {
      kind: 'none',
      candidates: [],
      sendable: false,
      word: typedWords[typedWords.length - 1],
    }
    let nameStart = -1
    const walked: TreePoint[] = []
    const unmatched = (sendable: boolean): CompletionState =>
      nameStart >= 0 &&
      bridge?.controller.namesCharacter(typedWords.slice(nameStart).join(' '))
        ? { ...none, kind: 'complete', sendable: true }
        : (readItemName(walked, typed, typedWords) ?? { ...none, sendable })

    let node: CompletionTree | null = commandPlace.value.completions
    for (const [index, token] of tokens.slice(0, -1).entries()) {
      if (node === null) {
        // Same rule as after the loop: a dead end right after the verb (index
        // 1) is free text or no argument; deeper it is a finished name, and a
        // word after it matches nothing.
        return index === 1
          ? { ...none, kind: 'complete', sendable: true }
          : none
      }
      walked.push({ start: index, node })
      if (offersCharacter(node)) nameStart = index
      if (token === SENDABLE_MARKER || !Object.hasOwn(node, token))
        return unmatched(false)
      node = node[token]
    }
    if (node === null) {
      // A finished command, or a name typed in full (with or without the
      // space after it); a word begun after the name matches nothing.
      return last === '' || tokens.length === 2
        ? { ...none, kind: 'complete', sendable: true }
        : none
    }
    walked.push({ start: tokens.length - 1, node })
    if (offersCharacter(node)) nameStart = tokens.length - 1

    const candidates = Object.keys(node).filter(
      (k) => k !== SENDABLE_MARKER && k.startsWith(last),
    )
    const endNode =
      last === '' ? node : Object.hasOwn(node, last) ? node[last] : undefined
    const sendable =
      tokens.length > 1 || last !== ''
        ? endNode === null ||
          (endNode !== undefined && SENDABLE_MARKER in endNode)
        : false
    const finished =
      last === ''
        ? candidates.length === 0
        : candidates.length === 1 && candidates[0] === last && endNode === null
    if (finished)
      return { kind: 'complete', candidates: [], sendable: true, word }
    if (candidates.length === 0) return unmatched(sendable)
    return { kind: 'matches', candidates, sendable, word }
  }

  /**
   * The list for text the tree cannot follow, when an item's other name is
   * what stopped it: a name ending the text closes the list (`complete`, and
   * sendable only if the command needs no more), and anything else
   * reads on as the same text with the item's full name, which the tree
   * follows. Null when no item here is named from a point of the tree that
   * offers it, or words follow a name that takes none.
   */
  function readItemName(
    walked: TreePoint[],
    typed: string,
    typedWords: string[],
  ): CompletionState | null {
    const trailing = typed.endsWith(' ') ? ' ' : ''
    for (const { start, node } of [...walked].reverse()) {
      for (let end = typedWords.length; end > start; end--) {
        const fullName = bridge?.controller.itemNamed(
          typedWords.slice(start, end).join(' '),
          (name) => nodeAfter(node, name) !== undefined,
        )
        if (!fullName) continue
        const last = end === typedWords.length
        if (last && !trailing)
          return {
            kind: 'complete',
            candidates: [],
            sendable: sendableAfter(nodeAfter(node, fullName)),
            word: typedWords[end - 1],
          }
        if (!last && nodeAfter(node, fullName) === null) continue
        const reread =
          [
            ...typedWords.slice(0, start),
            fullName,
            ...typedWords.slice(end),
          ].join(' ') + trailing
        if (reread.toLowerCase() !== typed) return completionState(reread)
      }
    }
    return null
  }

  /** Whether a command that has reached this point of the tree can be sent. */
  function sendableAfter(node: CompletionTree | null | undefined): boolean {
    return node === null || (node !== undefined && SENDABLE_MARKER in node)
  }

  /** Where a whole name leads from this point of the tree; undefined when it cannot be followed. */
  function nodeAfter(
    node: CompletionTree,
    name: string,
  ): CompletionTree | null | undefined {
    let at: CompletionTree | null = node
    for (const word of name.toLowerCase().split(/\s+/)) {
      if (at === null || !Object.hasOwn(at, word)) return undefined
      at = at[word]
    }
    return at
  }

  /** Whether a character's whole name can be followed from this point of the tree. */
  function offersCharacter(node: CompletionTree): boolean {
    return commandPlace.value.characters.some(
      (name) => nodeAfter(node, name) !== undefined,
    )
  }

  return {
    runDebugScript,
    actLabel,
    narrationFolder,
    // State
    loading,
    turns,
    questProgress,
    roomWares,
    sayWords,
    bagEntries,
    spellEntries,
    completionTree,
    commandPlace,
    shortNames,
    canOpen,
    readInfo,
    quitAsked,
    quitKind,
    askQuit,
    finishAsked,
    ending,
    demoEnd,
    over,
    continueChapter,
    cancelFinish,
    finishGame,
    titleText,
    showTitle,
    titleLoadError,
    loadFromTitle,
    startFromTitle,
    passageThrough,
    dismissTitle,
    gameNumber,
    loadNumber,
    restartGame,
    ringQuestSounds,
    ringSpellSound,
    tellSpellsInMiddle,
    setActEndGate,
    resumeActEnd,
    actEndPending,
    getQuickSave,
    getAutosave,
    getDemoSaves,
    autosaved,
    notice,
    announce,
    lookRequest,
    rawInventory,
    rawSpells,
    activeQuests,
    completedQuests,
    bagHasNew,
    spellsHaveNew,
    questsHaveNew,
    questToOpen,
    shownQuest,
    showQuest,
    openQuestInJournal,
    loadingStatus,
    loadFailed,
    roomName,
    roomDescription,
    characters,
    items,
    exits,
    mapPlaces,
    travelTo,
    acceptInput,
    showModal,
    modalChapter,
    musicFile,
    musicInfo,
    musicActName,
    musicRoomKey,
    musicSoundState,
    musicPicture,
    musicSoundFirings,
    roomPicture,
    roomPatchUrls,
    roomMotion,
    titleMotion,
    titleZoom,
    titlePictureSize,
    roomAreas,
    roomPictureSize,
    imageManifest,
    loadImageManifest,
    portraitFor,
    heldTurn,
    panelsHeld,
    groupHeld,
    heldGains,
    releaseGain,
    releaseGains,
    setGainFlusher,
    setDotGate,
    showLandedDots,
    shownPicture,
    panelFlash,
    // Actions
    setPanelHold,
    scenePicture,
    setScenePicture,
    releasePanels,
    releaseMusic,
    releasePicture,
    setBridge,
    setAudioPlayer,
    initGame,
    submitCommand,
    lastTurnFailure,
    refreshPanels,
    saveGame,
    saveData,
    loadGame,
    saveNamedGame,
    loadNamedGame,
    getSaveSlots,
    getNamedSaves,
    saveToSlot,
    loadSave,
    pollQuestEvents,
    dismissModal,
    markSeen,
    tabComplete,
    completionState,
  }
})
