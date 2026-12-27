import { describe, expect, it } from 'vitest'
import {
  SPELL_HEADING,
  toSpellNews,
  withoutLearnedLines,
  type SpellNews,
} from './spellNews'

const revive: SpellNews = { name: 'Revive', text: 'Calls a thing back.' }
const heal: SpellNews = { name: 'Heal', text: 'Mends.' }
const unlock: SpellNews = { name: 'Unlock', text: 'Opens.' }
const light: SpellNews = { name: 'Light', text: 'Shines.' }

describe('toSpellNews', () => {
  it('takes the plain name out of the markup and capitalises it', () => {
    expect(
      toSpellNews('[spell_name]nature sense[/spell_name]', 'Feels.'),
    ).toEqual({ name: 'Nature Sense', text: 'Feels.' })
  })
})

describe('SPELL_HEADING', () => {
  it('is the words the agreed experience gives', () => {
    expect(SPELL_HEADING).toBe('New spell')
  })
})

describe('withoutLearnedLines', () => {
  it('drops a line that is only the learned sentence', () => {
    expect(
      withoutLearnedLines(
        'She speaks.\nYou have learned [spell_name]Revive[/spell_name].',
        [revive],
      ),
    ).toBe('She speaks.')
  })

  it('keeps a sentence that stands inside a paragraph', () => {
    const text =
      'It comes back. You have learned [spell_name]Revive[/spell_name]. It hums.'
    expect(withoutLearnedLines(text, [revive])).toBe(text)
  })

  it('leaves one blank line where the sentence stood between two', () => {
    expect(
      withoutLearnedLines(
        'She nods.\n\nYou have learned [spell_name]Revive[/spell_name].\n\nBye.',
        [revive],
      ),
    ).toBe('She nods.\n\nBye.')
  })

  it('drops a sentence naming several spells, all learned', () => {
    expect(
      withoutLearnedLines(
        'You have learned [spell_name]Heal[/spell_name], ' +
          '[spell_name]Unlock[/spell_name] and [spell_name]Light[/spell_name].\nShe nods.',
        [heal, unlock, light],
      ),
    ).toBe('She nods.')
  })

  it('keeps a sentence that names a spell not learned this turn', () => {
    const text = 'You have learned [spell_name]Heal[/spell_name].'
    expect(withoutLearnedLines(text, [revive])).toBe(text)
  })

  it('changes nothing when no spell was learned', () => {
    const text = 'Plain.\nYou have learned [spell_name]Heal[/spell_name].'
    expect(withoutLearnedLines(text, [])).toBe(text)
  })
})
