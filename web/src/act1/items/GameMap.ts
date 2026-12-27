import { RoadToGreendale } from '../rooms/RoadToGreendale'
import {
  Item,
  type Quest,
  type GameState,
  characterName,
  speech,
  clue,
} from '@/engine'
import {
  FLAG_FOUND_RUNE_TOKEN,
  FLAG_KEPT_MOTHERS_RING,
  FLAG_MIRA_NAMED_FOULING_SIGIL,
  FLAG_PATCHES_RETURNED,
  FLAG_PATCHES_STAYED_WITH_GRANDMOTHER,
  FLAG_MAP_FAREWELL_PLAYED,
  FLAG_SHOWED_GRANDMOTHER_RING,
} from '../Act1StoryFlags'
import { PREPARING_FOR_THE_ROAD } from '../quests/PreparingForTheRoad'
import {
  KNOW_YOUR_VILLAGE,
  KnowYourVillageQuest,
} from '../quests/KnowYourVillage'
import { CuriosityKilledTheCatQuest } from '../quests/CuriosityKilledTheCat'
import { FishingExpeditionQuest } from '../quests/FishingExpedition'
import { LetThereBeLightQuest } from '../quests/LetThereBeLight'
import { MagnetFishingExpeditionQuest } from '../quests/MagnetFishingExpedition'
import { OhDeerOhDeerQuest } from '../quests/OhDeerOhDeer'
import { FadedPhotographQuest } from '../quests/FadedPhotograph'

/** What leads Elior to a side quest he never started, in two wordings. */
export interface RoadLead {
  /** Whether `quest` is the side quest this leads to, told by its class. */
  isFor: (quest: Quest) => boolean
  /** The words in the map's refusal. */
  map: string
  /** The words in the main quest's hint, ready to follow its frame. */
  hint: string
}

/**
 * One lead per missable side quest, in the order the act meets them. A lead
 * names its class only inside `isFor`: some quest files import their way back
 * to this module, so a class read while the table is built may not exist yet.
 */
const ROAD_LEADS: RoadLead[] = [
  {
    isFor: (quest) => quest instanceof CuriosityKilledTheCatQuest,
    map: `Old Man ${characterName('Hemlock')} is still waiting for his cat`,
    hint: `Old Man ${characterName('Hemlock')} is still waiting for his cat.`,
  },
  {
    isFor: (quest) => quest instanceof FishingExpeditionQuest,
    map:
      `the ${characterName('fisherman')} at the river bend still sits ` +
      'with an empty line',
    hint:
      `the ${characterName('fisherman')} at the river bend still sits ` +
      'with an empty line.',
  },
  {
    isFor: (quest) => quest instanceof LetThereBeLightQuest,
    map: `the ${characterName('priest')} in the chapel has not had his say`,
    hint: `the ${characterName('priest')} in the chapel has not had his say.`,
  },
  {
    isFor: (quest) => quest instanceof MagnetFishingExpeditionQuest,
    map: 'something still glints far down in the village [item_name]well[/item_name]',
    hint: 'far down in the [item_name]well[/item_name], something still glints.',
  },
  {
    isFor: (quest) => quest instanceof OhDeerOhDeerQuest,
    map:
      `${characterName('Borin')} at the forge still has a story about the ` +
      '[room_name]Hidden Glade[/room_name] to tell',
    hint:
      `${characterName('Borin')} at the forge still has a story about the ` +
      '[room_name]Hidden Glade[/room_name] to tell.',
  },
  {
    isFor: (quest) => quest instanceof FadedPhotographQuest,
    map: 'a drawer at home still holds something you have not seen',
    hint: 'a drawer at home still holds something you have not seen.',
  },
]

/**
 * The revelation in the farewell: grandmother names Elior's parents for the
 * first time, says the amulet was theirs and warns that someone is looking for it.
 */
function revelation(): string {
  return (
    'Her hand finds the [item_name]amulet[/item_name] at your chest and ' +
    'closes around it.\n' +
    speech(
      `This was theirs, you know. ${characterName('Aren')} and ` +
        `${characterName('Lysa')}'s.`,
    ) +
    '\nIn all your years, you have never once heard her say their names.\n' +
    speech(
      `They gave it to ${characterName('Mira')} to keep for you, until you ` +
        'were ready. And someone has come to Willowbrook looking for it. ' +
        'Keep it hidden, child.',
    )
  )
}

/**
 * Grandmother's word on the ring, as she could know it: whether Elior kept it
 * or traded it, and whether he ever gave it to her at the cottage. A kept ring
 * she never saw she finds now, in his hand.
 */
