import {
  Character,
  type GameState,
  type Item,
  type NameOptions,
  characterName,
  remembered,
  speech,
  attributeSpeech,
} from '@/engine'
import { ShinyRing } from '../items/ShinyRing'
import { WanderingBoots } from '../items/WanderingBoots'
import { Horseshoe } from '../items/Horseshoe'
import { FreshBread } from '../items/FreshBread'
import { Bread } from '../items/Bread'
import { Apple } from '../items/Apple'
import { Egg } from '../items/Egg'
import { Fish } from '../items/Fish'
import { Coin } from '../items/Coin'
import { AncientAmulet } from '../items/AncientAmulet'
import { RuneToken } from '../items/RuneToken'
import { WildBerries } from '../items/WildBerries'
import { WitheredCarrot } from '../items/WitheredCarrot'
import {
  FLAG_KEPT_MOTHERS_RING,
  FLAG_MERCHANT_NEWS_HEARD,
  MOMENT_MERCHANT_BREAD,
  VIRTUE_SELFLESS,
} from '../Act1StoryFlags'

/** What the merchant tells, once, before his usual line (the ill king). */
const KING_NEWS =
  "You'll want news, if you're bound for Greendale. " +
  "It's a sombre city this season: they say King Alden has fallen ill, " +
  'and no physician can name the sickness. ' +
  'And the roads have gone bad besides. ' +
  'I passed a cart on its side by the hill road, and nobody with it. ' +
  "And it's not only your fields that are failing. " +
  "I've seen crops gone grey in every valley from here to the capital, " +
  'ever since the king took to his bed. ' +
  'Keep to the daylight, friend.'

/** Whether the item is food the merchant won't take from a traveller (not the fresh bread). */
function isRoadFood(item: Item): boolean {
  return (
    item instanceof Bread ||
    item instanceof Apple ||
    item instanceof Egg ||
    item instanceof Fish ||
    item instanceof WildBerries ||
    item instanceof WitheredCarrot
  )
}

/** What he adds to every talk until he has been given the fresh bread. */
const HUNGER_LINE =
  "Forgive me if I'm short, friend. I've not eaten since the hill road, " +
  "and there's no inn this side of Greendale."

/** Each non-empty line as a quote of its own, one per line, so a hurry passes one at a time. */
function quotes(...lines: string[]): string {
  return lines
    .filter((line) => line)
    .map((line) => speech(line))
    .join('\n')
}

/**
 * Traveling merchant NPC who trades one pair of wandering boots: for the
 * shiny ring (the golden path) or, so Elior can keep his mother's ring, for
 * the blacksmith's old horseshoe.
 */
export class Merchant extends Character {
  /** Track if boots have been given. */
  bootsGiven = false
  /** Whether Elior has given him the fresh bread, which ends his hunger. */
  fed = false

  constructor() {
    super({
      name: 'merchant',
      description:
        `A travelling ${characterName('merchant')} with a half-empty cart and a ` +
        'thin grey mare who stands on three good shoes. He has the look of a ' +
        'man two days from his last meal.',
    })
  }

  /** Named by what it is, so it reads "the merchant" (see `nameInSentence`). */
  override nameInSentence(options?: NameOptions): string {
    return super.nameInSentence({ ...options, common: true })
  }

  /**
   * Dialogue when the player speaks to the merchant. The first talk puts the
   * news of the ill king ahead of his usual line; each line is a quote of its
   * own (`quotes`).
   */
  override talkTo(gameState: GameState): string {
    let news = ''
    if (!gameState.getStoryFlag(FLAG_MERCHANT_NEWS_HEARD)) {
      news = KING_NEWS
      gameState.setStoryFlag(FLAG_MERCHANT_NEWS_HEARD, true)
    }
    // Use bootsGiven flag instead of checking inventory
    if (!this.bootsGiven) {
      return (
        `The ${characterName(this.name)} offers a friendly nod. ` +
        quotes(
          news,
          "Boots, friend? I've one good pair of " +
            '[item_name]wandering boots[/item_name] left, walked in and ' +
            "soft, and the soles will outlast you. I'll not take coin for " +
            'them; coin I can earn anywhere. Something small and fine ' +
            'would buy them. A ring, say.',
          'Failing that, my old mare threw a shoe on the hill road; ' +
            'a good iron [item_name]horseshoe[/item_name] would do me nearly as well.',
          this.hunger(),
        )
      )
    }
    return (
      `The ${characterName(this.name)} grins. ` +
      quotes(
        news,
        'How are the [item_name]boots[/item_name]? Give them a week and ' +
          "they'll know your feet better than you do.",
        this.hunger(),
      )
    )
  }

  /** What he adds while still hungry: the hunger line until he has been fed, else nothing. */
  private hunger(): string {
    return this.fed ? '' : HUNGER_LINE
  }

