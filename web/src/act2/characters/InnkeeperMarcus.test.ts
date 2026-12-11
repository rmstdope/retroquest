import { describe, it, expect } from 'vitest'
import { Game, dialogue, findMarkupProblems } from '@/engine'
import { parseTurn } from '@/lantern/parseTurn'
import { Act2 } from '../Act2'
import { Coins } from '../items/Coins'
import { RoomKey } from '../items/RoomKey'
import { InnkeeperMarcus } from './InnkeeperMarcus'
import { BarmaidElena } from './BarmaidElena'
import {
  FLAG_INNKEEPERS_DAUGHTER_COMPLETED,
  FLAG_KNOWS_ELENA_CURSE,
  FLAG_MARCUS_TOLD_TRUTH,
  VIRTUE_TRUTH,
  MOMENT_MARCUS_TRUTH,
} from '../Act2StoryFlags'
import {
  expectDialogueSpeaker,
  expectMarkupWellFormed,
} from '@/testing/gameHelpers'

const LODGER_LINE = 'Its last lodger was a man in a grey cloak.'
const ILL_WIND = "An ill wind, that's all it was."
const REMEMBERED = '✦ Truth — this will be remembered'

/** An Act II game at the Silver Stag Inn, Elena cured; the charm not yet given. */
function gameAfterCure(): Game {
  const game = new Game([new Act2()])
  game.state.currentRoom = game.state.allRooms.SilverStagInn
  game.state.setStoryFlag(FLAG_INNKEEPERS_DAUGHTER_COMPLETED, true)
  return game
}

describe('Innkeeper Marcus and the truth (truth moment)', () => {
  it('leaves the charm-giving talk unchanged', () => {
    const game = gameAfterCure()

    const answer = game.commandParser.parse('talk to innkeeper marcus')

    expect(answer).toContain('druidic charm')
    expect(answer).not.toContain(ILL_WIND)
  })

  it('gives the charm with a plain gift line', () => {
    const game = gameAfterCure()

    const answer = game.commandParser.parse('talk to innkeeper marcus')

    expect(answer).toContain(
      'He presses the carved wood into your hands. ' +
        'You receive a [item_name]druidic charm[/item_name].',
    )
    expect(answer).toContain('the forest would know it again')
    expect(answer).not.toContain('!')
    expectMarkupWellFormed(answer)
  })

  it('ends every later talk with the ill wind line until told', () => {
    const game = gameAfterCure()
    game.commandParser.parse('talk to innkeeper marcus')

    for (let i = 0; i < 2; i++) {
      const answer = game.commandParser.parse('talk to innkeeper marcus')
      expect(answer).toContain('My daughter is healthy and happy again')
      expect(answer).toContain(ILL_WIND)
      expect(answer.indexOf(ILL_WIND)).toBeGreaterThan(
        answer.indexOf('My daughter is healthy'),
      )
      expectMarkupWellFormed(answer)
      expectDialogueSpeaker(answer, 'innkeeper marcus')
    }
  })

  it('records truth with the telling, his reply and the remembered line', () => {
    const game = gameAfterCure()
    game.commandParser.parse('talk to innkeeper marcus')

    const answer = game.commandParser.parse('say truth to marcus')

    expect(answer).toContain('You tell')
    expect(answer).toContain('the curse was no ill wind')
    expect(answer).toContain(
      'On purpose. … Someone chose my girl. … Then this house sleeps with one ' +
        'eye open from now on. Thank you for telling me. ' +
        "I'd sooner know it than be comforted by a lie.",
    )
    expect(answer).toContain(REMEMBERED)
    expectMarkupWellFormed(answer)
    expectDialogueSpeaker(answer, 'innkeeper marcus')
    expect(game.state.hasVirtue(VIRTUE_TRUTH)).toBe(true)
    expect(game.state.momentIds()).toContain(MOMENT_MARCUS_TRUTH)
    expect(game.state.getStoryFlag(FLAG_MARCUS_TOLD_TRUTH)).toBe(true)
  })

  it('works between the cure and the charm talk', () => {
    const game = gameAfterCure()

    const answer = game.commandParser.parse('say truth to marcus')

    expect(answer).toContain(REMEMBERED)
  })

  it('records the moment although Act I already recorded truth', () => {
    const game = gameAfterCure()
    game.state.addVirtue(VIRTUE_TRUTH)

    expect(game.commandParser.parse('say truth to marcus')).toContain(
      REMEMBERED,
    )
  })

  it('drops the ill wind line after the truth and adds nothing', () => {
    const game = gameAfterCure()
    game.commandParser.parse('talk to innkeeper marcus')
    game.commandParser.parse('say truth to marcus')

    const answer = game.commandParser.parse('talk to innkeeper marcus')

    expect(answer).toContain('My daughter is healthy and happy again')
    expect(answer).not.toContain(ILL_WIND)
    expect(answer).not.toContain('remembered')
  })

  it('answers a second telling without a second remembered line', () => {
    const game = gameAfterCure()
    game.commandParser.parse('say truth to marcus')

    const answer = game.commandParser.parse('say truth to marcus')

    expect(answer).toContain('I heard you the first time, friend.')
    expect(answer).not.toContain('remembered')
    expectDialogueSpeaker(answer, 'innkeeper marcus')
  })

  it('says the truth is across the room before the cure and records nothing', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn

    const answer = game.commandParser.parse('say truth to marcus')

    expect(answer).toContain('The only truth I care about is over there')
    expect(answer).not.toContain('remembered')
    expect(game.state.hasVirtue(VIRTUE_TRUTH)).toBe(false)
    expect(game.state.momentIds()).not.toContain(MOMENT_MARCUS_TRUTH)
    expectDialogueSpeaker(answer, 'innkeeper marcus')
  })

  it('gives other words the default reply', () => {
    const game = gameAfterCure()

    const answer = game.commandParser.parse('say hello to marcus')

    expect(answer).toContain("don't seem to understand")
    expect(game.state.hasVirtue(VIRTUE_TRUTH)).toBe(false)
    expect(game.state.momentIds()).not.toContain(MOMENT_MARCUS_TRUTH)
  })
})

