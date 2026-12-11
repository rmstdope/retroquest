import {
  Character,
  type GameState,
  type Item,
  characterName,
  speech,
  attributeSpeech,
} from '@/engine'
import { ReviveSpell } from '../spells/ReviveSpell'
import { TravelCloak } from '../items/TravelCloak'
import { WildBerries } from '../items/WildBerries'
import { Locket } from '../items/Locket'
import { FadedPhotograph } from '../items/FadedPhotograph'
import { Key } from '../items/Key'
import { AncientAmulet } from '../items/AncientAmulet'
import { ShinyRing } from '../items/ShinyRing'
import { MothersLetter } from '../items/MothersLetter'
import { RuneToken } from '../items/RuneToken'
import { RareFlower } from '../items/RareFlower'
import { Fish } from '../items/Fish'
import { Coin } from '../items/Coin'
import { FreshBread } from '../items/FreshBread'
import { Bread } from '../items/Bread'
import { Patches } from './Patches'
import { CarriedPatches } from '../items/CarriedPatches'
import {
  FLAG_GRANDMOTHER_BAKED_BREAD,
  FLAG_JOURNAL_READ,
  FLAG_GRANDMOTHER_MOOR_LINE_SAID,
  MOMENT_LORE_GRANDMOTHER,
  FLAG_GRANDMOTHER_SAW_LOCKET,
  FLAG_LANTERN_LIT,
  FLAG_MAGIC_FULLY_UNLOCKED,
  FLAG_PATCHES_FOUND,
  FLAG_PATCHES_RETURNED,
  FLAG_PATCHES_STAYED_WITH_GRANDMOTHER,
  FLAG_READ_PHOTO_MESSAGE,
  FLAG_SHOWED_GRANDMOTHER_RING,
  FLAG_TALKED_TO_GRANDMOTHER_ABOUT_PHOTO,
} from '../Act1StoryFlags'

/** The byword for Malakar, said anywhere in the words. */
const MALAKAR = /malakar/i

/** A dream, or dreams or dreaming, said anywhere in the words. */
const DREAM = /\bdream/i

/** Elior's father, whom she sees in him. */
const FATHER = /\bfather\b/i

/** The spell from his father's journal, once she has told of it. */
const REVIVE = /\brevive\b/i

/** Elior's grandmother: wise elder who guides the player and grants items. */
export class Grandmother extends Character {
  dialogueState: Record<string, boolean> = {
    initial_talk: true,
    given_locket: false,
    given_berries: false,
  }

  constructor() {
    super({
      name: 'grandmother',
      description:
        `Your ${characterName('grandmother')}, flour on her apron and her ` +
        'sleeves pushed up. She has raised you since your parents went ' +
        'away, and she keeps her hands busy when she would rather not ' +
        'answer.',
    })
  }

  /**
   * Dialogue varying by story flags: the greeting, then (once, after the
   * journal is read) her reaction to the dream, then the journal tale
   * (which grants the Revive spell), her lines on Elior's journey, on
   * Patches and the shed hint while he carries its key. The journal tale is
   * told once; when she has nothing else to say she gives the line for the
   * newest stage of the story (`stageLine`).
   */
  override talkTo(gameState: GameState): string {
    return attributeSpeech(this.name, this.talkAnswer(gameState))
  }

  /** What Grandmother answers when spoken to, before the speaker is labelled. */
  private talkAnswer(gameState: GameState): string {
    let dialogue = ''
    const journalRead = gameState.getStoryFlag(FLAG_JOURNAL_READ)
    const dreamToTell = journalRead && !gameState.hasSpell('revive')
    if (dreamToTell) dialogue = Grandmother.HUMMING_BY_THE_DOORWAY
    if (this.dialogueState.initial_talk) {
      dialogue += dialogue ? '\n' : ''
      dialogue +=
        speech('There you are. Sit down a minute before you go rushing off.') +
        '\nShe does not sit down herself.\n' +
        speech(
          "The village is on edge, you'll have noticed. Folk keep their " +
            'voices down in the square these days, and nobody will say why.',
        ) +
        '\n' +
        speech(
          `If you're going out, look in on ${characterName('Mira')} at her ` +
            'hut; she was asking after you. You know she has a way with ' +
            'herbs, and with... other things. ' +
            `${characterName('Hemlock')} will have heard whatever there is ` +
            'to hear at the [room_name]General Store[/room_name]; he always ' +
            'does. And show your face at the forge, or ' +
            `${characterName('Borin')} will think you've forgotten him.`,
        ) +
        '\n' +
        speech(
          `You've a good heart, ${characterName('Elior')}. ` +
            "Don't let anyone talk you out of it.",
        )
      this.dialogueState.initial_talk = false // Change state after initial talk
    }

    if (dreamToTell) {
      dialogue +=
        (dialogue ? '\n' : '') +
        this.dreamReaction() +
        '\n' +
        this.journalTale() +
        '\n\n' +
        this.teachRevive(gameState)
    }

    const journeyLine = this.journeyLine(gameState)
    if (journeyLine) dialogue += (dialogue ? '\n' : '') + journeyLine

    const patchesLine = this.patchesLine(gameState)
    if (patchesLine) dialogue += (dialogue ? '\n' : '') + patchesLine

    if (gameState.inventory.some((item) => item instanceof Key)) {
      dialogue += (dialogue ? '\n' : '') + this.shedKeyHint()
    }

    if (!dialogue && journalRead) dialogue = this.stageLine(gameState)

    if (!dialogue) dialogue = this.backAgain(gameState)

    return dialogue + this.moorLine(gameState, dreamToTell)
  }

