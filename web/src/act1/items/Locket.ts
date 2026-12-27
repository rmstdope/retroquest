import {
  Item,
  type GameState,
  characterName,
  speech,
  writing,
  learnedSentence,
} from '@/engine'
import { BlessSpell } from '../spells/BlessSpell'

const LOCKET_DESCRIPTION =
  'A small, intricately carved silver locket, clearly very old. ' +
  'A tiny crest, a tree under two moons, is worked into its lid. ' +
  'It feels cool to the touch.'

/**
 * The founders' heirloom of Elior's mother's line: a small silver locket
 * bearing the founders' crest, hidden in the chapel the night she left.
 */
export class Locket extends Item {
  constructor() {
    super({
      name: 'locket',
      description: LOCKET_DESCRIPTION,
      shortName: 'locket',
      canBeCarried: true,
    })
  }

  /** The locket's look: always the current wording, even for an older save. */
  override descriptionFor(_gameState: GameState): string {
    return LOCKET_DESCRIPTION
  }

  /**
   * Teach Bless spell when picked up if the spell is not yet known, in the
   * priest's scene; once it is known, taking the locket again answers its own line.
   */
  override pickedUp(gameState: GameState): string {
    if (!gameState.hasSpell(new BlessSpell().id)) {
      const blessSpell = new BlessSpell()
      gameState.learnSpell(blessSpell)
      return (
        'The ' +
        characterName('priest') +
        ' sees it in your hand and catches his breath. ' +
        speech(
          "The founders' relic... That crest, child, only the founders' line " +
            "wore it. Your mother's line. " +
            'She prayed here alone the night she left. ' +
            'She must have hidden it then, for you.',
        ) +
        '\nHe lays his hand over yours and says the old blessing slowly, ' +
        'so you can follow it.\n' +
        learnedSentence(blessSpell)
      )
    }
    return (
      'The silver is cool against your palm. ' +
      'You keep it where you can feel it.'
    )
  }

  /** Open the locket to read the engraving inside its lid. */
  override use(_gameState: GameState): string {
    return (
      'The locket springs open.\nAround the inside of the lid, tiny letters are engraved:' +
      writing("From the founders' line, to the next.") +
      '\nThe silver warms in your palm for a moment, then cools again.'
    )
  }
}
