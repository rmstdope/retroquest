import {
  computed,
  onScopeDispose,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue'
import { appStorage } from '@/storage/appStorage'
import { useGameStore } from '@/stores/useGameStore'
import {
  commandEnds,
  COTTAGE_ROOM,
  DREAM_ROOM,
  isPictureStep,
  stepAfter,
  TUTORIAL_OFF,
  TUTORIAL_STORAGE_KEY,
  type TutorialStep,
} from '@/lantern/tutorial'

/** How long the turned-off line stays, in ms. */
export const TURNED_OFF_MS = 4000

/** What the layout tells the tutorial about the screen. */
export interface TutorialContext {
  /** Nothing is being told or in the way: a note may appear. */
  settled: () => boolean
  /** No panel, ring or menu is open over the story: a note may appear. */
  clear: () => boolean
  /** A pop-up, title or end screen is up: no note is kept. */
  covered: () => boolean
  /** There is no picture (a short window's text page). */
  textPage: () => boolean
  /** The Quests are open (drawer or section). */
  questsOpen: () => boolean
}

/** The running tutorial of the game in play. */
export interface Tutorial {
  /** Whether the tutorial runs in this game. */
  active: Ref<boolean>
  /** The note showing now, or null. */
  note: ComputedRef<TutorialStep | null>
  /** Whether the turned-off line is up. */
  turnedOff: Ref<boolean>
  /** A new game begins: starts the tutorial unless it is switched off. */
  begin: () => void
  /** "Turn off tutorial" on a note. */
  turnOff: () => void
  /** "Got it" on the saving note: the tutorial is over. */
  gotIt: () => void
}

/** Whether a new game gets the tutorial (on unless stored off; unreadable storage means on). */
function switchedOn(): boolean {
  try {
    return appStorage.getItem(TUTORIAL_STORAGE_KEY) !== TUTORIAL_OFF
  } catch {
    return true
  }
}

/**
 * The tutorial of a new game: which note is due, when it appears, and what
 * ends it. Kept in memory only, never in a save: loading a game or starting
 * another ends it.
 */
export function useTutorial(context: TutorialContext): Tutorial {
  const game = useGameStore()
  const active = ref(false)
  const step = ref<TutorialStep>('look')
  /** The step whose note has appeared; it stays while panels open from it. */
  const appeared = ref<TutorialStep | null>(null)
  const turnedOff = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Whether the room and screen are the moment of `due`'s note. */
  function moment(due: TutorialStep): boolean {
    if (
      context.textPage() &&
      (due === 'look' || due === 'talk' || due === 'take')
    )
      return false
    switch (due) {
      case 'look':
      case 'place':
      case 'talk':
        return game.roomName === DREAM_ROOM
      case 'quests':
      case 'take':
        return game.roomName === COTTAGE_ROOM
      case 'move':
        return (
          game.roomName === COTTAGE_ROOM && Object.keys(game.exits).length > 0
        )
      case 'save':
        return true
    }
  }

  const due = computed(
    () => active.value && !context.covered() && moment(step.value),
  )
  watch(
    () =>
      due.value && context.settled() && context.clear() ? step.value : null,
    (ready) => {
      if (ready) appeared.value = ready
    },
    // After the others have seen the change: a scene about to start holds the note back.
    { immediate: true, flush: 'post' },
  )
  const note = computed(() =>
    due.value && appeared.value === step.value ? step.value : null,
  )

  /** End the tutorial of this game. */
  function stop(): void {
    active.value = false
    appeared.value = null
  }

  /** The step is done: on to the next, or the end. */
  function done(): void {
    const next = stepAfter(step.value)
    appeared.value = null
    if (next) step.value = next
    else stop()
  }

  /** Whether what the player did counts for `step`: its note is up, or it has none to show here. */
  function counts(): boolean {
    return (
      note.value !== null || (context.textPage() && isPictureStep(step.value))
    )
  }

  watch(
    () => game.turns.at(-1)?.id,
    () => {
      const command = game.turns.at(-1)?.command
      if (
        active.value &&
        command &&
        counts() &&
        commandEnds(step.value, command)
      )
        done()
    },
  )
  watch(
    () => game.roomName,
    (room) => {
      if (!active.value) return
      // Awake: whatever was left of the Dream's notes is behind.
      if (
        room === COTTAGE_ROOM &&
        ['look', 'place', 'talk'].includes(step.value)
      ) {
        appeared.value = null
        step.value = 'quests'
      } else if (step.value === 'move' && room !== COTTAGE_ROOM) done()
    },
  )
  watch(
    () => context.questsOpen(),
    (open) => {
      if (open && active.value && step.value === 'quests' && note.value) done()
    },
  )
  // A load or another game: no tutorial.
  watch(() => [game.gameNumber, game.loadNumber], stop, { flush: 'sync' })
  onScopeDispose(() => clearTimeout(timer))

  return {
    active,
    note,
    turnedOff,
    begin(): void {
      clearTimeout(timer)
      turnedOff.value = false
      appeared.value = null
      step.value = 'look'
      active.value = switchedOn()
    },
    turnOff(): void {
      stop()
      turnedOff.value = true
      clearTimeout(timer)
      timer = setTimeout(() => (turnedOff.value = false), TURNED_OFF_MS)
    },
    gotIt: stop,
  }
}
