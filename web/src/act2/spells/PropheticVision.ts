import { Spell, type GameState, characterName, dialogue, clue } from '@/engine'
import {
  FLAG_GATHERING_STORM_COMPLETED,
  FLAG_VISION_SHARED,
  QUEST_ANCIENT_LIBRARY,
  QUEST_CEDRIKS_LOST_HONOR,
  QUEST_ECHOES_OF_THE_PAST,
  QUEST_FOREST_GUARDIANS_RIDDLES,
  QUEST_HEALERS_APPRENTICE,
  QUEST_HERMITS_WARNING,
  QUEST_INNKEEPERS_DAUGHTER,
  QUEST_KNIGHTS_TEST,
  QUEST_LOST_CARAVAN,
  QUEST_SUPPLIES_FOR_THE_JOURNEY,
  QUEST_WHISPERS_IN_THE_WIND,
} from '../Act2StoryFlags'
import { SirCedric } from '../characters/SirCedric'

/** Cedric's sentence for each unfinished side quest he can name, by quest name. */
const ERRAND_SENTENCES: Record<string, string> = {
  [QUEST_KNIGHTS_TEST]:
    'You have not yet shown me what you can do in the yard.',
  [QUEST_SUPPLIES_FOR_THE_JOURNEY]:
    'You have not yet laid in the supplies for the forest.',
  [QUEST_ECHOES_OF_THE_PAST]:
    "The archive in the Great Hall still has your family's story to give up.",
  [QUEST_HEALERS_APPRENTICE]:
    'Master Healer Lyria is still waiting to finish your training.',
  [QUEST_ANCIENT_LIBRARY]:
    'The library beneath Greendale has not finished with you.',
  [QUEST_INNKEEPERS_DAUGHTER]:
    'Elena at the Silver Stag still carries her curse.',
  [QUEST_CEDRIKS_LOST_HONOR]: 'My own name is not yet cleared.',
  [QUEST_LOST_CARAVAN]:
    "Thorne's merchants are still lost somewhere in the forest.",
  [QUEST_HERMITS_WARNING]:
    "The hermit at the forest's edge asked you to make ready, and you have not.",
  [QUEST_WHISPERS_IN_THE_WIND]:
    'The Whispering Glade and the old grove are still waiting on you.',
  [QUEST_FOREST_GUARDIANS_RIDDLES]:
    "The guardians' riddles are still unanswered.",
}

/**
 * Ultimate divination spell concluding Act II foresight quest progression.
 * The first cast with Sir Cedric present shows the vision of the village, the
 * robed figure and the dream voice, and leaves him waiting for Elior's answer;
 * the Gathering Storm completes on Elior's next exchange with him. A cast while
 * he waits gives a reminder; casts after the act ends return a shorter variant.
 */
export class PropheticVision extends Spell {
  constructor() {
    super({
      id: 'prophetic_vision',
      name: 'prophetic vision',
      description:
        `${characterName('Nyx')}'s gift: a look at what is coming. She told you not to look at ` +
        'it alone.',
    })
  }

  /** Give a spell learned in an older save the current description. */
  override refreshSavedText(): void {
    this.description = new PropheticVision().description
  }

