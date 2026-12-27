/**
 * What characters say on the room's picture: the pure parts. A turn's answer
 * becomes the lines of the speech thread (`speechLines`), each on the side of
 * its speaker; `speakerColor` gives a name its steady card colour, and
 * `readingPauseMs` is how long a line is read before the next one appears
 * when no narrator reads it. The conversation itself is kept by
 * `useStageSpeechStore`.
 */
import { joinWordOf, verbWord } from '@/engine'
import { balance, type TurnBlock } from './parseTurn'
import { displayName } from './displayName'
import { narrationWords } from './narrationManifest'

/** The name Elior's own words are shown under. */
export const ELIOR = 'Elior'

/** One line of the speech thread. */
export interface SpeechLine {
  /** The block of the answer it comes from, which is its narration unit (as `turnUnits`). */
  unit: number
  /** The speaker's name as the game shows it. */
  speaker: string
  /** Elior speaks from the left, everyone else from the right. */
  side: 'left' | 'right'
  /** The words, as engine markup, balanced on their own. */
  markup: string
  /** How many narrated words of the quote come before this paragraph (0 for the first). */
  firstWord: number
}

/** A line break between paragraphs (the game writes them with one or with a blank line). */
const PARAGRAPH_BREAK = /\n+/

/**
 * The lines of a turn's picture, in the order they were said: one for each
 * paragraph of each quote a character says. A quote nobody names (a letter, a
 * sign, the game's own "You say … to …") is writing, not speech, and is left
 * to the story.
 */
export function speechLines(blocks: TurnBlock[]): SpeechLine[] {
  const lines: SpeechLine[] = []
  blocks.forEach((block, unit) => {
    if (block.kind !== 'dialogue' || !block.speaker) return
    const speaker = displayName(block.speaker)
    const side = speaker === ELIOR ? 'left' : 'right'
    const open: string[] = []
    let firstWord = 0
    for (const paragraph of block.markup.split(PARAGRAPH_BREAK)) {
      if (!paragraph.trim()) continue
      lines.push({
        unit,
        speaker,
        side,
        markup: balance(paragraph.trim(), open),
        firstWord,
      })
      firstWord += narrationWords(paragraph).length
    }
  })
  return lines
}

/** What of a turn decides where its quotes are told. */
export interface SpeechTurn {
  /** The character the command addressed, if any. */
  addressed?: string
  /** How the turn described the room; `moved` when it took Elior elsewhere. */
  description?: { moved: boolean } | null
}

/**
 * Whether a named speaker's quotes in `turn` are told as speech on the right
 * rather than on the narrator's card: in every turn that stays in the room,
 * whatever the command (a talk, a spell cast on someone, an item used), and in
 * a conversation (a turn that addresses someone) also when the talk itself
 * takes Elior to another room (answering the dream's voice). Any other turn
 * that leaves the room tells none: its picture is of the room left behind.
 */
export function toldAsSpeech(turn: SpeechTurn): boolean {
  return !!turn.addressed || turn.description?.moved !== true
}

/** The "say <words> to <character>" command: what Elior says, and to whom. */
const SAY_COMMAND = new RegExp(
  `^\\s*${verbWord('say')}\\s+(.+?)\\s+${joinWordOf('say')}\\s+\\S`,
  'i',
)

/**
 * Elior's own line when the command was `say <words> to <someone>`: the words
 * as he typed them, said before anyone answers. It belongs to no block of the
 * answer, so its unit is -1. Null for any other command.
 */
export function eliorLine(command: string | null): SpeechLine | null {
  const words = command ? SAY_COMMAND.exec(command)?.[1]?.trim() : undefined
  return words
    ? { unit: -1, speaker: ELIOR, side: 'left', markup: words, firstWord: 0 }
    : null
}

/** Elior's card colour, as drawn. */
const ELIOR_COLOR = '#c47a1a'

/** Deep hues that carry white text at 4.5:1. */
const PALETTE = [
  '#8a5a9e',
  '#4b6fa8',
  '#2f7a62',
  '#a1523c',
  '#66701f',
  '#a34a78',
  '#3f6f8f',
  '#7b5e3b',
]

/** The steady colour of a character's stand-in card, chosen from the name alone. */
export function speakerColor(name: string): string {
  const key = name.trim().toLowerCase()
  if (key === ELIOR.toLowerCase()) return ELIOR_COLOR
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

/** Any markup tag, which takes no reading time. */
const TAGS = /\[\/?[a-z_]+\]/g

/** The longest time to read a line takes, in ms: the cap of `readingPauseMs`, and of a line's minimum reading time (`minimumReadMs`). */
export const READING_TIME_MAX_MS = 6000

/** The pause before the next line when nothing is read aloud: by the length of the words, 0.9 to 6 seconds. */
export function readingPauseMs(markup: string): number {
  const length = markup.replace(TAGS, '').length
  return Math.min(READING_TIME_MAX_MS, Math.max(900, 600 + 35 * length))
}

/** What of a line on the picture decides the run it belongs to. */
export interface RunLine {
  /** Who says it. */
  speaker: string
  /** The turn it was said in. */
  turnId: number
}

/**
 * Whether `line` goes on the run of the line before it: the same speaker in
 * the same turn. A new turn always starts a new run, so its first line
 * carries the name and portrait even when the same speaker spoke last.
 */
export function continuesRun(
  line: RunLine,
  before: RunLine | undefined,
): boolean {
  return (
    !!before && before.speaker === line.speaker && before.turnId === line.turnId
  )
}

/**
 * Which lines head a run of one speaker in one turn (the ones that carry the
 * name and the portrait), for both columns that draw runs: the laptop's speech
 * thread and the phone's one column. Given each line (`null` for a narrator
 * card between them, which ends a run and heads nothing), the index of the
 * first line still showing at the top of the picture, and the indexes of the
 * lines that have faded out of sight. Lines before the first showing have
 * left; a run whose first line has left is headed by its first line still
 * showing, and a line out of sight is passed over, as if it were not there.
 */
export function runHeads(
  lines: (RunLine | null)[],
  firstShowing: number,
  outOfSight: number[] = [],
): boolean[] {
  let before: RunLine | undefined
  return lines.map((line, index) => {
    if (!line) {
      before = undefined
      return false
    }
    if (index < firstShowing || outOfSight.includes(index)) return false
    const head = index === firstShowing || !continuesRun(line, before)
    before = line
    return head
  })
}
