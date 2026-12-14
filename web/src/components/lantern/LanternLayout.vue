<script setup lang="ts">
import { PICTURE_SPACE } from '@/lantern/pictureFiles'
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  provide,
  ref,
  watch,
} from 'vue'
import { GAME_NAME } from '@/engine'
import { useGameStore } from '@/stores/useGameStore'
import { useFeedbackStore } from '@/stores/useFeedbackStore'
import { captureScreen } from '@/feedback/screenshot'
import { renderMarkup } from '@/utils/theme'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useNarrationStore } from '@/stores/useNarrationStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'
import { useArrivalStore } from '@/stores/useArrivalStore'
import { useCommandBox } from '@/composables/useCommandBox'
import { useRoomTitleStore } from '@/stores/useRoomTitleStore'
import { useSceneStore } from '@/stores/useSceneStore'
import {
  passageAnswer,
  usePassageStore,
  PASSAGE_HALF_MS,
} from '@/stores/usePassageStore'
import { useAreaNamesStore } from '@/stores/useAreaNamesStore'
import { useFlightStore } from '@/stores/useFlightStore'
import { useBeltStore } from '@/stores/useBeltStore'
import { firstQuestUnit } from '@/lantern/narrationUnits'
import { sceneBlock } from '@/lantern/stageArrival'
import { parseTurn } from '@/lantern/parseTurn'
import { HurryKeys, aimOf } from '@/lantern/hurryKeys'
import {
  decidePointerPress,
  type PointerPress,
  type PointerPressAction,
  type PressKind,
} from '@/lantern/pointerPress'
import { wayCursor } from '@/lantern/wayCursor'
import type { NamedSpot } from '@/lantern/areaNames'
import {
  END_SLACK,
  ResizeLanding,
  type StoryGeometry,
} from '@/lantern/ResizeLanding'
import { useLanternPresentation } from '@/composables/useLanternPresentation'
import { useHoldToSkip, type HoldRingSpot } from '@/composables/useHoldToSkip'
import { useAudio } from '@/composables/useAudio'
import { useUiSounds } from '@/composables/useUiSounds'
import { useSizeWatch } from '@/composables/useSizeWatch'
import { useActMusic } from '@/composables/useActMusic'
import { useTutorial } from '@/composables/useTutorial'
import {
  isPictureStep,
  isLesson,
  tutorialBlocksKey,
  tutorialGate,
  tutorialRings,
  tutorialWords,
  type TutorialScreen,
} from '@/lantern/tutorial'
import { applyGate } from '@/lantern/tutorialGate'
import TutorialNote from './TutorialNote.vue'
import TutorialRings from './TutorialRings.vue'
import { provideFocusReturn } from '@/composables/useFocusReturn'
import { useFullscreen } from '@/composables/useFullscreen'
import { useSteamOverlay } from '@/composables/useSteamOverlay'
import { useDesktopQuit } from '@/composables/useDesktopQuit'
import { nameActions, type NameAction } from '@/lantern/nameActions'
import { parseCountedName } from '@/lantern/inventoryChanges'
import { useStoryFollow } from '@/composables/useStoryFollow'
import {
  FADING_COLUMNS,
  FADING_LINES,
  useFadeOnceRead,
} from '@/composables/useFadeOnceRead'
import { FADE_LEDGER } from '@/lantern/lineFade'
import { useStageFigure } from '@/composables/useStageFigure'
import {
  FIGURE_MIN_STAGE,
  figureRoom,
  figureWidth,
} from '@/lantern/stageFigure'
import { useNarrationPaper } from '@/composables/useNarrationPaper'
import {
  SHORT_QUERY,
  PHONE_QUERY,
  PORTRAIT_QUERY,
  useMediaQuery,
  LOW_PICTURE_QUERY,
  KEYBOARD_QUERY,
  WIDE_QUERY,
  SIDES_QUERY,
} from '@/composables/useMediaQuery'
import CommandBox from './CommandBox.vue'
import F1Note from './F1Note.vue'
import FeedbackDialog from './FeedbackDialog.vue'
import ArrivalOnPicture from './ArrivalOnPicture.vue'
import AreaNames from './AreaNames.vue'
import AreaPress from './AreaPress.vue'
import PressRing from './PressRing.vue'
import {
  ringActions,
  visibleBox,
  type HandVerb,
  type RingSubject,
} from '@/lantern/pressRing'
import AutosaveMark from './AutosaveMark.vue'
import BeltOfPictures from './BeltOfPictures.vue'
import HandStrip from './HandStrip.vue'
import DragGhost from './DragGhost.vue'
import { useBeltDrag, type DragEnd } from '@/composables/useBeltDrag'
import { dragCommand, dragPill, type DragOver } from '@/lantern/beltDrag'
import {
  carriedRing,
  pressedOnBelt,
  subjectOf,
  handCommand,
  type BeltPicture,
  type Hand,
} from '@/lantern/belt'
import type { ActionContext } from '@/lantern/actions'
import type { AreaThing } from '@/lantern/areaThings'
import AcquiredFlight from './AcquiredFlight.vue'
import ChapterPage from './ChapterPage.vue'
import CompassPanel from './CompassPanel.vue'
import BiggerMapDialog from './BiggerMapDialog.vue'
import EndScreen from './EndScreen.vue'
import FinishDialog from './FinishDialog.vue'
import JournalDialog from './JournalDialog.vue'
import JournalPanel from './JournalPanel.vue'
import LanternDialog from './LanternDialog.vue'
import GameMenu, {
  type InfoKind,
  type JourneyKind,
  type MenuEntry,
  type MenuKind,
} from './GameMenu.vue'
import QuestDialog, { type QuestView } from './QuestDialog.vue'
import QuitDialog from './QuitDialog.vue'
import type { KeyHint } from './KeyLine.vue'
import SaveLoadDialog from './SaveLoadDialog.vue'
import SettingsDialog from './SettingsDialog.vue'
import RoomPlate from './RoomPlate.vue'
import RoomTitle from './RoomTitle.vue'
import SceneInterlude from './SceneInterlude.vue'
import HoldRing from './HoldRing.vue'
import SaveToast from './SaveToast.vue'
import SectionNav, { type Section } from './SectionNav.vue'
import StageButtons from './StageButtons.vue'
import StagePicture from './StagePicture.vue'
import StageSpeech from './StageSpeech.vue'
import StageFigure from './StageFigure.vue'
import ColumnTurn from './ColumnTurn.vue'
import StoryAnnouncer from './StoryAnnouncer.vue'
import QuestsDialog from './QuestsDialog.vue'
import StoryNameMenu from './StoryNameMenu.vue'
import StoryTurn from './StoryTurn.vue'
import TitlePage from './TitlePage.vue'
import TurnPage from './TurnPage.vue'
import { loadableSaves, newestLoadable } from '@/lantern/saveCard'
import type { SaveSlot } from '@/types/bridge'

/**
 * Shell of the Lantern UI (the only UI; old `?ui=` links open it too): no top bar, story (one
 * StoryTurn per turn) and, on a keyboard, the typing box (F1). On laptops (≥1024 × 560) the
 * room is played on its picture, which fills the play area: the room's name
 * top-left (`RoomPlate`; who and what is here are marked on the picture), the round ☰
 * (the menu) top-right, the narrator's words up the left side. The menu opens
 * the journey first: the Journal (the story so far), the Quests and the
 * bigger Map, each a pane like the menu's, one at a time; J, Q and M open
 * them from the game as well and switch between them, and what the menu
 * opened comes back to it when it closes. There is no action bar: Look, Search, Rest and Hint open from the room's name, and F1 brings up a typing box at the foot of the picture (not on a phone).
 * The left side is the narration paper: the turns since the last room change
 * (`useNarrationPaper`), each told as one bubble per paragraph like the speech
 * on the right (`StoryTurn`); every bubble and line on the picture fades away
 * 5 s after it has been read, its room closing (`useFadeOnceRead`), and the
 * Hide goes once none is left; the command is not echoed (the journal keeps it), and
 * quest news told in the middle leaves nothing here. The newest turn grows as
 * the narrator reaches each part and, when it is taller than the room under
 * the plate, scrolls with a "More below" pill. One "▾ Hide" on its own line at the bottom centre of the picture (or N)
 * clears both the narrator's bubbles and
 * the speech, leaving a "▴ Show" tab in its place; the tab, N
 * or the next turn that tells something
 * brings both back as they were, and every turn is read in the Journal.
 * Under about 1100 px wide (a laptop window too narrow for two sides, and
 * every phone's picture stage) there is no side for speech: the cards and the
 * chat-style lines share one column over the picture, in the order they
 * happened (`ColumnTurn`), about 620px wide in the middle on a laptop window
 * and across the picture on a phone, down to the same Hide and Show.
 * Whoever said the newest line stands at the lower right of the picture as
 * their upright painting (`StageFigure`, `useStageFigure`), sized from the
 * picture and above the belt; the speech, or the one column, keeps to their
 * left (`--lq-figure-room`). Never on a phone, and the text page has no
 * picture to stand on.
 * The first time the player walks into a room its arrival is told on the
 * middle of the picture instead (`ArrivalOnPicture`, `useArrivalStore`): the
 * words are clear (no Hide or Show) and the bubbles come back when the
 * arrival clears (the room itself having been told in the middle). Enter or Space goes on, a click on the
 * picture too; the tab, an action or typing clear it at once.
 * A phone (a touch screen whose shorter side is under 600 px) is played
 * sideways: held upright it shows only the turn page (`TurnPage`) over the
 * game, which waits behind it, inert and unchanged (the layout does not
 * depend on how the phone is held); on its side it is the laptop stage made
 * small: the plate top left, ☰ top right, and
 * the words up the left side.
 * Other smaller screens that are not short (a tablet upright, a narrow window)
 * play the same stage arranged for a tall screen: the plate across the top
 * with "⟲ Journal" (the whole story over the stage),
 * and the one column over the picture above the section tabs (Story, Bag,
 * Spells, Quests, Map). A mouse window at least 1024 px wide and 400 px high
 * plays this arrangement too, however short. A lower or narrower short mouse
 * window keeps the text page, with the tabs on top (and ☰ in the corner), the
 * room's plate, and the typing box at the foot.
 * A new turn opens at its start, with a "More below" pill while the story
 * goes on below the visible part; in the one column each line said after
 * comes whole into view, pushing the older lines up (rq-r7ct).
 * After the last act, Finish the game asks to save (FinishDialog), then
 * only the end screen shows; the act's music keeps playing under it.
 * A player's command, and the arrival that opens an act, is narrated when the
 * act has recordings and narration is on (`useNarrationStore`):
 * `useLanternPresentation` starts it with the new turn (and reads a chapter
 * page, and decides what stops either), a click on
 * the story hurries it (two skip, and a press held skips the whole telling),
 * Space/Enter hurry while focus is not on a
 * field or a control (Space also on the folded bar's Actions and the actions panel's buttons; an arrival on the picture goes on a part instead; held, they skip the whole telling), Escape does not skip,
 * and a pop-up stops it. The menu (☰, or Escape when nothing else takes it) and anything opened from it pause the
 * narration where it is until it closes (`useNarrationStore.pause`), and F switches full screen. Building a command (typing, verbs,
 * targets) never stops it: only the complete command cuts in.
 * While a command is narrated the panels (plate, buttons, map, quests) keep the state from before it and switch as the
 * voice reaches them (`usePanelHold`), and so do the command box's word list
 * and the target chips, unless the command moved the player: nothing in the
 * room just left can be addressed, so those offer the room the player is in
 * (`game.commandPlace`). Only pressing in one of those panels first shows the
 * rest of the turn at once. Opening another section or a name's menu does not.
 * On the picture stage a move to a room with another picture is a change of
 * scene (`useSceneStore`, `StagePicture`): the old picture goes dark, the new
 * one rises, the room's name changes in the dark, and the move's words and
 * narrator wait until the picture is up; Enter, a click on the picture, a
 * press in a panel or a new command bring the new room up at once. A talk
 * that moves Elior (answering the dream's voice) is told over the old picture
 * and changes scene partway (`sceneBlock`), before the narrator's last
 * paragraph on the sides: when the narrator reaches it, or, unnarrated, once
 * the lines before it are read; a speaker's line after it comes in the new room.
 * A new game started from the title page runs the newcomer's tutorial
 * (`useTutorial`): while a note shows (`TutorialNote`, `TutorialRings`),
 * everything it does not point at is dimmed and shut (`applyGate`), keys are
 * taken as `tutorialBlocksKey` says, and F1 waits until the tutorial ends.
 */
const game = useGameStore()
const settings = useSettingsStore()
const narration = useNarrationStore()
const feedback = useFeedbackStore()
const speech = useStageSpeechStore()
const arrival = useArrivalStore()
const scene = useSceneStore()
const passage = usePassageStore()
const roomTitle = useRoomTitleStore()
const names = useAreaNamesStore()
const belt = useBeltStore()
/** The marks and names layer, which knows where the ways out are. */
const areaNamesEl = ref<InstanceType<typeof AreaNames> | null>(null)
/** The direction of the open way out under the pointer, or null: the stage shows its arrow. */
const pointingWay = ref<string | null>(null)
/** The direction of the open way whose mark or name the pointer is over, or null; a new room or the names going clears it. */
const nameWay = ref<string | null>(null)
/** The words are still being told (the narrator reads, or a line on the picture is still to appear): a press hurries them, opens no ring and takes no way out. */
const telling = computed(() => narration.isNarrating || speech.stillToShow)
/** A press on an open way goes now: the game takes actions, nothing is being told and no scene is changing or waiting. */
const wayGoes = computed<boolean>(
  () =>
    game.acceptInput &&
    !telling.value &&
    scene.turn === null &&
    !speech.sceneChange,
)
/** The arrow over an open way: only while a press would go (see `wayGoes`). */
const wayArrow = computed<string | null>(() =>
  wayGoes.value && !beltDrag.drag.value
    ? (nameWay.value ?? pointingWay.value)
    : null,
)
/** A laptop screen (≥1024 × 560): the stage with its action row along the bottom. */
const laptop = useMediaQuery(WIDE_QUERY)
const short = useMediaQuery(SHORT_QUERY)
const lowPicture = useMediaQuery(LOW_PICTURE_QUERY)
/** A phone: a touch screen whose shorter side is under 600 pixels. Phones are played sideways. */
const phone = useMediaQuery(PHONE_QUERY)
const portrait = useMediaQuery(PORTRAIT_QUERY)
/** A phone held upright: the turn page covers the game, which waits behind it (the layout is the sideways one either way, so nothing behind changes). */
const turnPage = computed(() => phone.value && portrait.value)
/** A phone: the laptop stage made small, everything floating on the picture (played on its side; upright the turn page covers it). */
const sideways = computed(() => phone.value)
/** The stage with a plate and buttons floating on the picture: a laptop, or a phone on its side. */
const wide = computed(() => laptop.value || sideways.value)
/** A short screen that is not a phone (a mouse window dragged low and narrow, or very low): the text page. A wide one keeps the picture. */
const textPage = computed(
  () => short.value && !phone.value && !lowPicture.value,
)
/** Any other screen that keeps the picture (a tablet, a narrow window, a short but wide mouse window): the picture stage, arranged for a tall screen. */
const phoneStage = computed(() => !wide.value && !textPage.value)
/** The room is played on its picture: the laptop stage or the phone's. */
const staged = computed(() => wide.value || phoneStage.value)
/** The laptop window is wide enough for the narrator on one side and speech on the other. */
const sides = useMediaQuery(SIDES_QUERY)
/** The laptop stage with a side each for the narrator and for speech. */
const twoSides = computed(() => wide.value && sides.value)
/** Everything is told in one column over the picture: a phone, or a laptop window too narrow for two sides. */
const column = computed(() => staged.value && !twoSides.value)
/** A mouse and keyboard: the narration hint names keys instead of taps. */
const keyboardPlayer = useMediaQuery(KEYBOARD_QUERY)
/** The cursor is in a text field (the command box): no key steers the voice there. */
const fieldFocused = ref(false)
/** The hint under the story: none in the command box, where Space is a letter. */
const hintText = computed(() => {
  if (!keyboardPlayer.value) return 'Tap to hurry · hold to skip'
  return fieldFocused.value ? '' : 'Space to hurry · hold to skip'
})

/** The Type-mode command box: where Space is a letter, so no hint names a key. */
const COMMAND_BOX = '.lq-type-input'

/** Follows where the cursor is, for the hint. */
function onFocusChange(event: FocusEvent): void {
  // Focus is going to `relatedTarget` when it leaves, and to the target when it enters.
  const next = event.type === 'focusout' ? event.relatedTarget : event.target
  fieldFocused.value =
    next instanceof Element && next.matches('input, textarea')
}
const section = ref<Section>('story')
/** The button in the stage's corner (☰), measured for a sideways phone's plate. */
const stageButtons = ref<InstanceType<typeof StageButtons> | null>(null)
const plate = ref<InstanceType<typeof RoomPlate> | null>(null)
/** Whether the room's picture is up (otherwise the paper backdrop), for the arrival's ink. */
const pictured = ref(false)
/** A keyboard can type here: every screen but a phone (touch, small), which plays by pointing only. */
const canType = computed(() => !phone.value)
/** The typing box (F1 brings it up and hides it): hidden whenever a game begins. */
const commandBox = useCommandBox(
  canType,
  () => tutorial.active.value || dialogOpen(),
)
const typingOpen = commandBox.open
/** Whether the start-of-game note about F1 is up. */
const f1NoteShown = ref(false)
/** A new game has begun and its opening pop-up is up: the note waits for it to close. */
let f1NotePending = false
/** Show the note, unless this is a phone. */
function showF1Note(): void {
  f1NotePending = false
  f1NoteShown.value = canType.value
}
watch(
  () => game.showModal,
  (shown) => {
    if (!shown && f1NotePending) showF1Note()
  },
)

// "Open in journal": the Quests window on the stage, the Quests section on a phone.
watch(
  () => game.questToOpen,
  (name) => {
    if (!name) return
    if (wide.value) openJourney('quests')
    else {
      putPaneAway()
      section.value = 'quests'
    }
  },
)

// A new game (after quit) starts on the story, with the journal and the
// actions afresh (they are keyed by the game number).
watch(
  () => game.gameNumber,
  () => {
    section.value = 'story'
  },
)

/** What starts the stage afresh: a new game, a load, or a new act. */
const stageKey = computed(
  () => `${game.gameNumber}-${game.loadNumber}-${game.musicActName}`,
)
watch(stageKey, () => {
  roomTitle.reset()
  putPaneAway()
  speech.clear()
  scene.reset()
  clearArrival()
})