  /** Cast the prophetic vision; variant depends on Cedric presence and story flags. */
  override castSpell(gameState: GameState): string {
    // Check if Sir Cedric is present in the current room
    const cedricPresent = gameState.currentRoom.characters.some(
      (char) => char instanceof SirCedric,
    )
    if (!cedricPresent) {
      return clue(
        'You begin the casting and stop. Alone, the vision would be a ' +
          'dream like any other; it wants a second pair of eyes, someone who ' +
          'can act on what it shows. Sir Cedric is at the castle.',
      )
    }

    if (
      gameState.getStoryFlag(FLAG_VISION_SHARED) &&
      !gameState.getStoryFlag(FLAG_GATHERING_STORM_COMPLETED)
    ) {
      return clue(
        'You have already shared the vision. ' +
          `${characterName('Sir Cedric')} is waiting for you to speak.`,
      )
    }

    if (!gameState.getStoryFlag(FLAG_GATHERING_STORM_COMPLETED)) {
      const sideQuests = [
        ...gameState.nonActivatedQuests,
        ...gameState.activatedQuests,
        ...gameState.completedQuests,
      ].filter((quest) => !quest.isMain())
      if (
        !sideQuests.every((quest) => gameState.isQuestCompleted(quest.name))
      ) {
        return this.cedricRefusal(gameState)
      }

      // First casting - share the vision; the quest completes when Elior answers Cedric
      gameState.setStoryFlag(FLAG_VISION_SHARED, true)
      return (
        this.visionOpening(gameState) +
        '\n\n' +
        'A village at dusk, its roofs low and familiar. Beyond it, a field ' +
        'withered to grey stalks, the way yours was the morning all this ' +
        "began. And at the field's edge, a robed figure, its face lost in " +
        'shadow, reaching one hand toward you as if across a great ' +
        'distance. Above it all, small and far, a crowned man hangs in a ' +
        'prison of crystal, and grey light runs out of him like water.' +
        '\n\n' +
        'Then you hear the voice from your dream, the one that called your ' +
        'name on the night of the storm.\n\n' +
        dialogue(
          'voice',
          'Elior… how you have grown. Do not be afraid of me.',
        ) +
        '\n\nThen it comes again, fainter, as if carried off by the wind.\n\n' +
        dialogue('voice', '…close what I opened…') +
        '\n\nIt is closer than it was. You do ' +
        'not know whose it is, only that you have heard it before, long ' +
        'before the dream.\n\n' +
        'The vision fades. ' +
        characterName('Sir Cedric') +
        ' has not moved.' +
        '\n\n' +
        dialogue(
          'Sir Cedric',
          'The man in the crystal. That was the king. That was Alden. Then ' +
            'Malakar is no tale, and it is you he is hunting.',
        ) +
        '\n\n' +
        'The missing page in the birth roll. The stranger asking after a ' +
        'family that left. You hear yourself say it before you have ' +
        'thought it: [italic]“He took them. That is why they vanished, and ' +
        'that is why he wants me.”[/italic] ' +
        `${characterName('Sir Cedric')} does not correct you. He does not ` +
        'know either.\n\n' +
        `And yet the voice did not sound like a hunter's. ` +
        `${characterName('Sir Cedric')} waits, watching you, as if he can ` +
        'see you have something to say.'
      )
    }

    return (
      'Shapes stir at the edge of sight and will not settle. Whatever is ' +
      'coming, it is not ready to be seen.'
    )
  }

  /**
   * The opening of the first shared vision: Elior holds out the Forest Heart
   * Crystal when he carries it, otherwise the plain casting.
   */
  private visionOpening(gameState: GameState): string {
    if (gameState.hasItem('forest heart crystal')) {
      return (
        'You take the [item_name]forest heart crystal[/item_name] from your ' +
        'pack and hold it out between you and ' +
        characterName('Sir Cedric') +
        '. The tiny lights inside it gather, brighten, and spill outward, ' +
        'and the vision rises out of the crystal for both of you to see:'
      )
    }
    return (
      'You close your eyes and let the vision come. ' +
      characterName('Sir Cedric') +
      ' stands beside you, and it rises for both of you to see:'
    )
  }

  /**
   * Sir Cedric's in-character refusal to hear the vision while side quests
   * remain: names each started, unfinished errand in journal order, hints at
   * errands not yet found without naming them, and never reveals the vision.
   */
  private cedricRefusal(gameState: GameState): string {
    const started = gameState.activatedQuests
      .filter((quest) => !quest.isMain())
      .map((quest) => ERRAND_SENTENCES[quest.name])
      .filter((sentence): sentence is string => sentence !== undefined)
    const hasUnfound = gameState.nonActivatedQuests.some(
      (quest) => !quest.isMain(),
    )
    const stage =
      'The vision has barely begun to stir when ' +
      `${characterName('Sir Cedric')} lays a hand on your arm.`

    let words: string
    if (started.length === 0) {
      words =
        'Not yet. There is more out there that has not yet found you, and I ' +
        'would not have us leave it behind. Find it, and then show me.'
    } else {
      const single = started.length === 1 && !hasUnfound
      const parts = [
        single
          ? 'Not yet. One promise is still unkept.'
          : 'Not yet. Whatever you have seen, I would hear it with our ' +
            'promises kept, not with work still undone.',
        ...started,
      ]
      if (hasUnfound) {
        parts.push(
          'And I would wager there is more out there that has not yet found you.',
        )
      }
      parts.push(
        started.length === 1
          ? 'See to it, and then show me.'
          : 'See to them, and then show me.',
      )
      words = parts.join(' ')
    }
    return `${stage}\n\n${dialogue('Sir Cedric', words)}`
  }
}
