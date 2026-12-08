/**
 * The newcomer's tutorial, as data: the seven notes in the order they come,
 * the lessons that come at their own moment (one about items, then three about
 * the first spell: casting, switching lists and folding), their words, what stays open and what
 * is ringed under each one, which keys do nothing while one shows, and which
 * command ends which note. Pure: the state lives in `useTutorial`, the
 * dimming in `tutorialGate`.
 *
 * Things and ways out are named by the ids of their areas in the room's
 * picture (`roomAreas`), so no act class is imported.
 */
import type { BeltList } from './belt'
import { figurelessAreas, isFigureless } from './roomAreas'
import type { TutorialGate } from './tutorialGate'

/** A lesson given when the first item or spell is gained. */
export type TutorialLesson = 'items' | 'cast' | 'switch' | 'fold'

/** The lessons of the first spell, in the order they come. */
export const SPELL_LESSONS: readonly TutorialLesson[] = [
  'cast',
  'switch',
  'fold',
]

/** A note of the tutorial. */
export type TutorialStep =
  | 'look'
  | 'place'
  | 'talk'
  | 'quests'
  | 'take'
  | 'move'
  | 'save'
  | TutorialLesson

/** Whether `step` is a lesson, which only explains and is closed by Got it. */
export function isLesson(step: TutorialStep | null): step is TutorialLesson {
  return step === 'items' || SPELL_LESSONS.some((lesson) => lesson === step)
}

/** The order of the notes. */
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  'look',
  'place',
  'talk',
  'quests',
  'take',
  'move',
  'save',
]

/** The room the tutorial starts in, as the engine names it. */
export const DREAM_ROOM = 'The Dream'
/** The room Elior wakes in, as the engine names it. */
export const COTTAGE_ROOM = "Elior's Cottage"

/** The stored on/off choice; anything but `off` is on. */
export const TUTORIAL_STORAGE_KEY = 'retroquest_tutorial'
/** The stored value that turns the tutorial off. */
export const TUTORIAL_OFF = 'off'

/** The one action on every note that ends the tutorial for this game. */
export const TURN_OFF_LABEL = 'Turn off tutorial'
/** Closes the note that only explains. */
export const GOT_IT_LABEL = 'Got it'
/** The passing notice after a note turns the tutorial off. */
export const TURNED_OFF_LINE =
  'Tutorial turned off. You can turn it back on in Settings.'

/** What the notes' words and what they point at depend on. */
export interface TutorialScreen {
  /** A laptop or a phone on its side: Quests and Map are inside the menu. */
  wide: boolean
  /** A phone: no typing box. */
  phone: boolean
  /** The menu is open. */
  menu: boolean
  /** The Map's window is open. */
  map: boolean
  /** The belt key of the thing a lesson is about ("item:bread"). */
  subject?: string
  /** The list the strap shows, or showed last: its stud is the lit one. */
  list?: BeltList
}

/** The heading and words of a note. */
export interface TutorialWords {
  /** The small heading ("Tutorial · …"). */
  heading: string
  /** What the note says. */
  text: string
}

/** The heading and words of the note of `step` on this screen. */
export function tutorialWords(
  step: TutorialStep,
  screen: Pick<TutorialScreen, 'wide' | 'phone'>,
): TutorialWords {
  const note = (what: string, text: string): TutorialWords => ({
    heading: `Tutorial · ${what}`,
    text,
  })
  switch (step) {
    case 'look':
      return note(
        'looking',
        'Press anything in the picture to see what you can do with it. ' +
          'Try the man in the cloak.',
      )
    case 'place':
      return note(
        'the place name',
        'Press the place name at the top to look around again, search, ' +
          'rest, or ask for a hint when you are not sure what to do.',
      )
    case 'talk':
      return note(
        'talking',
        'Someone is calling you. Press the voice and choose Talk to.',
      )
    case 'quests':
      return note(
        'quests',
        screen.wide
          ? 'You have a quest. Open the menu at the top and press Quests ' +
              'to see what you are working on.'
          : 'You have a quest. Press Quests to see what you are working on.',
      )
    case 'take':
      return note(
        'taking',
        'Some things can be carried. Press the bread and choose Take. ' +
          'What you carry goes in your Bag.',
      )
    case 'move':
      return note(
        'moving',
        'The way out is open. The amber names in the picture are the ways ' +
          'out: press one to go there. ' +
          (screen.wide
            ? 'The Map, in the menu at the top, shows every place you can go.'
            : 'The Map shows every place you can go.'),
      )
    case 'save':
      return note(
        'saving and settings',
        'Save your game from the menu at the top. Settings are there too.' +
          (screen.phone
            ? ''
            : ' Anything you can press, you can also type: press F1.'),
      )
    case 'items':
      return note(
        'using items',
        'To use something you carry, press it in your Bag and choose Use, ' +
          'or Use with… to use it on something else.',
      )
    case 'cast':
      return note(
        'casting spells',
        'You have learned a spell. Press Revive and choose Cast, ' +
          'or Cast on… to cast it on something.',
      )
    case 'switch':
      return note(
        'Bag and Spells',
        'Press the pouch to see your Bag, and the star to see your Spells.',
      )
    case 'fold':
      return note(
        'folding away',
        'Press the lit one again to fold the list away. ' +
          'Press the pouch or the star to bring it back.',
      )
  }
}