/** The room's title is told only where the room is played on its picture. */
watch(
  () => staged.value,
  (onStage) => {
    roomTitle.staged = onStage
  },
  { immediate: true },
)
/**
 * Whether the room's name in the corner steps away: a room just walked into
 * waits to be told (its picture still rising), or its title, or a first
 * visit's arrival, is told over the picture (news alone leaves it).
 */
const plateAway = computed(
  () => roomTitle.waiting || roomTitle.name !== null || arrival.tellsRoom,
)
/** Any key or press settles the room's title into the corner at once; the key or press still does what it does. */
function settleRoomTitle(): void {
  if (roomTitle.name !== null) roomTitle.settle()
}
onMounted(() => {
  window.addEventListener('keydown', settleRoomTitle, true)
  window.addEventListener('pointerdown', settleRoomTitle, true)
})
onUnmounted(() => {
  window.removeEventListener('keydown', settleRoomTitle, true)
  window.removeEventListener('pointerdown', settleRoomTitle, true)
  roomTitle.settle()
})

/** End the arrival on the picture at once (a narrator still telling it stops, see `useArrivalStore.clear`). */
function clearArrival(): void {
  arrival.clear()
}

/**
 * The command box: ends an arrival that is up, but leaves news still waiting for the turn's words alone (typing ahead must not cut the narrator off).
 * A click takes it on the way down, before the button plays its turn: on the way up it would end the arrival that turn just began.
 */
function clearShownArrival(): void {
  if (arrival.active) arrival.clear()
}

/** The direction of the way out a press on the picture is on (its painted place, mark or name), or null. */
function wayPressed(event: MouseEvent): string | null {
  const target = event.target instanceof Element ? event.target : null
  const marked = target?.closest<HTMLElement>('[data-way]')?.dataset.way
  if (marked) return marked
  // A mark or name of a thing (stepped clear of a panel it may stand over another thing's way) is a press on its thing.
  if (target?.closest('[data-area-mark], [data-area-name]')) return null
  return (
    areaNamesEl.value?.wayAt(event.clientX, event.clientY)?.direction ?? null
  )
}

/** The clicks a thing on the picture has taken by sending a command; the picture under it hears the same click as it bubbles (see `onPicturePress`). */
const takenClicks = new WeakSet<Event>()

/** Go the way out in `direction` at once, as a press on its dot or its painted place does. */
function goWay(direction: string): void {
  narration.skipAll()
  belt.emptyHand()
  game.submitCommand(`go ${direction}`)
}

/** A way out pressed on the compass: gone, unless the press only hurries the story or brings a scene up. */
function onCompassGo(direction: string): void {
  pressOn('compass', { way: true }, direction)
}

/**
 * A press on the picture itself shows the rest of an unnarrated turn's speech
 * at once, and a narrated turn is tapped on like the story, whether or not
 * anyone speaks in it (one block hurried; held, it skips the telling). A press
 * that a thing on the picture has already taken on its way here (it sent what is
 * in hand) hurries nothing: its answer has only just begun to be told.
 */
function onPicturePress(event: MouseEvent): void {
  if (!(event.target instanceof Element)) return
  const onPicture = !!event.target.closest('.lq-stage-picture')
  // Under the moving note the painting is shut, but its ways are still pressed.
  if (
    !onPicture &&
    !(tutorialNote.value === 'move' && event.target === stageEl.value)
  )
    return
  tapOnPicture()
  const way = wayPressed(event)
  if (!onPicture && way === null) return
  pressOn('picture', { way: way !== null, taken: takenClicks.has(event) }, way)
}

/** What the belt of pictures last measured at the foot of the picture (the folded tab's height while it is put away). */
const beltMeasured = ref(0)
/** The height the story keeps clear of: the belt's, and the folded tab's too except on a sideways phone, which keeps its own room for it. */
const beltHeight = computed(() =>
  belt.away && sideways.value ? 0 : beltMeasured.value,
)
/** The room the typing box takes at the foot of the picture, with its gap. */
const BOX_ROOM = 64
/** How far above the foot of the picture the belt stands: above the typing box while it is up, else at the foot (a sideways phone keeps 8px). */
const beltBottom = computed(() =>
  laptop.value ? boxRoom.value : sideways.value ? 8 : 16 + boxRoom.value,
)
/** The belt starts at the picture's left edge. */
const beltLeft = computed(() => 0)
/**
 * How far up from the foot of the picture the names and marks keep clear of,
 * across its whole width: on a laptop only the typing box's room, since the
 * belt's bar covers only its own width and is a panel the marks step out from
 * under (rq-v29l.11), so a thing at the foot beside it keeps its name; elsewhere
 * up to the belt's top while it is up (none while it is away: the picture's
 * foot is then the floor).
 */
const footCover = computed(() =>
  laptop.value
    ? boxRoom.value
    : beltHeight.value > 0 && !belt.away
      ? beltBottom.value + beltHeight.value
      : 0,
)

/** The room the typing box takes at the foot of the picture while it is up, which the words stop above. */
const boxRoom = computed(() =>
  staged.value && typingOpen.value ? BOX_ROOM : 0,
)

// The laptop shows everything at once; coming back from it starts on the story.
// Turning the phone, or changing the stage, starts the stage afresh.
watch(wide, (isWide) => {
  if (isWide) section.value = 'story'
  putSectionsPaneAway()
  // What was said stays when the picture stays staged (a phone widening to a
  // laptop, or the reverse): the `staged` watcher clears it when it does not.
  clearArrival()
})
watch(staged, () => {
  putSectionsPaneAway()
  speech.clear()
  clearArrival()
})

const storyEl = ref<HTMLElement | null>(null)
const mainEl = ref<HTMLElement | null>(null)
const paperEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const tabEl = ref<HTMLButtonElement | null>(null)

/** The narration paper of the stage, a column of cards (see `useNarrationPaper`). */
const paper = useNarrationPaper(
  () => game.turns,
  () => stageKey.value,
  () => staged.value,
  () => twoSides.value,
  // A talk that moves Elior keeps the cards before it until its scene changes (`scene.cut`).
  (turn) =>
    scene.firstUnit(turn.id) === null &&
    sceneBlock(turn, parseTurn(turn.text)) >= 0,
)
/** What the story pane holds: the narration cards on the stage, every turn elsewhere. */
const storyTurns = computed(() =>
  staged.value ? paper.shownTurns.value : game.turns,
)
/** The paper is slid down, leaving its tab. */
const paperAway = computed(
  () =>
    staged.value &&
    paper.visible.value &&
    (paper.hidden.value || arrival.active),
)
/**
 * Something is on the picture for the one Hide to clear: the narrator's
 * cards, or on the two-sided laptop stage the speech beside them, with a line
 * of them not yet faded away.
 */
const wordsVisible = computed(
  () =>
    (paper.visible.value || (twoSides.value && speech.visible.length > 0)) &&
    fading.live.value > 0,
)
/** The "▾ Hide": the words are showing and no arrival holds them away. */
const showHide = computed(
  () =>
    staged.value &&
    wordsVisible.value &&
    !paper.hidden.value &&
    !arrival.active,
)
/** The "▴ Show" that brings the words back (not during an arrival). */
const showTab = computed(
  () =>
    staged.value && wordsVisible.value && paper.hidden.value && !arrival.active,
)
/** The Hide button, which hands focus to the tab. */
const hideEl = ref<HTMLButtonElement | null>(null)

/** Hide the words (the column, or both sides); focus goes to the tab they leave. */
async function hidePaper(): Promise<void> {
  paper.hide()
  await nextTick()
  tabEl.value?.focus()
}

/**
 * Hide or show the words from a key (N). Focus on the Hide or inside
 * the cards follows to the tab when they go, and focus on the tab follows to
 * Hide when they come back; focus anywhere else (the command box) stays.
 */
function setWordsHidden(hide: boolean): void {
  const active = document.activeElement
  const focusWasInside =
    !!active && (active === hideEl.value || !!paperEl.value?.contains(active))
  const focusWasOnTab = !!active && active === tabEl.value
  if (hide) paper.hide()
  else paper.show()
  if (focusWasInside && hide) void nextTick(() => tabEl.value?.focus())
  else if (focusWasOnTab && !hide) void showPaper()
}

/** Bring the paper back; focus goes to its Hide button. */
async function showPaper(): Promise<void> {
  // The tab also ends an arrival told on the picture, which holds the paper away.
  clearArrival()
  paper.show()
  await nextTick()
  hideEl.value?.focus()
}

/** The keys N steers: only on the stage, only with words (or the tab) to steer. */
function onPaperKey(event: KeyboardEvent): void {
  if (event.key !== 'n' && event.key !== 'N') return
  if (event.defaultPrevented || event.repeat) return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (!staged.value || !wordsVisible.value || dialogOpen()) return
  // An arrival on the picture holds the paper away; Enter, Space or the tab end it.
  if (arrival.active) return
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable]')) return
  event.preventDefault()
  setWordsHidden(!paper.hidden.value)
}
/** The picture's size when the manifest does not say: the game's own coordinate space. */
const DEFAULT_PICTURE_SIZE = PICTURE_SPACE

/** Whether the marks and names are up (and the picture is steady enough to hold them). */
const namesUp = computed(
  () => names.showing && scene.phase === 'idle' && !namesBlocked(),
)
/**
 * Changes when what the names keep clear of moves: the words, the Hide or Show
 * that comes and goes with them (new words bring the Hide back without the
 * paper changing), the "Use … with" strip, a bag picture's caption, a window,
 * the names' own count.
 */
const namesRelayout = computed(() =>
  [
    paper.visible.value,
    paper.hidden.value,
    showHide.value,
    showTab.value,
    !!belt.hand,
    beltCaption.value?.label ?? '',
    arrival.active,
    speech.visible.length,
    sideways.value,
    laptop.value,
    game.roomAreas.things.length,
    settings.textSize,
    tutorialNote.value,
  ].join('|'),
)

/** Where focus was before B took it to the belt, for Escape to give it back. */
let beltReturn: HTMLElement | null = null

/** Focus left the belt: where it came from is forgotten, so a later Escape does not jump back to a stale place. */
function onFocusIn(event: FocusEvent): void {
  if (!beltEl.value?.root?.contains(event.target as Node)) beltReturn = null
}

/**
 * B goes to the belt (bringing it up if it was put away), focus on the first
 * picture; B again, with focus on the belt, switches between Bag and Spells.
 * Not while typing, with a dialog or ring up, or where there is no picture.
 */
function onBeltKey(event: KeyboardEvent): void {
  if (event.key !== 'b' && event.key !== 'B') return
  if (event.defaultPrevented || event.repeat) return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (!staged.value || dialogOpen() || ring.value || game.ending) return
  if (tutorialBlocks(event.key)) return
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable]')) return
  event.preventDefault()
  const onBelt = !!beltEl.value?.root?.contains(document.activeElement)
  // Under the item and casting notes the studs are shut, so B does not switch lists.
  if (onBelt) {
    if (tutorialNote.value !== 'items' && tutorialNote.value !== 'cast')
      belt.show(belt.list === 'bag' ? 'spells' : 'bag')
  } else {
    beltReturn =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null
    if (belt.away) belt.bringBack()
  }
  void beltEl.value?.focusBelt()
}

/** Escape steps back from what is in hand and from the belt (Escape leaves the names to fade by themselves); a dialog that is up shuts first, and a drag that is up keeps the Escape for itself (it ends the drag and nothing more). */
function onNamesEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  if (dialogOpen() || ring.value || beltDrag.drag.value) return
  // What is in hand goes down first (focus back on its picture on the belt); then, on the belt, focus goes back to where it was.
  if (belt.hand) {
    event.preventDefault()
    event.stopImmediatePropagation()
    cancelHand()
    return
  }
  const onBelt = beltEl.value?.root?.contains(document.activeElement)
  if (onBelt) {
    // Back to where focus was before the belt; with nothing there, nowhere (the things on the picture take no keyboard focus).
    event.preventDefault()
    event.stopImmediatePropagation()
    const back =
      beltReturn?.isConnected && beltReturn !== document.body
        ? beltReturn
        : null
    beltReturn = null
    if (back) back.focus({ preventScroll: true })
    else if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
    return
  }
}

/** The pointer leaves the stage: no name follows it, no way's arrow shows. */
function onStageLeave(): void {
  names.pointer = null
  wordsDot.value = null
  nameWay.value = null
}

// A new room, or the names going, takes the way's name from under a pointer that has not moved: its arrow goes too.
watch([() => game.musicRoomKey, namesUp], () => {
  nameWay.value = null
})

/** The pointer moves over the stage: with a mouse (on any width, 1000px included) over the bare picture, the name of the thing under it follows. */
function onStagePointer(event: PointerEvent): void {
  const target = event.target instanceof Element ? event.target : null
  nameWay.value =
    target?.closest<HTMLElement>('[data-way]')?.dataset.way ?? null
  if (event.pointerType !== 'touch' && target?.closest('.lq-stage-picture'))
    bumpNames()
  if (event.pointerType === 'touch' || !target?.closest('.lq-stage-picture')) {
    names.pointer = null
    return
  }
  names.pointer = { x: event.clientX, y: event.clientY }
}

/** The dot showing through the words' faded edge that the pointer rests on, or null: the words then have the pressable cursor. */
const wordsDot = ref<NamedSpot | null>(null)

/** The cursor over the words: the hand, or an open way's arrow, while a dot shows through them under the pointer. */
const wordsCursor = computed<{ cursor?: string }>(() => {
  const dot = wordsDot.value
  if (!dot) return {}
  if (dot.kind !== 'exit') return { cursor: 'pointer' }
  return dot.direction && wayGoes.value
    ? { cursor: wayCursor(dot.direction) }
    : {}
})

/**
 * The pointer moves over the words, which lie outside the stage: resting on a
 * mark that shows through a card's faded edge points at it as over the
 * picture (rq-riv9) and gives the words its pressable cursor (rq-njoa);
 * anywhere else on the words nothing is pointed at.
 */
function onWordsPointer(event: PointerEvent): void {
  const dot = areaNamesEl.value?.spotAt(event.clientX, event.clientY) ?? null
  wordsDot.value = event.pointerType !== 'touch' ? dot : null
  names.pointer = wordsDot.value ? { x: event.clientX, y: event.clientY } : null
}

/**
 * A press or tap on a dot that shows through the words' faded edge is a press
 * on its thing, as on the picture, and never hurries the narration (rq-njoa);
 * a way out's dot only hurries while words are told (rq-ea1q). A press
 * anywhere else on the words goes on to the cards as before.
 */
function onWordsPress(event: MouseEvent): void {
  const dot = areaNamesEl.value?.spotAt(event.clientX, event.clientY)
  if (!dot) return
  event.stopPropagation()
  event.preventDefault()
  if (dot.kind === 'exit') {
    const way = dot.direction || null
    pressOn('exit-dot', { way: way !== null }, way)
    return
  }
  onAreaPress(
    { areaId: dot.areaId, name: dot.name, label: dot.label, kind: dot.kind },
    { x: event.clientX, y: event.clientY },
    true,
    event,
  )
}

/** The story is held still and follows the word while an answer is read. */
const { held: storyHeld, moveTo: moveStory, refollow } = useStoryFollow(storyEl)
/** Unread story below the visible part (a long turn opens at its start). */
const moreBelow = ref(false)
const moreBelowButton = ref<HTMLButtonElement | null>(null)
/** A story sliver (beside the open sheet on a small phone) has no room for it. */
const PILL_ROOM = 96

/**
 * Show the pill while story text continues below the visible part (the blank
 * room the story keeps at its end for the narration hint does not count).
 * When it goes while focused (pressed to the end), focus moves on to the
 * typing box.
 */
function updateMoreBelow(): void {
  const story = storyEl.value
  const hadFocus =
    !!moreBelowButton.value && document.activeElement === moreBelowButton.value
  const trailing = story
    ? parseFloat(getComputedStyle(story).paddingBottom) || 0
    : 0
  moreBelow.value =
    !!story &&
    story.clientHeight >= PILL_ROOM &&
    story.scrollTop + story.clientHeight <
      story.scrollHeight - trailing - END_SLACK
  if (hadFocus && !moreBelow.value) focusTypingBox()
  resizeLanding.note()
}

/** Scroll on by almost a screen, keeping a line or two for context. */
function readOn(): void {
  const story = storyEl.value
  if (!story) return
  endLanding()
  const still =
    getComputedStyle(document.documentElement)
      .getPropertyValue('--lq-motion')
      .trim() === '0'
  story.scrollBy({
    top: story.clientHeight - 48,
    behavior: still ? 'auto' : 'smooth',
  })
}
const commandBoxEl = ref<InstanceType<typeof CommandBox> | null>(null)
/**
 * Where focus goes when something over the game goes away is one rule
 * (`useFocusReturn`), told here what the typing box is. `focusTypingBox` is for
 * focus lost without anything closing.
 */
const focusTypingBox = provideFocusReturn({
  typingBox: () => (typingOpen.value ? commandBoxEl.value : null),
  busy: () => passage.phase !== 'idle',
})

/** The typing box asked to be hidden (Escape in it, or a click on its "F1 hides" pill). */
function hideBox(): void {
  commandBox.hide()
}
// The box takes the cursor when it comes up, and a note about it is no longer needed.
watch(typingOpen, (open) => {
  if (open) f1NoteShown.value = false
})

/**
 * The story's element for the game's newest turn, or null when that turn
 * shows nothing there (a talk told only as speech, a turn not reached yet):
 * then nothing is scrolled to, measured or followed for it.
 */
function newestTurnEl(): HTMLElement | null {
  const id = game.turns.at(-1)?.id
  if (id === undefined) return null
  return (
    contentEl.value?.querySelector<HTMLElement>(`[data-turn="${id}"]`) ?? null
  )
}

/**
 * Keeps the player's reading place across a crossing of 1100 px. It owns the
 * view, the decision and the landing; the layout only measures the story for
 * it and moves the story where it says.
 */