  /**
   * Her line about her daughter and the two moons, said once on the first
   * talk after she has seen the locket (after the usual talk, and not while
   * the journal dream is still to be told).
   */
  private moorLine(gameState: GameState, dreamToTell: boolean): string {
    if (
      !gameState.getStoryFlag(FLAG_GRANDMOTHER_SAW_LOCKET) ||
      gameState.getStoryFlag(FLAG_GRANDMOTHER_MOOR_LINE_SAID) ||
      dreamToTell
    ) {
      return ''
    }
    gameState.setStoryFlag(FLAG_GRANDMOTHER_MOOR_LINE_SAID, true)
    gameState.recordMoment(MOMENT_LORE_GRANDMOTHER)
    return (
      '\n' +
      speech(
        'Your mother used to walk up to the moor on still nights to see ' +
          'the two moons. She came home with wet hems and not a word of ' +
          'sorry.',
      ) +
      '\nShe pushes the bread board toward you.'
    )
  }

  /**
   * The one short line she gives between the Revive tale and Mira's teaching
   * when she has nothing else to say. The newest thing that has happened
   * wins: the letter Elior carries, Patches taken home to Hemlock, the river
   * she sent him to, else a nod to the tale. Derived from state alone, so it
   * is the same on every talk and after a reload.
   */
  private stageLine(gameState: GameState): string {
    if (gameState.inventory.some((item) => item instanceof MothersLetter)) {
      return (
        'She sees the letter at your pocket, and she knows the hand from ' +
        'across the room.\n' +
        speech('Keep that dry.') +
        '\nShe does not ask what it says. She turns back to the bread.'
      )
    }
    if (gameState.getStoryFlag(FLAG_PATCHES_RETURNED)) {
      return speech(
        `${characterName('Hemlock')} was by for flour, whistling. He says ` +
          `you found his ${characterName('Patches')}. I've not heard him ` +
          'whistle in a year.',
      )
    }
    if (gameState.getStoryFlag(FLAG_TALKED_TO_GRANDMOTHER_ABOUT_PHOTO)) {
      return (
        speech(
          "Have you been down to the river yet? He'll be at the bend; he " +
            'always is.',
        ) + '\nShe turns the loaf, though it does not need turning.'
      )
    }
    return (
      'She glances at the [item_name]journal[/item_name], then back at the ' +
      'dough.\n' +
      speech(
        "He'd stand over my herbs and say that word, and I'd laugh at him. " +
          "Go on with you. The bread won't bake any faster for you watching it.",
      )
    )
  }

  /**
   * Her greeting when she has nothing else to say: the loaf on the board
   * while it still lies in the cottage, and only a word on it once Elior
   * has taken it. Before the dream is told, it ends with a nudge to the next
   * step (`openingNudge`).
   */
  private backAgain(gameState: GameState): string {
    const loafOnBoard = gameState.currentRoom.items.some(
      (item) => item instanceof Bread,
    )
    const bread = loafOnBoard
      ? "Back again? There's bread on the board, if you're hungry."
      : "Back again? You've had the loaf, I see. I'll bake another."
    const nudge = this.openingNudge(gameState)
    return speech(nudge ? `${bread} ${nudge}` : bread)
  }

