import {
  Character,
  type GameState,
  type Room,
  characterName,
  dialogue,
  heardAs,
} from '@/engine'
import {
  CEDRIC_DESCRIPTION,
  CEDRIC_GATE_TALK,
  CEDRIC_NAME,
  CEDRIC_NOT_NOW,
  CEDRIC_WAITS_FOR_REST,
  cedricDoes,
  cedricSays,
} from '../CedricLines'
import {
  FLAG_ACT3_BREATH_OF_THE_MOUNTAIN_COMPLETED,
  FLAG_ACT3_CEDRIC_GATE_ANSWERED,
  FLAG_ACT3_CRYSTAL_OF_LIGHT_ACQUIRED,
  FLAG_ACT3_DRAGONS_SCALE_ACQUIRED,
  FLAG_ACT3_LIFELIGHT_ELIXIR_CREATED,
  FLAG_ACT3_MAIN_STARTED,
  FLAG_ACT3_MINERS_RESCUE_COMPLETED,
  FLAG_ACT3_PHOENIX_FEATHER_ACQUIRED,
  FLAG_ACT3_VOW_OF_COURAGE_MADE,
} from '../Act3StoryFlags'
import { CavernMouth } from '../rooms/CavernMouth'
import { CollapsedGalleries } from '../rooms/CollapsedGalleries'
import { CollapsedPier } from '../rooms/CollapsedPier'
import { DragonsHall } from '../rooms/DragonsHall'
import { EchoChambers } from '../rooms/EchoChambers'
import { EmberGallery } from '../rooms/EmberGallery'
import { FortressEntrance } from '../rooms/FortressEntrance'
import { FumarolePassages } from '../rooms/FumarolePassages'
import { LowerSwitchbacks } from '../rooms/LowerSwitchbacks'
import { MirrorTerraces } from '../rooms/MirrorTerraces'
import { ObsidianOutcrops } from '../rooms/ObsidianOutcrops'
import { OuterWards } from '../rooms/OuterWards'
import { PhoenixCrater } from '../rooms/PhoenixCrater'
import { SanctumOfTheTide } from '../rooms/SanctumOfTheTide'
import { ShorelineMarkers } from '../rooms/ShorelineMarkers'
import { StillnessVestibule } from '../rooms/StillnessVestibule'
import { SubmergedAntechamber } from '../rooms/SubmergedAntechamber'
import { TidalCauseway } from '../rooms/TidalCauseway'
import { ToolCache } from '../rooms/ToolCache'

/** The refrain as Elior speaks it at the gate. */
const REFRAIN = 'Power follows purpose; purpose follows truth.'

/** The words of the carved refrain, as Elior may answer him. */
const REFRAIN_WORDS = heardAs(REFRAIN)

/** The words of its first half, which he waits to hear the rest of. */
const FIRST_HALF_WORDS = heardAs(REFRAIN.split(';')[0])

/** A room class, as the lists below name the rooms of a site. */
type RoomClass = abstract new (...args: never[]) => Room

/**
 * Rooms of the Sunken Ruins other than the Sanctum. A function, so the
 * classes are read when he speaks, not while the modules still load.
 */
function ruinsRooms(): RoomClass[] {
  return [
    TidalCauseway,
    ShorelineMarkers,
    OuterWards,
    CollapsedPier,
    SubmergedAntechamber,
  ]
}

/** Rooms of Mount Ember (a function, as `ruinsRooms` is). */
function emberRooms(): RoomClass[] {
  return [
    LowerSwitchbacks,
    ObsidianOutcrops,
    MirrorTerraces,
    FumarolePassages,
    EmberGallery,
    PhoenixCrater,
  ]
}

/** Rooms of the Caverns of Shadow (a function, as `ruinsRooms` is). */
function cavernRooms(): RoomClass[] {
  return [
    CavernMouth,
    ToolCache,
    CollapsedGalleries,
    EchoChambers,
    StillnessVestibule,
    DragonsHall,
  ]
}

/** Whether the room is an instance of any of the classes. */
function isOneOf(room: Room, classes: RoomClass[]): boolean {
  return classes.some((roomClass) => room instanceof roomClass)
}

/** A steadfast knight who aids the player in their quest against Malakar. */
export class SirCedric extends Character {
  constructor() {
    super({
      name: CEDRIC_NAME,
      description: CEDRIC_DESCRIPTION,
    })
  }

  /** Give an older save his name in title case. */
  override refreshSavedText(): void {
    this.name = CEDRIC_NAME
  }

  /** His current description, so an older save shows the current wording. */
  override descriptionFor(_gameState: GameState): string {
    return CEDRIC_DESCRIPTION
  }

  /**
   * He answers to "sir cedric" and to "cedric", however it is cased. The
   * engine also lets a single word of his name reach him while no one else
   * here shares it (see `Game.findCharacter`).
   */
  override otherNames(): string[] {
    return ['cedric']
  }

  /**
   * Say the one line that fits where the party stands and how far its quest
   * has come: the site (Ruins, Mount Ember, Caverns, the hut, the fortress)
   * and the stage of that site's quest. Before the main quest starts he only
   * sends the player to Mira.
   */
  override talkTo(gameState: GameState): string {
    return this.line(gameState)
  }