const resizeLanding = new ResizeLanding({
  measure: (): StoryGeometry | null => {
    const story = storyEl.value
    const content = contentEl.value
    if (!story || !content) return null
    const pane = story.getBoundingClientRect()
    return {
      paneHeight: pane.bottom - pane.top,
      moreBelow: moreBelow.value,
      turns: Array.from(content.children, (turn) => {
        const rect = turn.getBoundingClientRect()
        return {
          top: rect.top - pane.top,
          bottom: rect.bottom - pane.top,
          height: rect.height,
        }
      }),
    }
  },
  measureTarget: (
    index: number | 'newest',
  ): { top: number; height: number } | null => {
    const story = storyEl.value
    const content = contentEl.value
    const turn =
      index === 'newest' ? content?.lastElementChild : content?.children[index]
    if (!story || !turn) return null
    const rect = turn.getBoundingClientRect()
    return {
      top: rect.top - story.getBoundingClientRect().top,
      height: rect.height,
    }
  },
  scrollTop: (): number => storyEl.value?.scrollTop ?? 0,
  land: (top: number): void => {
    moveStory(top, false)
    if (storyHeld.value) refollow()
    updateMoreBelow()
  },
  windowSize: (): string => `${window.innerWidth}x${window.innerHeight}`,
})

/** Stop landing: the player has taken the story over, or a new turn has come. */
function endLanding(): void {
  resizeLanding.end()
}

/** Keys that scroll the story, and so take it over from the landing. */
const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
])

/** Keys pressed in the story: a scrolling key ends the landing. */
function onStoryKeydown(event: KeyboardEvent): void {
  if (SCROLL_KEYS.has(event.key)) endLanding()
}

/**
 * The window crossing about 1100 px redraws the story's turns (the column or
 * the cards) in the same pane; `ResizeLanding` re-forms the story where the
 * player was reading. The view is taken before the redraw and landed after
 * it, again each time the pane or its turns change size, and on every frame,
 * while the browser settles the new layout. A change from the picture stage
 * to the text page (the window becoming short) lands only a player at the
 * newest, on the newest: the two list different turns, so an older turn's
 * place does not carry over, and the stage keeps its cards its own way.
 */
watch(
  [column, staged],
  async ([_column, nowStaged], [_wasColumn, wasStaged]) => {
    const toText = nowStaged !== wasStaged
    const view = resizeLanding.capture()
    if (toText && (nowStaged || !view.atNewest)) return
    const content = contentEl.value
    if (!storyEl.value || !content) return
    // A stage with no card still opens a text page with every turn on it.
    if (!toText && content.children.length === 0) return
    resizeLanding.end()
    await nextTick()
    resizeLanding.begin(view)
  },
  { flush: 'pre' },
)

// The story also changes size without scrolling: the sheet opens or folds,
// the window turns, a section is shown again, the room card grows.
const storyResize = useSizeWatch(
  () => {
    resizeLanding.reland()
    updateMoreBelow()
    refollow()
  },
  { inReport: true },
)
const contentResize = useSizeWatch(
  () => {
    resizeLanding.reland()
    keepAtFoot()
  },
  { inReport: true },
)

/** Whether a pop-up, menu or dialog is open (it has its own keys). */
function dialogOpen(): boolean {
  return !!(
    game.showModal ||
    game.showTitle ||
    game.quitAsked ||
    game.shownQuest ||
    gameDialog.value ||
    feedback.open ||
    nameMenu.value
  )
}

/** Enter presses that found a command box with nothing typed in it. */
const emptyBoxEnters = new WeakSet<Event>()

/**
 * Note, before the command box handles it, an Enter pressed in an empty
 * command box: the box sends and clears itself first, so by the time
 * `onNarrationKey` hears the key the box is empty either way.
 */
function noteEmptyBoxEnter(event: KeyboardEvent): void {
  if (
    event.key === 'Enter' &&
    event.target instanceof HTMLInputElement &&
    event.target.matches(COMMAND_BOX) &&
    event.target.value === ''
  )
    emptyBoxEnters.add(event)
}

/** Whether this is Enter pressed in a command box with nothing typed. */
function isEmptyBoxEnter(event: KeyboardEvent): boolean {
  return emptyBoxEnters.has(event)
}

/** Who owns a key that may hurry the story, and the pause after a telling. */
const hurryKeys = new HurryKeys()

/**
 * Keys that steer the narration: describe the press and let `hurryKeys` say
 * who owns it (the pause after a telling and the aim at a button are its
 * own), then carry out its answer.
 */
function onNarrationKey(event: KeyboardEvent): void {
  // A key held to skip repeats: its repeats are the hold's and take no step.
  if (event.repeat && hold.keyHeld(event.key)) {
    event.preventDefault()
    return
  }
  const target = event.target instanceof Element ? event.target : null
  const decision = hurryKeys.decide({
    key: event.key,
    repeat: event.repeat,
    modified: event.ctrlKey || event.metaKey || event.altKey,
    handled: event.defaultPrevented,
    emptyBoxEnter: isEmptyBoxEnter(event),
    dialogOpen: dialogOpen(),
    inField: !!target?.closest('input, textarea, select, [contenteditable]'),
    onControl: !!target?.closest('button, a, [role="button"], summary'),
    ...aimOf(target),
    onPaperTab: !!target?.closest('.lq-paper-tab'),
    inOpenList: !!target?.closest('[aria-expanded="true"]'),
    scene: scene.turn !== null,
    // News held while the lines before it are read takes the keys as if it were up.
    arrival: arrival.active || arrival.holding,
    narrating: narration.isNarrating,
  })
  // Enter or Space that goes on takes its step now; held, it skips the rest.
  // Aimed at a field or a button it keeps its own press, unless the story took it.
  if (
    !event.repeat &&
    (event.key === 'Enter' || event.key === ' ') &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    beingTold() &&
    (decision
      ? ['skip-scene', 'arrival-next', 'hurry'].includes(decision.action)
      : !event.defaultPrevented &&
        !target?.closest(
          'input, textarea, select, [contenteditable], button, a, [role="button"], summary',
        ))
  )
    hold.keyDown(event.key, keyHoldSpot())
  if (!decision) return
  if (decision.consume) {
    event.preventDefault()
    spaceTaken = decision.swallowSpaceUp
  }
  switch (decision.action) {
    case 'skip-scene':
      presentation.continueScene()
      break
    case 'arrival-next':
      arrival.next()
      break
    case 'swallow':
      break
    case 'hurry':
      narration.hurry()
      break
  }
}

/**
 * A Space went on an arrival, a change of scene or (from the folded bar's
 * Actions or an action button) a narration, or was swallowed in the pause after
 * an arrival or a hurry: its key-up must not press the focused button.
 */
let spaceTaken = false

/** Swallow the key-up of a Space that `onNarrationKey` used to go on. */
function onSpaceUp(event: KeyboardEvent): void {
  if (!spaceTaken || event.key !== ' ') return
  spaceTaken = false
  event.preventDefault()
}

onMounted(() => {
  fieldFocused.value = !!document.activeElement?.matches(COMMAND_BOX)
  resizeLanding.start()
  document.addEventListener('keydown', noteEmptyBoxEnter, true)
  document.addEventListener('keydown', onNarrationKey)
  document.addEventListener('keydown', onPaperKey)
  document.addEventListener('keydown', onNamesInputKey)
  document.addEventListener('keydown', onBeltKey)
  document.addEventListener('keydown', onJourneyKey)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('keydown', onNamesEscape, true)
  document.addEventListener('keyup', onSpaceUp)
  document.addEventListener('keyup', onHoldKeyUp)
  document.addEventListener('focusin', onFocusChange)
  document.addEventListener('focusout', onFocusChange)
  // The game opens with its first act intro already showing.
  if (game.showModal) void nextTick(focusPopUp)
  if (storyEl.value) {
    storyResize.observe(storyEl.value)
    // The turns also settle after a crossing; a reading's new paragraphs must not jump the follow.
    if (contentEl.value) contentResize.observe(contentEl.value)
  }
})

/** The laptop's room plate, under which the narration cards stop. */
const widePlate = ref<InstanceType<typeof RoomPlate> | null>(null)
/** Where the cards' column ends at the top: the plate's foot and a gap (px from the stage's top). */
const cardsTop = ref(140)
/** The stage's top margin the plate stands at, and the gap kept under it (px). */
const PLATE_TOP = 16
/** A sideways phone's plate stands closer to the edge. */
const PLATE_TOP_SIDEWAYS = 8
const PLATE_GAP = 12
/**
 * Follows the plate's height, on the next frame: the cards' column is resized
 * and observed too, and resizing it while the plate's change is delivered
 * loops the observers.
 */
const widePlateResize = useSizeWatch(() => {
  const el = widePlate.value?.$el
  if (el instanceof HTMLElement)
    cardsTop.value =
      (sideways.value ? PLATE_TOP_SIDEWAYS : PLATE_TOP) +
      el.offsetHeight +
      PLATE_GAP
})
watch(
  widePlate,
  (current) => {
    const el = current?.$el
    widePlateResize.retarget(...(el instanceof HTMLElement ? [el] : []))
  },
  { flush: 'post' },
)

/** The phone's plate height, which the arrival on the picture stays clear of. */
const plateHeight = ref(108)
const plateResize = useSizeWatch(
  () => {
    const el = plate.value?.$el
    if (el instanceof HTMLElement) plateHeight.value = el.offsetHeight
  },
  { inReport: true },
)
watch(
  plate,
  (current) => {
    const el = current?.$el
    plateResize.retarget(...(el instanceof HTMLElement ? [el] : []))
  },
  { flush: 'post' },
)

/** How wide the stage's top-right buttons stand: a sideways phone's plate ends before them. */
const stageButtonsWidth = ref(0)
/** Follows the buttons' width, on the next frame, as the plate's: the plate is observed too. */
const stageButtonsResize = useSizeWatch(() => {
  const el = stageButtons.value?.$el
  if (el instanceof HTMLElement) stageButtonsWidth.value = el.offsetWidth
})
watch(
  stageButtons,
  (current) => {
    const el = current?.$el
    stageButtonsResize.retarget(...(el instanceof HTMLElement ? [el] : []))
  },
  { flush: 'post' },
)

onUnmounted(() => {
  document.removeEventListener('keydown', noteEmptyBoxEnter, true)
  document.removeEventListener('keydown', onNarrationKey)
  document.removeEventListener('keydown', onPaperKey)
  document.removeEventListener('keydown', onNamesInputKey)
  document.removeEventListener('keydown', onBeltKey)
  document.removeEventListener('keydown', onJourneyKey)
  document.removeEventListener('focusin', onFocusIn)
  document.removeEventListener('keydown', onNamesEscape, true)
  document.removeEventListener('keyup', onSpaceUp)
  document.removeEventListener('keyup', onHoldKeyUp)
  document.removeEventListener('focusin', onFocusChange)
  document.removeEventListener('focusout', onFocusChange)
  resizeLanding.dispose()
})

// Larger or smaller text changes how much of the turn is still below.
watch(() => settings.textSize, updateMoreBelow, { flush: 'post' })

// A reading that ends (above all a skip) draws the rest of the turn at once,
// which grows the story without scrolling it (the room kept for the hint
// moves from below the story into its end, so nothing moves).
// On the laptop's cards a reading cut short leaves the newest card at its
// start in view: the turn grew after the pane was last moved, and the older
// cards must not keep the column.
// (In the one column the lines it shows then push on to its last line, as
// every line said does: `showNewestLine`.)
watch(storyHeld, async (held) => {
  if (held) return
  await nextTick()
  const latest = newestTurnEl()
  if (staged.value && !narration.readToEnd && latest && storyEl.value) {
    const top =
      latest.getBoundingClientRect().top -
      storyEl.value.getBoundingClientRect().top +
      storyEl.value.scrollTop
    // Only forward: a long card already read past its start stays where it is.
    if (top > storyEl.value.scrollTop) moveStory(top, false)
  }
  updateMoreBelow()
})

/** When the story's and the chapter pages' presentations start, and what stops them. */
const presentation = useLanternPresentation({
  staged: () => staged.value,
  motionReduced,
})

/** The whole game (the hold to skip listens for presses in it). */
const rootEl = ref<HTMLElement | null>(null)
/** The lines on the picture (narrator's and speech) fade away once read, held while the words are hidden; `live` counts those left. */
const fading = useFadeOnceRead(
  rootEl,
  FADING_LINES,
  () => paper.hidden.value,
  FADING_COLUMNS,
)
// The columns read which lines are out of sight from it, never from the DOM.
provide(FADE_LEDGER, fading.ledger)
/**
 * Whether the story is being told: a change of scene, a talk still to change
 * it, words still coming, the narrator reading, or a room's words on the
 * picture. Only then does a held press or key skip it all.
 */
function beingTold(): boolean {
  return (
    !dialogOpen() &&
    (scene.turn !== null ||
      speech.sceneChange !== null ||
      telling.value ||
      narration.isNarrating ||
      arrival.active ||
      arrival.holding)
  )
}
/** Press (or Enter, or Space) and hold to skip the whole telling; a tap is one step. */
const hold = useHoldToSkip({
  root: () => rootEl.value,
  telling: beingTold,
  // A thing on the picture opens its ring whenever a press takes a move (an unnarrated arrival, say); otherwise its press is the hold's.
  thingIdle: () => decidePointerPress(pressOf('thing')).action === 'none',
  skip: () => presentation.skipTelling(),
})
/** Where a held press shows its ring, while it does. */
const holdRing = hold.ring
/** A held key's ring stands in the middle of the stage (or of the window, with no stage). */
function keyHoldSpot(): HoldRingSpot {
  const box = stageEl.value?.getBoundingClientRect()
  if (box && box.width > 0)
    return { x: box.left + box.width / 2, y: box.top + box.height * 0.7 }
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.7 }
}
/** A key held down for the hold is let go. */
function onHoldKeyUp(event: KeyboardEvent): void {
  hold.keyUp(event.key)
}

const flights = useFlightStore()
/** The newest turn whose lost and gained things have flown (or were let be): each turn's fly once. */
let flownTurn = game.turns.at(-1)?.id ?? null
// A new command stops what is still flying (its counts are already up).
watch(
  () => game.turns.at(-1)?.id,
  () => flights.clear(),
)
// The moment the turn lets go of its Bag and Spells (before the lists are
// drawn, after a new command's clear above), what it gained is owed:
// the lists hold each thing back until its flight lands (a flight that is cut
// short, or a turn that does not fly, owes nothing).
/** The newest turn whose gains are owed (or were let be): each turn's once. */
let owedTurn = flownTurn
// A gain that will fly lights its Bag or Spells dot when it lands, not before
// (and never for a list the rail is showing, which counts as seen).
game.setDotGate((tab) => {
  const turn = game.turns.at(-1)
  const kind = tab === 'bag' ? 'item' : tab === 'spells' ? 'spell' : null
  return (
    kind !== null &&
    !!turn &&
    staged.value &&
    !turn.restored &&
    turn.id !== flownTurn &&
    (turn.gained.some((chip) => chip.kind === kind) ||
      (kind === 'item' && !!turn.changed?.length))
  )
})
watch(
  () => flights.owes('item'),
  (owing) => {
    if (!owing) game.showLandedDots('bag')
  },
)
watch(
  () => flights.owes('spell'),
  (owing) => {
    if (!owing) game.showLandedDots('spells')
  },
)
onUnmounted(() => {
  game.setDotGate(null)
  game.showLandedDots()
})
watch(
  () => {
    const turn = game.turns.at(-1)
    return turn && !game.groupHeld('stock') ? turn.id : null
  },
  (id) => {
    const turn = game.turns.at(-1)
    if (id === null || !turn || id === owedTurn) return
    owedTurn = id
    if (staged.value && !turn.restored && turn.id !== flownTurn)
      flights.owe(turn.gained, turn.changed)
  },
)
// On the picture stage, a turn's lost items leave the Bag first, then its
// gained items and spells (each after the narration, as its thing leaves the
// picture) fly to the Bag and Spells buttons (the quest news after a learnt
// spell waits until they have landed), once the turn
// lets go of them (as their counts change) and the middle of the picture is
// clear: no news or arrival told or waiting there, no change of scene, and no
// pop-up over it.
watch(
  () => {
    const turn = game.turns.at(-1)
    const clear =
      arrival.turnId === null && scene.turn === null && !game.showModal
    return turn && clear && !game.groupHeld('stock') ? turn.id : null
  },
  (id) => {
    const turn = game.turns.at(-1)
    if (id === null || !turn || id === flownTurn) return
    flownTurn = id
    // A turn a load brought back flew its things when it was played.
    const leaving = turn.lost.filter((chip) => chip.kind === 'item')
    if (
      staged.value &&
      !turn.restored &&
      (turn.gained.length || leaving.length || turn.changed?.length)
    )
      // A thing that lay in the picture leaves it as its own name comes up.
      flights.launch(
        turn.gained,
        leaving,
        motionReduced(),
        (flight) => {
          // The rail shows the side the thing is flying to, opened if it was put away.
          // A lesson still to come moves the strap itself, as its note appears.
          if (!tutorial.holdsStrap(flight.kind))
            belt.bringBack(flight.kind === 'item' ? 'bag' : 'spells')
          if (flight.areaId) game.releaseGain(flight.areaId)
        },
        turn.changed,
      )
    else {
      game.releaseGains()
      // It will not fly (the stage went away meanwhile): the lists show it now.
      flights.forgive(turn.gained, turn.changed)
      game.showLandedDots()
    }
    // The quest news (and the narrator) held back for a learnt spell's name
    // to fly come on once every name has landed.
    flights.whenIdle(() => arrival.releaseNews())
  },
)
// A command typed while gains are still to fly cuts the telling short, flies
// them one after another at once, and only then runs.
game.setGainFlusher((then) => {
  const turn = game.turns.at(-1)
  // The newest turn's gains that have not flown yet (its narration is still told, or its news).
  const unflown =
    !!turn &&
    staged.value &&
    !turn.restored &&
    turn.id !== flownTurn &&
    (turn.gained.length > 0 ||
      (turn.changed?.length ?? 0) > 0 ||
      turn.lost.some((chip) => chip.kind === 'item'))
  if (!game.heldGains.length && !flights.current && !unflown) return false
  presentation.skipTelling()
  void nextTick(() => flights.whenIdle(then))
  return true
})
onUnmounted(() => game.setGainFlusher(null))

// The picture and music follow the room at once on the picture stage.
watch(staged, (on) => game.setScenePicture(on), { immediate: true })
onUnmounted(() => game.setScenePicture(false))

/** Whether the game's "less motion" setting (or the system's) is on: no change of scene. */
function motionReduced(): boolean {
  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue('--lq-motion')
      .trim() === '0'
  )
}

/**
 * A press on something in a held panel (room card, map, journal, the exits
 * bar) only brings the panels up to date; the player presses again to act.
 * The stage buttons are not a held panel: they open their windows at once.
 */