describe('Innkeeper Marcus and the last lodger', () => {
  /** A game with enough coins to rent the room. */
  function richGame(coins: number): Game {
    const game = new Game([new Act2()])
    for (let i = 0; i < coins; i++) {
      game.state.addItemToInventory(new Coins())
    }
    return game
  }

  it('mentions the lodger once, after the purchase text', () => {
    const game = richGame(20)
    const text = new InnkeeperMarcus().buyItem(game.state, 'room key')

    expect(findMarkupProblems(text)).toEqual([])
    expect(text).toContain(LODGER_LINE)
    expectDialogueSpeaker(text, 'innkeeper marcus')
    expect(text).toContain('It was the week the king went.')
    expect(text.indexOf(LODGER_LINE)).toBeGreaterThan(
      text.indexOf('remaining.'),
    )
    expect(text.split(LODGER_LINE)).toHaveLength(2)
  })

  it('nods at the door the key opens', () => {
    const text = new InnkeeperMarcus().buyItem(richGame(20).state, 'room key')

    expect(text).toContain(
      'hands you a brass key and nods at the [item_name]door[/item_name] behind the bar.',
    )
  })

  it('refuses a second key and wares he does not sell', () => {
    const game = richGame(30)
    const marcus = new InnkeeperMarcus()
    marcus.buyItem(game.state, 'room key')

    expect(marcus.buyItem(game.state, 'room key')).toContain(
      "You've a [item_name]room key[/item_name] already. One room's plenty for one guest.",
    )
    const ale = marcus.buyItem(game.state, 'ale')
    expect(ale).toContain("I've rooms to let, and nothing else for sale.")
    expectDialogueSpeaker(ale, 'innkeeper marcus')
  })

  it('stays silent when the purchase is refused', () => {
    const poor = new InnkeeperMarcus().buyItem(richGame(0).state, 'room key')
    expect(poor).not.toContain(LODGER_LINE)

    const game = richGame(30)
    const marcus = new InnkeeperMarcus()
    marcus.buyItem(game.state, 'room key')
    expect(marcus.buyItem(game.state, 'room key')).not.toContain(LODGER_LINE)
  })

  it('says nothing about the lodger in ordinary talk', () => {
    expect(
      new InnkeeperMarcus().talkTo(new Game([new Act2()]).state),
    ).not.toContain('grey cloak')
  })
})

