/**
 * Holds the golden path each act's design document writes out to the path the
 * code declares: every command backticked in the `## Golden Path (…)` section
 * of `design/Act<N>Design.md` is a command of `ACT<N>_GOLDEN_PATH` or of the
 * completing commands, and in that order. The design may leave commands out,
 * never add or reorder them. A line that opens with "Optional", a bracket
 * "(optional: …)", and a subsection headed "not on the golden path" are
 * branches and are not held to the path.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ACT1_COMPLETING_COMMANDS,
  ACT1_GOLDEN_PATH,
} from '@/act1/Act1GoldenPath'
import {
  ACT2_COMPLETING_COMMANDS,
  ACT2_GOLDEN_PATH,
} from '@/act2/Act2GoldenPath'
import {
  ACT3_COMPLETING_COMMANDS,
  ACT3_GOLDEN_PATH,
} from '@/act3/Act3GoldenPath'
import { ACT4_GOLDEN_PATH } from '@/act4/Act4GoldenPath'
import { DIRECTIONS, SHORT_DIRECTIONS, VERB_FORMS } from '@/engine/Grammar'

/** A command the design writes, and the line of the document it is on. */
interface Written {
  command: string
  line: number
}

/** The words a written command may start with; `read` is none of the game's, so it is caught. */
const VERBS: string[] = [...VERB_FORMS.flatMap((form) => form.verbs), 'read']

/** A line that opens as a branch: "Optional:", "_Optional:_", "Optional (**mercy**):". */
const OPTIONAL_LINE = /^\s*(?:(?:[-*]|\d+\.)\s+)?[_*]*optional\b/i

/** A branch told in passing, "(optional: …)": only the bracket is off the path. */
const OPTIONAL_BRACKET = /\(optional:[^)]*\)/gi

/** The command as the game hears it: any case, and one spelling of a move. */
function heard(command: string): string {
  const words = command
    .trim()
    .toLowerCase()
    .replace(/^(go|move) /, '')
  return SHORT_DIRECTIONS[words] ?? words
}

/** Whether a backticked span is something to type, and not the name of a thing. */
function isCommand(span: string): boolean {
  const typed = heard(span)
  // Alone, `map` is the item Act I is about, not the command that shows the map.
  if (typed === 'map') return false
  return (
    (DIRECTIONS as readonly string[]).includes(typed) ||
    VERBS.some((verb) => typed === verb || typed.startsWith(`${verb} `))
  )
}

/** The commands backticked in the document's golden-path section, branches left out. */
function writtenCommands(document: string): Written[] {
  const written: Written[] = []
  let inPath = false
  let branch = false
  document.split('\n').forEach((text, index) => {
    if (text.startsWith('## ')) inPath = text.startsWith('## Golden Path (')
    if (text.startsWith('##')) branch = /not on the golden path/i.test(text)
    if (!inPath || branch || OPTIONAL_LINE.test(text)) return
    for (const [, span] of text
      .replace(OPTIONAL_BRACKET, '')
      .matchAll(/`([^`]+)`/g))
      if (isCommand(span)) written.push({ command: span, line: index + 1 })
  })
  return written
}

/**
 * The first written command the path does not play after the ones written
 * before it, said as a sentence, or null when the path plays them all.
 */
function firstUnplayed(written: Written[], path: string[]): string | null {
  const steps = path.map(heard)
  let from = 0
  let last = 'the start'
  for (const { command, line } of written) {
    const at = steps.indexOf(heard(command), from)
    if (at < 0)
      return `line ${line}: the path does not play \`${command}\` after ${last}`
    from = at + 1
    last = `\`${command}\` (line ${line})`
  }
  return null
}

describe('the check of a design golden path', () => {
  const check = (body: string): string | null =>
    firstUnplayed(
      writtenCommands(
        `## Golden Path (Act)\n${body}\n## After\n\`cast nothing\`\n`,
      ),
      ['take bread', 'n', 'rest'],
    )

  it('passes commands the path plays in order, whatever it leaves out', () => {
    expect(check('`Take Bread`, then `rest` with the `bread`.')).toBeNull()
    expect(check('`go north`, then `rest`')).toBeNull()
  })

  it('names a command the path does not play', () => {
    expect(check('`take the bread`')).toContain('`take the bread`')
  })

  it('names a command written out of order', () => {
    expect(check('`rest`\n`take bread`')).toBe(
      'line 3: the path does not play `take bread` after `rest` (line 2)',
    )
  })

  it('holds `read`, which is no command of the game, to the path', () => {
    expect(check('`read journal`')).toContain('`read journal`')
  })

  it('holds a step that only mentions the word optional', () => {
    expect(check('- `cast grow` (optional reading).')).toContain('`cast grow`')
    expect(check('- `cast grow` (optional: `talk to deer`)')).toContain(
      '`cast grow`',
    )
  })

  it('leaves out optional lines and branches off the path', () => {
    expect(check('Optional: `cast grow`')).toBeNull()
    expect(check('    - _Optional:_ `cast grow`')).toBeNull()
    expect(check('- Optional (**mercy**): `cast grow`')).toBeNull()
    expect(check('- Optional branch: `cast grow`')).toBeNull()
    expect(check('`rest` (optional: `cast grow`)')).toBeNull()
    expect(
      check('### Endings (not on the golden path)\n`cast grow`'),
    ).toBeNull()
  })
})

describe.each([
  [1, [...ACT1_GOLDEN_PATH, ...ACT1_COMPLETING_COMMANDS]],
  [2, [...ACT2_GOLDEN_PATH, ...ACT2_COMPLETING_COMMANDS]],
  [3, [...ACT3_GOLDEN_PATH, ...ACT3_COMPLETING_COMMANDS]],
  [4, ACT4_GOLDEN_PATH],
])('design/Act%iDesign.md golden path', (act, path) => {
  const written = writtenCommands(
    readFileSync(join(__dirname, `../../../design/Act${act}Design.md`), 'utf8'),
  )

  it('writes only commands the declared path plays, in its order', () => {
    expect(firstUnplayed(written, path)).toBeNull()
  })

  it('writes out the path to the command that ends it', () => {
    expect(written.map(({ command }) => heard(command))).toContain(
      heard(path[path.length - 1]),
    )
  })
})