  /**
   * Her nudge to the next step of the opening while the dream is still
   * untold: light the lantern, then read the journal. Null once the journal
   * is read.
   */
  private openingNudge(gameState: GameState): string | null {
    if (gameState.getStoryFlag(FLAG_JOURNAL_READ)) return null
    if (!gameState.getStoryFlag(FLAG_LANTERN_LIT)) {
      return (
        'And light that lantern before you go feeling about in your ' +
        "corner; you'll have the shelf down."
      )
    }
    return (
      'You were scribbling in that journal before your eyes were open. ' +
      'Read me what it says, if you can make it out.'
    )
  }

  /**
   * What she is doing when Elior goes to her with the dream to tell: humming
   * the cradle tune, which she stops. Shown first in that one talk, before
   * any greeting.
   */
  private static readonly HUMMING_BY_THE_DOORWAY =
    'When you go to her, she is humming by your doorway: a slow tune that ' +
    'climbs three notes and settles home again. You know it. You have ' +
    'known it all your life, and you could not say from where. She ' +
    'stops when she sees your face.'

  /** Her reaction once Elior has told her of the dream (see `talkTo`). */
  private dreamReaction(): string {
    return (
      'You tell her about the dream: the shadows, the figure, the voice ' +
      'calling your name, and how you were sure you had heard it before. ' +
      'She reaches for your hand and holds it tighter than she means to. ' +
      speech(
        'That voice... did it say anything more? Anything but your name?',
      ) +
      '\nYou tell her the three words you caught at the very end, the ones ' +
      'you wrote down before they could go: let them rest. She goes ' +
      'quiet. She turns to the hearth, where the next loaf is rising, and ' +
      'does not turn back for a while. ' +
      speech('Some voices are older than memory.')
    )
  }

  /** What she tells of Elior's father's journal and the revive spell. */
  private journalTale(): string {
    return (
      'She wipes her hands and looks at the [item_name]journal[/item_name] ' +
      'lying open where you left it. ' +
      speech(
        'Your father wrote in one like that every night, at this table. ' +
          'Half of it I never understood.',
      ) +
      '\n' +
      speech(
        'He thought the land was getting sick long before anyone else did. ' +
          'And there was one thing he kept coming back to: a way to call a ' +
          "thing back when it's nearly gone. [spell_name]Revive[/spell_name], " +
          "he called it. He'd try it on my herbs when they wilted.",
      ) +
      '\nShe almost smiles. ' +
      speech('Sometimes I think it worked.')
    )
  }

  /** Teach Elior the revive spell his father wrote of. */
  private teachRevive(gameState: GameState): string {
    gameState.knownSpells.push(new ReviveSpell())
    return (
      'As she speaks, the words your father wrote come back to you, and ' +
      'this time they stay.\n' +
      'You have learned [spell_name]Revive[/spell_name].'
    )
  }

  /**
   * What she says of Elior's journey, newest first: a farewell once he
   * carries the amulet; after Mira's teaching, her daughter's gift seen in
   * him and a fresh loaf for the road, then only a word on his preparations.
   * Null before Mira has taught him.
   */
  private journeyLine(gameState: GameState): string | null {
    if (gameState.inventory.some((item) => item instanceof AncientAmulet)) {
      return (
        'Her eyes fall on the [item_name]amulet[/item_name] you carry, and ' +
        'she goes very still. ' +
        speech("So it's true, then.") +
        ' She brushes flour from the board, though there is none to brush. ' +
        speech('Come back to me, child.')
      )
    }
    if (!gameState.getStoryFlag(FLAG_MAGIC_FULLY_UNLOCKED)) return null
    if (gameState.getStoryFlag(FLAG_GRANDMOTHER_BAKED_BREAD)) {
      return speech(
        "Packed yet? Don't tell me you'll manage. You'll manage cold and " +
          'hungry. I want you warm and fed, do you hear?',
      )
    }
    gameState.setStoryFlag(FLAG_GRANDMOTHER_BAKED_BREAD, true)
    const bread = new FreshBread()
    gameState.addItemToInventory(bread)
    return (
      'She looks at you for a long moment, as if seeing someone else ' +
      'standing in your place. ' +
      speech(
        "There's a light about you since you came back from the healer's " +
          "hut. You have her gift... your mother's gift. " +
          'I would know it anywhere.',
      ) +
      '\nShe turns to the hearth before you can ask her what she means. ' +
      speech(
        "So you're to go on the road. Then you'll not go hungry on it. " +
          'I baked this morning; take this for the way.',
      ) +
      '\n' +
      `You receive a [item_name]${bread.name}[/item_name].`
    )
  }