function onPanelPress(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null
  if (!target?.closest('[data-panel] :is(button, a, [role="button"])')) return
  // A press during a change of scene (or before a talk's) brings the new room up first.
  presentation.bringSceneUp()
  // The room name and its pills (Hint among them) act on the first press, wherever they stand: a pill cuts an arrival short and sends its command.
  if (target.closest('.lq-name-btn, .lq-pill')) return
  if (!presentation.catchUpPanels()) return
  event.stopPropagation()
  event.preventDefault()
}

// Each quest card's chime rings when the card shows: as the narration reaches
// it, or at once with its turn (cards shown together ring once). News told in
// the middle rings as each piece comes up instead. A new turn
// shows the previous one whole, so chimes still owed ring then.
let chimeTurn: { id: number; cards: number } | null = null
let stopChime: (() => void) | null = null
watch(
  () => game.turns.at(-1)?.id,
  () => {
    stopChime?.()
    stopChime = null
    if (chimeTurn)
      game.ringQuestSounds(
        chimeTurn.id,
        Array.from({ length: chimeTurn.cards }, (_, index) => index),
      )
    const turn = game.turns.at(-1)
    const cards = turn?.quests?.length ?? 0
    chimeTurn = turn && cards ? { id: turn.id, cards } : null
    if (!turn || !cards) return
    // News told in the middle rings as each piece comes up (below).
    if (arrival.told.includes(turn.id)) return
    const first = firstQuestUnit(turn)
    stopChime = watch(
      () =>
        Array.from({ length: cards }, (_, index) =>
          narration.revealed(turn.id, first + index),
        ),
      (shown) => {
        const now = shown.flatMap((on, index) => (on ? [index] : []))
        game.ringQuestSounds(turn.id, now)
      },
      { immediate: true },
    )
  },
)

// A piece of news told in the middle rings as it comes up: a spell's own
// sound, or a quest's chime or fanfare. The same piece up again (its part is
// rebuilt when the narrator ends) rings nothing.
let ringedNews = ''
/** The last turn whose spell sound has rung (its news came up, or was cut short). */
let spellRungTurn: number | null = null
watch(
  () => arrival.newsUp,
  (up) => {
    if (!up) {
      ringedNews = ''
      return
    }
    const key = `${up.turnId}-${up.spell ? 'spell' : 'quest'}-${up.index}`
    if (key === ringedNews) return
    ringedNews = key
    if (up.spell) {
      spellRungTurn = up.turnId
      game.ringSpellSound()
    } else game.ringQuestSounds(up.turnId, [up.index])
  },
)

// News cut short before its spell came up (a hold on the held news,
// a new command) still rings the spell's sound as it goes, as the quest cards
// still ring theirs. A turn no longer in the story (a new game, or a load,
// which brings back the save's story in its place) rings nothing.
watch(
  () => {
    const turn = game.turns.at(-1)
    return turn?.spells?.length && arrival.newsPending(turn.id) ? turn.id : null
  },
  (_pending, before) => {
    if (before === null || before === undefined || before === spellRungTurn)
      return
    if (!game.turns.some((turn) => turn.id === before && turn.spells?.length))
      return
    spellRungTurn = before
    game.ringSpellSound()
  },
)

// Show a new turn from its start (jsdom has no scrollIntoView). A command
// run from another section (Use, Cast, Go) first brings the story back, and
// focus moves to the actions as the pressed button has gone (likewise for
// the folded bar's exit buttons, which change with the room). Follows the
// newest turn's id: at the turn cap the count stops changing.
watch(
  () => game.turns.at(-1)?.id,
  async () => {
    endLanding()
    const away = !wide.value && section.value !== 'story'
    section.value = 'story'
    await nextTick()
    const latest = newestTurnEl()
    // A held story is moved only through `moveStory`, which knows where it belongs.
    if (storyHeld.value && latest && storyEl.value)
      moveStory(
        latest.getBoundingClientRect().top -
          storyEl.value.getBoundingClientRect().top +
          storyEl.value.scrollTop,
        false,
      )
    else latest?.scrollIntoView?.({ block: 'start' })
    // Opened at its start, the story no longer rests at its foot.
    noteFoot()
    updateMoreBelow()
    // The cursor goes back to the typing box when the new turn took it away.
    const lost = document.activeElement === document.body
    if ((away || lost) && !game.showModal) focusTypingBox()
  },
  { flush: 'post' },
)

/**
 * Bring the newest line said in the one column whole into view, pushing the
 * older lines up to the foot of the story (rq-r7ct): never so far that its
 * own top leaves, and never back (`footTop`). So the lines fading away
 * above it never move what still shows. A story being read is moved by its
 * follow instead, and nothing moves while the story is out of sight (another
 * section is open) or no line is said.
 */
async function showNewestLine(): Promise<void> {
  await nextTick()
  const story = storyEl.value
  const said = speech.visible.at(-1)
  if (
    !column.value ||
    storyHeld.value ||
    section.value !== 'story' ||
    !story ||
    !said
  )
    return
  lineShown = said.key
  const top = footTop(story)
  if (top === null) return
  if (top > story.scrollTop) moveStory(top, false)
  noteFoot()
  updateMoreBelow()
}

/**
 * Where the story rests at its foot, the room kept below the newest line too
 * (a pane short of its foot would close that gap as the rows above it go,
 * moving what still shows), but never past that line's top. Null while no
 * line said is drawn in the story.
 */
function footTop(story: HTMLElement): number | null {
  const said = speech.visible.at(-1)
  const newest =
    said &&
    story.querySelector<HTMLElement>(
      `[data-turn="${said.turnId}"] [data-key="line-${said.unit}-${said.firstWord}"]`,
    )
  if (!newest) return null
  const pane = story.getBoundingClientRect()
  const line = newest.getBoundingClientRect()
  const paddingTop = parseFloat(getComputedStyle(story).paddingTop) || 0
  return Math.min(
    story.scrollHeight - story.clientHeight,
    story.scrollTop + line.top - (pane.top + paddingTop),
  )
}

/** Whether the story rests at its foot, so stays there as its content changes size (`keepAtFoot`). */
let atFoot = false

/** Note whether the story is at its foot: the player scrolling back leaves it. */
function noteFoot(): void {
  const story = storyEl.value
  atFoot =
    !!story && story.scrollTop >= story.scrollHeight - story.clientHeight - 1
}

/**
 * Keep the one column at its foot (never past the newest line's top) while
 * its content changes size (a run's name stepping down to its next line takes
 * room), so the lines still showing stay where they are.
 */
function keepAtFoot(): void {
  const story = storyEl.value
  if (!atFoot || !column.value || !story || section.value !== 'story') return
  // A window crossing lands the story where the player was reading instead.
  if (resizeLanding.landing) return
  const top = footTop(story)
  // Also while a turn is read: `moveStory` tells the follow where it belongs.
  if (top !== null && Math.abs(top - story.scrollTop) > 1) moveStory(top, false)
}

// A line has left sight (or come back, or taken its room away): once the
// columns have drawn the change (a run's name stepping down), keep the story
// at its foot before the next frame, so what still shows never moves, not even
// for a frame.
watch(() => fading.ledger.version.value, keepAtFoot, { flush: 'post' })

/** The story scrolled: what is below, and whether it is still at its foot. */
function onStoryScroll(): void {
  updateMoreBelow()
  noteFoot()
}
/** The key of the newest line last brought into view (`showNewestLine`). */
let lineShown: number | undefined
// Each new line (also the rest of a talk shown at once by a press or a skip,
// which so ends at its last line) brings the newest line into view, and so
// does the story shown again after another section, if a line was said
// meanwhile: a player who scrolled back to read keeps their place otherwise.
watch(() => speech.visible.at(-1)?.key, showNewestLine, { flush: 'post' })
watch(section, (now) => {
  if (now === 'story' && speech.visible.at(-1)?.key !== lineShown)
    void showNewestLine()
})

// The quest chime and fanfare (sound settings apply).
game.setAudioPlayer(useAudio())
const music = useActMusic()

// --- Game menu, Stats and Help (dialogs the player opens) ---
const gameDialog = ref<'menu' | MenuKind | null>(null)

// --- Pressing a thing on the picture, or a picture on the belt: a ring of what can be done with it ---
/** The ring that is open: what it is round (a thing of the room, or a picture on the belt), the spot pressed and the picture's size, in the stage's pixels. */
const ring = ref<{
  thing: RingSubject
  from: 'room' | 'belt'
  at: { x: number; y: number }
  bounds: { w: number; h: number }
  /** A press the game refused, with its command and why: the ring stays open with that button marked (rq-doxb). */
  failed?: { command: string; reason: string }
  /** The part of the picture that can be seen, in the stage's pixels: the layer the ring is drawn in. */
  layer: { left: number; top: number; width: number; height: number }
} | null>(null)
const stageEl = ref<HTMLElement | null>(null)

// Whoever talks stands at the lower right of the picture (never on a phone), and the words keep beside them.
const speaker = useStageFigure(fading.ledger)
/** The stage's size in px, for the figure (0 until it is laid out). */
const stageSize = ref({ width: 0, height: 0 })
/** Whether this screen stands the speaker on its picture, once measured: not a phone, nor a picture as narrow as one. */
const figureShown = computed(
  () =>
    staged.value && !phone.value && stageSize.value.width >= FIGURE_MIN_STAGE,
)
/** Measure the stage, while it is on screen. */
function measureStage(): void {
  const el = stageEl.value
  if (el?.clientWidth)
    stageSize.value = { width: el.clientWidth, height: el.clientHeight }
}
const stageResize = useSizeWatch(measureStage)
watch(
  stageEl,
  (el) => {
    stageResize.retarget(...(el ? [el] : []))
    measureStage()
  },
  { flush: 'post' },
)
/** The figure's size, and how high it stands: above the belt, as the words do. */
const figureStyle = computed(() => {
  const { width, height } = stageSize.value
  const size = figureWidth(width, height)
  return {
    ...(size ? { width: `${size}px` } : {}),
    bottom: `${beltBottom.value + beltHeight.value + 8}px`,
  }
})
/** How far from the picture's right edge the words end to stay clear of the figure (0 for no figure). */
const speakerRoom = computed(() =>
  figureShown.value && speaker.room.value
    ? figureRoom(stageSize.value.width, stageSize.value.height)
    : 0,
)

/**
 * Something holds the marks and names away: no placed thing, a change of
 * scene, the ending, or a dialog, menu or ring that is open.
 */
function namesBlocked(): boolean {
  return (
    !staged.value ||
    game.roomAreas.things.length === 0 ||
    scene.phase !== 'idle' ||
    !!game.ending ||
    dialogOpen() ||
    !!ring.value
  )
}

/** An input over the picture that counts (a mouse move, a tap, a key): the marks and names come in, or stay up another 4 seconds. */
function bumpNames(): void {
  if (!namesBlocked()) names.bump()
}

/** A key outside the command line brings the marks and names in. */
function onNamesInputKey(event: KeyboardEvent): void {
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable]')) return
  bumpNames()
}

/** The touch press that began on the picture itself; its click decides whether it was a tap that counts. */
let touchOnPicture = false

/** A touch press on the stage: a tap on the picture counts, once its click shows it opened no ring. */
function onStageTouch(event: PointerEvent): void {
  touchOnPicture =
    event.pointerType === 'touch' &&
    event.target instanceof Element &&
    !!event.target.closest('.lq-stage-picture')
}

/** A tap on the picture (touch, on a phone or a touch laptop) brings the marks and names in, unless it opened a thing's ring: then only the ring, and the marks come in as it closes. */
function tapOnPicture(): void {
  const counts = touchOnPicture
  touchOnPicture = false
  if (counts && !ring.value) bumpNames()
}

/** The room and the conversation as they are now: what a ring's choice may change. */
function whereWeAre(): { room: string; talk: typeof speech.conversation } {
  return { room: game.roomName, talk: speech.conversation }
}

/**
 * A thing's ring has closed (a tap or click outside it, Escape, or a choice in
 * it): the marks and names come in, unless the choice began a talk, a change of
 * scene or the ending, or moved the player to another room (which arrives
 * clean). `before` is where we were when a choice sent its command.
 */
function ringClosed(before?: ReturnType<typeof whereWeAre>): void {
  void nextTick(() => {
    if (before) {
      const now = whereWeAre()
      if (now.room !== before.room) return
      if (now.talk !== null && now.talk !== before.talk) return
    }
    bumpNames()
  })
}
/** The belt of pictures, for focus. */
const beltEl = ref<InstanceType<typeof BeltOfPictures> | null>(null)
/** What the Actions row would offer now: the ring reads the same lists. */
const ringContext = computed<ActionContext>(() => ({
  roomItems: game.items,
  characters: game.characters,
  inventory: game.bagEntries,
  spells: game.spellEntries,
  exits: game.exits,
  wares: game.roomWares,
  canOpen: game.canOpen,
  sayWords: game.sayWords,
}))
/** The actions on the open ring, read live so what is gone leaves it. */
const ringItems = computed(() => {
  const open = ring.value
  if (!open) return []
  if (open.from === 'belt') {
    const placed = game.roomAreas.things.filter(
      (thing) => thing.kind !== 'exit',
    ).length
    return carriedRing(open.thing, ringContext.value, placed)
  }
  return ringActions(open.thing as AreaThing, ringContext.value)
})
/** A press of `kind` as `decidePointerPress` hears it: the story's state now, with the details of this press in `over`. */
function pressOf(
  kind: PressKind,
  over: Partial<PointerPress> = {},
): PointerPress {
  return {
    kind,
    scene: scene.turn !== null,
    sceneChange: speech.sceneChange !== null,
    telling: telling.value,
    acceptInput: game.acceptInput,
    sceneBusy: scene.phase !== 'idle',
    blocked: dialogOpen(),
    way: false,
    hand: belt.hand !== null,
    taken: false,
    onControl: false,
    ...over,
  }
}

/**
 * Decide a press of `kind` and carry out the answers that need nothing of the
 * press itself (a scene brought up, a way gone, the words hurried or the
 * narrator tapped on). `way` is the direction pressed, for `go-way`. The
 * answer comes back so a thing or a belt picture can take its ring or hand.
 */
function pressOn(
  kind: PressKind,
  over: Partial<PointerPress> = {},
  way: string | null = null,
): PointerPressAction {
  const { action } = decidePointerPress(pressOf(kind, over))
  switch (action) {
    case 'continue-scene':
      presentation.continueScene()
      break
    case 'scene-now':
      speech.changeSceneNow()
      break
    case 'go-way':
      if (way !== null) goWay(way)
      break
    case 'hurry':
      speech.revealAll()
      narration.tap()
      break
    case 'tap':
      narration.tap()
      break
  }
  return action
}

/** Where a ring pressed at `at` (in the window) is drawn: in the part of the picture the typing box and phone plate leave, so no button or name hides under them. */
function ringPlacement(
  stage: DOMRect,
  at: { x: number; y: number },
): Pick<NonNullable<typeof ring.value>, 'at' | 'bounds' | 'layer'> {
  const covers = [
    ...(stageEl.value?.parentElement?.querySelectorAll<HTMLElement>(
      '.lq-stage-box, .lq-phone-plate',
    ) ?? []),
  ].map((el) => el.getBoundingClientRect())
  const seen = visibleBox(stage, covers)
  return {
    at: { x: at.x - seen.left, y: at.y - seen.top },
    bounds: { w: seen.width, h: seen.height },
    layer: {
      left: seen.left - stage.left,
      top: seen.top - stage.top,
      width: seen.width,
      height: seen.height,
    },
  }
}

/** Bumped when the window is resized, so the caption is placed again. */
const windowTick = ref(0)
/** The window changed size: the caption follows the belt. */
function onWindowResize(): void {
  windowTick.value++
}
onMounted(() => window.addEventListener('resize', onWindowResize))
onUnmounted(() => window.removeEventListener('resize', onWindowResize))
/** The belt picture whose caption shows, as the belt says. */
const beltCaption = ref<BeltPicture | null>(null)
/** The top of the open ring's highest button, in its layer's pixels, as the ring says. */
const ringTop = ref<number | null>(null)
watch(ring, (open) => {
  if (!open) ringTop.value = null
})
/**
 * Where the caption lies: centred over the belt, one line higher while a Hide
 * or Show button stands above the belt (over the words, like the ring); while
 * a ring opened from the belt is up, above that ring's top, so it never lies
 * over the ring.
 */
function captionStyle(): Record<string, string> {
  void windowTick.value
  const parent = stageEl.value?.parentElement?.getBoundingClientRect()
  const belt = beltEl.value?.root?.getBoundingClientRect()
  if (!parent || !belt) return { visibility: 'hidden' }
  const left = `${belt.left + belt.width / 2 - parent.left}px`
  const stage = stageEl.value?.getBoundingClientRect()
  if (ring.value?.from === 'belt' && ringTop.value !== null && stage) {
    const top = stage.top + ring.value.layer.top + ringTop.value
    return { left, bottom: `${parent.bottom - top + 6}px` }
  }
  const lift = showHide.value || showTab.value ? ' + var(--lq-hide-line)' : ''
  return {
    left,
    bottom: `calc(${parent.bottom - belt.top + 6}px${lift})`,
  }
}

/**
 * How far up from the foot of the open ring's layer the belt covers it, with
 * the Hide or Show button standing above the belt, on a ring opened from the
 * belt (0 on a ring opened on the picture): the ring's reason line stands
 * above that, clear of the belt's pictures and of that button (rq-te96).
 */
function ringFootClear(): number {
  void windowTick.value
  const open = ring.value
  if (open?.from !== 'belt') return 0
  const stage = stageEl.value?.getBoundingClientRect()
  const belt = beltEl.value?.root?.getBoundingClientRect()
  if (!stage || !belt) return 0
  const top = Math.min(
    belt.top,
    ...[hideEl.value, tabEl.value].flatMap((el) =>
      el ? [el.getBoundingClientRect().top] : [],
    ),
  )
  const foot = stage.top + open.layer.top + open.layer.height
  return Math.max(0, foot - top)
}

/** A thing of the picture is pressed, at `at` in the window by `event` (whose click is then marked taken, when what is in hand is sent): send what is in hand to it, or open its ring, if the game takes a move and the words have settled. `onMark` says the press is on the thing's own mark or name, which may stand over another way. */
function onAreaPress(
  thing: AreaThing,
  at: { x: number; y: number },
  onMark = false,
  event?: MouseEvent,
): void {
  const box = stageEl.value?.getBoundingClientRect()
  if (!box || !staged.value) return
  // A way out smaller than the thing it lies on is the press's: the stage takes it (`onPicturePress`).
  // A press on a thing's own mark or name is its thing's, wherever the mark stands.
  const wayUnder = !onMark && !!areaNamesEl.value?.wayAt(at.x, at.y)
  const answer = pressOn('thing', { way: wayUnder })
  if (answer === 'send-hand' && belt.hand) {
    if (event) takenClicks.add(event)
    sendHand(handCommand(belt.hand, thing))
  } else if (answer === 'open-ring') {
    ring.value = {
      thing,
      from: 'room',
      ...ringPlacement(box, at),
    }
  }
}