describe('Innkeeper Marcus and the week the king went', () => {
  const WEEK_LINE =
    'It came on her the week the king went. The whole town was out in the ' +
    'streets asking after him, and I was upstairs with a cold cloth.'
  const PLEA = "You've spoken with"

  /** An Act II game at the inn with Elena met but not cured. */
  function gameAfterElena(): Game {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, true)
    return game
  }

  it('follows the plea with the line, on the first talk only (rq-7ci2)', () => {
    const game = gameAfterElena()

    const first = game.commandParser.parse('talk to innkeeper marcus')
    expect(first).toContain(WEEK_LINE)
    expect(first.indexOf(WEEK_LINE)).toBeGreaterThan(first.indexOf(PLEA))
    expectMarkupWellFormed(first)
    expectDialogueSpeaker(first, 'innkeeper marcus')

    for (let i = 0; i < 2; i++) {
      const later = game.commandParser.parse('talk to innkeeper marcus')
      expect(later).not.toContain(PLEA)
      expect(later).not.toContain(WEEK_LINE)
      expect(later).toContain('innkeeper marcus')
      expectMarkupWellFormed(later)
    }
  })

  it('keeps the plea said once across a save and load (rq-7ci2)', () => {
    const game = gameAfterElena()
    game.commandParser.parse('talk to innkeeper marcus')

    const loaded = new Game([new Act2()])
    loaded.loadSaveData(game.toSaveData())

    expect(
      loaded.commandParser.parse('talk to innkeeper marcus'),
    ).not.toContain(PLEA)
  })

  it('says nothing before meeting Elena', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn

    expect(game.commandParser.parse('talk to innkeeper marcus')).not.toContain(
      WEEK_LINE,
    )
  })

  it('says nothing after the cure', () => {
    const game = gameAfterCure()
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, true)

    for (let i = 0; i < 2; i++) {
      expect(
        game.commandParser.parse('talk to innkeeper marcus'),
      ).not.toContain(WEEK_LINE)
    }
  })
})

describe('Innkeeper Marcus introduced by name (rq-pcn)', () => {
  /**
   * What the story view shows as text around his quotes: the answer without
   * its `[dialogue]` blocks and without the `Name:` label lines, which the
   * view drops and shows, title-cased, as the label above the quote.
   */
  function narration(text: string): string {
    return text
      .replace(/\[dialogue\][\s\S]*?\[\/dialogue\]/g, '')
      .replace(/^\[character_name\][^[]+\[\/character_name\]:?\s*$/gm, '')
  }

  function expectIntroducedByName(text: string): void {
    expect(text).not.toContain('The [character_name]')
    expect(narration(text)).not.toContain('innkeeper marcus')
    expectDialogueSpeaker(text, 'innkeeper marcus')
  }

  it('before Elena is met', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn

    expectIntroducedByName(game.commandParser.parse('talk to innkeeper marcus'))
  })

  it('after Elena is met', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, true)

    expectIntroducedByName(game.commandParser.parse('talk to innkeeper marcus'))
  })

  it('after the cure, with and after the charm', () => {
    const game = gameAfterCure()

    expectIntroducedByName(game.commandParser.parse('talk to innkeeper marcus'))
    expectIntroducedByName(game.commandParser.parse('talk to innkeeper marcus'))
  })
})

