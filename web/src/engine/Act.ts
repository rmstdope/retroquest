import type { SerializableClass } from './ClassRegistry'
import type { GameState } from './GameState'
import { stackPatches, type ImagePatch, type StackedPatch } from './ImagePatch'
import type { Quest } from './Quest'
import type { Room } from './Room'

export interface ActOptions {
  name: string
  /** Room key → room. The first room is where the act starts. */
  rooms: Record<string, Room>
  quests: Quest[]
  /** File under the audio music directory, or '' for silence. */
  musicFile: string
  /** Credits shown for the music. */
  musicInfo: string
  /**
   * The act's content classes by name, so saves can name them as
   * `<act name>.<class name>` (`{ Bread, Mira, EliorsCottage, ... }`). Content
   * classes only: the engine registers its own. Defaults to none.
   */
  classes?: Record<string, SerializableClass>
  /**
   * The commands that play the act from a new game to its end, used by the
   * `cheat act N` command and by the act's integration test. Defaults to none.
   */
  goldenPath?: string[]
  /**
   * The words the act's people listen for, each as written on a Say… pill
   * ("Stay", "Patches"). Say… offers one once a line of the story puts it in
   * front of Elior. Defaults to none.
   */
  words?: string[]
}

/** An act: its rooms, quests, music and act-level hooks. */
export class Act {
  name: string
  rooms: Record<string, Room>
  quests: Quest[]
  musicFile: string
  musicInfo: string
  classes: Record<string, SerializableClass>
  /** The commands that play the act through; empty until the act has a path. */
  goldenPath: string[]
  /** The words the act's people listen for, as written on a Say… pill. */
  words: string[]

  constructor({
    name,
    rooms,
    quests,
    musicFile,
    musicInfo,
    classes,
    goldenPath,
    words,
  }: ActOptions) {
    this.name = name
    this.rooms = rooms
    this.quests = quests
    this.musicFile = musicFile
    this.musicInfo = musicInfo
    this.classes = classes ?? {}
    this.goldenPath = goldenPath ?? []
    this.words = words ?? []
  }

  getActIntro(): string {
    return ''
  }

  /**
   * The patches the act declares for the picture of room `roomKey` (or of its
   * other picture, `variant`): the small changes the story makes to it, each
   * with its place in the stack and the rule that says when it applies. None
   * for an act or a room without any. An act overrides this; everything else
   * reads `roomPatches`.
   */
  declaredPatches(_roomKey: string, _variant = ''): readonly ImagePatch[] {
    return []
  }

  /** The declared patches of a picture as a stack: each with its layer, twins included. */
  roomPatches(roomKey: string, variant = ''): readonly StackedPatch[] {
    return stackPatches(this.declaredPatches(roomKey, variant))
  }

  /**
   * The words of the picture of room `roomKey` (or of its other picture,
   * `variant`) on the image list, where they differ from the room's own
   * description: a picture whose scenery the room's words leave to the
   * painter, or that shows a state the description does not. Undefined for
   * a picture described by the room's description.
   */
  pictureText(_roomKey: string, _variant = ''): string | undefined {
    return undefined
  }

  /**
   * A line that opens the act-complete page before the words every act
   * shares, to leave the player on a hook. Empty for an act without one. The
   * state is the finished act's, so the hook can follow the player's choices.
   */
  getCompletionHook(_gameState: GameState): string {
    return ''
  }

  /**
   * The failure for a spell the player does not know, or null for the
   * engine's plain "You don't know any spell called ...". Override when the
   * story has taken spells away. The name is as typed (lower case), then
   * again without its article when the first answer is null.
   */
  unknownSpell(_gameState: GameState, _spellName: string): string | null {
    return null
  }

  /** Act-specific set-up of a fresh state (starting items, spells…). */
  setupGameState(_gameState: GameState): void {}

  /**
   * The names of this act's story flags whose values travel into every later
   * act's fresh state (acts share no classes, so a later act reads the same
   * string). Virtues always travel; everything else is dropped. Empty by
   * default.
   */
  carriedFlags(): string[] {
    return []
  }

  /**
   * Record, for a save made before moments were recorded, each optional
   * moment whose story flag is set (`[flag, moment]` pairs). Safe to run on
   * every load.
   */
  protected recordMomentsFromFlags(
    gameState: GameState,
    pairs: readonly (readonly [string, string])[],
  ): void {
    for (const [flag, moment] of pairs) {
      if (gameState.getStoryFlag(flag)) gameState.recordMoment(moment)
    }
  }

  /**
   * Bring a state loaded from a save up to date, e.g. drop data that older
   * saves still hold or add what they lack. Runs on every load, so it must be
   * idempotent. Saved wording is not refreshed here: each content class does
   * that in its own `refreshSavedText`, which the engine calls afterwards.
   */
  afterLoad(_gameState: GameState): void {}

  /**
   * Called after the player has walked from one room to another, before the
   * new room's `onEnter` runs. Override to let characters follow the player.
   */
  onRoomChanged(_gameState: GameState, _from: Room, _to: Room): void {}

  isCompleted(_gameState: GameState): boolean {
    return false
  }
}