  /** Whether Elior is carrying Patches, found but not yet given a home. */
  private carryingPatches(gameState: GameState): boolean {
    return (
      gameState.getStoryFlag(FLAG_PATCHES_FOUND) &&
      !gameState.getStoryFlag(FLAG_PATCHES_RETURNED) &&
      !gameState.getStoryFlag(FLAG_PATCHES_STAYED_WITH_GRANDMOTHER)
    )
  }

  /**
   * What she says of Patches: while Elior carries her, the offer to keep
   * her; once she has stayed, how she has settled in. Null otherwise.
   */
  private patchesLine(gameState: GameState): string | null {
    if (gameState.getStoryFlag(FLAG_PATCHES_STAYED_WITH_GRANDMOTHER)) {
      return (
        `${characterName('Patches')} is asleep in the warm spot by the hearth. ` +
        `Your ${characterName('grandmother')} follows your gaze and smiles. ` +
        speech(
          'She has the run of the cottage already. ' +
            "I'll not be lonely with that one about.",
        )
      )
    }
    if (!this.carryingPatches(gameState)) return null
    return (
      `${characterName('Patches')} peers out of your arms, and your ` +
      `${characterName('grandmother')} reaches out to scratch her ears. ` +
      speech(
        `${characterName('Hemlock')}'s ${characterName('Patches')}! ` +
          "Poor thing, she's all dust and bones.",
      ) +
      '\nShe keeps scratching a while longer than she needs to.\n' +
      speech(
        "It's very quiet here, with you out all day. " +
          "If you'd have her stay with me, say so, and I'll square it with " +
          `${characterName('Hemlock')} myself. Or carry her home to him. ` +
          "He'll be worried sick.",
      )
    )
  }

  /**
   * Patches in the bag, offered to her by Use with…, stays with her exactly
   * as saying "stay" does; every other offer is answered as before.
   */
  override acceptOffer(gameState: GameState, item: Item): string | null {
    if (item instanceof CarriedPatches && this.carryingPatches(gameState)) {
      return this.keepPatches(gameState)
    }
    return super.acceptOffer(gameState, item)
  }

  /** Let Patches stay by the hearth: grandmother sends word to Hemlock. */
  private keepPatches(gameState: GameState): string {
    gameState.setStoryFlag(FLAG_PATCHES_STAYED_WITH_GRANDMOTHER, true)
    CarriedPatches.release(gameState)
    gameState.currentRoom.addCharacter(new Patches())
    return (
      `${characterName('Patches')} sniffs the rug, circles twice and curls ` +
      `up at your ${characterName('grandmother')}'s feet. She laughs softly. ` +
      speech(
        "Well, that's settled, then. I'll send word to " +
          `${characterName('Hemlock')} this very afternoon. He's a kind ` +
          "old soul; he'll be glad she's safe, and his store will be open " +
          'again by the time you get there.',
      )
    )
  }

  /**
   * Saying "stay" (or "yes" or "keep") while Elior carries Patches lets her
   * stay by the hearth: grandmother sends word to Hemlock, who reopens the
   * store. The byword "Malakar" gets a knock on the bread board, the same
   * every time; his father's name, she sees in Elior's frown,
   * and, once she has told of it, his spell to her herbs; a word of a dream
   * turns her back to the bread. Other words only get a fond look.
   */
  override sayTo(gameState: GameState, words: string): string {
    if (MALAKAR.test(words)) {
      return (
        `Your ${characterName(this.name)} knocks twice on the bread board. ` +
        speech(
          "We don't say that one in this house, dear. " +
            "Tell me what you'd like on your bread instead.",
        )
      )
    }
    const yes = /\b(stay|yes|keep)\b/i.test(words)
    if (yes && this.carryingPatches(gameState)) {
      return this.keepPatches(gameState)
    }
    if (FATHER.test(words)) {
      return (
        `Your ${characterName(this.name)}'s hands go still in the dough, ` +
        'then start again. ' +
        speech("You have his way of frowning when you're thinking, dear.") +
        ' She pushes the bread board toward you. ' +
        speech('Eat something.')
      )
    }
    if (REVIVE.test(words) && gameState.hasSpell('revive')) {
      return (
        `Your ${characterName(this.name)} smiles without looking up from ` +
        'the dough. ' +
        speech(
          "Your father's word. If it brings back my herbs, dear, " +
            'you may say it as often as you like.',
        )
      )
    }
    if (DREAM.test(words)) {
      return (
        `Your ${characterName(this.name)} brushes the flour from her hands. ` +
        speech("Dreams pass, dear. Bread doesn't. Sit and eat something.")
      )
    }
    return (
      `Your ${characterName(this.name)} tilts her head. ` +
      speech('Talk to me while I work, dear. I do like to hear you talk.')
    )
  }

