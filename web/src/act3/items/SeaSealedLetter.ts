import { Item, writing, type GameState } from '@/engine'
import { AncientAmulet } from './AncientAmulet'
import { Mira } from '../characters/Mira'
import {
  FLAG_ACT3_MIRA_RUINS_SLIP_PLAYED,
  FLAG_ACT3_RUINS_LEFT,
  FLAG_ACT3_SEA_SEALED_LETTER_READ,
} from '../Act3StoryFlags'

/** A scrap of vellum preserved by salt-crystal varnish. */
export class SeaSealedLetter extends Item {
  constructor() {
    super({
      name: 'Sea-Sealed Letter',
      shortName: 'letter',
      description:
        "The letter's ink, protected by crystalline varnish, is still clear:" +
        '\n\n' +
        writing('Malakar, our friend —') +
        '\n\n' +
        writing(
          'We made the relics together, the three of us, and swore they ' +
            'would only ever guard, never take. Now you speak of time as if ' +
            'it were a door you could open and close again. It is not a ' +
            'door. It is a wound, and what comes through it will not stop ' +
            'at saving us.',
        ) +
        '\n\n' +
        writing(
          'We are not afraid of what is coming. We are afraid of what you ' +
            'will become to stop it. Wait with us. Be patient, for once. If ' +
            'you will not, we will stand against you, not as your enemies ' +
            'but as your friends, and as Wardens of the Dawn.',
        ) +
        '\n\n' +
        writing('— Aren and Lysa') +
        '\n\n' +
        'Beneath their names, in a sharper hand and darker ink, someone ' +
        'has written a reply:' +
        '\n\n' +
        writing('You would have me wait while you die. — M.') +
        '\n\n' +
        'Your parents wrote to Malakar as a friend. He read it, and answered.',
      canBeCarried: true,
    })
  }

  /**
   * Examine the letter and set the read flag. The first reading ends with the
   * amulet's first glow. If Mira is in the room and has not yet let slip
   * that she knew the Wardens, her slip follows the reading.
   */
  override examine(gameState: GameState): string {
    const first = !gameState.getStoryFlag(FLAG_ACT3_SEA_SEALED_LETTER_READ)
    gameState.setStoryFlag(FLAG_ACT3_SEA_SEALED_LETTER_READ, true)
    return (
      `${this.description}` +
      (first ? AncientAmulet.glowInBag(gameState, 1) : '') +
      (this.miraSlipDue(gameState) ? '\n' + Mira.ruinsSlip(gameState) : '')
    )
  }

  /** Whether Mira stands here, the ruins are not left and her slip is unplayed. */
  private miraSlipDue(gameState: GameState): boolean {
    return (
      !gameState.getStoryFlag(FLAG_ACT3_RUINS_LEFT) &&
      !gameState.getStoryFlag(FLAG_ACT3_MIRA_RUINS_SLIP_PLAYED) &&
      gameState.currentRoom.characters.some((c) => c instanceof Mira)
    )
  }

  /** Handle letter pickup flavor text. */
  override pickedUp(_gameState: GameState): string {
    return 'You carefully fold the letter — a plea to a friend, kept by the sea.'
  }

  /** The action ring offers Open on it: opening it reads it. */
  override answersToOpen(): boolean {
    return true
  }

  /** Opening it reads it: the same words as examining it. */
  override open(gameState: GameState): string {
    return this.examine(gameState)
  }
}