  /**
   * Take the fresh bread for nothing, which is the selfless act: the loaf
   * leaves the pack, his reaction follows and the virtue is recorded once.
   */
  private takeFreshBread(gameState: GameState, item: Item): string {
    gameState.removeItemFromInventory(item.name)
    this.fed = true
    gameState.addVirtue(VIRTUE_SELFLESS)
    gameState.recordMoment(MOMENT_MERCHANT_BREAD)
    return (
      `The ${characterName(this.name)} unwraps the cloth and simply holds the ` +
      'loaf for a moment. ' +
      speech(
        'Still warm. ... What do I owe you? No? Nothing at all? ' +
          "Then you've a better heart than most I meet on this road, friend. " +
          "I'll not forget it.",
      ) +
      '\n' +
      remembered('Selflessness')
    )
  }

  /**
   * Trade the boots for the ring or the horseshoe, once; taking the
   * horseshoe sets FLAG_KEPT_MOTHERS_RING. A coin, the amulet and the rune
   * token are handed back with a line of their own; anything else is declined.
   */
  override giveItem(gameState: GameState, item: Item): string {
    return attributeSpeech(this.name, this.giveAnswer(gameState, item))
  }

  /** What the merchant answers to a gift, before the speaker is labelled. */
  private giveAnswer(gameState: GameState, item: Item): string {
    const tradeGoods = item instanceof ShinyRing || item instanceof Horseshoe
    if (tradeGoods && this.bootsGiven) {
      return (
        `The ${characterName(this.name)} waves it away. ` +
        speech(
          "You've had your boots, friend. Keep that; " +
            'a fair trade is a fair trade.',
        )
      )
    }
    if (item instanceof FreshBread && !this.fed) {
      return this.takeFreshBread(gameState, item)
    }
    if (isRoadFood(item)) return this.refuseFood()
    if (item instanceof Horseshoe) return this.tradeHorseshoe(gameState, item)
    if (item instanceof ShinyRing) {
      gameState.removeItemFromInventory(item.name)
      const boots = new WanderingBoots()
      gameState.addItemToInventory(boots)
      this.bootsGiven = true // Set flag when boots are given
      return (
        `The ${characterName(this.name)} holds the ` +
        `[item_name]${item.name}[/item_name] up to the light, and his ` +
        'eyebrows go up. ' +
        speech('Now this is fine work. Older than it looks, too.') +
        ' He looks at you, then away. ' +
        speech(
          "Well. A bargain's a bargain. The " +
            `[item_name]${boots.name}[/item_name] are yours.`,
        ) +
        '\n\n' +
        `You receive a pair of [item_name]${boots.name}[/item_name].`
      )
    }
    if (item instanceof Coin) {
      return (
        `The ${characterName(this.name)} laughs and drops it back into your ` +
        'palm. ' +
        speech('Keep your coin, friend. Coin I can earn anywhere.')
      )
    }
    if (item instanceof AncientAmulet) {
      return (
        `The ${characterName(this.name)}'s hand stops halfway to it, and ` +
        'goes back to the strap of his pack. ' +
        speech(
          "Some things you don't put a price on, friend, and you don't show " +
            'them on the road either.',
        ) +
        ' He looks up the road toward Greendale. ' +
        speech('Keep that under your cloak till you get where you are going.')
      )
    }
    if (item instanceof RuneToken) {
      return (
        `The ${characterName(this.name)} looks at the token, and does not ` +
        'reach for it. ' +
        speech(
          "No, friend. I've carried all sorts on the road, and never " +
            'anything that cold.',
        ) +
        ' He shifts his pack, as if it had grown heavier. ' +
        speech('Keep that out of sight.')
      )
    }
    return (
      `The ${characterName(this.name)} weighs it in his palm and hands it back. ` +
      speech("I'd not get a copper for that in Greendale, friend.")
    )
  }

  /** Kindly refuse food Elior needs for the road; it stays in his pack. */
  private refuseFood(): string {
    return speech(
      "That's kind, friend, but you'll want every bite of that where " +
        "you're going. Keep it.",
    )
  }

  /** Boots for the horseshoe: Elior keeps his mother's ring. */
  private tradeHorseshoe(gameState: GameState, item: Item): string {
    gameState.removeItemFromInventory(item.name)
    const boots = new WanderingBoots()
    gameState.addItemToInventory(boots)
    this.bootsGiven = true
    gameState.setStoryFlag(FLAG_KEPT_MOTHERS_RING, true)
    return (
      `The ${characterName(this.name)} raps the [item_name]${item.name}[/item_name] ` +
      'with a knuckle and grins. ' +
      speech(
        'Good honest iron! A little bent, but the smith in Greendale will ' +
          'straighten it, and my mare will thank you. ' +
          `Here, the [item_name]${boots.name}[/item_name] are yours.`,
      ) +
      '\n\n' +
      `You receive a pair of [item_name]${boots.name}[/item_name].`
    )
  }

  /** The two answers to a word with no particular reply, given in turn. */
  protected override unknownWordAnswers(): readonly string[] {
    return [
      `${this.nameInSentence({ atStart: true })} grins. ` +
        speech(
          "Tell it to the road, friend. I've walked every road between here " +
            'and Greendale, and not one of them ever answered.',
        ),
      `${this.nameInSentence({ atStart: true })} shakes his head. ` +
        speech(
          "You'd fetch a poor price for that word on any road I know, friend.",
        ),
    ]
  }
}
