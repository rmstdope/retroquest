import {
  characterName,
  flagStage,
  Quest,
  type GameState,
  type QuestStage,
} from '@/engine'
import {
  FLAG_CONNECT_WITH_NATURE,
  FLAG_DEER_CAN_BE_OBSERVED,
  FLAG_FOUND_RUNE_TOKEN,
  FLAG_INVESTIGATED_WITHERED_CROPS,
  FLAG_MAGIC_FULLY_UNLOCKED,
  FLAG_MAP_FAREWELL_PLAYED,
  FLAG_MERCHANT_NEWS_HEARD,
  FLAG_MIRA_NAMED_FOULING_SIGIL,
  FLAG_SHADOWS_OVER_WILLOWBROOK_COMPLETED,
  FLAG_STRANGER_SEEN_AT_MILL,
  FLAG_VEGETABLE_FIELD_WATERED,
  FLAG_VILLAGER_TALKED_TO,
  FLAG_WELL_EXAMINED,
  FLAG_WOKE_FROM_DREAM,
} from '../Act1StoryFlags'
import { GameMap } from '../items/GameMap'
import { MillstoneFragment } from '../items/MillstoneFragment'
import { RareFlower } from '../items/RareFlower'
import { OldMill } from '../rooms/OldMill'
import { RoadToGreendale } from '../rooms/RoadToGreendale'

/** The dream that opens the journal. */
const DREAM =
  'You dreamed of a storm, a tune, and a figure in the dark that ' +
  'whispered your name. You woke with three words written down: ' +
  '…let them rest…'

/** Mira's request for the flower, which her words carry while she lacks it. */
const FLOWER_REQUEST =
  ' She wants a rare flower from the Hidden Glade, one that opens only ' +
  'for someone the land trusts.'

/** True when the flower opened before Mira spoke of the sickness. */
function flowerFirst(reached: readonly string[]): boolean {
  return (
    reached.includes(FLAG_MAGIC_FULLY_UNLOCKED) &&
    reached.indexOf(FLAG_MAGIC_FULLY_UNLOCKED) <
      reached.indexOf(FLAG_CONNECT_WITH_NATURE)
  )
}

/**
 * Main Act I quest tracking the unfolding village corruption mystery.
 *
 * Declares its beats as stages; the engine rebuilds `description` on update,
 * dimming prior segments and highlighting the newest narrative beat.
 */
export class ShadowsOverWillowbrookQuest extends Quest {
  constructor() {
    super({
      name: 'Shadows over Willowbrook',
      description:
        'Something is wrong in Willowbrook. The crops are failing, the well ' +
        'smells sour, and the village keeps its voice down.',
      completion:
        'The well was poisoned on purpose, and whoever did it came to ' +
        'Willowbrook looking for an amulet. ' +
        'You carry that amulet now, on the road to Greendale.',
    })
  }

  /** Give a save made with the title-case name the current name and completion. */
  override refreshSavedText(): void {
    const current = new ShadowsOverWillowbrookQuest()
    this.name = current.name
    this.completion = current.completion
  }

  /** Given when the player wakes from the dream in the cottage. */
  override checkTrigger(gameState: GameState): boolean {
    return gameState.getStoryFlag(FLAG_WOKE_FROM_DREAM)
  }

  /** The dream that opens the journal. */
  protected override opening(): string {
    return DREAM
  }