function ringBeat(gameState: GameState): string {
  const kept = gameState.getStoryFlag(FLAG_KEPT_MOTHERS_RING)
  const shown = gameState.getStoryFlag(FLAG_SHOWED_GRANDMOTHER_RING)
  if (kept && shown) {
    return speech(
      'And you kept her ring. Good. Let a little of her go with you.',
    )
  }
  if (kept) {
    return (
      'Her eyes catch on your hand, closed around something. She opens your ' +
      'fingers, and the ring lies in your palm.\n' +
      speech("Your mother's.") +
      '\nYou tell her where you found it: at the bottom of the well. She ' +
      'looks at it a long moment.\n' +
      speech('She never took it off. Not once.') +
      '\nShe closes your fingers over it again.\n' +
      speech('Then keep it. Let a little of her go with you.')
    )
  }
  if (shown) {
    return speech(
      `So the ${characterName('merchant')} has her ring now. He showed it ` +
        "me in the square. No, don't fret; she'd have given it for your " +
        'boots in a heartbeat.',
    )
  }
  return speech(
    `The ${characterName('merchant')} showed me the ring he had of you. ` +
      "It was your mother's wedding ring, child. No, don't fret; " +
      "she'd have given it for your boots in a heartbeat.",
  )
}

/**
 * The farewell on the Road to Greendale that ends Act I: grandmother has
 * walked out to see Elior off, with a word on the ring and on Patches that
 * follows his choices; then the chapel bell rings once by itself.
 */
function farewell(gameState: GameState): string {
  const ringLine = ringBeat(gameState)
  let patchesLine = ''
  if (gameState.getStoryFlag(FLAG_PATCHES_STAYED_WITH_GRANDMOTHER)) {
    patchesLine = speech(
      `And don't you worry about ${characterName('Patches')}. ` +
        "She's already claimed your pillow.",
    )
  } else if (gameState.getStoryFlag(FLAG_PATCHES_RETURNED)) {
    patchesLine = speech(
      `Old ${characterName('Hemlock')} is telling the whole square ` +
        `how you found his ${characterName('Patches')}.`,
    )
  }
  return (
    'Footsteps hurry along the road behind you.\n' +
    `Your ${characterName('grandmother')} has walked all the way out from ` +
    'the village. She tugs the [item_name]travel cloak[/item_name] straight ' +
    'on your shoulders. ' +
    speech("Wear your mother's cloak. She'd want you warm.") +
    '\n' +
    ringLine +
    (patchesLine ? '\n' + patchesLine : '') +
    '\n' +
    revelation() +
    '\nShe kisses your brow, and turns for home before you can see her cry.\n' +
    'As you look back at Willowbrook, the chapel bell rings once, ' +
    'with no hand on the rope.'
  )
}

/** One thing that can keep Elior in Willowbrook, as `GameMap.unfinishedReasons` names it. */
export type RoadReadiness =
  'amulet' | 'rune-token' | 'preparations' | 'open-task' | 'unstarted-lead'

/**
 * Player-held world map enabling Act I completion in the correct context.
 * (Python class `Map`; named `GameMap` here so it does not shadow the global `Map`.)
 */
export class GameMap extends Item {
  constructor() {
    super({
      name: 'map',
      description: 'A hand-drawn map of Willowbrook and the roads out of it.',
      canBeCarried: true,
    })
  }

  /**
   * What still keeps Elior in Willowbrook, as named reasons; empty when the
   * act may end. The one readiness rule of Act I's end: the map's refusal, the
   * main quest's hint and Mira each map a reason to their own words. A rune
   * token Mira has not read keeps Elior here, since the act's ending tells
   * what she read in it.
   */
  static unfinishedReasons(gameState: GameState): RoadReadiness[] {
    return GameMap.unfinishedParts(gameState).map((part) => part.reason)
  }

  /**
   * What still keeps Elior in Willowbrook, in the words the map's refusal
   * uses; empty when the act may end. The words of `unfinishedReasons`.
   */
  static unfinishedBeforeTheRoad(gameState: GameState): string[] {
    return GameMap.unfinishedParts(gameState).map((part) => part.words)
  }