describe('Innkeeper Marcus speaks every line in his quote (rq-31u)', () => {
  /**
   * Each of `lines` is shown inside a quote labelled with his name, and none
   * in a narration paragraph of the story view.
   */
  function expectQuoted(text: string, lines: string[]): void {
    const blocks = parseTurn(text)
    for (const line of lines) {
      const quote = blocks.find(
        (block) => block.kind === 'dialogue' && block.markup.includes(line),
      )
      expect(quote, `"${line}" not quoted in: ${text}`).toMatchObject({
        speaker: 'innkeeper marcus',
      })
      const narrated = blocks.filter(
        (block) => block.kind === 'text' && block.markup.includes(line),
      )
      expect(narrated, `"${line}" narrated in: ${text}`).toEqual([])
    }
  }

  it('before Elena is met', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn

    expectQuoted(game.commandParser.parse('talk to innkeeper marcus'), [
      'Welcome to The Silver Stag.',
      "Talk to her, if you've a kind word to spare.",
    ])
  })

  it('after Elena is met', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, true)

    expectQuoted(game.commandParser.parse('talk to innkeeper marcus'), [
      'Welcome to The Silver Stag.',
      "Then you've seen. She says she's only tired.",
      'It came on her the week the king went.',
    ])
  })

  it('after the cure, with the charm and after it', () => {
    const game = gameAfterCure()

    expectQuoted(game.commandParser.parse('talk to innkeeper marcus'), [
      'You gave me back my girl.',
    ])
    expectQuoted(game.commandParser.parse('talk to innkeeper marcus'), [
      'My daughter is healthy and happy again',
      ILL_WIND,
    ])
  })
})

describe('Innkeeper Marcus restored from a save made before the rewrite', () => {
  it('speaks the current idle lines, not the wording held in the save', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    const marcus = game.state.currentRoom.getCharacterByName('innkeeper marcus')
    if (!(marcus instanceof InnkeeperMarcus)) throw new Error('no marcus')
    Object.defineProperty(marcus, 'dialogueOptions', {
      value: ['An old idle line.'],
      enumerable: true,
      writable: true,
      configurable: true,
    })
    const loaded = new Game([new Act2()])
    expect(loaded.loadSaveData(game.toSaveData())).toContain('loaded')

    const answer = loaded.commandParser.parse('talk to innkeeper marcus')
    expect(answer).toContain('Welcome to The Silver Stag.')
    expect(answer).not.toContain('An old idle line.')
  })
})

describe('Innkeeper Marcus price sentence', () => {
  const PRICES =
    "A [item_name]room key[/item_name]'s ten " +
    '[item_name]gold coins[/item_name].'

  function gameBeforeCure(knowsCurse: boolean): Game {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, knowsCurse)
    return game
  }

  it.each([false, true])(
    'ends his first bubble with the prices, curse known: %s',
    (knowsCurse) => {
      const game = gameBeforeCure(knowsCurse)

      const answer = game.commandParser.parse('talk to innkeeper marcus')

      expect(answer).toContain(`${PRICES}[/dialogue]\n\n`)
      expect(answer).not.toContain('I can offer you')
      expect(answer).not.toContain('- ')
      expect(answer).toContain('Elena')
      expect(answer.match(/\[dialogue\]/g)).toHaveLength(knowsCurse ? 3 : 2)
    },
  )

  it('keeps the price sentence after every opening line', () => {
    const game = gameBeforeCure(false)
    for (let i = 0; i < 3; i++) {
      expect(game.commandParser.parse('talk to innkeeper marcus')).toContain(
        `${PRICES}[/dialogue]`,
      )
    }
  })
})

describe('Innkeeper Marcus after the room key is bought (rq-7ci2)', () => {
  const PRICE = "room key[/item_name]'s ten"

  /** A game at the inn with the room key bought from Marcus. */
  function gameWithKeyBought(knowsCurse: boolean): Game {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, knowsCurse)
    for (let i = 0; i < 20; i++) game.state.addItemToInventory(new Coins())
    expect(
      game.commandParser.parse('buy room key from innkeeper marcus'),
    ).toContain(LODGER_LINE)
    return game
  }

  it.each([false, true])(
    'no longer names the price of the key, curse known: %s',
    (knowsCurse) => {
      const game = gameWithKeyBought(knowsCurse)

      for (let i = 0; i < 3; i++) {
        const answer = game.commandParser.parse('talk to innkeeper marcus')
        expect(answer).not.toContain(PRICE)
        expect(answer).not.toContain('not offering')
        expectMarkupWellFormed(answer)
      }
    },
  )

  it('no longer lists the key among the wares', () => {
    const game = gameWithKeyBought(false)
    const marcus = game.state.currentRoom.getCharacterByName('innkeeper marcus')
    if (!(marcus instanceof InnkeeperMarcus)) throw new Error('no marcus')

    expect(Object.keys(marcus.wares)).toEqual([])
  })

  it('refuses a second key once the first has opened the door', () => {
    const game = gameWithKeyBought(false)
    game.commandParser.parse('use room key with door')
    expect(game.state.hasItem('room key')).toBe(false)

    const answer = game.commandParser.parse(
      'buy room key from innkeeper marcus',
    )
    expect(answer).toContain('The room upstairs is yours already.')
    expect(answer).not.toContain('nothing else for sale')
    expectDialogueSpeaker(answer, 'innkeeper marcus')
    expect(game.state.getItemCount('coins')).toBe(10)
  })
})

