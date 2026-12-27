/**
 * Spell news: a spell the player has just learned, told in the middle of the
 * picture the way quest news is (`stageArrival`). It is made from the spell's
 * name and the description the Spells list gives, and it takes the engine's
 * "You have learned …" sentence off the narrator's card, since the middle
 * tells it (the journal keeps the whole text).
 */

import { spellTitle } from '@/engine'

/** A spell learned in a turn, ready to be told. */
export interface SpellNews {
  /** The name capitalised as a heading ("Greater Heal"). */
  name: string
  /** The spell's own description, as the Spells list gives it. */
  text: string
}

/** The heading of a piece of spell news. */
export const SPELL_HEADING = 'New spell'

const NAME_TAG = /\[\/?spell_name\]/g

/** The news of a spell from its name as the Spells list gives it (markup) and its description. */
export function toSpellNews(
  nameMarkup: string,
  description: string,
): SpellNews {
  return {
    name: spellTitle(nameMarkup.replace(NAME_TAG, '')),
    text: description,
  }
}

/** The engine's sentence (`learnedSentence`), which stands on a line of its own. */
const LEARNED_LINE = /^You have learned .*\.$/
const NAMED_SPELL = /\[spell_name\]([\s\S]*?)\[\/spell_name\]/g

/**
 * The text without the lines that tell the spells learned this turn: a line
 * goes only when every spell it names is one of `spells`. No two blank lines
 * are left where it stood.
 */
export function withoutLearnedLines(text: string, spells: SpellNews[]): string {
  const learned = new Set(spells.map((spell) => spell.name.toLowerCase()))
  const lines = text.split('\n')
  const kept = lines.filter((line) => {
    if (!LEARNED_LINE.test(line)) return true
    const named = [...line.matchAll(NAMED_SPELL)]
    return (
      !named.length ||
      !named.every((each) => learned.has(each[1].toLowerCase()))
    )
  })
  if (kept.length === lines.length) return text
  return kept
    .filter((line, index) => line !== '' || kept[index - 1] !== '')
    .join('\n')
    .replace(/^\n+|\n+$/g, '')
}