  /**
   * The journal's beats, in story order. The dream comes first, then every
   * beat whose flag is set, in the order the flags were first noticed, so the
   * newest beat is usually the latest. The village's signs and Mira's words
   * on them always come before the flower (chapter 0), even when noticed
   * after it, so the log never steps backwards; her words carry her request
   * for the flower only when she did not have it yet.
   */
  protected override stages(): QuestStage[] {
    const lead = '\n'
    return [
      flagStage(
        FLAG_INVESTIGATED_WITHERED_CROPS,
        'The [room_name]Vegetable Field[/room_name] has withered under a grey ' +
          'sky: brittle leaves, cracked earth, and only a few stubborn carrots ' +
          'left.',
        { lead, chapter: 0 },
      ),
      flagStage(
        FLAG_VILLAGER_TALKED_TO,
        `In the square, ${characterName('Tilda')} has more rumours than bread, ` +
          'and the people around her keep their voices down.',
        { lead, chapter: 0 },
      ),
      flagStage(
        FLAG_WELL_EXAMINED,
        'The village well smells sour, and far down in the dark water ' +
          'something glints.',
        { lead, chapter: 0 },
      ),
      flagStage(
        FLAG_CONNECT_WITH_NATURE,
        (reached) =>
          `${characterName('Mira')} says the sickness in the fields and the ` +
          'sickness of the king feel like one wound.' +
          (flowerFirst(reached) ? '' : FLOWER_REQUEST),
        { lead, chapter: 0 },
      ),
      flagStage(
        FLAG_MAGIC_FULLY_UNLOCKED,
        'The flower opened for you. ' +
          `${characterName('Mira')} showed you how to mend, how to open and ` +
          'how to make a light, and promised you the ' +
          '[item_name]ancient amulet[/item_name] once you are ready for the road.',
        { lead, chapter: 1 },
      ),
      flagStage(
        FLAG_FOUND_RUNE_TOKEN,
        'Fishing the ring from the purified well, you ' +
          'drew up something else: a [item_name]rune token[/item_name] of black ' +
          'iron, scored with a twisted rune and colder than the water. ' +
          'The well did not sour by itself.',
        { lead, chapter: 1 },
      ),
      flagStage(
        FLAG_STRANGER_SEEN_AT_MILL,
        'At the [room_name]Old Mill[/room_name] a man in a grey cloak stood at ' +
          'the far door with his back to you. He left ' +
          'toward the river without turning.',
        { lead, chapter: 1 },
      ),
      flagStage(
        FLAG_VEGETABLE_FIELD_WATERED,
        'With clean water from the well, you brought ' +
          'the [room_name]Vegetable Field[/room_name] back to life. ' +
          'Where the blight is lifted, the land remembers how to grow.',
        { lead, chapter: 1 },
      ),
      flagStage(
        FLAG_MIRA_NAMED_FOULING_SIGIL,
        `${characterName('Mira')} named the token a fouling sigil: someone ` +
          'poisoned the well on purpose. Whoever carried it, perhaps the cloaked ' +
          'stranger the villagers whisper about, was searching Willowbrook for ' +
          'something, or for someone.',
        { lead, chapter: 1 },
      ),
      flagStage(
        FLAG_MERCHANT_NEWS_HEARD,
        `On the road to Greendale, the ${characterName('merchant')} brought ` +
          'grim news from the capital: King Alden lies ill, and no physician ' +
          'can name his sickness. The roads have turned dangerous, and crops ' +
          'are failing in every valley between. Whatever troubles Willowbrook ' +
          'may be part of something larger.',
        { lead, chapter: 1 },
      ),
    ]
  }

  /**
   * One short line saying what to do next, chosen from the furthest point of
   * the story reached (flags, the amulet and `GameMap.unfinishedBeforeTheRoad`),
   * never the newest journal entry. It reads only game state, so it is the same
   * after a reload. An unread rune token is named before the amulet, since
   * it alone keeps Elior here once the amulet is his.
   */
  override hint(gameState: GameState): string | null {
    const flag = (name: string): boolean => gameState.getStoryFlag(name)
    const mira = characterName('Mira')
    if (GameMap.unfinishedBeforeTheRoad(gameState).length === 0) {
      if (
        gameState.currentRoom instanceof RoadToGreendale &&
        gameState.hasItem('map')
      ) {
        return (
          'Nothing is left undone in Willowbrook. ' +
          'The [item_name]map[/item_name] in your pack may know the way on ' +
          'from here.'
        )
      }
      return (
        'Nothing is left undone in Willowbrook. ' +
        'The [room_name]Road to Greendale[/room_name] starts past the ' +
        'chapel, and the [item_name]map[/item_name] may know the way on.'
      )
    }
    if (flag(FLAG_FOUND_RUNE_TOKEN) && !flag(FLAG_MIRA_NAMED_FOULING_SIGIL)) {
      return (
        'The [item_name]rune token[/item_name] from the well is cold, and ' +
        `not from here. ${mira} may know what it is.`
      )
    }
    if (gameState.hasItem('ancient amulet')) {
      const frame = 'The amulet is yours, but Willowbrook still holds you: '
      if (GameMap.hasBegunOpenTask(gameState)) {
        return `${frame}something you began here is unfinished.`
      }
      const [lead] = GameMap.unstartedLeads(gameState)
      if (lead) return `${frame}${lead.hint}`
      return `${frame}something you began here is unfinished.`
    }
    if (flag(FLAG_MAGIC_FULLY_UNLOCKED)) {
      return (
        `${mira} keeps the [item_name]ancient amulet[/item_name] for you ` +
        'until you are ready for the road.'
      )
    }
    if (flag(FLAG_CONNECT_WITH_NATURE)) {
      if (gameState.inventory.some((item) => item instanceof RareFlower)) {
        return (
          'The [item_name]rare flower[/item_name] opened for you in the ' +
          `[room_name]Hidden Glade[/room_name]. ${mira} is waiting for it.`
        )
      }
      return (
        `${mira} is waiting for the [item_name]rare flower[/item_name] ` +
        'from the [room_name]Hidden Glade[/room_name], the one that opens ' +
        'only for someone the land trusts.' +
        ShadowsOverWillowbrookQuest.flowerLead(gameState)
      )
    }
    if (
      flag(FLAG_INVESTIGATED_WITHERED_CROPS) &&
      flag(FLAG_VILLAGER_TALKED_TO) &&
      flag(FLAG_WELL_EXAMINED)
    ) {
      return (
        `${mira}, in her hut north of the square, would want to hear what ` +
        'you have seen.'
      )
    }
    return ShadowsOverWillowbrookQuest.signsLead(gameState)
  }