/** A press from a thing's button on the picture; one pressed only by its name (`byName`) is a press on its dot (with no dot to be found, as when the words leave no free spot near it, it stays where the button says). */
function onHitPress(
  thing: AreaThing,
  at: { x: number; y: number },
  byName: boolean,
  event: MouseEvent,
): void {
  const mark = byName ? areaNamesEl.value?.markOf(thing.areaId) : null
  onAreaPress(thing, mark ?? at, byName, event)
}

/** What the pointer is over while a belt picture is dragged: a pocket of the belt, a thing or person of the picture (not a way out), or nothing. */
function dragTarget(x: number, y: number): DragOver | null {
  const under = document.elementFromPoint?.(x, y)
  const pocket = under?.closest<HTMLElement>('[data-belt-pic]')
  if (pocket?.dataset.beltPic) {
    const picture = beltEl.value?.pictureFor(pocket.dataset.beltPic)
    return picture
      ? {
          from: 'belt',
          key: picture.key,
          name: picture.name,
          label: picture.label,
          kind: picture.kind,
        }
      : null
  }
  // A way out lying under the pointer is a miss, as a press there walks.
  if (areaNamesEl.value?.wayAt(x, y)) return null
  const mark = under?.closest<HTMLElement>(
    '[data-area-press], [data-area-mark], [data-area-name]',
  )
  // A thing's button may lie over the thing meant (`nameAt`); a mark or name is its own.
  const areaId = mark?.dataset.areaPress
    ? (areaNamesEl.value?.thingAt(x, y) ?? mark.dataset.areaPress)
    : (mark?.dataset.areaMark ?? mark?.dataset.areaName)
  const thing = game.roomAreas.things.find((t) => t.areaId === areaId)
  if (!thing || thing.kind === 'exit') return null
  return {
    from: 'room',
    areaId: thing.areaId,
    name: thing.name,
    label: thing.label,
  }
}

/** A picture of the belt that is gliding back to its pocket after a miss. */
const returning = ref<{
  hand: Hand
  pocketKey: string
  x: number
  y: number
  touch: boolean
  to: { x: number; y: number }
} | null>(null)

/** A drag ended: a drop on a target sends its command as a typed one; anything else sends nothing and the picture glides back, and either way keys go on quietly from the dragged picture with no caption (a mouse resting on a bag picture still points at it). */
function onDragEnd(end: DragEnd): void {
  if (end.command) {
    sendFrom(end.command, `belt:${end.pocketKey}`)
    return
  }
  // Keys go on quietly from the dragged picture, and the press's caption goes.
  focusAfterRing(`belt:${end.pocketKey}`, true, true)
  const pocket = beltEl.value?.root?.querySelector<HTMLElement>(
    `[data-belt-pic="${end.pocketKey}"]`,
  )
  const box = pocket?.getBoundingClientRect()
  if (!box) return
  returning.value = {
    hand: end.hand,
    pocketKey: end.pocketKey,
    x: end.at.x,
    y: end.at.y,
    touch: end.pointerType === 'touch',
    to: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
  }
}
const beltDrag = useBeltDrag({ hitTest: dragTarget, onEnd: onDragEnd })

/** A belt picture was pulled off its pocket: it lifts if the game takes a move and the words have settled (as the wheel would open); a thing already in hand is put down first. */
function onBeltLift(
  picture: BeltPicture,
  at: { x: number; y: number; pointerType: string },
): void {
  if (!staged.value || returning.value) return
  // A drag is Use with… or Cast on… by another way, which a lesson leaves shut.
  if (isLesson(tutorialNote.value)) return
  const { action } = decidePointerPress(pressOf('belt'))
  if (action !== 'open-ring' && action !== 'send-hand') return
  ring.value = null
  belt.emptyHand()
  beltDrag.lift(picture, at)
}

/** What drags, or glides back, drawn at the pointer. */
const ghost = computed(() => {
  const drag = beltDrag.drag.value
  if (drag)
    return {
      hand: drag.hand,
      x: drag.x,
      y: drag.y,
      pill: dragPill(drag.hand, drag.over),
      overTarget: drag.over?.from === 'room',
      touch: drag.pointerType === 'touch',
      to: null,
    }
  const back = returning.value
  if (!back) return null
  return {
    hand: back.hand,
    x: back.x,
    y: back.y,
    pill: dragPill(back.hand, null),
    overTarget: false,
    touch: back.touch,
    to: back.to,
  }
})
/** The picture in window pixels, which the pill stays inside. */
function ghostBounds(): {
  left: number
  top: number
  right: number
  bottom: number
} {
  const box = stageEl.value?.getBoundingClientRect()
  return {
    left: box?.left ?? 0,
    top: box?.top ?? 0,
    right: box?.right ?? window.innerWidth,
    bottom: box?.bottom ?? window.innerHeight,
  }
}
/** The pocket lit while a thing is over it (and letting go would use it there). */
const dragOverPocket = computed(() => {
  const drag = beltDrag.drag.value
  const over = drag?.over
  return drag && over?.from === 'belt' && dragCommand(drag.hand, over)
    ? (over.key ?? null)
    : null
})
/** The thing of the picture the dragged picture is over. */
const dragOverArea = computed(() => {
  const over = beltDrag.drag.value?.over
  return over?.from === 'room' ? (over.areaId ?? null) : null
})
// A drag ends, as a miss, when the game moves on under it.
watch(
  () =>
    [game.acceptInput, scene.phase, game.showModal, gameDialog.value] as const,
  () => beltDrag.cancel(),
)

/** A picture of the belt is pressed, at `at` in the window: another thing for what is in hand, or its own ring. While the words are told it hurries them instead. */
function onBeltPress(picture: BeltPicture, at: { x: number; y: number }): void {
  const box = stageEl.value?.getBoundingClientRect()
  if (!box || !staged.value) return
  const answer = pressOn('belt')
  if (answer === 'send-hand' && belt.hand) {
    const command = pressedOnBelt(belt.hand, picture)
    if (command) sendHand(command)
  } else if (answer === 'open-ring') {
    ring.value = {
      thing: subjectOf(picture),
      from: 'belt',
      ...ringPlacement(box, at),
    }
  }
}

/** Where focus returns to when the ring or the hand is gone: the thing or picture, or if it has gone the show button (for the belt, its first picture). `quiet` (a command was sent, or a drag ended) brings back no belt caption; `keepPointing` leaves a mouse resting on a bag picture pointing at it. */
function focusAfterRing(
  areaId: string,
  quiet = false,
  keepPointing = false,
): void {
  if (areaId.startsWith('belt:')) {
    const key = areaId.slice('belt:'.length)
    if (beltEl.value?.has(key))
      void beltEl.value.focusPicture(key, quiet, keepPointing)
    else void beltEl.value?.focusBelt(quiet)
    return
  }
  const thing = stageEl.value?.querySelector<HTMLElement>(
    `[data-area-press="${areaId}"]`,
  )
  thing?.focus({ preventScroll: true })
}

/** Close the ring; Escape puts focus back on the thing. */
function closeRing(byKey: boolean): void {
  const id = ring.value?.thing.areaId
  ring.value = null
  ringClosed()
  if (byKey && id) void nextTick(() => nextTick(() => focusAfterRing(id)))
}

/**
 * Send a command as a typed one, with the ring and the hand put away, and put focus back on `id`'s thing (or the belt's first picture, once it has gone), quietly: no belt caption stands over what the command does.
 * With `pressedOn` (a press from the ring) and a refusal from the game, the ring instead stays open on that thing with the pressed button marked and focus left where it is (rq-doxb); a press held back behind a gain still flying is refused when it is played, and the ring then opens again on its thing, unless another ring was opened meanwhile (rq-pj11).
 */
function sendFrom(
  command: string,
  id: string | undefined,
  pressedOn?: NonNullable<typeof ring.value>,
): void {
  const wasOpen = ring.value !== null
  const before = whereWeAre()
  ring.value = null
  belt.emptyHand()
  // The game refused a press from the ring: the ring stays open on its thing, the button marked and the reason said (rq-doxb).
  // Refused at once, focus stays where it was; refused once a gain still flying has landed (rq-pj11), the ring comes back and nothing more moves focus.
  let refused = false
  game.submitCommand(
    command,
    pressedOn &&
      ((reason: string): void => {
        refused = true
        // A ring the player opened while the press waited is theirs now: the late refusal is only heard.
        if (ring.value !== null) return
        pendingFocus = null
        clearTimeout(pendingTimer)
        ring.value = { ...pressedOn, failed: { command, reason } }
      }),
  )
  if (refused) return
  if (wasOpen) ringClosed(before)
  if (!id) return
  void nextTick(() => nextTick(() => focusAfterRing(id, true)))
  // The thing may go with the answer (taken, used up): focus then moves on.
  pendingFocus = id
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => (pendingFocus = null), 600)
}

/** Send the ring's command. */
function runRing(command: string): void {
  const open = ring.value
  sendFrom(command, open?.thing.areaId, open ?? undefined)
}

/** Send what the hand was holding; focus goes back to its picture on the belt, or the belt's first picture if it has gone. */
function sendHand(command: string): void {
  sendFrom(command, handFrom ?? undefined)
}

/** The ring's Use with… or Cast on…: close it and put the thing or spell in hand; focus goes to ✕ Cancel (the picture's things take no keyboard focus). */
function takeInHand(verb: HandVerb): void {
  const open = ring.value
  ring.value = null
  if (!open) return
  ringClosed()
  belt.takeInHand({
    kind: open.thing.kind === 'spell' ? 'spell' : 'item',
    name: open.thing.name,
    label: open.thing.label,
    verb,
  })
  handFrom = open.thing.areaId
  // The things on the picture take no keyboard focus, so the keyboard waits on the hand's Cancel.
  void nextTick(() =>
    nextTick(() =>
      stageEl.value
        ?.querySelector<HTMLElement>('[data-hand-cancel]')
        ?.focus({ preventScroll: true }),
    ),
  )
}

/** The belt picture the hand was taken from, where focus returns to when the hand is put down. */
let handFrom: string | null = null

/** Put the hand down without sending anything; focus goes back to the picture it was taken from. */
function cancelHand(): void {
  const id = handFrom
  belt.emptyHand()
  if (id) void nextTick(() => nextTick(() => focusAfterRing(id)))
}

/** The thing a command was run from, while focus may still need to find it or the show button. */
let pendingFocus: string | null = null
let pendingTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => [game.turns.length, game.roomAreas.things] as const,
  () => {
    if (pendingFocus === null) return
    const active = document.activeElement
    if (!active || active === document.body || !active.isConnected)
      focusAfterRing(pendingFocus, true)
  },
  { flush: 'post' },
)
onUnmounted(() => clearTimeout(pendingTimer))

// The ring closes when the move is no longer the game's to take, the room or scene changes, a pop-up or panel comes over, or its thing leaves.
watch(
  () =>
    [
      game.acceptInput,
      scene.phase,
      game.showModal,
      game.showTitle,
      gameDialog.value,
      section.value,
      game.roomName,
      staged.value,
    ] as const,
  () => {
    ring.value = null
  },
)
watch(
  () => game.roomAreas.things,
  (things) => {
    const open = ring.value
    if (
      open &&
      open.from === 'room' &&
      !things.some((t) => t.areaId === open.thing.areaId)
    )
      ring.value = null
  },
)
// A ring on the belt closes when its picture leaves the belt.
watch(
  () => [game.bagEntries, game.spellEntries] as const,
  () => {
    const open = ring.value
    if (open?.from === 'belt' && !beltEl.value?.has(open.thing.areaId.slice(5)))
      ring.value = null
  },
  { flush: 'post' },
)

// The hand is put down, nothing sent, when the game moves on: any command (ours included), a way out, a change of scene, a pop-up or dialog, a new game, load or act, or the thing or spell in hand being lost.
watch(
  () =>
    [
      stageKey.value,
      scene.phase,
      game.showModal,
      game.showTitle,
      gameDialog.value,
      game.roomName,
      game.turns.at(-1)?.id,
      staged.value,
    ] as const,
  () => belt.emptyHand(),
)
watch(
  () => [game.bagEntries, game.spellEntries] as const,
  ([bag, spells]) => {
    const held = belt.hand
    if (!held) return
    const carried = (held.kind === 'item' ? bag : spells).map(
      (entry) => parseCountedName(entry).name,
    )
    if (!carried.includes(held.name)) belt.emptyHand()
  },
)

/** Help has nothing to select: the arrows scroll it. */
const HELP_KEYS: KeyHint[] = [
  { keys: ['↑', '↓'], word: 'scroll' },
  { keys: ['Esc'], word: 'back' },
]
const INFO_TITLES: Record<InfoKind, string> = { help: 'Help' }
let dialogOpener: HTMLElement | null = null
/** The menu entry a window or the quit question was opened from, which gets focus when it closes and the menu comes back. */
const menuEntry = ref<MenuEntry | null>(null)

/** Open the menu (a button, Escape), or a window from it (then its entry is remembered). */
function openGameDialog(kind: 'menu' | MenuKind): void {
  if (!gameDialog.value)
    dialogOpener = document.activeElement as HTMLElement | null
  menuEntry.value = kind === 'menu' ? null : kind
  if (kind === 'menu') focusMenuEntry.value = null
  gameDialog.value = kind
}

/** Whether a window is one of the journey's: the Journal, the Quests or the map. */
function isJourney(kind: 'menu' | MenuKind | null): kind is JourneyKind {
  return kind === 'journal' || kind === 'quests' || kind === 'map'
}

/**
 * Whether the journey's `kind` opens as a window here: the map everywhere;
 * the journal on the picture stage; the quests on the laptop's (and the
 * sideways phone's) stage. Elsewhere it is a section of the page.
 */
function paneFor(kind: JourneyKind): boolean {
  if (kind === 'map') return true
  return kind === 'journal' ? staged.value : wide.value
}

/** The quest whose window was opened from the Quests window, whose row takes focus when it closes. */
const pickedQuest = ref<string | null>(null)
watch(
  () => game.shownQuest,
  (name) => {
    if (name && gameDialog.value === 'quests') pickedQuest.value = name
  },
)

/**
 * Open a window of the journey from the game, or in place of the one showing:
 * one the menu opened still comes back to the menu, on the new one's tile.
 */
function openJourney(kind: JourneyKind): void {
  if (!gameDialog.value) {
    dialogOpener = document.activeElement as HTMLElement | null
    menuEntry.value = null
  } else if (menuEntry.value) menuEntry.value = kind
  pickedQuest.value = null
  // On a tall screen the journal lies over the story: the story is the section behind it.
  if (kind === 'journal') section.value = 'story'
  gameDialog.value = kind
}

/** Close the journey's window, if one is up, without coming back to anything. */
function putPaneAway(): void {
  if (!isJourney(gameDialog.value)) return
  gameDialog.value = null
  menuEntry.value = null
  focusMenuEntry.value = null
}

/** The screen changed: a window that is a section of the page here goes. */
function putSectionsPaneAway(): void {
  if (isJourney(gameDialog.value) && !paneFor(gameDialog.value)) putPaneAway()
}

// A turn played (from a name in the Journal) closes it; the turn then plays on the stage.
watch(
  () => game.turns.at(-1)?.id,
  () => {
    if (gameDialog.value === 'journal') putPaneAway()
  },
)

/** The room plate's "⟲ Journal" (a tall screen): closing comes back to the button. */
function openJournalFromPlate(): void {
  plate.value?.focusStoryButton()
  openJourney('journal')
}

/**
 * An entry of the menu: its window opens in the menu's place, and closing it
 * comes back to the menu, focus on its entry. The journal or the quests that
 * are a section of the page here show that section instead.
 */
function openFromMenu(kind: MenuKind): void {
  if (kind === 'feedback') {
    void openFeedback()
    return
  }
  if ((kind === 'journal' || kind === 'quests') && !paneFor(kind)) {
    // A section of the page, which stays: nothing to come back from.
    void closeAllGameDialogs()
    section.value = kind === 'journal' ? 'story' : 'quests'
    return
  }
  if (kind === 'journal') section.value = 'story'
  pickedQuest.value = null
  openGameDialog(kind)
}

/**
 * J, Q and M: the journal, the quests and the bigger map, as the menu's tiles
 * open them. In the game, or with one of the three windows up, the key opens
 * its window in place of the one showing, and the key of the one showing
 * closes it; where the quests or the journal are a section of the page the
 * key shows that section. In the menu they open what its tile does (with the
 * latch the tile's choice sounds), so closing comes back to it. Not in a
 * text field, not with Ctrl, ⌘ or Alt, and not while the title, a chapter, the
 * quit question, a quest, feedback, another window, a name's menu, the end or
 * a ring is up.
 */
function onJourneyKey(event: KeyboardEvent): void {
  const kinds: Record<string, JourneyKind> = {
    j: 'journal',
    q: 'quests',
    m: 'map',
  }
  const kind = kinds[event.key.toLowerCase()]
  if (!kind || event.defaultPrevented || event.repeat) return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable]')) return
  if (ring.value || game.ending || game.showModal || game.showTitle) return
  if (game.quitAsked || game.shownQuest || nameMenu.value) return
  if (feedback.open || tutorialBlocks(event.key)) return
  if (gameDialog.value === 'menu') {
    event.preventDefault()
    uiSounds.playChoose()
    openFromMenu(kind)
    return
  }
  if (gameDialog.value && !isJourney(gameDialog.value)) return
  event.preventDefault()
  if (gameDialog.value === kind) {
    void closeGameDialog()
    return
  }
  if (!paneFor(kind)) {
    void closeAllGameDialogs()
    section.value = kind === 'journal' ? 'story' : 'quests'
    return
  }
  openJourney(kind)
}

/**
 * A typed `map` or `inventory` (the game store's `lookRequest`): the map opens
 * as M opens it, over nothing that is up already; the bag's strap comes up on
 * the bag and is lit for a moment, with focus left in the typing box.
 */
watch(
  () => game.lookRequest?.id,
  () => {
    const kind = game.lookRequest?.kind
    if (kind === 'bag') {
      belt.bringBack('bag')
      belt.light()
      return
    }
    if (kind !== 'map') return
    if (ring.value || game.ending || game.showModal || game.showTitle) return
    if (game.quitAsked || game.shownQuest || nameMenu.value) return
    if (gameDialog.value) return
    openJourney('map')
  },
)

