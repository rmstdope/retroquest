import {
  Character,
  type GameState,
  type Item,
  characterName,
  clue,
  speech,
  dialogue,
  type NameOptions,
} from '@/engine'
import {
  FLAG_HISTORIANS_OATH_LINE_SAID,
  FLAG_SHOWED_JOURNAL_TO_HISTORIANS,
  FLAG_READ_TRAVELERS_JOURNAL,
  FLAG_RESEARCHED_FAMILY_HERITAGE,
  MOMENT_LORE_GRANT,
} from '../Act2StoryFlags'
import { TravelersJournal } from '../items/TravelersJournal'

/** Group of scholars who validate lore and inspect historical documents. */
export class Historians extends Character {
  /** Named by what they are, so it reads "the …" (see `nameInSentence`). */
  override nameInSentence(options?: NameOptions): string {
    return super.nameInSentence({ ...options, common: true })
  }

  /** Several of them, so the default replies take plural verbs. */
  override isPlural(): boolean {
    return true
  }

  constructor() {
    super({
      name: 'historians',
      description:
        "Three scholars in ink-stained sleeves, bent over the court's birth rolls " +
        'and family registers. They look up at anything with writing on it.',
    })
  }

  /**
   * Their usual talk, and on the first talk after the archive search is
   * done, once, what the first land grant says of the Wardens and the oath.
   */
  override talkTo(gameState: GameState): string {
    const due =
      gameState.getStoryFlag(FLAG_RESEARCHED_FAMILY_HERITAGE) &&
      !gameState.getStoryFlag(FLAG_HISTORIANS_OATH_LINE_SAID)
    const usual = this.usualTalk(gameState)
    if (!due) return usual
    gameState.setStoryFlag(FLAG_HISTORIANS_OATH_LINE_SAID, true)
    gameState.recordMoment(MOMENT_LORE_GRANT)
    return (
      usual +
      '\n\n' +
      dialogue(
        this.name,
        'The land grants are older than the crown. The first is not a ' +
          "grant at all: a page in the Wardens' hand naming the moor " +
          "Twinmoor, and under it the first king's mark, swearing to hold " +
          'what they bind. Every king since has sworn the same words at ' +
          'his crowning. We had thought them only words.',
      )
    )
  }

  /** Return appropriate dialogue when the player talks to the Historians. */
  private usualTalk(gameState: GameState): string {
    const name = this.name
    if (gameState.getStoryFlag(FLAG_RESEARCHED_FAMILY_HERITAGE)) {
      return (
        dialogue(
          name,
          'We checked the Willowbrook roll against his notes. One page is ' +
            'gone from it, cut out at the binding, years ago by the look ' +
            'of the cut. The year you were born. His notes stop at the same ' +
            'place. Whatever he came for, someone hid it from him before he ' +
            'ever sat down.',
        ) +
        '\n\nOne of them lowers their voice.\n\n' +
        speech(
          'You saw the last entry in our register, then. The week the king ' +
            'went. We ' +
            'have told ourselves it means nothing, and none of us believes it.',
        )
      )
    }
    if (gameState.getStoryFlag(FLAG_SHOWED_JOURNAL_TO_HISTORIANS)) {
      return dialogue(
        name,
        'Search the archive with us. If a thief has been at our shelves, ' +
          'we want to know what else he read.',
      )
    } else {
      return (
        dialogue(
          name,
          "These are the court's archives: birth rolls, land grants, family " +
            'registers, three hundred years of them. If you have brought ' +
            'something written, show us. We read everything.',
        ) +
        '\n\nOne of them lowers their voice.\n\n' +
        speech(
          'We have searched every record for a king who simply vanished from his ' +
            "own bed. There is none, not in all of Greendale's history.",
        )
      )
    }
  }

  /** Handle giving items to the Historians. */
  override giveItem(gameState: GameState, item: Item): string {
    if (item instanceof TravelersJournal) {
      if (!gameState.getStoryFlag(FLAG_READ_TRAVELERS_JOURNAL)) {
        return (
          clue(
            `The ${characterName(this.name)} push the journal back across ` +
              'the table.',
          ) +
          '\n\n' +
          dialogue(
            this.name,
            'Whose is it? What is in it? We do not take papers from someone ' +
              'who cannot say what they are. Read it first.',
          )
        )
      }

      gameState.setStoryFlag(FLAG_SHOWED_JOURNAL_TO_HISTORIANS, true)
      const histName = this.name
      const successMsg =
        '[success]The ' +
        characterName(histName) +
        ' turn the pages slowly at first, then faster. One of them ' +
        'goes pale.[/success]'
      return (
        successMsg +
        '\n\n' +
        dialogue(
          histName,
          'These are our birth rolls. Copied line for line, and that sketch ' +
            'is drawn from one of our own pages. Nobody has leave to copy ' +
            'the birth rolls. Nobody!',
        ) +
        '\n\n' +
        dialogue(
          histName,
          'Whoever wrote this sat at our shelves. Search the archive with ' +
            'us; we will show you what he read.',
        )
      )
    } else {
      return super.giveItem(gameState, item)
    }
  }
}
