import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useGameStore } from '@/stores/useGameStore'
import { useTutorialSwitchStore } from '@/stores/useTutorialSwitchStore'
import {
  commandEnds,
  COTTAGE_ROOM,
  DREAM_ROOM,
  isLesson,
  isPictureStep,
  SPELL_LESSONS,
  stepAfter,
  TURNED_OFF_LINE,
  type TutorialLesson,
  type TutorialStep,
} from '@/lantern/tutorial'
import type { ChipKind } from '@/lantern/inventoryChanges'

/** How long the turned-off message stays, in ms. */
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
  /** A menu or window the player opened is up over the story. */
  dialogOpen: () => boolean
  /** The Quests are open (window or section). */
  questsOpen: () => boolean
  /** What the lesson is about is on the strap and the words about it are told. */
  ready: (lesson: TutorialLesson) => boolean
  /** A lesson's note appears, for the first and only time: set the strap. */
  appearing: (lesson: TutorialLesson) => void
}

/** The running tutorial of the game in play. */
export interface Tutorial {
  /** Whether the tutorial runs in this game. */
  active: Ref<boolean>
  /** The note showing now, or null. */
  note: ComputedRef<TutorialStep | null>
  /** Whether the switch has been off in this game: its lessons wait for the next new one. */
  waiting: Ref<boolean>
  /** A new game begins: starts the tutorial unless it is switched off. */
  begin: () => void
  /** "Turn off tutorial" on a note. */
  turnOff: () => void
  /** The belt key of the thing the lesson showing is about. */
  subject: ComputedRef<string | undefined>
  /** Whether a lesson for a gain of `kind` is still to appear, which then moves the strap itself. */
  holdsStrap: (kind: ChipKind) => boolean
  /** "Got it": a lesson goes; on the saving note the tutorial is over. */
  gotIt: () => void
}

/**
 * The tutorial of a new game: which note is due, when it appears, and what
 * ends it. Kept in memory only, never in a save: loading a game or starting
 * another ends it. Switching the tutorial off (from a note or from
 * Settings) ends it at once; switching it on counts from the next new
 * game.
 */
export function useTutorial(context: TutorialContext): Tutorial {
  const game = useGameStore()
  const tutorialSwitch = useTutorialSwitchStore()
  const active = ref(false)
  const step = ref<TutorialStep>('look')
  /** The step whose note has appeared; it stays while panels open from it. */
  const appeared = ref<TutorialStep | null>(null)
  const waiting = ref(!tutorialSwitch.on)
  /** The lessons due and not yet closed, the first one next. */
  const lessons = ref<{ lesson: TutorialLesson; subject: string }[]>([])
  /** The kinds already gained in this game: each lesson comes once. */
  let gainedKinds: ChipKind[] = []
  /** The note next in line: a note already up keeps its place, else a lesson goes first. */
  const current = computed<TutorialStep>(() =>
    appeared.value === step.value
      ? step.value
      : (lessons.value[0]?.lesson ?? step.value),
  )

  /** Whether the room and screen are the moment of `due`'s note. */
  function moment(due: TutorialStep): boolean {
    if (context.textPage() && isPictureStep(due)) return false
    if (isLesson(due)) return true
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

  /** Whether a note of `due` may stay over an open menu: only the ones that send the player into it. */
  function showsOverMenu(due: TutorialStep): boolean {
    return due === 'quests' || due === 'move' || due === 'save'
  }

  const due = computed(
    () =>
      active.value &&
      !context.covered() &&
      (!context.dialogOpen() || showsOverMenu(current.value)) &&
      moment(current.value),
  )
  watch(
    () => {
      const next = current.value
      return due.value &&
        context.settled() &&
        context.clear() &&
        (!isLesson(next) || context.ready(next))
        ? next
        : null
    },
    (ready) => {
      if (!ready || appeared.value === ready) return
      appeared.value = ready
      if (isLesson(ready)) context.appearing(ready)
    },
    // After the others have seen the change: a scene about to start holds the note back.
    { immediate: true, flush: 'post' },
  )
  const note = computed(() =>
    due.value && appeared.value === current.value ? current.value : null,
  )

  /** End the tutorial of this game. */
  function stop(): void {
    active.value = false
    appeared.value = null
    lessons.value = []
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
      note.value === step.value ||
      (context.textPage() && isPictureStep(step.value))
    )
  }

  /** Queue the lessons of a first item or spell; a page with no picture has no strap to point at. */
  function learnFrom(
    gained: readonly { kind: ChipKind; name: string }[],
  ): void {
    for (const { kind, name } of gained) {
      if (gainedKinds.includes(kind)) continue
      gainedKinds.push(kind)
      if (context.textPage()) continue
      const due: readonly TutorialLesson[] =
        kind === 'item' ? ['items'] : SPELL_LESSONS
      for (const lesson of due)
        lessons.value.push({ lesson, subject: `${kind}:${name}` })
    }
  }

  watch(
    () => game.turns.at(-1)?.id,
    () => {
      const turn = game.turns.at(-1)
      const command = turn?.command
      if (active.value && turn) learnFrom(turn.gained)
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
  watch(
    () => tutorialSwitch.on,
    (on) => {
      if (on) return
      waiting.value = true
      stop()
    },
    { flush: 'sync' },
  )
  // A load or another game: no tutorial.
  watch(
    () => [game.gameNumber, game.loadNumber],
    () => {
      waiting.value = !tutorialSwitch.on
      stop()
    },
    { flush: 'sync' },
  )

  return {
    active,
    note,
    waiting,
    subject: computed(() => lessons.value[0]?.subject),
    holdsStrap(kind: ChipKind): boolean {
      // Only the first lesson of a kind sets the strap as it appears.
      const lesson = kind === 'item' ? 'items' : 'cast'
      return (
        appeared.value !== lesson &&
        lessons.value.some((due) => due.lesson === lesson)
      )
    },
    begin(): void {
      appeared.value = null
      step.value = 'look'
      lessons.value = []
      gainedKinds = []
      active.value = tutorialSwitch.on
      waiting.value = !tutorialSwitch.on
    },
    turnOff(): void {
      tutorialSwitch.on = false
      game.announce(TURNED_OFF_LINE, TURNED_OFF_MS)
    },
    gotIt(): void {
      if (!isLesson(note.value)) return stop()
      appeared.value = null
      lessons.value.shift()
    },
  }
}