/** Quit asked from the menu: the question takes its place, and Cancel brings it back. */
function askQuitFromMenu(entry: 'quit' | 'quitGame'): void {
  menuEntry.value = entry
  game.askQuit(entry === 'quitGame' ? 'game' : 'mainMenu')
}

/** The quit question was cancelled: back to the menu it came from, or to the game. */
function cancelQuit(): void {
  game.quitAsked = false
  if (gameDialog.value === 'menu')
    focusMenuEntry.value = game.quitKind === 'game' ? 'quitGame' : 'quit'
}

/**
 * The desktop game's own quit question. It can be asked from outside at any
 * moment in play, so it stands over a chapter page, a window or feedback.
 */
const quittingGame = computed(() => game.quitAsked && game.quitKind === 'game')
useDesktopQuit()
// A name's menu lies above the dialogs: it goes.
watch(quittingGame, (asked) => {
  if (asked) nameMenu.value = null
})

/** The entry of the menu that takes focus when it comes back (null: Save). */
const focusMenuEntry = ref<MenuEntry | null>(null)

// A game pop-up closes the player's dialogs (they do not come back after).
watch(
  () => game.showModal,
  (open) => {
    if (!open) return
    gameDialog.value = null
    game.shownQuest = null
  },
)

/** Close the window that is up: one opened from the menu brings the menu back, else the game goes on. */
async function closeGameDialog(): Promise<void> {
  // A window opened from the menu goes back to the menu, focus on its entry.
  if (gameDialog.value !== 'menu' && menuEntry.value) {
    focusMenuEntry.value = menuEntry.value
    gameDialog.value = 'menu'
    return
  }
  await closeAllGameDialogs()
}

/** Everything the menu opened is closed and the game goes on (a slot saved or loaded, the menu closed): focus left on the page goes back to what opened the menu (the typing box takes over when it is up, see `useFocusReturn`). */
async function closeAllGameDialogs(): Promise<void> {
  gameDialog.value = null
  menuEntry.value = null
  focusMenuEntry.value = null
  await nextTick()
  if (document.activeElement === document.body && dialogOpener?.isConnected)
    dialogOpener.focus()
}

// A new game (quitting to the main menu) leaves nothing of the menu behind.
watch(
  () => game.gameNumber,
  () => {
    gameDialog.value = null
    menuEntry.value = null
    focusMenuEntry.value = null
  },
)

/** Whether Steam's overlay is open over the game (the Steam copy only). */
const steamOverlay = useSteamOverlay()

// The narration waits, mid-line, while the menu or anything from it is open,
// or Steam's overlay; the music and the room's sounds play on (softened under
// the overlay, by `useActMusic`). A window of the journey opened from the game
// (J, Q, M) is not the menu: it lets the voice read on and catches up.
watch(
  () =>
    (gameDialog.value !== null &&
      !(isJourney(gameDialog.value) && menuEntry.value === null)) ||
    game.quitAsked ||
    feedback.open ||
    steamOverlay.value,
  (open) => (open ? narration.pause() : narration.resume()),
)

const fullscreen = useFullscreen()
/** The interface's own sounds: the latch of a journey key pressed in the menu. */
const uiSounds = useUiSounds()

/**
 * Keys that belong to no one thing: Escape opens the menu when nothing else
 * took it (what is open closes first, and the command box and the belt step
 * back first: they consume their Escape), but not on the title page, a
 * chapter page, a game pop-up, the end screen or the turn page; F switches
 * full screen on and off, except in a text field. A held key acts once.
 */
function onMenuKey(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.repeat) return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'F2') {
    event.preventDefault()
    if (!tutorialBlocks(event.key)) void openFeedback()
    return
  }
  if (event.key === 'Escape') {
    if (tutorialBlocks(event.key)) return
    if (
      game.ending ||
      turnPage.value ||
      dialogOpen() ||
      ring.value ||
      document.querySelector('.lq-dialog-layer')
    )
      return
    event.preventDefault()
    openGameDialog('menu')
    return
  }
  if (event.key !== 'f' && event.key !== 'F') return
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable]')) return
  if (!fullscreen.supported) return
  fullscreen.toggle()
}
/**
 * Open the feedback window over whatever is open (F2, the ✎ button or the menu's entry): in
 * play only, never twice. The window opens at once; the picture of the screen is started in the
 * same moment, so it shows the game as it looked at the press, and fills in when it is ready.
 */
function openFeedback(): void {
  if (game.showTitle || game.ending || turnPage.value) return
  if (feedback.open || quittingGame.value) return
  feedback.begin(captureScreen(rootEl.value ?? document.body))
}

/** Where the player is, as the feedback window names it ("Act I · Riverbank"). */
const feedbackPlace = computed(() =>
  [game.actLabel, game.roomName].filter(Boolean).join(' · '),
)

/** Send the report with what only the layout can bring: the save, the place and the version. */
function sendFeedback(): void {
  void feedback.send({
    saveData: game.saveData(),
    act: game.actLabel,
    room: game.roomName,
    version: __APP_VERSION__,
  })
}
onMounted(() => document.addEventListener('keydown', onMenuKey))
onUnmounted(() => document.removeEventListener('keydown', onMenuKey))

/** The quest whose details are open, from the active or completed list. */
const shownQuestView = computed<QuestView | null>(() => {
  const name = game.shownQuest
  if (!name) return null
  return (
    [...game.activeQuests, ...game.completedQuests].find(
      (quest) => quest.name === name,
    ) ?? null
  )
})

/** Help's entry for narration (the engine's help lists commands only). */
const NARRATION_HELP =
  '\n[bold]Narration:[/bold] Tap the story or press Space to hurry the current line; ' +
  'hold to show the rest at once. Any action cuts in. ' +
  'Set its volume, down to silent, in Settings.\n'

/** Help's line for the key that closes what is open, or opens the menu (laptop only). */
const ESCAPE_KEY_HELP = "\nEsc — close what's open, or open the menu\n"

/** Help's line for the full-screen key (laptop only, where full screen works). */
const FULLSCREEN_KEY_HELP = '\nF — full screen on or off\n'

/** Help's line for the key that opens the feedback window (laptop only). */
const FEEDBACK_KEY_HELP = '\nF2 — send feedback\n'

/** Help's line for the key that hides the narration paper (laptop only). */
const NARRATION_KEY_HELP = '\nN — hide or show the words\n'

/** Help's heading for the section that teaches playing without typing. */
const PLAYING_WITHOUT_TYPING_HEADING = '[bold]Playing without typing:[/bold]\n'

/** Help's first line where a mouse hovers (laptop): the names on the picture. */
const HOVER_NAMES_HELP =
  '  Move the mouse over the picture to see the names of what is here.\n'

/** Help's first line anywhere else (phone, tablet): the names on the picture. */
const TAP_NAMES_HELP = '  Tap the picture to see the names of what is here.\n'

/** Help's lines 2 and 3 of "Playing without typing:", the same in every act. */
const PLAYING_WITHOUT_TYPING_HELP_START =
  '  Press a thing or a person for a wheel of what you can do with it.\n' +
  '  Press a name in the story for the same choices.\n' +
  '  In the wheel, Use with… takes the thing in hand; ' +
  'then press what to use it with, or ✕ Cancel.\n'

/** Help's line about dragging where a mouse is (laptop). */
const MOUSE_DRAG_HELP =
  '  Or drag a thing from your bag onto what to use it with, ' +
  'or a spell onto what to cast it on.\n'

/** Help's line about dragging anywhere else (phone, tablet): a hold comes first. */
const TOUCH_DRAG_HELP =
  '  Or hold a thing in your bag, then drag it onto what to use it with, ' +
  'or a spell onto what to cast it on.\n'

/** Help's remaining lines of that section, the same in every act. */
const PLAYING_WITHOUT_TYPING_HELP_END =
  '  Press a thing in your bag for its wheel.\n' +
  '  Press a way out of the picture to walk there, ' +
  'or a place on the map to travel to it.\n' +
  "  Press the room's name for Look, Search and Rest.\n"

/** Help's last line of that section, F1 (where a keyboard can type). */
const TYPING_BOX_HELP =
  '  Press F1 to show or hide the command bar; type commands there instead.\n'

/** Stats or Help as HTML (Help ends with the music credits). */
const infoHtml = computed(() => {
  if (gameDialog.value !== 'help') return ''
  return (
    renderMarkup(
      PLAYING_WITHOUT_TYPING_HEADING +
        (laptop.value ? HOVER_NAMES_HELP : TAP_NAMES_HELP) +
        PLAYING_WITHOUT_TYPING_HELP_START +
        (laptop.value ? MOUSE_DRAG_HELP : TOUCH_DRAG_HELP) +
        PLAYING_WITHOUT_TYPING_HELP_END +
        (canType.value ? TYPING_BOX_HELP : '') +
        '\n',
    ) +
    renderMarkup(game.readInfo('help')) +
    renderMarkup(NARRATION_HELP) +
    (laptop.value
      ? renderMarkup(ESCAPE_KEY_HELP) +
        (fullscreen.supported ? renderMarkup(FULLSCREEN_KEY_HELP) : '') +
        renderMarkup(NARRATION_KEY_HELP) +
        renderMarkup(FEEDBACK_KEY_HELP)
      : '') +
    music.buildAttributionHtml()
  )
})

// --- Names in the story: click one for a small menu of what fits ---
const nameMenu = ref<{
  actions: NameAction[]
  x: number
  top: number
  bottom: number
} | null>(null)
/** Where focus goes when the menu closes: the chip, or what had focus. */
let focusBeforeMenu: HTMLElement | null = null

/** The menu actions of a name in the story or a Here chip: none when it is not here. */
function actionsOf(name: HTMLElement): NameAction[] {
  const kind =
    name.dataset.nameKind === 'character' ||
    name.classList.contains('theme-character_name')
      ? 'character'
      : 'item'
  return nameActions(kind, name.dataset.name ?? name.textContent ?? '', {
    characters: game.characters,
    items: game.items,
    bag: game.rawInventory.map((entry) => parseCountedName(entry.name).name),
    spells: game.spellEntries.map((entry) => parseCountedName(entry).name),
    shortNames: game.shortNames,
  })
}

/** Open the menu of `name`, if the game takes input and the name has one. */
function openNameMenu(name: HTMLElement): void {
  if (!game.acceptInput || tutorialNote.value) return
  const actions = actionsOf(name)
  if (!actions.length) return
  const box = name.getBoundingClientRect()
  // A chip takes focus back (Safari does not focus a clicked button).
  focusBeforeMenu =
    name instanceof HTMLButtonElement
      ? name
      : (document.activeElement as HTMLElement | null)
  nameMenu.value = { actions, x: box.left, top: box.top, bottom: box.bottom }
}

/**
 * A click on an item or character name in the story, or on a Here chip
 * (which carries the engine's name), opens its menu.
 */
function onNameClick(event: MouseEvent): void {
  const name = (event.target as HTMLElement).closest<HTMLElement>(
    '.theme-item_name, .theme-character_name, [data-name-kind]',
  )
  if (name) openNameMenu(name)
}

/**
 * Focus goes back to what had it, without scrolling (a scroll away also closes
 * the menu). When nothing had it (a mouse click on text), the typing box takes
 * it when it is up (see `useFocusReturn`).
 */
function closeNameMenu(): void {
  nameMenu.value = null
  if (focusBeforeMenu?.isConnected && focusBeforeMenu !== document.body)
    focusBeforeMenu.focus({ preventScroll: true })
}

/** Run the picked action; the typing box takes the cursor the menu leaves, when it is up. */
function runNameAction(command: string): void {
  nameMenu.value = null
  game.submitCommand(command)
}

/** A click on the story: a tap for the narration (names keep their menu), then the name menu. */
function onStoryClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null
  pressOn('story', {
    onControl: !!target?.closest(
      'button, a, [data-name-kind], .theme-item_name, .theme-character_name',
    ),
  })
  onNameClick(event)
}

const chapterPage = ref<InstanceType<typeof ChapterPage> | null>(null)

// --- The newcomer's tutorial (see `useTutorial`) ---
const tutorial = useTutorial({
  covered: () =>
    quittingGame.value ||
    game.showTitle ||
    game.showModal ||
    !!game.ending ||
    passage.phase !== 'idle' ||
    // A change of scene and words told on the picture take the note down until they are over.
    scene.turn !== null ||
    scene.phase !== 'idle' ||
    !!speech.sceneChange ||
    arrival.active ||
    arrival.holding,
  settled: () =>
    game.acceptInput &&
    !game.quitAsked &&
    !feedback.open &&
    !game.groupHeld('place') &&
    !game.groupHeld('picture'),
  clear: () =>
    section.value === 'story' &&
    !gameDialog.value &&
    !ring.value &&
    !nameMenu.value &&
    !game.shownQuest,
  textPage: () => textPage.value,
  dialogOpen: () => !!gameDialog.value,
  questsOpen: () => gameDialog.value === 'quests' || section.value === 'quests',
  ready: (lesson) =>
    !game.groupHeld('stock') &&
    !flights.owes(lesson === 'items' ? 'item' : 'spell') &&
    !flights.current &&
    !telling.value,
  appearing: (lesson) => {
    belt.emptyHand()
    // The item note points into the Bag and the casting note into the Spells;
    // the folding note speaks of a lit stud, so a folded strap unfolds.
    if (lesson === 'items') belt.bringBack('bag')
    else if (lesson === 'cast') beltEl.value?.turnTo('spells')
    else if (lesson === 'fold' && belt.away) belt.bringBack()
  },
})
const tutorialNote = tutorial.note
const tutorialScreen = computed<TutorialScreen>(() => ({
  wide: wide.value,
  phone: !canType.value,
  menu: gameDialog.value === 'menu',
  map: gameDialog.value === 'map',
  subject: tutorial.subject.value,
  list: belt.list,
}))
/** What the note showing says, or null. */
const noteWords = computed(() =>
  tutorialNote.value
    ? tutorialWords(tutorialNote.value, tutorialScreen.value)
    : null,
)
/** What the note showing puts a ring around. */
const noteRings = computed(() =>
  tutorialNote.value
    ? tutorialRings(tutorialNote.value, tutorialScreen.value)
    : [],
)
/** The ways out the moving note speaks of, shown even where the screen's crop cuts them off. */
const noteKept = computed(() =>
  tutorialNote.value === 'move'
    ? game.roomAreas.things
        .filter((thing) => thing.kind === 'exit')
        .map((thing) => thing.areaId)
    : [],
)
/** Whether the note keeps the picture's names up (its words speak of them). */
const noteNames = computed(
  () => !!tutorialNote.value && isPictureStep(tutorialNote.value),
)
/** Whether a key does nothing because of the tutorial. */
function tutorialBlocks(key: string): boolean {
  return (
    tutorial.active.value &&
    tutorialBlocksKey(key, tutorialNote.value, tutorialScreen.value)
  )
}
/** F1 and F2 are the browser's own keys: taken, so they do nothing at all. */
function onTutorialKey(event: KeyboardEvent): void {
  if ((event.key === 'F1' || event.key === 'F2') && tutorialBlocks(event.key))
    event.preventDefault()
}
onMounted(() => window.addEventListener('keydown', onTutorialKey, true))
onUnmounted(() => window.removeEventListener('keydown', onTutorialKey, true))
let releaseGate: (() => void) | null = null
watch(
  () =>
    tutorialNote.value
      ? JSON.stringify(tutorialGate(tutorialNote.value, tutorialScreen.value))
      : null,
  () => {
    releaseGate?.()
    releaseGate = null
    if (tutorialNote.value && rootEl.value)
      releaseGate = applyGate(
        rootEl.value,
        tutorialGate(tutorialNote.value, tutorialScreen.value),
      )
  },
  { flush: 'post' },
)
onUnmounted(() => releaseGate?.())

/** Leave the title page for the first act's chapter page. */
function startGame(): void {
  tutorial.begin()
  // The title fades out and the intro rises; focus lands once it is up.
  game.startFromTitle(() => {
    focusPopUp()
    // The tutorial tells of typing itself; without it, keyboard players hear of F1 here.
    if (tutorial.active.value) return
    // A new game: tell keyboard players about F1 once its opening pop-up is read.
    if (game.showModal) f1NotePending = true
    else showF1Note()
  })
}

/** The first press on the fading screen only brings the new one up; a press on the title, the intro or the picture does nothing more. */
const PASSAGE_ONLY_SKIPS =
  '.lq-title-page, .lq-chapter-dialog, .lq-stage-picture'

/** Stop a press from reaching what is under it. */
function swallow(event: Event): void {
  event.preventDefault()
  event.stopPropagation()
}

/**
 * A click while the screen is fading into a game brings the new one up at
 * once. While the old screen is still fading out it does only that; once the
 * new one rises it does only that on the title, the intro or the picture, and
 * goes on to what was pressed elsewhere.
 */
function onPassageClick(event: MouseEvent): void {
  const fadingOut = passage.phase === 'out'
  if (!passage.skip()) return
  const target = event.target instanceof Element ? event.target : null
  if (fadingOut || target?.closest(PASSAGE_ONLY_SKIPS)) swallow(event)
}

/**
 * Enter while the screen is fading into a game brings the new one up at once
 * and does nothing else, unless it sends something typed that the passage does
 * not drop (`passageAnswer`): that goes on to its field. Only the typing box
 * sends a command; any other field counts as an empty line.
 */
function onPassageKey(event: KeyboardEvent): void {
  if (event.key !== 'Enter') return
  const target = event.target instanceof Element ? event.target : null
  if (target?.closest('input, textarea, select, [contenteditable]')) {
    const line =
      target instanceof HTMLInputElement && target.matches(COMMAND_BOX)
        ? target.value
        : ''
    if (passageAnswer(passage.phase, line) !== 'drop') return
  }
  if (passage.skip()) swallow(event)
}

// Plain listeners, in the capture phase, so they run before every other press handler.
// On the window, so a key pressed with focus on the page itself (the button it was on is gone) is heard too.
onMounted(() => {
  window.addEventListener('click', onPassageClick, true)
  window.addEventListener('keydown', onPassageKey, true)
})
onUnmounted(() => {
  window.removeEventListener('click', onPassageClick, true)
  window.removeEventListener('keydown', onPassageKey, true)
})

/** Counts the pictures a passage has waited for, so only the latest one's answer counts. */
let pictureAsk = 0

