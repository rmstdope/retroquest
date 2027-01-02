import { Item, type GameState } from '@/engine'
import { FLAG_ACT4_FIELD_GREEN } from '../Act4StoryFlags'

/**
 * The field behind Elior's home in Willowbrook Field, the last room of the
 * game: withered until grow is cast on it (the last cast of the story, see
 * `Grow`), green in a finished game loaded afterwards.
 */
export class Field extends Item {
  constructor() {
    super({
      name: 'Field',
      description:
        'Row after row of withered crops, the earth between them cracked ' +
        'and grey. You have worked these rows since you could walk.',
      canBeCarried: false,
    })
  }

  /** Green once grow has been cast on it. */
  override descriptionFor(gameState: GameState): string {
    if (gameState.getStoryFlag(FLAG_ACT4_FIELD_GREEN)) {
      return (
        'Row after row of green leaves, the earth between them dark ' +
        'and soft. You have worked these rows since you could walk.'
      )
    }
    return super.descriptionFor(gameState)
  }

  /** The player may also say "crops". */
  override otherNames(): string[] {
    return ['crops']
  }
}