  /**
   * The village hint while Elior has not seen all three signs: today's line
   * with none seen, otherwise the places of the signs still unseen, always
   * listed field, square, well.
   */
  private static signsLead(gameState: GameState): string {
    const unseen: string[] = []
    if (!gameState.getStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS)) {
      unseen.push('fields')
    }
    if (!gameState.getStoryFlag(FLAG_VILLAGER_TALKED_TO)) unseen.push('square')
    if (!gameState.getStoryFlag(FLAG_WELL_EXAMINED)) unseen.push('well')
    if (unseen.length === 3) {
      return (
        'Something is wrong in Willowbrook. ' +
        'The fields, the square and the well each hold a part of it.'
      )
    }
    const places = unseen.map((place) => `the ${place}`).join(' and ')
    return (
      'Something is wrong in Willowbrook, and you have seen part of it. ' +
      `${places.charAt(0).toUpperCase()}${places.slice(1)} ` +
      `${unseen.length === 1 && unseen[0] !== 'fields' ? 'holds' : 'hold'} the rest.`
    )
  }

  /**
   * While the flower has not opened, the next link of the chain that brings
   * the deer: the mechanism still drawing on the land, then the fragment it
   * gave up, then Borin, who knows the old stone. Empty once Borin has told
   * of the deer. Never asked with the flower in hand: `hint` sends it to Mira.
   */
  private static flowerLead(gameState: GameState): string {
    if (gameState.getStoryFlag(FLAG_DEER_CAN_BE_OBSERVED)) return ''
    if (gameState.inventory.some((item) => item instanceof MillstoneFragment)) {
      return (
        ' The [item_name]millstone fragment[/item_name] is old stone. ' +
        `${characterName('Borin')} at the forge knows old stone.`
      )
    }
    const mill = gameState.allRooms.OldMill
    if (mill instanceof OldMill && mill.isJammed()) {
      return (
        ' The [item_name]strange mechanism[/item_name] in the ' +
        '[room_name]Old Mill[/room_name] is still now, and it gave up a ' +
        '[item_name]millstone fragment[/item_name] when it stopped.'
      )
    }
    return (
      ' The land has no reason to trust anyone yet: something in the ' +
      '[room_name]Old Mill[/room_name] is still drawing on it.'
    )
  }

  /** The flag the engine raises when this quest completes. */
  override completedFlag(): string {
    return FLAG_SHADOWS_OVER_WILLOWBROOK_COMPLETED
  }

  /**
   * Complete once the map has played its farewell on the road, or, in a save
   * from before that flag, once the completed flag is already raised.
   */
  override checkCompletion(gameState: GameState): boolean {
    return (
      gameState.getStoryFlag(FLAG_MAP_FAREWELL_PLAYED) ||
      super.checkCompletion(gameState)
    )
  }

  override isMain(): boolean {
    return true
  }
}