describe('Innkeeper Marcus after greater heal (rq-7ci2)', () => {
  const WORSE = "she's getting worse"
  const COLOUR = "There's colour in her face again."

  /** A game at the inn with Elena met and given greater heal, not yet cured. */
  function gameAfterHeal(): Game {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, true)
    const elena = game.state.currentRoom.getCharacterByName('barmaid elena')
    if (!(elena instanceof BarmaidElena)) throw new Error('no elena')
    elena.receiveGreaterHeal(game.state)
    return game
  }

  it('does not say she is getting worse when told the truth', () => {
    const game = gameAfterHeal()

    const answer = game.commandParser.parse('say truth to marcus')
    expect(answer).not.toContain(WORSE)
    expect(answer).toContain(COLOUR)
    expectDialogueSpeaker(answer, 'innkeeper marcus')
    expect(game.state.getStoryFlag(FLAG_MARCUS_TOLD_TRUTH)).toBe(false)
  })

  it('remarks on her colour once in talk, instead of the plea', () => {
    const game = gameAfterHeal()

    const first = game.commandParser.parse('talk to innkeeper marcus')
    expect(first).toContain(COLOUR)
    expect(first).not.toContain("She says she's only tired.")
    expectMarkupWellFormed(first)
    expectDialogueSpeaker(first, 'innkeeper marcus')

    const later = game.commandParser.parse('talk to innkeeper marcus')
    expect(later).not.toContain(COLOUR)
    expect(later).not.toContain("She says she's only tired.")
  })
})

describe('Innkeeper Marcus restored from a save made before rq-7ci2', () => {
  /** Marcus in `game`'s inn. */
  function marcusOf(game: Game): InnkeeperMarcus {
    const marcus =
      game.state.allRooms.SilverStagInn.getCharacterByName('innkeeper marcus')
    if (!(marcus instanceof InnkeeperMarcus)) throw new Error('no marcus')
    return marcus
  }

  /**
   * A save of a game where the key was bought before the fix: the key is
   * back in his wares, as the old code left it, and his one-off fields are
   * missing. `openDoor` uses the key on the door first.
   */
  function oldSaveWithKeyBought(openDoor: boolean): Game {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    game.state.setStoryFlag(FLAG_KNOWS_ELENA_CURSE, true)
    for (let i = 0; i < 20; i++) game.state.addItemToInventory(new Coins())
    game.commandParser.parse('buy room key from innkeeper marcus')
    if (openDoor) game.commandParser.parse('use room key with door')
    const marcus = marcusOf(game)
    marcus.wares['room key'] = { item: new RoomKey(), price: 10 }
    Reflect.deleteProperty(marcus, 'pleaSpoken')
    Reflect.deleteProperty(marcus, 'healRemarkSpoken')
    const loaded = new Game([new Act2()])
    expect(loaded.loadSaveData(game.toSaveData())).toContain('loaded')
    return loaded
  }

  it.each([false, true])(
    'no longer names the price of the key, door opened: %s',
    (openDoor) => {
      const game = oldSaveWithKeyBought(openDoor)

      const answer = game.commandParser.parse('talk to innkeeper marcus')
      expect(answer).not.toContain("room key[/item_name]'s ten")
      expect(Object.keys(marcusOf(game).wares)).toEqual([])
    },
  )

  it('refuses a second key once the first has opened the door', () => {
    const game = oldSaveWithKeyBought(true)

    expect(
      game.commandParser.parse('buy room key from innkeeper marcus'),
    ).toContain('The room upstairs is yours already.')
    expect(game.state.getItemCount('coins')).toBe(10)
  })

  it('refuses a second key while the first is held, whatever the purse', () => {
    const game = oldSaveWithKeyBought(false)
    game.state.removeItemFromInventory('coins', 10)

    expect(
      game.commandParser.parse('buy room key from innkeeper marcus'),
    ).toContain("You've a [item_name]room key[/item_name] already.")
  })

  it('makes the plea once although the save has no record of it', () => {
    const game = oldSaveWithKeyBought(false)

    expect(game.commandParser.parse('talk to innkeeper marcus')).toContain(
      "You've spoken with",
    )
    expect(game.commandParser.parse('talk to innkeeper marcus')).not.toContain(
      "You've spoken with",
    )
  })
})

