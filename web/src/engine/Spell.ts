import type { Character } from './Character'
import type { GameState } from './GameState'
import type { Item } from './Item'

/** Construction options: `id` is the identifier, `name` the text a player reads. */
export interface SpellOptions {
  id: string
  name: string
  description: string
}

/** A spell's name as a title: the first letter of every word capitalised, the rest as written. */
export function spellTitle(name: string): string {
  return name.replace(
    /(^|\s)(\S)/g,
    (_all, space: string, letter: string) => `${space}${letter.toUpperCase()}`,
  )
}

/**
 * The sentence that tells the player spells were learned, naming them as the
 * "New spell" announcement does: "You have learned A, B and C." Content puts
 * it on a line of its own, outside any colour tag.
 */
export function learnedSentence(...spells: Spell[]): string {
  const names = spells.map(
    (spell) => `[spell_name]${spellTitle(spell.name)}[/spell_name]`,
  )
  const last = names.pop() ?? ''
  const listed = names.length ? `${names.join(', ')} and ${last}` : last
  return `You have learned ${listed}.`
}

/** Base class for all spells. Subclasses override the casts they support. */
export class Spell {
  /** Stable identifier used for lookups (`prophetic_vision`); never shown. */
  id: string
  /** The name a player reads and types (`prophetic vision`). */
  name: string
  description: string

  constructor({ id, name, description }: SpellOptions) {
    this.id = id
    this.name = name
    this.description = description
  }

  /**
   * Give the static text a save keeps (a description, a name) the current
   * wording after a load. The engine calls it on every saved room, room item,
   * room character, carried item, known spell and quest, after the act's
   * `afterLoad`; it must be idempotent. Does nothing by default.
   */
  refreshSavedText(_gameState: GameState): void {}

  /** Whether typed text names this spell: its id or its shown name, any case. */
  answersTo(text: string): boolean {
    const wanted = text.trim().toLowerCase()
    return (
      this.id.toLowerCase() === wanted || this.name.toLowerCase() === wanted
    )
  }

  /** Cast without a target. */
  castSpell(_gameState: GameState): string {
    return `[failure]You cast [spell_name]${this.name}[/spell_name], but nothing happens.[/failure]`
  }

  castOnItem(_gameState: GameState, target: Item): string {
    return (
      `[failure]You cast [spell_name]${this.name}[/spell_name] on ` +
      `${target.nameInSentence()}. Nothing in it answers the ` +
      'spell.[/failure]'
    )
  }

  /**
   * Cast on a target that is neither an item nor a character in reach, named
   * as typed (lower case), then again without its article when the first
   * answer is null. Return the story text, or null when the spell has
   * nothing there, which leaves the usual "You don't see ..." failure.
   */
  castOnName(_gameState: GameState, _target: string): string | null {
    return null
  }

  castOnCharacter(_gameState: GameState, target: Character): string {
    return (
      `[failure]You cast [spell_name]${this.name}[/spell_name] on ` +
      `${target.nameInSentence()}. Nothing in them ` +
      'answers the spell.[/failure]'
    )
  }
}