// The dark reached: the new room's picture is awaited, so the dark lifts only when it is ready (or the paper backdrop, none).
watch(
  () => passage.phase,
  (phase) => {
    if (phase !== 'dark') return
    const src = game.roomPicture
    if (!src) return passage.pictureReady()
    // A picture asked for by an earlier passage, answering late, is ignored.
    const mine = ++pictureAsk
    const picture = new Image()
    picture.onload = picture.onerror = (): void => {
      if (mine === pictureAsk) passage.pictureReady()
    }
    picture.src = src
  },
)

// Once the screen is fully up, a chapter page takes focus (nothing takes it during the fade).
watch(
  () => passage.phase,
  (phase, was) => {
    if (phase !== 'idle' || was === 'idle') return
    void nextTick(focusPopUp)
  },
)
const titlePage = ref<InstanceType<typeof TitlePage> | null>(null)
/** The Load game window is open over the title page. */
const titleLoad = ref(false)
/** The saves the title page offers (autosave, quick save, slots, named saves), read each time it opens. */
const titleSaves = ref<SaveSlot[]>([])
watch(
  () => game.showTitle,
  (shown) => {
    titleLoad.value = false
    if (!shown) return
    try {
      titleSaves.value = loadableSaves(game)
    } catch {
      // Saves that cannot be read count as none: the title page offers Start.
      titleSaves.value = []
    }
  },
  { immediate: true, flush: 'sync' },
)

/** Continue: load the newest save that can be loaded. */
function continueFromTitle(): void {
  const newest = newestLoadable(titleSaves.value)
  if (newest) game.loadFromTitle(newest)
}

/** Open the Load game window over the title page, with no old failure showing. */
function openTitleLoad(): void {
  game.titleLoadError = ''
  titleLoad.value = true
}

/** The Load game window closed: back to the title page, focus on Load game. */
async function closeTitleLoad(): Promise<void> {
  titleLoad.value = false
  // A pick that loads fades the title out: nothing takes focus then.
  if (passage.phase !== 'idle') return
  await nextTick()
  titlePage.value?.focusLoad()
}

/**
 * Escape does nothing on a chapter page: only its button goes on.
 */
function onChapterKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') event.stopPropagation()
}

// Closing the save dialog puts focus back on the last chapter's button.
watch(
  () => game.finishAsked,
  (asked) => {
    if (!asked && game.showModal) chapterPage.value?.focus()
  },
  { flush: 'post' },
)

/** Focus the open chapter page's button. */
function focusPopUp(): void {
  // The title page comes first; the page under it gets focus after Start.
  if (game.showTitle || quittingGame.value || passage.phase !== 'idle') return
  chapterPage.value?.focus()
}

// Move keyboard focus into each pop-up as it opens or one follows another
// (one chapter page, then the next).
watch(
  () => [game.showModal, game.modalChapter] as const,
  ([open]) => {
    if (open) focusPopUp()
  },
  { flush: 'post' },
)

// Whatever holds them away takes them away at once, and the wait with them.
watch(namesBlocked, (blocked) => {
  if (blocked) names.turnOff()
})
</script>