describe('Innkeeper Marcus buy suggestions', () => {
  it('offers the room key until it is sold, without changing his wares', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    expect(game.getCommandCompletions().buy).toHaveProperty('room')

    for (let i = 0; i < 20; i++) game.state.addItemToInventory(new Coins())
    game.commandParser.parse('buy room key from innkeeper marcus')
    expect(game.getCommandCompletions().buy).not.toHaveProperty('room')
  })

  it('leaves a sold key out without deleting it from the wares', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    const marcus = game.state.currentRoom.getCharacterByName('innkeeper marcus')
    if (!(marcus instanceof InnkeeperMarcus)) throw new Error('no marcus')
    const key = new RoomKey()
    key.canBeCarried = true
    game.state.addItemToInventory(key)
    expect(marcus.sells(game.state)).not.toContain('room key')
    expect(marcus.wares).toHaveProperty('room key')
  })
})

describe('Innkeeper Marcus sale', () => {
  it('takes the price, clears the display and hands over the key', () => {
    const game = new Game([new Act2()])
    game.state.currentRoom = game.state.allRooms.SilverStagInn
    expect(
      game.state.currentRoom.items.filter((item) => item instanceof RoomKey),
    ).toHaveLength(1)
    for (let i = 0; i < 12; i++) game.state.addItemToInventory(new Coins())
    const marcus = new InnkeeperMarcus()

    const answer = marcus.buyItem(game.state, 'Room Key')

    expect(answer).toBe(
      '[success]The [item_name]room key[/item_name] is yours for 10 ' +
        '[item_name]gold coins[/item_name]. ' +
        '[character_name]Marcus[/character_name] hands you a brass key and ' +
        'nods at the [item_name]door[/item_name] behind the bar.[/success]' +
        '\n\n' +
        dialogue(
          'innkeeper marcus',
          'That room upstairs? Its last lodger was a man in a grey cloak. ' +
            'Never gave a name, wrote half the night by candle, and was ' +
            'gone one morning without paying. It was the week the king ' +
            "went. I've aired it since. You'll find it clean.",
        ),
    )
    expect(game.state.getItemCount('coins')).toBe(2)
    expect(
      game.state.currentRoom.items.some((item) => item instanceof RoomKey),
    ).toBe(false)
    expect(game.state.inventory.at(-1)).toBeInstanceOf(RoomKey)
    expect(game.state.inventory.at(-1)?.canBeCarried).toBe(true)
    expect(marcus.wares).toEqual({})
  })
})

describe('Marcus hears "truth" however it is punctuated', () => {
  it.each(['truth.', 'Truth!', '"truth"', '“truth.”'])(
    'hears %s as it hears truth',
    (said) => {
      const game = new Game([new Act2()])
      game.state.currentRoom = game.state.allRooms.SilverStagInn
      const marcus = game.state.currentRoom.characters.find(
        (c) => c instanceof InnkeeperMarcus,
      )
      const plain = marcus?.sayTo(game.state, 'truth')
      expect(plain).toContain('The truth? The only truth I care about')
      expect(marcus?.sayTo(game.state, said)).toBe(plain)
    },
  )
})
