import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DIRECTIONS,
  formOf,
  HELP_GROUPS,
  SHORT_DIRECTIONS,
  VERB_FORMS,
} from './Grammar'

/** The design document that lists what the game understands. */
const COMMANDS_DOC = join(__dirname, '../../../design/Commands.md')

/**
 * The verbs each `## ` section of the document lists: every bullet is split on
 * ` / `, and each alternative is cut at its first `[placeholder]` or `(note)`.
 * A direction (`go north`, `n`) leaves only its verb, or nothing when bare.
 */
function documentedVerbs(text: string): Map<string, Set<string>> {
  const sections = new Map<string, Set<string>>()
  let current: Set<string> | null = null
  const movementVerbs = formOf('go').verbs
  const directions = new Set<string>([
    ...DIRECTIONS,
    ...Object.keys(SHORT_DIRECTIONS),
  ])
  for (const line of text.split('\n')) {
    if (line === '---') break
    const heading = /^## (.+)$/.exec(line)
    if (heading) {
      current = new Set()
      sections.set(heading[1], current)
      continue
    }
    const bullet = /^-\s+(.+)$/.exec(line)
    if (!bullet || current === null) continue
    for (const alternative of bullet[1].split(' / ')) {
      const words = alternative
        .split(/[[(]/)[0]
        .trim()
        .split(/\s+/)
        .filter((word) => word !== '')
      if (words.length === 2 && movementVerbs.includes(words[0])) words.pop()
      else if (words.length === 1 && directions.has(words[0])) continue
      if (words.length > 0) current.add(words.join(' '))
    }
  }
  return sections
}

describe('design/Commands.md', () => {
  const documented = documentedVerbs(readFileSync(COMMANDS_DOC, 'utf8'))

  it('lists the help sections of the grammar, and no other', () => {
    expect([...documented.keys()].sort()).toEqual([...HELP_GROUPS].sort())
  })

  for (const group of HELP_GROUPS) {
    it(`lists exactly the verbs the grammar declares under ${group}`, () => {
      const expected = VERB_FORMS.filter(
        (form) => form.group === group,
      ).flatMap((form) => form.verbs)
      expect([...(documented.get(group) ?? [])].sort()).toEqual(
        [...new Set(expected)].sort(),
      )
    })
  }
})
