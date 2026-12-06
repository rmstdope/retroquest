import { Quest, type GameState } from '@/engine'
import {
  FLAG_ACT3_TIDEWARD_SIGILS_COMPLETED,
  FLAG_ACT3_SIGILS_ENGRAVED,
  FLAG_ACT3_TIDEWARD_SIGILS_STARTED,
} from '../Act3StoryFlags'

/** Quest to stabilize flood wards by engraving Tideward Sigils. */
export class TidewardSigilsQuest extends Quest {
  constructor() {
    super({
      name: 'Tideward Sigils',
      description:
        'Three warding pillars stand in the drowned courtyard of the Outer ' +
        'Wards. Cleaned and set with moon sigils, they could draw the sea ' +
        'back from the hall beyond.',
      completion:
        'You cleansed the pillars and set the Moon Rune shards—the Moon ' +
        'Sigil resonates and the flood wards steady, granting safe passage ' +
        'toward the sanctum.',
    })
  }

  /** Give an offered or finished quest from an older save the current description. */
  override refreshSavedText(gameState: GameState): void {
    if (gameState.nonActivatedQuests.includes(this)) return
    this.description = new TidewardSigilsQuest().description
  }

  /** Check if quest should trigger when reaching Shoreline Markers. */
  override checkTrigger(gameState: GameState): boolean {
    // Activate when the game has set the Tideward Sigils started flag.
    return gameState.getStoryFlag(FLAG_ACT3_TIDEWARD_SIGILS_STARTED)
  }

  /** Check if quest is completed based on sigils being completed. */
  override checkCompletion(gameState: GameState): boolean {
    return (
      super.checkCompletion(gameState) ||
      gameState.getStoryFlag(FLAG_ACT3_SIGILS_ENGRAVED)
    )
  }

  /** The story flag completing this quest raises. */
  override completedFlag(): string {
    return FLAG_ACT3_TIDEWARD_SIGILS_COMPLETED
  }
}