  /** What she says on seeing the shed key she once hid in the chicken coop. */
  private shedKeyHint(): string {
    return (
      speech(
        'So the chickens gave up my little secret. I tucked that key up in the ' +
          'coop rafters years ago. It opens the old shed by the mill.',
      ) +
      '\n' +
      speech(
        "It was a workshop once... your father's. I never could bring myself " +
          "to go in. It's dark as a cellar in there, dear; take the " +
          '[item_name]lantern[/item_name] with you.',
      )
    )
  }

  /** Handle items given to the grandmother and produce appropriate events. */
  override giveItem(gameState: GameState, item: Item): string {
    return attributeSpeech(this.name, this.giveAnswer(gameState, item))
  }

  /** What Grandmother answers to a gift, before the speaker is labelled. */
  private giveAnswer(gameState: GameState, item: Item): string {
    if (item instanceof Locket) {
      gameState.setStoryFlag(FLAG_GRANDMOTHER_SAW_LOCKET, true)
      gameState.removeItemFromInventory(item.name)
      const travelCloak = new TravelCloak()
      gameState.addItemToInventory(travelCloak)
      return (
        `${characterName('Grandmother')}'s eyes widen as ` +
        'she sees the [item_name]' +
        item.name +
        '[/item_name]. ' +
        speech(
          "This... this was your mother's. It came to her from me, and to " +
            'me from my mother, all the way back to the founders, so the old ' +
            'ones said. I thought she took it with her when she left.',
        ) +
        '\nShe closes her hand around it for a moment. Then she goes to the ' +
        'chest at the foot of her bed and takes out something folded in ' +
        'paper. ' +
        speech(
          "She left this with me the week before she went. 'When he's " +
            "grown,' she said. I've never known when that was.",
        ) +
        '\nShe looks at you. ' +
        speech("I suppose it's now.") +
        '\n' +
        `You receive a [item_name]${travelCloak.name}[/item_name].`
      )
    } else if (
      item instanceof WildBerries &&
      !this.dialogueState.given_berries
    ) {
      this.dialogueState.given_berries = true
      // Remove WildBerries from inventory
      gameState.removeItemFromInventory(item.name)
      return (
        speech(
          `Look at you: [item_name]${item.name}[/item_name], and your ` +
            'fingers purple to the knuckle, same as when you were six.',
        ) +
        ' She tips them into a bowl. ' +
        speech("I'll make a pie. You'll be here to eat it, I hope.")
      )
    } else if (
      item instanceof WildBerries &&
      this.dialogueState.given_berries
    ) {
      // Remove WildBerries from inventory
      gameState.removeItemFromInventory(item.name)
      return speech("More? That's two pies, then. Or one very large one.")
    } else if (item instanceof FadedPhotograph) {
      if (!gameState.getStoryFlag(FLAG_READ_PHOTO_MESSAGE)) {
        return (
          `Your ${characterName('grandmother')} takes the photograph and ` +
          'holds it close to the window. ' +
          speech(
            "The two of them. Your mother wouldn't stand still for it; " +
              "that's why she's half a blur.",
          ) +
          '\nShe hands it back, and turns to the bread.'
        )
      }
      gameState.setStoryFlag(FLAG_TALKED_TO_GRANDMOTHER_ABOUT_PHOTO, true)
      return (
        `Your ${characterName('grandmother')} turns the photograph over, ` +
        'and her thumb rests on the writing. ' +
        speech(
          "That's her hand. She always wrote as if the ink were running out.",
        ) +
        '\nFor a while she says nothing. ' +
        speech(
          `Your parents didn't just leave, ${characterName('Elior')}. ` +
            'They went toward something. I begged them not to.',
        ) +
        '\nShe hands the photograph back. ' +
        speech(
          'Your mother loved the river. If anyone remembers what she did ' +
            `there, it's the old ${characterName('fisherman')} down at the ` +
            "[room_name]Riverbank[/room_name]. Promise me you'll be careful.",
        )
      )
    }

    if (item instanceof ShinyRing) return this.ringAnswer(gameState)
    if (item instanceof MothersLetter) return this.letterAnswer()
    if (item instanceof TravelCloak) return this.cloakAnswer()
    if (item instanceof AncientAmulet) return this.amuletAnswer()
    if (item instanceof RuneToken) return this.tokenAnswer()
    if (item instanceof RareFlower) return this.flowerAnswer()
    if (item instanceof Fish) return this.fishAnswer()
    if (item instanceof Coin) return this.coinAnswer()

    return (
      `${characterName('Grandmother')} turns it over in her hands and gives ` +
      'it back. ' +
      speech('Keep it, love. My shelves are full enough.')
    )
  }