const MAN = 'scenery-the-dream-man'
const VOICE = figurelessAreas('Act1', 'TheDream')[0] ?? ''
const BREAD = 'bread'
const WAYS = ['exit-south', 'exit-east']

/** The selectors of a thing or way out of the picture: its button, mark and name. */
function area(id: string): string[] {
  return [
    `[data-area-press="${id}"]`,
    `[data-area-mark="${id}"]`,
    `[data-area-name="${id}"]`,
  ]
}

/** The area ids of the picture that are Tab stops under the note of `step`. */
export function tutorialStops(step: TutorialStep): readonly string[] | 'all' {
  if (step === 'look') return 'all'
  if (step === 'talk') return [VOICE]
  if (step === 'take') return [BREAD]
  if (step === 'move') return WAYS
  return []
}

/** Whether the note of `step` is about the picture, whose names then stay up. */
export function isPictureStep(step: TutorialStep): boolean {
  return (
    step === 'look' || step === 'talk' || step === 'take' || step === 'move'
  )
}

/** Always open under every note: the note, reading the story on, and closing a panel. */
const ALWAYS_OPEN: readonly string[] = [
  '.lq-tutorial',
  // Announcements only: hidden text inside a control must not keep it open.
  '.lq-sr-only[aria-live]',
  '[data-testid="hold-ring"]',
  '[data-testid="arrival-on-picture"]',
  '.lq-interlude-layer',
  '.lq-more-below',
  '.lq-words-hide',
  '.lq-paper-tab',
  '.lq-dialog-close',
  '.lq-dialog-scrim',
  '.lq-drawer-close',
  // The Story tab closes a section; on the story itself it is no open thing.
  '[data-section="story"]:not([aria-current])',
]

/** The story and the speech: dimmed, but they still read on when pressed. */
const READ_ON: readonly string[] = ['.lq-story-wrap', '.lq-speech-zone']

/** The menu button, the tab or the menu entry that leads to `entry` on this screen, and whether it is inside the menu. */
function wayTo(entry: 'quests' | 'map', screen: TutorialScreen): string[] {
  if (!screen.wide) return [`[data-section="${entry}"]`]
  return screen.menu ? [`[data-entry="${entry}"]`] : ['[data-button="menu"]']
}

/** Whether the menu button is what the note of `step` rings: Escape may then open the menu. */
export function ringsMenuButton(
  step: TutorialStep,
  screen: Pick<TutorialScreen, 'wide'>,
): boolean {
  return (
    step === 'save' || (screen.wide && (step === 'quests' || step === 'move'))
  )
}

/** The selector of the strap's picture a lesson is about. */
function beltPicture(screen: TutorialScreen): string {
  return `[data-belt-pic="${screen.subject ?? ''}"]`
}

