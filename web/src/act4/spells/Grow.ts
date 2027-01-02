import {
  Spell,
  type Character,
  type GameState,
  type Item,
  clue,
  dialogue,
} from '@/engine'
import {
  FLAG_ACT4_FIELD_GREEN,
  FLAG_ACT4_HOME_REACHED,
  MOMENT_LORE_MOOR,
} from '../Act4StoryFlags'
import { Field } from '../items/Field'

/**
 * The smallest spell, and the one Elior did not inherit: read from a stone
 * in the glade, not carried in the ward, so it is the one he keeps after the
 * Sacrifice ending. Act IV carries its own copy so the acts stay self-contained. In
 * Willowbrook Field, at the very end, it is the spell that greens the field
 * and closes the story; the companions there refuse it.
 */
export class Grow extends Spell {
  constructor() {
    super({
      id: 'grow',
      name: 'grow',
      description:
        'Read word by word off the mossy stone in the glade. ' +
        'It feels like your own.',
    })
  }

  /** Give a save made before the Act IV wording review the current description. */
  override refreshSavedText(): void {
    this.description = new Grow().description
  }

  /**
   * Greens the field when cast at home; elsewhere, and on a field already
   * green, the plants answer.
   */
  override castSpell(gameState: GameState): string {
    if (gameState.getStoryFlag(FLAG_ACT4_HOME_REACHED)) {
      return this.greenTheField(gameState)
    }
    return this.nothingWaiting()
  }

  /** The plants' answer where there is nothing for the spell to do. */
  private nothingWaiting(): string {
    return (
      'The grass at your feet stands a little taller. ' +
      'Nothing here was waiting for it.'
    )
  }

  /** Cast on the field it greens it; on any other item, the item decides. */
  override castOnItem(gameState: GameState, item: Item): string {
    if (item instanceof Field) return this.greenTheField(gameState)
    return item.grow(gameState)
  }

  /**
   * At home, "field" and "crops" are the field even without the field item
   * (a fallback: the room normally holds one, and `castOnItem` takes it);
   * elsewhere nothing answers.
   */
  override castOnName(gameState: GameState, target: string): string | null {
    if (
      gameState.getStoryFlag(FLAG_ACT4_HOME_REACHED) &&
      ['field', 'crops'].includes(target)
    ) {
      return this.greenTheField(gameState)
    }
    return null
  }

  /** At home the companions refuse it; elsewhere the plain refusal. */
  override castOnCharacter(gameState: GameState, target: Character): string {
    if (gameState.getStoryFlag(FLAG_ACT4_HOME_REACHED)) {
      return clue('Grow is for the field, not for people.')
    }
    return super.castOnCharacter(gameState, target)
  }

  /**
   * The last cast of the game: the field turns green, the chapel bell rings
   * a third time, Nyx says the refrain once, and the act ends on
   * Grandmother's welcome. It happens once: on the green field of a loaded
   * finished game the ending is not told again.
   */
  private greenTheField(gameState: GameState): string {
    if (gameState.getStoryFlag(FLAG_ACT4_FIELD_GREEN)) {
      return this.nothingWaiting()
    }
    gameState.setStoryFlag(FLAG_ACT4_FIELD_GREEN, true)
    gameState.recordMoment(MOMENT_LORE_MOOR)
    return [
      'You press your hands into the dry earth and say the smallest spell ' +
        'you know. Green runs out from your fingers along the rows. Leaves ' +
        'unfurl, the earth darkens, and the whole field breathes out at once.',
      'Across the village, the chapel bell rings once, ' +
        'with no hand on the rope.',
      dialogue(
        'Grandmother',
        'That is the third time. The first was for her, the night she went. ' +
          'The second was for you, the morning you left. I do not know who ' +
          'this one is for.',
      ),
      'You do.',
      'In the hedge the little light brightens. For the last time you hear ' +
        'Nyx, very small:',
      dialogue('Nyx', 'Power follows purpose; purpose follows truth.'),
      'Grandmother opens the gate.',
      dialogue('Grandmother', 'Welcome home, Elior.'),
      'That night the moor water holds two moons again.',
    ].join('\n')
  }
}