  /**
   * Her daughter's wedding ring: she names whose it is and gives it back. The
   * first time she is given it, she is also told where it was found and
   * remarks on it; the ring in the well stays a mystery, so nobody answers.
   */
  private ringAnswer(gameState: GameState): string {
    const firstTime = !gameState.getStoryFlag(FLAG_SHOWED_GRANDMOTHER_RING)
    gameState.setStoryFlag(FLAG_SHOWED_GRANDMOTHER_RING, true)
    const wellBeat = firstTime
      ? ' You tell her where you found it. She looks up at you, and back ' +
        'at the ring. ' +
        speech('She never took it off. Not once.')
      : ''
    return (
      `Your ${characterName('grandmother')} takes the ring, and her hands ` +
      'go still on it. ' +
      speech(
        "Your mother's. Your father walked to Greendale and back in a day " +
          'to fetch that.',
      ) +
      wellBeat +
      ' She turns it once, so the letters inside catch the light, and ' +
      'gives it back. ' +
      speech("Keep it, love. That one doesn't go on a shelf.")
    )
  }

  /** The mother's letter: she reads it, says a little and hands it back. */
  private letterAnswer(): string {
    return (
      'She reads it standing, and then again. Her mouth goes thin at one ' +
      'line, and she does not say which. ' +
      speech(
        "That's her, all over. Telling you what to do from wherever she is.",
      ) +
      '\nShe folds it along its creases and hands it back. ' +
      speech('Keep it dry. And do as she says.') +
      ' She turns back to the hearth, where the next loaf is rising.'
    )
  }

  /** The travel cloak she kept for him: she pushes it back into his arms. */
  private cloakAnswer(): string {
    return (
      `Your ${characterName('grandmother')} pushes it back into your arms. ` +
      speech(
        'I kept that in paper all these years so you could hand it back to ' +
          'me? She left it for you. Wear it.',
      )
    )
  }

  /** The amulet Mira gave him: she will not hold it, and bids him hide it. */
  private amuletAnswer(): string {
    return (
      `Your ${characterName('grandmother')} will not take it. She folds ` +
      'your fingers back over the [item_name]amulet[/item_name] and holds ' +
      'them shut a moment. ' +
      speech(
        'That was never mine to hold, love. Put it away, where nobody sees ' +
          'it.',
      ) +
      ' She turns back to the hearth, and her hands are not quite steady.'
    )
  }

  /** The cold rune token from the well: she wants it out of her kitchen. */
  private tokenAnswer(): string {
    return (
      `Your ${characterName('grandmother')} takes it, and lets go of it ` +
      'almost at once. ' +
      speech('Cold as a grave, that. Where did you find such a thing?') +
      ' She does not wait for an answer, and pushes it back to you with ' +
      'the end of her spoon. ' +
      speech("Whatever it is, love, I'll not have it in my kitchen.")
    )
  }

  /** The rare flower that opened for him: it puts her in mind of her daughter. */
  private flowerAnswer(): string {
    return (
      `Your ${characterName('grandmother')} looks at the flower a long ` +
      'time, and does not touch it. ' +
      speech(
        "It's open for you. Your mother used to come home with her hands " +
          'full of things like that.',
      ) +
      ' She turns back to the hearth. ' +
      speech('Take it where it is wanted, love.')
    )
  }

  /** A fish: not on her clean board. */
  private fishAnswer(): string {
    return (
      `Your ${characterName('grandmother')} wrinkles her nose. ` +
      speech(
        'Not on my clean board, love. Fish is for folk who sit by the ' +
          'river all day waiting for one.',
      )
    )
  }

  /** A coin: nobody pays at her table. */
  private coinAnswer(): string {
    return (
      `Your ${characterName('grandmother')} closes your hand over it. ` +
      speech('Keep your coin, love. Nobody pays at this table.')
    )
  }
}