  /** The line for the current site and stage. */
  private line(gameState: GameState): string {
    if (!gameState.getStoryFlag(FLAG_ACT3_MAIN_STARTED)) {
      return cedricSays(
        `Go and speak with ${characterName('Mira')}. She knows where we go ` +
          'from here. I will be beside you when we get there.',
      )
    }
    const room = gameState.currentRoom
    const vowMade = gameState.getStoryFlag(FLAG_ACT3_VOW_OF_COURAGE_MADE)
    if (room instanceof FortressEntrance) {
      return gameState.getStoryFlag(FLAG_ACT3_CEDRIC_GATE_ANSWERED)
        ? cedricSays(
            'Ready when you are. I have looked at this door long enough.',
          )
        : CEDRIC_GATE_TALK
    }
    if (room instanceof SanctumOfTheTide) {
      return vowMade ? this.afterVow() : this.sanctum()
    }
    if (isOneOf(room, ruinsRooms())) {
      return vowMade
        ? this.afterVow()
        : cedricSays(
            'Salt and old stone. Give me a wall to hold and I would know ' +
              'what to do. Here I just follow you.',
          )
    }
    if (isOneOf(room, emberRooms())) {
      return this.onTheMountain(gameState)
    }
    if (isOneOf(room, cavernRooms())) {
      return gameState.getStoryFlag(FLAG_ACT3_MINERS_RESCUE_COMPLETED)
        ? cedricSays(
            'They are out. The old man was right. I have a king to fetch.',
          )
        : cedricSays(
            'People under the rock. That I understand. Point me at the ' +
              'heavy end.',
          )
    }
    return this.atTheHut(gameState)
  }

  /**
   * On Mount Ember: before the vents are crossed; after, leaving the crater
   * to Elior without naming a step; with the feather.
   */
  private onTheMountain(gameState: GameState): string {
    if (gameState.getStoryFlag(FLAG_ACT3_PHOENIX_FEATHER_ACQUIRED)) {
      return cedricSays(
        'A bird told us to wait, and we waited. I hope it was worth ' +
          'what it cost the king.',
      )
    }
    if (gameState.getStoryFlag(FLAG_ACT3_BREATH_OF_THE_MOUNTAIN_COMPLETED)) {
      return cedricSays(
        'Through the heat, and he is no stronger for it. The crater is ' +
          'yours. I will keep my hand off my sword.',
      )
    }
    return cedricSays(
      'We stand about reading vents while he fades. Let me go through ' +
        'that heat first and see what it does.',
    )
  }

  /** The Sanctum before the vow. */
  private sanctum(): string {
    return cedricSays(
      'Water I cannot fight. I will keep the door, then. Better than I ' +
        'kept the last one.',
    )
  }

  /** Anywhere in the Ruins once the vow is made. */
  private afterVow(): string {
    return cedricSays(
      'It asked me, too. You heard my answer. So did the water, and it ' +
        'said nothing.',
    )
  }

  /** In Mira's Hut: before the first circle, with the relics, after the elixir. */
  private atTheHut(gameState: GameState): string {
    if (gameState.getStoryFlag(FLAG_ACT3_LIFELIGHT_ELIXIR_CREATED)) {
      return cedricSays(
        'Then it is the fortress. I have been walking toward that door ' +
          'since the night he was taken.',
      )
    }
    const relicsGathered =
      gameState.getStoryFlag(FLAG_ACT3_CRYSTAL_OF_LIGHT_ACQUIRED) &&
      gameState.getStoryFlag(FLAG_ACT3_PHOENIX_FEATHER_ACQUIRED) &&
      gameState.getStoryFlag(FLAG_ACT3_DRAGONS_SCALE_ACQUIRED)
    if (relicsGathered) {
      return cedricSays(
        'Do what she needs, Elior. I have waited this long. I can wait one ' +
          'more hour.',
      )
    }
    return cedricSays(
      'Mira knows the way. I know how to stand in front of you. Between ' +
        'us, that will have to do.',
    )
  }

  /**
   * At the fortress gates Elior may answer him with the refrain, by its name
   * or in full, however it is punctuated; its first half alone makes him
   * wait for the rest. Any other words, or the refrain anywhere else, get a
   * gentle "Later, when there is time for it."; once answered he only says
   * he is ready.
   */
  override sayTo(gameState: GameState, words: string): string {
    const said = heardAs(words)
    const isRefrain = said === 'refrain' || said === REFRAIN_WORDS
    const atGate = gameState.currentRoom instanceof FortressEntrance
    if (atGate && gameState.getStoryFlag(FLAG_ACT3_CEDRIC_GATE_ANSWERED)) {
      return this.line(gameState)
    }
    if (atGate && said === FIRST_HALF_WORDS) return CEDRIC_WAITS_FOR_REST
    if (!isRefrain || !atGate) return CEDRIC_NOT_NOW
    gameState.setStoryFlag(FLAG_ACT3_CEDRIC_GATE_ANSWERED, true)
    return (
      dialogue('Elior', REFRAIN) +
      '\n' +
      cedricDoes(
        'is quiet. Then he nods, once, and loosens his sword in its sheath.',
      ) +
      '\n' +
      cedricSays(
        'Truth, then. The truth is I was on the wall. The truth is he is ' +
          'still alive. Let us go and get him.',
      )
    )
  }
}