<template>
  <div ref="rootEl" class="lq-root">
    <!-- Outside the game's wrappers, which go inert or hidden (a turn page, ▾ Hide, another tab): the words are still told. -->
    <StoryAnnouncer :turns="game.turns" />
    <HoldRing v-if="holdRing" :spot="holdRing" :still="motionReduced()" />
    <!-- The game, out of reach (and untouched) while a phone is held upright. -->
    <div class="lq-game" :inert="turnPage || undefined">
      <!-- The game has ended: nothing but the end screen. -->
      <EndScreen
        v-if="game.ending"
        :text="game.ending.text"
        :saved="game.ending.saved"
      />
      <template v-else>
        <!-- A short window with no picture: the section tabs on top, under the menu button. -->
        <SectionNav v-if="textPage" v-model="section" class="lq-nav-top" />
        <button
          v-if="!wide"
          type="button"
          class="lq-float-menu"
          data-lq-obstacle="keep-clear"
          title="Menu"
          aria-label="Menu"
          data-button="menu"
          @click="openGameDialog('menu')"
        >
          ☰
        </button>
        <button
          v-if="!wide && !game.showTitle"
          type="button"
          class="lq-float-menu lq-float-feedback"
          data-lq-obstacle="keep-clear"
          title="Send feedback"
          aria-label="Send feedback"
          @click="openFeedback"
        >
          <span aria-hidden="true">✎</span>
        </button>

        <main
          ref="mainEl"
          class="lq-main"
          :class="{
            'lq-wide': wide,
            'lq-staged': staged,
            'lq-phone': phoneStage,
            'lq-sideways': sideways,
            'lq-with-figure': speakerRoom > 0,
          }"
          :style="{
            ...(phoneStage ? { '--lq-plate-h': `${plateHeight}px` } : {}),
            '--lq-belt-h': `${beltHeight}px`,
            '--lq-actions-h': `${boxRoom}px`,
            ...(speakerRoom ? { '--lq-figure-room': `${speakerRoom}px` } : {}),
          }"
          @click.capture="onPanelPress"
        >
          <div
            v-if="staged"
            v-show="section === 'story'"
            ref="stageEl"
            class="lq-stage"
            :style="{
              '--lq-stage-buttons-w': `${stageButtonsWidth}px`,
              '--lq-belt-bottom': `${beltBottom}px`,
              '--lq-belt-left': `${beltLeft}px`,
              ...(belt.hand ? { cursor: 'crosshair' } : {}),
              ...(wayArrow ? { cursor: wayCursor(wayArrow) } : {}),
            }"
            @click="onPicturePress"
            @pointermove="onStagePointer"
            @pointerdown="onStageTouch"
            @pointerleave="onStageLeave"
          >
            <ArrivalOnPicture
              :pictured="pictured"
              :phone="phoneStage"
              :sideways="sideways"
              :lift="beltHeight"
            />
            <RoomPlate
              v-if="wide"
              ref="widePlate"
              class="lq-stage-plate"
              data-lq-obstacle="panel"
              :compact="sideways"
              :bare="!pictured"
              :away="plateAway"
              data-panel
            />
            <StageButtons
              v-if="wide"
              :key="`buttons-${stageKey}`"
              ref="stageButtons"
              :compact="sideways"
              class="lq-stage-buttons"
              @menu="openGameDialog('menu')"
              @feedback="openFeedback"
            />
            <!-- The typing box (F1) and the note about F1 stand at the foot of the picture, where the action bar used to be. -->
            <CommandBox
              v-if="typingOpen && staged"
              :key="`box-${game.gameNumber}`"
              ref="commandBoxEl"
              class="lq-stage-box"
              data-lq-obstacle="keep-clear"
              @input="clearShownArrival"
              @hide="hideBox"
            />
            <F1Note
              v-else-if="f1NoteShown && staged"
              class="lq-stage-note"
              @done="f1NoteShown = false"
            />
            <!-- After the plate and the buttons, so the things on the picture are Tab stops right after them; the picture itself lies beneath everything (z-index). -->
            <StagePicture
              :src="game.roomPicture"
              :patches="game.roomPatchUrls"
              :motion="game.roomMotion"
              :picture-size="game.roomPictureSize"
              @pictured="pictured = $event"
            >
              <AreaNames
                ref="areaNamesEl"
                :closed-ways="game.roomAreas.closedWays"
                :things="game.roomAreas.things"
                :boxes="game.roomAreas.boxes"
                :picture-size="game.roomPictureSize ?? DEFAULT_PICTURE_SIZE"
                :showing="
                  (namesUp || (noteNames && !ring)) && !beltDrag.drag.value
                "
                :dragging="beltDrag.drag.value !== null"
                :drag-over="dragOverArea"
                :pointer="
                  scene.phase === 'idle' && !beltDrag.drag.value
                    ? names.pointer
                    : null
                "
                :foot-cover="footCover"
                :ring-open="ring !== null"
                :keep-in-view="noteKept"
                :relayout="namesRelayout"
                @pointing="pointingWay = $event"
                @press="onAreaPress"
              />
              <AreaPress
                :things="game.roomAreas.things"
                :boxes="game.roomAreas.boxes"
                :picture-size="game.roomPictureSize ?? DEFAULT_PICTURE_SIZE"
                :keep-in-view="noteKept"
                @press="onHitPress"
              />
            </StagePicture>
            <BeltOfPictures
              ref="beltEl"
              :key="`belt-${stageKey}`"
              :compact="sideways"
              :caption-for="
                ring?.from === 'belt' ? ring.thing.areaId.slice(5) : null
              "
              :lifted="
                beltDrag.drag.value?.pocketKey ?? returning?.pocketKey ?? null
              "
              :drag-over="dragOverPocket"
              @press="onBeltPress"
              @lift="onBeltLift"
              @measure="beltMeasured = $event"
              @caption="beltCaption = $event"
            />
            <DragGhost
              v-if="ghost"
              v-bind="ghost"
              :bounds="ghostBounds()"
              @done="returning = null"
            />
            <HandStrip
              v-if="belt.hand"
              :hand="belt.hand"
              :ghost="laptop"
              class="lq-hand-strip"
              data-lq-obstacle="panel"
              @cancel="cancelHand"
            />
          </div>
          <!-- The caption of the picture pointed at: over the words, above the belt and the Hide or Show button; the marks and names keep clear of it. -->
          <div
            v-if="beltCaption"
            class="lq-belt-caption"
            data-lq-obstacle="panel"
            :style="captionStyle()"
          >
            <b :class="`lq-belt-cap-${beltCaption.kind}`">{{
              beltCaption.label
            }}</b>
            <!-- eslint-disable vue/no-v-html -->
            <span v-html="renderMarkup(beltCaption.note)"></span>
            <!-- eslint-enable vue/no-v-html -->
          </div>
          <!-- Over the words and the bars, drawn only in the part of the picture they leave. -->
          <div
            v-if="ring"
            class="lq-ring-layer"
            :style="{
              left: `${ring.layer.left}px`,
              top: `${ring.layer.top}px`,
              width: `${ring.layer.width}px`,
              height: `${ring.layer.height}px`,
            }"
          >
            <PressRing
              :key="ring.thing.areaId"
              :thing="ring.thing"
              :actions="ringItems"
              :at="ring.at"
              :bounds="ring.bounds"
              :failed="ring.failed"
              :foot-clear="ringFootClear()"
              @pick="runRing"
              @hand="takeInHand"
              @close="closeRing"
              @top="ringTop = $event"
            />
          </div>
          <!-- Over the picture, and over the words beside it (the stage isolates its own layers). -->
          <SceneInterlude
            v-if="staged"
            v-show="section === 'story'"
            :phone="phoneStage"
          />
          <RoomTitle
            v-if="staged"
            v-show="section === 'story'"
            :bare="!pictured"
            :small="!laptop"
          />
          <RoomPlate
            v-if="textPage"
            v-show="section === 'story'"
            class="lq-text-plate"
            data-panel
            bare
          />
          <RoomPlate
            v-if="phoneStage"
            v-show="section === 'story'"
            ref="plate"
            class="lq-phone-plate"
            data-lq-obstacle="panel"
            data-panel
            story-button
            :bare="!pictured"
            :away="plateAway"
            @story="openJournalFromPlate"
          />
          <StageFigure
            v-if="figureShown && section === 'story'"
            :figure="speaker.figure.value"
            :loaded="speaker.loaded.value"
            :away="paper.hidden.value || arrival.active"
            :box="figureStyle"
            @load="speaker.onLoad"
            @error="speaker.onError"
          />
          <StageSpeech
            v-if="twoSides"
            v-show="section === 'story'"
            class="lq-above-hide"
            :away="paper.hidden.value || arrival.active"
          />
          <div
            v-show="
              staged
                ? paper.visible.value && section === 'story'
                : section === 'story'
            "
            ref="paperEl"
            class="lq-story-wrap"
            :class="{
              'lq-cards': staged,
              'lq-one-column': column,
              'lq-hint-room': storyHeld,
              'lq-paper-away': paperAway,
            }"
            :style="{
              ...(wide
                ? {
                    top: `${cardsTop}px`,
                    bottom: sideways
                      ? 'calc(var(--lq-hide-line) + 60px + var(--lq-belt-h))'
                      : `calc(${boxRoom}px + var(--lq-belt-h) + var(--lq-hide-line) + 12px)`,
                  }
                : {}),
              ...wordsCursor,
            }"
            :inert="paperAway || arrival.leaving || undefined"
            @click.capture="onWordsPress"
            @pointermove="onWordsPointer"
            @pointerleave="onStageLeave"
          >
            <section
              ref="storyEl"
              class="lq-story"
              data-lq-clip
              tabindex="-1"
              aria-label="Story"
              @click="onStoryClick"
              @keydown="onStoryKeydown"
              @scroll.passive="onStoryScroll"
              @wheel.passive="endLanding"
              @touchstart.passive="endLanding"
              @pointerdown.passive="endLanding"
            >
              <h2 class="lq-sr-only">Story</h2>
              <div ref="contentEl" class="lq-paper-content">
                <template v-for="turn in storyTurns" :key="turn.id">
                  <ColumnTurn v-if="column" :turn="turn" :data-turn="turn.id" />
                  <StoryTurn
                    v-else
                    :turn="turn"
                    :card="staged"
                    :data-turn="turn.id"
                  />
                </template>
              </div>
            </section>
            <!-- None while an arrival is told on the picture, or the waking in the dark of a change of scene (until its words have faded): each says how to go on and skip itself. -->
            <p
              v-if="
                narration.hintVisible &&
                hintText &&
                !arrival.active &&
                !scene.interludeShown
              "
              class="lq-narration-hint"
              data-lq-obstacle="words"
              :class="{ 'lq-hint-raised': moreBelow && !storyHeld }"
            >
              {{ hintText }}
            </p>
            <button
              v-if="moreBelow && !storyHeld"
              ref="moreBelowButton"
              type="button"
              class="lq-more-below"
              data-lq-obstacle="words"
              @click="readOn"
            >
              More below <span aria-hidden="true">↓</span>
            </button>
          </div>
          <div
            v-if="staged"
            v-show="section === 'story'"
            class="lq-paper-tabrow"
          >
            <button
              v-if="showHide"
              ref="hideEl"
              type="button"
              class="lq-words-hide"
              data-lq-obstacle="panel"
              :title="laptop ? 'Hide the words (N)' : undefined"
              :aria-keyshortcuts="laptop ? 'N' : undefined"
              @click="hidePaper"
            >
              ▾ Hide
            </button>
            <button
              v-if="showTab"
              ref="tabEl"
              type="button"
              class="lq-paper-tab"
              data-lq-obstacle="panel"
              :title="laptop ? 'Show the words (N)' : undefined"
              :aria-keyshortcuts="laptop ? 'N' : undefined"
              @click="showPaper"
            >
              ▴ Show
            </button>
          </div>

          <!-- The typing box on a screen with no picture stage (the short mouse window's text page); on the stage it stands in the picture. Typing clears an arrival on the picture. -->
          <CommandBox
            v-if="typingOpen && !staged"
            :key="`box-${game.gameNumber}`"
            ref="commandBoxEl"
            class="lq-text-box"
            @input="clearShownArrival"
            @hide="hideBox"
          />
          <F1Note
            v-else-if="f1NoteShown && !staged"
            class="lq-text-note"
            @done="f1NoteShown = false"
          />

          <template v-if="!wide">
            <div
              v-if="phoneStage && section !== 'story'"
              class="lq-phone-section"
            >
              <CompassPanel
                v-if="section === 'map'"
                heading
                data-panel
                @go="onCompassGo"
              />
              <JournalPanel
                v-else
                :key="`journal-${game.gameNumber}`"
                :tab="section"
                class="lq-section-view"
                data-panel
              />
            </div>
            <template v-else>
              <CompassPanel
                v-if="section === 'map'"
                heading
                data-panel
                @go="onCompassGo"
              />
              <JournalPanel
                v-else-if="section !== 'story'"
                :key="`journal-${game.gameNumber}`"
                :tab="section"
                class="lq-section-view"
                data-panel
              />
            </template>
          </template>
          <!-- Inside the main, so the picture's names keep clear of the note. -->
          <TutorialRings
            v-if="tutorialNote"
            :targets="noteRings"
            :root="rootEl"
          />
          <TutorialNote
            :words="noteWords"
            :got-it="tutorialNote === 'save' || isLesson(tutorialNote)"
            :left="wide && (gameDialog === 'menu' || gameDialog === 'map')"
            :above-tabs="phoneStage"
            @off="tutorial.turnOff()"
            @got="tutorial.gotIt()"
          />
        </main>

        <SectionNav v-if="phoneStage" v-model="section" class="lq-nav-bottom" />
        <AcquiredFlight v-if="staged" />

        <SaveToast />
        <AutosaveMark />

        <StoryNameMenu
          v-if="nameMenu"
          :actions="nameMenu.actions"
          :x="nameMenu.x"
          :top="nameMenu.top"
          :bottom="nameMenu.bottom"
          @pick="runNameAction"
          @close="closeNameMenu"
        />

        <!-- The game's title page, over the first act's chapter page. -->
        <TitlePage
          v-if="game.showTitle"
          ref="titlePage"
          :saves="titleSaves"
          :error="game.titleLoadError"
          :motion="game.titleMotion"
          :zoom="game.titleZoom"
          :picture-size="game.titlePictureSize"
          @start="startGame"
          @continue="continueFromTitle"
          @load="openTitleLoad"
        />
        <!-- Load game from the title page: above it, and a pick loads at once. -->
        <div v-if="game.showTitle && titleLoad" class="lq-over-title">
          <SaveLoadDialog mode="load" from-title @close="closeTitleLoad" />
        </div>

        <!-- Dialogs the player opens (a game pop-up takes precedence). -->
        <template v-if="!game.showModal && !quittingGame">
          <QuitDialog v-if="game.quitAsked" @cancel="cancelQuit" />
          <QuestDialog
            v-else-if="shownQuestView"
            :key="shownQuestView.name"
            :quest="shownQuestView"
            @close="game.shownQuest = null"
          />
          <GameMenu
            v-else-if="gameDialog === 'menu'"
            :focus="focusMenuEntry"
            @close="closeAllGameDialogs"
            @open="openFromMenu"
            @quit="askQuitFromMenu('quit')"
            @quit-game="askQuitFromMenu('quitGame')"
          />
          <JournalDialog
            v-else-if="gameDialog === 'journal'"
            @click="onNameClick"
            @close="closeGameDialog"
          />
          <QuestsDialog
            v-else-if="gameDialog === 'quests'"
            :focus="pickedQuest"
            @list-press="onPanelPress"
            @close="closeGameDialog"
          />
          <BiggerMapDialog
            v-else-if="gameDialog === 'map'"
            @close="closeGameDialog"
            @done="closeAllGameDialogs"
          />
          <SettingsDialog
            v-else-if="gameDialog === 'settings'"
            :music-info="music.musicInfo.value"
            :tutorial-waits="tutorial.waiting.value"
            @close="closeGameDialog"
          />
          <SaveLoadDialog
            v-else-if="gameDialog === 'save' || gameDialog === 'load'"
            :mode="gameDialog"
            @close="closeGameDialog"
            @done="closeAllGameDialogs"
          />
          <LanternDialog
            v-else-if="gameDialog === 'help'"
            :key="gameDialog"
            :title="INFO_TITLES[gameDialog]"
            :eyebrow="GAME_NAME"
            :key-line="HELP_KEYS"
            glass
            start-on-panel
            scroll-keys
            @close="closeGameDialog"
          >
            <!-- eslint-disable vue/no-v-html -->
            <div class="lq-info" v-html="infoHtml"></div>
            <!-- eslint-enable vue/no-v-html -->
          </LanternDialog>
        </template>

        <!-- Act intro / act complete: a full-screen chapter page. Each chapter
         is a new page, so it opens at its top. -->
        <section
          v-if="game.showModal && game.modalChapter"
          class="lq-chapter-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lq-dialog-title"
          tabindex="-1"
          @keydown="onChapterKeydown"
        >
          <ChapterPage
            :key="`${game.modalChapter.kind} ${game.modalChapter.act}`"
            ref="chapterPage"
            :chapter="game.modalChapter"
            title-id="lq-dialog-title"
            @continue="presentation.continueChapter()"
          />
        </section>

        <!-- Save before finishing, over the last act's chapter page. -->
        <FinishDialog v-if="game.showModal && game.finishAsked" />

        <!-- Feedback, over everything in play (a pop-up, the menu, a window). -->
        <FeedbackDialog
          v-if="feedback.open"
          :place="feedbackPlace"
          @close="feedback.close()"
          @send="sendFeedback"
        />
        <QuitDialog v-if="quittingGame" @cancel="cancelQuit" />
      </template>
    </div>
    <!-- The dark the screen goes through into a started or loaded game. -->
    <div
      class="lq-passage"
      :class="`lq-passage-${passage.phase}`"
      :style="{ '--lq-passage-ms': `${PASSAGE_HALF_MS}ms` }"
      aria-hidden="true"
    ></div>
    <!-- A phone held upright: the game waits behind this page. -->
    <TurnPage v-if="turnPage" />
  </div>
</template>

<style scoped>
/*
 * The dark of a passage into a game: over the whole screen, down over the old
 * one and lifting off the new. Each fade is an animation from its own start,
 * so a passage begun while another rises starts from a screen fully up.
 */
.lq-passage {
  position: fixed;
  inset: 0;
  z-index: var(--lq-z-page-passage);
  background: #000;
  opacity: 0;
  pointer-events: none;
}
.lq-passage-out {
  opacity: 1;
  animation: lq-passage-down calc(var(--lq-passage-ms) * var(--lq-motion))
    linear;
}
.lq-passage-dark {
  opacity: 1;
}
.lq-passage-in {
  opacity: 0;
  animation: lq-passage-up calc(var(--lq-passage-ms) * var(--lq-motion)) linear;
}
@keyframes lq-passage-down {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes lq-passage-up {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
.lq-root {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  /* Clipped, not just hidden: a hidden paper slid below the stage (or a
     scrollIntoView inside it) must never scroll the whole page up. */
  overflow: clip;
  display: flex;
  flex-direction: column;
  background: var(--lq-bg);
  color: var(--lq-fg);
  font-family: var(--lq-font-ui);
}
.lq-game {
  display: contents;
}
.lq-main {
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}
/* The stage: the room's picture fills the play area, the story band and the
   actions sit along its bottom. The stage keeps its layers to itself (its own
   stacking context, below), so it lies behind them all. */
.lq-staged {
  position: relative;
  max-width: none;
  padding: 0;
  gap: 0;
}
.lq-stage {
  position: absolute;
  inset: 0;
  /* The picture is drawn last in the markup (for the Tab order) and lies beneath the rest. */
  isolation: isolate;
}
.lq-ring-layer {
  position: absolute;
  z-index: var(--lq-z-page-press-ring-layer);
  pointer-events: none;
}
.lq-belt-caption {
  position: absolute;
  z-index: var(--lq-z-page-belt-caption);
  transform: translateX(-50%);
  max-width: min(520px, 92%);
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid var(--lq-line);
  background: var(--lq-surface);
  color: var(--lq-fg);
  font-size: 13px;
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.25);
  pointer-events: none;
}
.lq-belt-caption b {
  margin-right: 8px;
}
.lq-belt-cap-item {
  color: var(--lq-item);
}
.lq-belt-cap-spell {
  color: var(--lq-spell);
}
.lq-stage-plate {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: var(--lq-z-stage-plate);
  max-width: min(360px, 40%);
}
.lq-stage-buttons {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: var(--lq-z-stage-buttons);
  max-width: 55%;
}
.lq-staged .lq-story-wrap {
  flex: 0 0 auto;
  max-height: 50%;
  margin-top: auto;
  /* The paper glides as it grows (its height is set from its content). */
  transition:
    height calc(0.2s * var(--lq-motion)) ease,
    transform calc(0.2s * var(--lq-motion)) ease;
  z-index: var(--lq-z-page-words);
  padding: 0 24px;
  background: color-mix(in srgb, var(--lq-surface) 96%, transparent);
  border-top: 1px solid var(--lq-line);
}
.lq-staged .lq-story {
  padding-top: 14px;
}
/* The laptop: the narrator's cards up the left side of the picture, from just
   under the plate down to the actions, as wide as the drawing (520px) but never
   more than 40% of the stage, so a narrow window shares its width with the
   speech. Only the cards take presses; the picture stays pressable around them. */
.lq-staged .lq-story-wrap.lq-cards {
  position: absolute;
  left: 16px;
  width: min(520px, 40%);
  max-height: none;
  margin: 0;
  padding: 0;
  justify-content: flex-end;
  background: none;
  border-top: none;
  pointer-events: none;
  transition: opacity calc(0.2s * var(--lq-motion)) ease;
}
.lq-cards .lq-story {
  flex: 0 1 auto;
  gap: 8px;
  /* The top padding keeps the fade on empty space, so a lone card is fully lit. */
  padding: 16px 12px var(--lq-cards-story-end) 12px;
  /* The oldest card leaves at the top under a soft fade. */
  mask-image: linear-gradient(to bottom, transparent, #000 16px);
  scrollbar-width: none;
}
.lq-cards .lq-story::-webkit-scrollbar {
  display: none;
}
.lq-cards .lq-paper-content {
  gap: 8px;
}
.lq-staged .lq-story-wrap.lq-cards.lq-paper-away {
  opacity: 0;
  visibility: hidden;
  /* Fades out, then leaves reach (as the paper did when it slid down). */
  transition:
    opacity calc(0.2s * var(--lq-motion)) ease,
    visibility 0s linear calc(0.2s * var(--lq-motion));
}
/* The one column (a phone, a narrow laptop) keeps the hint in the cards, so
   while a turn is read the cards keep the hint's room below the words. Written
   as specific as the cards' own `padding: 0`, which would otherwise win (rq-x720);
   with the cards' story end padding it ends the words exactly where the
   let-go story's blank room ends them, so nothing moves when the reading ends.
   Two sides need no room: the hint sits on the Hide line below the cards. */
.lq-staged .lq-story-wrap.lq-cards.lq-one-column.lq-hint-room {
  padding-bottom: calc(var(--lq-hint-room) - var(--lq-cards-story-end));
}
.lq-cards .lq-narration-hint {
  left: 12px;
  bottom: 8px;
  transform: none;
}
.lq-cards .lq-more-below {
  left: 12px;
  transform: none;
  bottom: 8px;
  pointer-events: auto;
}
.lq-cards .lq-narration-hint.lq-hint-raised {
  bottom: 56px;
}
/* A laptop with two sides: the hint leaves the cards for the Hide's own line
   below them, at the Hide's height (28px tall, 6px above the actions; the
   cards end the Hide line and 12px above the actions), so it never lies over
   the newest card. More below stays in the cards, so the hint never rises. */
.lq-wide .lq-cards:not(.lq-one-column) .lq-narration-hint,
.lq-wide .lq-cards:not(.lq-one-column) .lq-narration-hint.lq-hint-raised {
  bottom: calc(6px - var(--lq-hide-line) - 12px);
  line-height: 16px;
}
/* One column over the picture, on a laptop window too narrow for two sides:
   in the middle, about 620px wide, so lines stay a comfortable length and the
   picture shows at both sides. */
.lq-staged .lq-story-wrap.lq-cards.lq-one-column {
  left: max(16px, calc(50% - 310px));
  width: min(620px, calc(100% - 32px));
}
/* While someone stands at the right, the one column moves to the left of them. */
.lq-staged.lq-with-figure:not(.lq-phone) .lq-story-wrap.lq-cards.lq-one-column {
  left: 16px;
  width: min(620px, calc(100% - var(--lq-figure-room) - 16px));
}
/* In the narrow window's tall arrangement the column is in the flow: it ends before them. */
.lq-phone.lq-with-figure .lq-story-wrap.lq-cards.lq-one-column {
  margin-right: var(--lq-figure-room);
  max-width: 620px;
}
/* The phone: the plate across the top, then the one column across the width
   (8px margins) down to the Hide line above the folded bar; the sheet is over the picture. */
.lq-phone .lq-story-wrap.lq-cards.lq-one-column {
  --lq-portrait: 32px;
  position: relative;
  left: auto;
  width: auto;
  flex: 1 1 0;
  min-height: 0;
  margin: 0 8px var(--lq-hide-line);
}
.lq-phone-plate {
  position: relative;
  z-index: var(--lq-z-page-phone-plate);
  flex: 0 0 auto;
  /* The right margin leaves the corner to the feedback and menu buttons, so "⟲ Journal" sits beside them. */
  margin: 8px 112px 0 8px;
}
/* What is left beside "⟲ Journal" is narrow, so a long room name wraps rather than being cut off. */
.lq-phone-plate :deep(.lq-room-name) {
  white-space: normal;
}
/* The stage: one Hide on its own slim line at the foot of the picture, just
   above the actions (the laptop's row, the phone's folded bar), the words
   ending above it; hidden, the "▴ Show" tab rests in its place. Both sit at
   the bottom centre. */
.lq-staged {
  --lq-hide-line: 40px;
}
.lq-staged .lq-paper-tab {
  right: auto;
  left: 50%;
  transform: translateX(-50%);
}
.lq-above-hide {
  margin-bottom: calc(
    var(--lq-hide-line) + var(--lq-belt-h, 0px) + var(--lq-actions-h, 0px)
  );
}
/* The belt stands at the foot of the picture, and the words and the buttons over them rise above it. */
.lq-staged .lq-paper-tabrow {
  transform: translateY(
    calc(-1 * (var(--lq-belt-h, 0px) + var(--lq-actions-h, 0px)))
  );
}
.lq-phone .lq-story-wrap.lq-cards.lq-one-column {
  margin-bottom: calc(
    var(--lq-hide-line) + var(--lq-belt-h, 0px) + var(--lq-actions-h, 0px)
  );
}
/* The strip saying what the next press does: under the top row, in the middle of the picture. */
.lq-stage .lq-hand-strip {
  top: 76px;
}
.lq-sideways .lq-stage .lq-hand-strip {
  top: 56px;
}
.lq-phone .lq-stage .lq-hand-strip {
  top: calc(var(--lq-plate-h, 108px) + 16px);
}
.lq-words-hide {
  position: absolute;
  left: 50%;
  bottom: 6px;
  transform: translateX(-50%);
  height: 28px;
  padding: 0 14px;
  border: 1px solid var(--lq-line);
  border-radius: 14px;
  background: var(--lq-raised);
  color: var(--lq-muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.2);
}
.lq-words-hide:hover {
  color: var(--lq-fg);
}
.lq-words-hide:focus-visible,
.lq-paper-tab:focus-visible {
  outline: 2px solid var(--lq-accent);
  outline-offset: 2px;
}
/* The menu button where the stage has no row of buttons (a tall stage, the text page): in the corner, over the page. */
.lq-float-menu {
  position: fixed;
  top: 8px;
  right: 8px;
  z-index: var(--lq-z-page-float-menu);
  width: 44px;
  height: 44px;
  border-radius: 999px;
  border: 1px solid var(--lq-line2);
  background: color-mix(in srgb, var(--lq-surface) 93%, transparent);
  color: var(--lq-fg);
  font: inherit;
  font-size: 18px;
  cursor: pointer;
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.2);
}
/* ✎ sits beside ☰, to its left. */
.lq-float-feedback {
  right: 60px;
}
/* The tabs of the text page leave the corner to the two buttons. */
.lq-nav-top {
  padding-right: 112px;
}
.lq-sideways .lq-stage-plate {
  top: 8px;
  left: 8px;
  /* Ends 8px before the buttons, however wide their counts and dots make them. */
  max-width: min(
    360px,
    38%,
    calc(100% - 8px - var(--lq-stage-buttons-w) - 16px)
  );
}
.lq-sideways .lq-stage-buttons {
  top: 8px;
  right: 8px;
  max-width: 60%;
}
.lq-sideways.lq-staged .lq-story-wrap.lq-cards.lq-one-column {
  left: 8px;
  width: min(46%, 420px);
}
.lq-phone-section {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 16px;
}
.lq-paper-content {
  display: flex;
  flex-direction: column;
  gap: calc(18px * var(--lq-density));
}
/* A zero-height row on the edge of the actions, so the tab rests on them. */
.lq-paper-tabrow {
  position: relative;
  z-index: var(--lq-z-page-paper-tab-row);
  flex: 0 0 0;
}
/* The row (and the actions after it) rests at the foot of the stage when
   nothing in the flow above it takes the room: no words yet, or the column
   of a laptop window lying over the picture. */
.lq-paper-tabrow {
  margin-top: auto;
}
.lq-paper-tab {
  position: absolute;
  right: 16px;
  bottom: 0;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--lq-line);
  border-bottom: none;
  border-radius: 10px 10px 0 0;
  background: color-mix(in srgb, var(--lq-surface) 96%, transparent);
  color: var(--lq-accent-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.lq-stage-box,
.lq-stage-note {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
}
.lq-stage-box {
  z-index: var(--lq-z-stage-command-box);
  width: 60%;
}
.lq-stage-note {
  z-index: var(--lq-z-stage-f1-note);
}
.lq-text-note {
  align-self: center;
  margin: 8px;
}
.lq-text-box {
  flex: 0 0 auto;
  margin: 8px;
}
.lq-section-view {
  flex: 1;
}
.lq-nav-bottom {
  flex: 0 0 auto;
  border-top: 1px solid var(--lq-line);
  background: var(--lq-surface);
  padding-bottom: env(safe-area-inset-bottom);
}
.lq-story-wrap {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  flex-direction: column;
}
/* Room for the narration hint: its 12px from the bottom, its ~30px pill
   (12px text, 5px padding, 1px border) and a 6px gap above it.
   While a story turn is read, the story ends above that room, so no word
   being read (above all the last one in view) sits under the hint. Kept for
   the whole reading, hint or not, so a scroll attempt that brings the hint up
   never resizes the held story; the raised hint (More below) never shows
   while held. Otherwise the same room is blank space at the end of the
   story, so the furthest the story scrolls is the same in both cases and the
   words never move when a reading starts or lets go. */
.lq-story-wrap {
  --lq-hint-room: 48px;
  /* The cards' story padding below the newest card (the held room counts it). */
  --lq-cards-story-end: 6px;
}
.lq-story-wrap.lq-hint-room {
  padding-bottom: var(--lq-hint-room);
}
.lq-story-wrap:not(.lq-hint-room) .lq-story {
  padding-bottom: var(--lq-hint-room);
}
.lq-narration-hint {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  margin: 0;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--lq-line);
  background: var(--lq-raised);
  color: var(--lq-muted);
  font-size: 12px;
  white-space: nowrap;
  pointer-events: none;
  animation: lq-hint-in calc(0.3s * var(--lq-motion)) ease;
}
.lq-narration-hint.lq-hint-raised {
  bottom: 56px;
}
@keyframes lq-hint-in {
  from {
    opacity: 0;
  }
}
.lq-more-below {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  height: 36px;
  padding: 0 16px;
  border-radius: 18px;
  border: 1px solid var(--lq-accent-line);
  background: var(--lq-surface);
  color: var(--lq-accent-text);
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 6px 18px rgb(0 0 0 / 0.3);
}
/* The pill stays slim; its touch target is 44px tall like the other controls. */
.lq-more-below::before {
  content: '';
  position: absolute;
  inset: -4px 0;
}
.lq-story {
  flex: 1;
  /* Without this the story grows past the shell instead of scrolling in it. */
  min-height: 0;
  overflow-y: auto;
  /* Contains visually hidden (absolutely positioned) screen-reader text, which
     would otherwise extend the page below the shell. */
  position: relative;
  display: flex;
  flex-direction: column;
  /* Room left of the words for the rule of a paragraph being read, which sits
     12px out (StoryTurn): a scrolling story clips whatever sticks out of it.
     The words stay where they were. */
  margin-left: -12px;
  padding-left: 12px;
}
.lq-send {
  width: 100%;
  height: 48px;
  padding: 0 18px;
  border: none;
  border-radius: var(--lq-radius);
  background: var(--lq-accent);
  color: var(--lq-on-accent);
  font-weight: 600;
  cursor: pointer;
}
/* The Load game window opened from the title page sits above it. */
.lq-over-title :deep(.lq-dialog-layer) {
  z-index: var(--lq-z-page-title-load);
}
.lq-chapter-dialog {
  position: fixed;
  inset: 0;
  z-index: var(--lq-z-page-chapter);
}
/* Not a Tab stop: it takes focus when its text is clicked, so Escape and
   Tab keep working. */
.lq-chapter-dialog:focus {
  outline: none;
}
.lq-info {
  font-family: var(--lq-font-ui);
  font-size: 14px;
  line-height: 1.55;
  color: var(--lq-prose);
  white-space: pre-wrap;
  /* The divider colour of the music credits' markup. */
  --border-color: var(--lq-line);
}
.lq-info :deep(a) {
  color: var(--lq-accent-text);
  text-decoration: underline;
}
.lq-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