/** What is open (and read-only) under the note of `step`. */
export function tutorialGate(
  step: TutorialStep,
  screen: TutorialScreen,
): TutorialGate {
  const open = [...ALWAYS_OPEN]
  switch (step) {
    case 'look':
      open.push(
        '[data-area-press]',
        '[data-area-mark]',
        '[data-area-name]',
        '[data-ring-action="examine"]',
      )
      break
    case 'place':
      open.push('.lq-name-btn', '.lq-pills')
      break
    case 'talk':
      open.push(...area(VOICE), '[data-ring-action="talk"]')
      break
    case 'quests':
      open.push(...wayTo('quests', screen))
      break
    case 'take':
      open.push(...area(BREAD), '[data-ring-action="take"]')
      break
    case 'move':
      open.push(...WAYS.flatMap(area))
      // The Map's own window, and the tall screen's Map section, are open whole.
      if (screen.map) open.push('.lq-dialog-layer')
      open.push(...wayTo('map', screen), '.lq-compass')
      break
    case 'save':
      // The whole menu, and all it opens.
      open.push(
        '[data-button="menu"]',
        '.lq-dialog-layer',
        '.lq-drawer',
        '.lq-story-drawer',
        '.lq-phone-section',
        '.lq-section-view',
        '.lq-compass',
      )
      break
    case 'items':
      open.push(
        beltPicture(screen),
        '.lq-belt-caption',
        '[data-ring-action="use"]',
        '[data-ring-action="examine"]',
      )
      break
    case 'cast':
      open.push(
        beltPicture(screen),
        '.lq-belt-caption',
        '[data-ring-action="cast"]',
      )
      break
    case 'switch':
    case 'fold':
      open.push('[data-belt-switch]')
      break
  }
  return { open, read: [...READ_ON] }
}

/**
 * What one ring is drawn round: the element a selector matches, or the
 * elements of several selectors taken together.
 */
export type TutorialRingTarget = string | readonly string[]

/** What the note of `step` puts a glowing ring around, a ring each. */
export function tutorialRings(
  step: TutorialStep,
  screen: TutorialScreen,
): TutorialRingTarget[] {
  const press = (id: string): string => `[data-area-press="${id}"]`
  // A figureless area's press box is the whole picture: ring its dot and name.
  const ring = (id: string): TutorialRingTarget =>
    isFigureless(id)
      ? [`[data-area-mark="${id}"]`, `[data-area-name="${id}"]`]
      : press(id)
  switch (step) {
    case 'look':
      return [press(MAN)]
    case 'place':
      return ['.lq-name-btn']
    case 'talk':
      return [ring(VOICE)]
    case 'quests':
      return wayTo('quests', screen)
    case 'take':
      return [press(BREAD)]
    case 'move':
      // The ways by their amber names, which the words speak of.
      return screen.map
        ? []
        : [
            ...WAYS.map((id) => `[data-area-name="${id}"]`),
            ...wayTo('map', screen),
          ]
    case 'save':
      return screen.menu ? [] : ['[data-button="menu"]']
    case 'items':
    case 'cast':
      return [beltPicture(screen)]
    case 'switch':
      return ['[data-belt-switch="bag"]', '[data-belt-switch="spells"]']
    case 'fold':
      return [`[data-belt-switch="${screen.list ?? 'bag'}"]`]
  }
}

/**
 * Whether `key` does nothing while the note of `step` is up (`step` null:
 * between notes). F1 does nothing as long as the tutorial runs; Q works only
 * under the quests note and M only under the moving note;
 * B, the strap's key, works only under a lesson; Escape opens the
 * menu only while the menu button is ringed (closing a panel is not asked
 * here: the panel takes its own Escape).
 */
export function tutorialBlocksKey(
  key: string,
  step: TutorialStep | null,
  screen: Pick<TutorialScreen, 'wide'>,
): boolean {
  if (key === 'F1') return true
  if (step === null) return false
  switch (key.toLowerCase()) {
    case 'j':
    case 'f2':
      return true
    case 'b':
      return !isLesson(step)
    case 'q':
      return step !== 'quests'
    case 'm':
      return step !== 'move'
    case 'escape':
      return !ringsMenuButton(step, screen)
    default:
      return false
  }
}

/** Whether the command a turn played does what the note of `step` asks. */
export function commandEnds(step: TutorialStep, command: string): boolean {
  const patterns: Partial<Record<TutorialStep, RegExp>> = {
    look: /^examine\b/i,
    place: /^(look|search|rest|hint)$/i,
    talk: /^(talk|say)\b/i,
    take: /^take\b/i,
  }
  return patterns[step]?.test(command.trim()) ?? false
}

/** The note after `step` in the sequence; null after the last, and for a lesson, which is outside it. */
export function stepAfter(step: TutorialStep): TutorialStep | null {
  const at = TUTORIAL_STEPS.indexOf(step)
  return at < 0 ? null : (TUTORIAL_STEPS[at + 1] ?? null)
}