  /** Each unfinished thing with its reason and the map's words for it. */
  private static unfinishedParts(
    gameState: GameState,
  ): { reason: RoadReadiness; words: string }[] {
    const parts: { reason: RoadReadiness; words: string }[] = []
    if (!gameState.hasItem('ancient amulet')) {
      parts.push({
        reason: 'amulet',
        words: 'the amulet Mira still keeps for you',
      })
    }
    if (
      gameState.getStoryFlag(FLAG_FOUND_RUNE_TOKEN) &&
      !gameState.getStoryFlag(FLAG_MIRA_NAMED_FOULING_SIGIL)
    ) {
      parts.push({
        reason: 'rune-token',
        words: 'the rune token Mira has not yet seen',
      })
    }
    if (!gameState.isQuestCompleted(PREPARING_FOR_THE_ROAD)) {
      parts.push({
        reason: 'preparations',
        words: 'your preparations for the road',
      })
    }
    if (GameMap.hasBegunOpenTask(gameState)) {
      parts.push({
        reason: 'open-task',
        words: GameMap.onlyUnvisitedPlacesRemain(gameState)
          ? GameMap.nearestUnvisitedClause(gameState)
          : 'the tasks you began in the village',
      })
    }
    for (const lead of GameMap.unstartedLeads(gameState)) {
      parts.push({ reason: 'unstarted-lead', words: lead.map })
    }
    return parts
  }

  /**
   * True while a side quest Elior began is still open; the side quest named
   * by `except`, if any, is not counted. A never-started side
   * quest with no lead of its own counts too, so no side quest can be skipped.
   */
  static hasBegunOpenTask(gameState: GameState, except?: string): boolean {
    const isSide = (quest: Quest): boolean =>
      !quest.isMain() &&
      quest.name !== PREPARING_FOR_THE_ROAD &&
      quest.name !== except
    const unknownUnstarted = gameState.nonActivatedQuests.some(
      (quest) => isSide(quest) && !ROAD_LEADS.some((lead) => lead.isFor(quest)),
    )
    return unknownUnstarted || gameState.activatedQuests.some(isSide)
  }

  /**
   * True when the only begun task still open is *Know your village*, begun
   * and with a place left to visit: then the map names that place.
   */
  static onlyUnvisitedPlacesRemain(gameState: GameState): boolean {
    return (
      gameState.activatedQuests.some((q) => q.name === KNOW_YOUR_VILLAGE) &&
      !GameMap.hasBegunOpenTask(gameState, KNOW_YOUR_VILLAGE) &&
      KnowYourVillageQuest.nearestUnvisited(gameState) !== null
    )
  }

  /** The map's clause for the unvisited place nearest to Elior. */
  private static nearestUnvisitedClause(gameState: GameState): string {
    const place = KnowYourVillageQuest.nearestUnvisited(gameState)
    if (place === null) return 'the tasks you began in the village'
    return (
      `the [room_name]${place.name}[/room_name], ` +
      'where you have not been in a long while'
    )
  }

  /**
   * The leads of the side quests Elior never started, in the order the act
   * meets them: each in the words of the map's refusal and of the hint.
   */
  static unstartedLeads(gameState: GameState): RoadLead[] {
    return ROAD_LEADS.filter((lead) =>
      gameState.nonActivatedQuests.some((open) => lead.isFor(open)),
    )
  }

  /**
   * On the Road to Greendale, once Elior is ready, plays the farewell scene
   * and completes the act; elsewhere, or when not ready, only describes the map.
   */
  override use(gameState: GameState): string {
    if (gameState.currentRoom instanceof RoadToGreendale) {
      const missingRequirements = GameMap.unfinishedBeforeTheRoad(gameState)
      if (missingRequirements.length > 0) {
        const last = missingRequirements.pop()
        const unfinished =
          missingRequirements.length > 0
            ? `${missingRequirements.join(', ')} and ${last}`
            : `${last}`
        return clue(
          'The map stays a plain map of Willowbrook. The hidden road ' +
            'will not show itself while something here is unfinished: ' +
            `${unfinished}.`,
        )
      }

      gameState.setStoryFlag(FLAG_MAP_FAREWELL_PLAYED, true)
      return (
        farewell(gameState) +
        '\n' +
        `The [item_name]${this.name}[/item_name] aligns with the landscape,` +
        ' revealing a ' +
        'hidden path that shortens the journey to Greendale. ' +
        "You tuck your parents' amulet beneath your mother's cloak, and set forth."
      )
    }
    return (
      `The [item_name]${this.name}[/item_name] depicts the local area with ` +
      'surprising detail.'
    )
  }

  /** The line the story tells when Elior takes it, wherever it is lying. */
  override pickedUp(_gameState: GameState): string {
    return (
      'You fold it so the village is on top. ' +
      'Some of the paths on it you have never walked.'
    )
  }

  /** The action ring offers Open on it: opening it reads it. */
  override answersToOpen(): boolean {
    return true
  }

  /**
   * Opening it reads it, as using it does, except on the Road to Greendale,
   * where using the map is the act's finishing step: there opening it only
   * shows the map, so the ring (which offers Open everywhere) gives nothing away.
   */
  override open(gameState: GameState): string {
    if (gameState.currentRoom instanceof RoadToGreendale)
      return this.examine(gameState)
    return this.use(gameState)
  }
}
