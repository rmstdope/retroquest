import { readFileSync } from 'node:fs'
import { describe, it, expect, vi } from 'vitest'
import { Game, GameController, type GameState } from '@/engine'
import { Act1 } from '../Act1'
import { RareFlower } from '../items/RareFlower'
import { RuneToken } from '../items/RuneToken'
import { Mechanism } from '../items/Mechanism'
import { Rope } from '../items/Rope'
import { AncientAmulet } from '../items/AncientAmulet'
import { Apple } from '../items/Apple'
import { Egg } from '../items/Egg'
import { FreshBread } from '../items/FreshBread'
import { GameMap } from '../items/GameMap'
import { TravelCloak } from '../items/TravelCloak'
import { WanderingBoots } from '../items/WanderingBoots'
import { WildBerries } from '../items/WildBerries'
import {
  FLAG_CONNECT_WITH_NATURE,
  FLAG_FOUND_RUNE_TOKEN,
  FLAG_FOX_KIT_FREED,
  FLAG_INVESTIGATED_WITHERED_CROPS,
  FLAG_JOURNEY_BLESSED,
  FLAG_MAGIC_FULLY_UNLOCKED,
  FLAG_MIRA_MET,
  FLAG_MIRA_NAMED_FOULING_SIGIL,
  FLAG_VILLAGER_TALKED_TO,
  FLAG_WELL_EXAMINED,
  FLAG_WOKE_FROM_DREAM,
} from '../Act1StoryFlags'
import {
  executeCommands,
  expectDialogueSpeaker,
  expectItemInInventory,
  expectSpellKnown,
} from '@/testing/gameHelpers'

/** A game standing in Mira's hut. */
function gameInMirasHut(): Game {
  const game = new Game([new Act1()])
  game.state.currentRoom = game.state.allRooms.MirasHut
  return game
}

/** Lets the Preparing for the Road quest report itself complete. */
function completeJourneyPreparations(state: GameState): void {
  const quest = state.getQuest('Preparing for the Road')
  expect(quest).not.toBeNull()
  vi.spyOn(quest!, 'checkCompletion').mockReturnValue(true)
}

describe('Mira’s early guidance', () => {
  it('points Elior toward the rare flower, the well and the Hidden Glade', () => {
    const game = gameInMirasHut()
    game.state.setStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS, true)
    game.state.setStoryFlag(FLAG_VILLAGER_TALKED_TO, true)
    game.state.setStoryFlag(FLAG_WELL_EXAMINED, true)

    const response = game.commandParser.parse('talk to mira')

    expect(response).toContain('rare flower')
    expect(response).toContain('Hidden Glade')
    expect(response).toContain('well')
    expect(game.state.getStoryFlag(FLAG_CONNECT_WITH_NATURE)).toBe(true)
  })
})

describe('Mira accepting the rare flower', () => {
  it('teaches the spells in short beats and names the preparations in one line', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())

    const response = executeCommands(game, ['use rare flower with mira'])

    for (const spell of ['heal', 'unlock', 'light'])
      expectSpellKnown(game.state, spell)
    expect(game.state.getStoryFlag(FLAG_MAGIC_FULLY_UNLOCKED)).toBe(true)
    expect(response).toContain(
      'You have learned [spell_name]Heal[/spell_name], ' +
        '[spell_name]Unlock[/spell_name] and [spell_name]Light[/spell_name].',
    )
    expect(response).toContain(
      "You'll need warmth, protection, food, boots and a [item_name]map[/item_name].",
    )
    expect(response).not.toContain('\n- ')
    const beats = response.split('\n').filter((beat) => beat.trim() !== '')
    expect(beats.length).toBeGreaterThanOrEqual(3)
    for (const beat of beats) expect(beat.length).toBeLessThan(400)
    expectDialogueSpeaker(response, 'Mira')
  })

  it('keeps Greendale for the day she hands over the amulet', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())

    const response = executeCommands(game, ['use rare flower with mira'])

    expect(response).not.toContain('Greendale')
    expect(response).not.toContain('druid')
  })
})

describe('Mira handing over the ancient amulet', () => {
  it('sends Elior toward Greendale and warns him to guard the amulet', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)

    const response = executeCommands(game, ['talk to mira'])

    expectItemInInventory(game.state, 'Ancient Amulet')
    expect(response).toContain('Greendale')
    expect(response).toContain('show the amulet to no one lightly')
    expect(response).toContain('Those who know what it is will find you.')
    expect(response).not.toContain('druid')
    expectDialogueSpeaker(response, 'Mira')
  })

  it('takes the amulet off its stand, so there is one amulet in the world', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)

    executeCommands(game, ['talk to mira'])

    expect(game.state.currentRoom.getItemByName('amulet')).toBeNull()
    expect(
      game.state.inventory.filter((item) => item.name === 'ancient amulet'),
    ).toHaveLength(1)
    expect(new GameController(game).getRoomDescription()).toContain(
      'The stand where the amulet rested stands empty.',
    )
  })

  it('hints once, between the gift and the warning, that she knew his parents', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)

    const response = executeCommands(game, ['talk to mira'])
    const hint =
      'I knew your parents better than I have said. ' +
      'Once you are truly ready, I will tell you.'

    expect(response).toContain('She lowers her voice.')
    expect(response).toContain(hint)
    const gift = response.indexOf('You now carry the')
    expect(gift).toBeGreaterThan(-1)
    expect(response.indexOf('She lowers her voice.')).toBeLessThan(
      response.indexOf(hint),
    )
    expect(response.indexOf('She lowers her voice.')).toBeGreaterThan(gift)
    expect(response.indexOf(hint)).toBeLessThan(
      response.indexOf('She holds your hand a moment longer'),
    )

    const later = executeCommands(game, ['talk to mira'])
    expect(later).not.toContain('truly ready')
    expect(later).not.toContain('your parents')
  })

  it('does not hint before the hand-over', () => {
    const game = gameInMirasHut()
    const response = executeCommands(game, ['talk to mira'])
    expect(response).not.toContain('your parents')

    const flower = new RareFlower()
    game.state.addItemToInventory(flower)
    const given = executeCommands(game, ['use rare flower with mira'])
    expect(given).not.toContain('your parents')
    const notReady = executeCommands(game, ['talk to mira'])
    expect(notReady).not.toContain('your parents')
  })

  it('does not repeat the parting words once the amulet is his', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)
    executeCommands(game, ['talk to mira'])

    const response = executeCommands(game, ['talk to mira'])

    expect(response).not.toContain('show the amulet to no one lightly')
  })
})

describe('Mira and the rune token from the well', () => {
  it('names it a fouling sigil, set in the well on purpose, and hands it back', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RuneToken())

    const response = executeCommands(game, ['use rune token with mira'])

    expect(response).toContain('fouling sigil')
    expect(response).toContain(
      'She stops, as if she has said more than she meant to.',
    )
    expect(response).not.toContain('whisper about, perhaps')
    expect(response).toContain('on purpose')
    expect(response).toContain('searching')
    expect(response).not.toContain('Malakar')
    expectItemInInventory(game.state, 'rune token')
    expect(game.state.getStoryFlag(FLAG_MIRA_NAMED_FOULING_SIGIL)).toBe(true)
    expectDialogueSpeaker(response, 'Mira')
    const beats = response.split('\n').filter((beat) => beat.trim() !== '')
    for (const beat of beats) expect(beat.length).toBeLessThan(400)
  })

  it('ties it to the mill once Elior has jammed the mechanism there', () => {
    const game = gameInMirasHut()
    const mechanism = game.state.allRooms.OldMill.items.find(
      (item) => item instanceof Mechanism,
    )
    if (!(mechanism instanceof Mechanism)) throw new Error('no mechanism')
    const rope = new Rope()
    game.state.addItemToInventory(rope)
    mechanism.useWith(game.state, rope)
    game.state.addItemToInventory(new RuneToken())

    const response = executeCommands(game, ['use rune token with mira'])

    expect(response).toContain('mill')
    expectDialogueSpeaker(response, 'Mira')
  })

  it('does not tell the whole tale twice', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RuneToken())
    executeCommands(game, ['use rune token with mira'])

    const response = executeCommands(game, ['use rune token with mira'])

    expect(response).not.toContain('on purpose')
    expectItemInInventory(game.state, 'rune token')
    expectDialogueSpeaker(response, 'Mira')
  })
})

describe('Mira while the rune token is still unread', () => {
  /** A game where Elior carries the amulet and the token Mira has not seen. */
  function amuletAndUnreadToken(): Game {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new AncientAmulet())
    game.state.addItemToInventory(new RuneToken())
    game.state.setStoryFlag(FLAG_FOUND_RUNE_TOKEN, true)
    return game
  }

  it('points at the token rather than sending Elior away', () => {
    const game = amuletAndUnreadToken()

    const answer = executeCommands(game, ['talk to mira'])

    expect(answer).not.toContain('Still here?')
    expect(answer).not.toContain('Then go.')
    expect(answer).toContain('that well')
    expect(answer).toContain('Show me.')
    expectDialogueSpeaker(answer, 'Mira')
  })

  it('follows on from her forest remark without looking up a second time', () => {
    const game = amuletAndUnreadToken()
    game.state.setStoryFlag(FLAG_FOX_KIT_FREED, true)

    const answer = executeCommands(game, ['talk to mira'])

    expect(answer).toContain('She glances at you.')
    expect(answer).not.toContain('looks up from her herbs')
    expect(answer).toContain('Show me.')
    expect(answer).not.toContain('Still here?')
  })

  it('says goodbye again once she has read the token', () => {
    const game = amuletAndUnreadToken()
    executeCommands(game, ['use rune token with mira'])

    const answer = executeCommands(game, ['talk to mira'])

    expect(answer).toContain('Still here?')
    expect(answer).not.toContain('Show me.')
  })
})

describe('Mira and the fox kit', () => {
  const REMARK =
    "It didn't get out of that snare on its own. That was kindly done, " +
    '[character_name]Elior[/character_name].'

  it('says nothing about the forest until the kit has been freed', () => {
    const game = gameInMirasHut()

    expect(executeCommands(game, ['talk to mira'])).not.toContain('whispering')
  })

  it('opens the next talk with her forest remark, then her usual line, once', () => {
    const game = gameInMirasHut()
    game.state.setStoryFlag(FLAG_FOX_KIT_FREED, true)

    const first = executeCommands(game, ['talk to mira'])
    const second = executeCommands(game, ['talk to mira'])

    expect(first).toContain(REMARK)
    expect(first.indexOf('You speak with')).toBeLessThan(first.indexOf(REMARK))
    expect(first).not.toContain('tilts her head')
    expect(first.indexOf(REMARK)).toBeLessThan(
      first.indexOf('Come in, mind the sage.'),
    )
    expectDialogueSpeaker(first, 'Mira')
    expect(second).not.toContain('snare')
    expect(second).toContain('Back already')
  })

  it('also precedes the post-amulet line, whenever in the act the kit was freed', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new AncientAmulet())
    game.state.setStoryFlag(FLAG_FOX_KIT_FREED, true)

    const answer = executeCommands(game, ['talk to mira'])

    expect(answer).toContain(REMARK)
    expect(answer).toContain('Still here?')
  })

  it('does not glance at Elior and then not look up, in the same post-amulet answer', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new AncientAmulet())
    game.state.setStoryFlag(FLAG_FOX_KIT_FREED, true)

    const first = executeCommands(game, ['talk to mira'])
    const second = executeCommands(game, ['talk to mira'])

    expect(first).toContain('She glances at you.')
    expect(first).not.toContain("doesn't look up")
    expect(first).toContain('She turns back to her herbs.')
    expect(second).toContain("doesn't look up from her herbs.")
  })
})

describe('Mira on the land and the king', () => {
  it('calls the sick fields and the sick king one wound when Elior brings the three signs', () => {
    const game = gameInMirasHut()
    game.state.setStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS, true)
    game.state.setStoryFlag(FLAG_VILLAGER_TALKED_TO, true)
    game.state.setStoryFlag(FLAG_WELL_EXAMINED, true)

    const response = executeCommands(game, ['talk to mira'])

    expect(response).toContain('They say the king is ill')
    expect(response).toContain("I think it's one wound")
    expectDialogueSpeaker(response, 'Mira')
  })
})

describe('Mira when the flower comes before the three signs', () => {
  /** A game in which the flower was given before Elior saw the square or the well. */
  function flowerFirst(): Game {
    const game = gameInMirasHut()
    game.state.setStoryFlag(FLAG_WOKE_FROM_DREAM, true)
    game.state.setStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS, true)
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['look', 'use rare flower with mira'])
    game.state.setStoryFlag(FLAG_VILLAGER_TALKED_TO, true)
    game.state.setStoryFlag(FLAG_WELL_EXAMINED, true)
    executeCommands(game, ['look'])
    return game
  }

  it('still calls the land and the king one wound, without asking for the flower again', () => {
    const game = flowerFirst()

    const response = executeCommands(game, ['talk to mira'])

    expect(response).toContain('They say the king is ill')
    expect(response).toContain("I think it's one wound")
    expect(response).not.toContain('Bring me one')
    expect(response).not.toContain('Not yet.')
    expect(game.state.getStoryFlag(FLAG_CONNECT_WITH_NATURE)).toBe(true)
    expectDialogueSpeaker(response, 'Mira')
  })

  it('goes back to the road once she has said it', () => {
    const game = flowerFirst()
    executeCommands(game, ['talk to mira'])

    const again = executeCommands(game, ['talk to mira'])

    expect(again).toContain('Not yet.')
    expect(again).not.toContain('one wound')
  })

  it('says it before she hands over the amulet', () => {
    const game = flowerFirst()
    completeJourneyPreparations(game.state)

    const beat = executeCommands(game, ['talk to mira'])
    const amulet = executeCommands(game, ['talk to mira'])

    expect(beat).toContain("I think it's one wound")
    expect(beat).not.toContain('ancient amulet[/item_name] from its')
    expect(amulet).toContain('A man came to my door')
  })

  it('says it even when the amulet is already Elior’s, then says goodbye', () => {
    const game = flowerFirst()
    game.state.addItemToInventory(new AncientAmulet())

    const beat = executeCommands(game, ['talk to mira'])
    const goodbye = executeCommands(game, ['talk to mira'])

    expect(beat).toContain("I think it's one wound")
    expect(goodbye).toContain('say a proper goodbye to your grandmother')
  })

  it('keeps the journal moving forward: the signs and her words come before the flower', () => {
    const game = flowerFirst()
    executeCommands(game, ['talk to mira'])

    const quest = game.state.getQuest('Shadows over Willowbrook')
    expect(quest).not.toBeNull()
    expect(quest!.latestStage).toContain('The flower opened for you.')
    const earlier = (quest!.earlierStages ?? []).join('')
    expect(earlier.indexOf('smells sour')).toBeLessThan(
      earlier.indexOf('one wound'),
    )
  })
})

/** The needs Mira can name, in the order she checks them, with her line for each. */
const NOT_YET_LINES: Record<string, string> = {
  boots:
    "Not yet. Those shoes won't last the first mile. Find boots that will.",
  cloak:
    "Not yet. I'll not send you out half-dressed. The road is cold at night.",
  food: "Not yet. You'd be hungry by the second day. Pack food, four kinds at least.",
  map: "Not yet. You'd be lost at the first fork. Find a map.",
  spells: "Not yet. You're half-taught. The elders aren't done with you.",
  blessing:
    "Not yet. There's no blessing on you, and I'll not send you out without one.",
}

/** A game after the flower in which every need is met except those named. */
function readyExcept(...missing: string[]): Game {
  const game = gameInMirasHut()
  game.state.addItemToInventory(new RareFlower())
  executeCommands(game, ['use rare flower with mira'])
  const has = (need: string): boolean => !missing.includes(need)
  if (has('boots')) game.state.addItemToInventory(new WanderingBoots())
  if (has('cloak')) game.state.addItemToInventory(new TravelCloak())
  if (has('food'))
    for (const food of [
      new Apple(),
      new Egg(),
      new FreshBread(),
      new WildBerries(),
    ])
      game.state.addItemToInventory(food)
  if (has('map')) game.state.addItemToInventory(new GameMap())
  vi.spyOn(game.state, 'hasSpell').mockReturnValue(has('spells'))
  game.state.setStoryFlag(FLAG_JOURNEY_BLESSED, has('blessing'))
  return game
}

describe('Mira saying what is still missing', () => {
  for (const [need, line] of Object.entries(NOT_YET_LINES)) {
    it(`names only the ${need} when it is the one thing missing`, () => {
      const response = executeCommands(readyExcept(need), ['talk to mira'])

      expect(response).toContain('looks you over, from your boots up.')
      expect(response).toContain(line)
      for (const other of Object.values(NOT_YET_LINES))
        if (other !== line) expect(response).not.toContain(other)
      expect(response).not.toContain('half-taught. Come back')
      expectDialogueSpeaker(response, 'Mira')
    })
  }

  it('names the first need in her order when several are missing', () => {
    const response = executeCommands(readyExcept('cloak', 'map', 'blessing'), [
      'talk to mira',
    ])

    expect(response).toContain(NOT_YET_LINES.cloak)
    expect(response).not.toContain(NOT_YET_LINES.map)
    expect(response).not.toContain(NOT_YET_LINES.blessing)
  })

  it('says the same line again when nothing has changed, and the next one once it has', () => {
    const game = readyExcept('boots', 'map')

    const first = executeCommands(game, ['talk to mira'])
    const second = executeCommands(game, ['talk to mira'])
    game.state.addItemToInventory(new WanderingBoots())
    const third = executeCommands(game, ['talk to mira'])

    expect(first).toContain(NOT_YET_LINES.boots)
    expect(second).toContain(NOT_YET_LINES.boots)
    expect(third).toContain(NOT_YET_LINES.map)
  })

  it('has every one of her lines in the narration script, so each can be recorded', () => {
    const script = JSON.parse(
      readFileSync(
        new URL('../../../../tts/act1/script.json', import.meta.url),
        'utf8',
      ),
    ) as { text: string }[]
    const texts = new Set(script.map((line) => line.text))

    for (const line of Object.values(NOT_YET_LINES))
      expect(texts.has(line), line).toBe(true)
  })

  it('hands over the amulet when nothing is missing', () => {
    const game = readyExcept()

    const response = executeCommands(game, ['talk to mira'])

    expectItemInInventory(game.state, 'Ancient Amulet')
    expect(response).not.toContain('Not yet.')
  })
})

describe('Mira and the cloaked stranger', () => {
  it('says, as she hands over the amulet, that a man in a grey cloak came asking after it', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)

    const response = executeCommands(game, ['talk to mira'])

    expect(response).toContain('A man came to my door')
    expect(response).toContain('in a grey cloak, asking after this')
  })

  it('names the man at her door, without catching herself, when the token comes after the amulet', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)
    executeCommands(game, ['talk to mira'])
    game.state.addItemToInventory(new RuneToken())

    const response = executeCommands(game, ['use rune token with mira'])

    expect(response).toContain('fouling sigil')
    expect(response).toContain(
      'The man in the grey cloak, who came to my door.',
    )
    expect(response).not.toContain('said more than she meant to')
    expect(response).not.toContain('whisper about')
    expectDialogueSpeaker(response, 'Mira')
  })

  it('catches herself on the token first, then tells him of the man at the hand-over', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RuneToken())
    const token = executeCommands(game, ['use rune token with mira'])
    game.state.addItemToInventory(new RareFlower())
    executeCommands(game, ['use rare flower with mira'])
    completeJourneyPreparations(game.state)

    const handOver = executeCommands(game, ['talk to mira'])

    expect(token).toContain('said more than she meant to')
    expect(token).not.toContain('grey cloak')
    expect(handOver).toContain('A man came to my door')
  })
})

describe('Mira and the blessing for the road', () => {
  it('asks for a blessing on Elior, and only names it last, without sending him to the priest for it', () => {
    const game = gameInMirasHut()
    game.state.addItemToInventory(new RareFlower())

    const taught = executeCommands(game, ['use rare flower with mira'])
    const notYet = executeCommands(game, ['talk to mira'])

    expect(taught).toContain('a blessing on you')
    for (const answer of [taught, notYet])
      expect(answer).not.toContain('[character_name]priest[/character_name]')
  })
})

describe('Mira spoken to again before the flower', () => {
  const FIRST_MEETING = 'Come in, mind the sage.'

  /** Elior has seen the crops, the square and the well. */
  function setThreeSigns(game: Game): void {
    game.state.setStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS, true)
    game.state.setStoryFlag(FLAG_VILLAGER_TALKED_TO, true)
    game.state.setStoryFlag(FLAG_WELL_EXAMINED, true)
  }

  it('greets a first visit with the first meeting, a second one with a short reminder', () => {
    const game = gameInMirasHut()
    const first = executeCommands(game, ['talk to mira'])
    const second = executeCommands(game, ['talk to mira'])
    expect(first).toContain(FIRST_MEETING)
    expect(second).not.toContain(FIRST_MEETING)
    expect(second).toContain('Back already')
    expect(second.length).toBeLessThan(first.length)
  })

  it('speaks to the window first, then turns and studies his face', () => {
    const first = executeCommands(gameInMirasHut(), ['talk to mira'])
    expect(first).toContain('does not turn from the window.')
    expect(first).toContain('Then she turns, and studies your face.')
    expect(first.indexOf('does not turn')).toBeLessThan(
      first.indexOf('Then she turns'),
    )
    expect(first).not.toContain('looks up from the herbs')
  })

  it('reminds him of the flower, not the whole request, once she has asked for it', () => {
    const game = gameInMirasHut()
    setThreeSigns(game)
    const first = executeCommands(game, ['talk to mira'])
    const second = executeCommands(game, ['talk to mira'])
    expect(first).toContain('None of that is weather.')
    expect(second).not.toContain(FIRST_MEETING)
    expect(second).not.toContain('None of that is weather.')
    expect(second).toContain('The flower, ')
  })

  it('still makes the request when the signs are gathered after a bare first meeting', () => {
    const game = gameInMirasHut()
    executeCommands(game, ['talk to mira'])
    setThreeSigns(game)
    const response = executeCommands(game, ['talk to mira'])
    expect(response).not.toContain(FIRST_MEETING)
    expect(response).toContain('None of that is weather.')
    expect(game.state.getStoryFlag(FLAG_CONNECT_WITH_NATURE)).toBe(true)
  })

  it('reminds a save that heard the request before the flag existed, not the first meeting', () => {
    const game = gameInMirasHut()
    game.state.setStoryFlag(FLAG_CONNECT_WITH_NATURE, true)
    const response = executeCommands(game, ['talk to mira'])
    expect(response).not.toContain(FIRST_MEETING)
    expect(response).toContain('The flower, ')
  })
})

describe('Mira sends Elior out to look at the village (rq-fe4g)', () => {
  const SEND_OFF =
    "Dreams aren't the only thing wrong in Willowbrook. " +
    'Walk the village with your eyes open, then come back and tell me what you saw.'
  const REMARK = "It didn't get out of that snare on its own."
  const PART = "That's part of it. Not all. Keep looking."

  it('sends him out on the first talk, without asking what brings him', () => {
    const game = gameInMirasHut()
    const first = executeCommands(game, ['talk to mira'])
    expect(first).toContain("It's written all over you.")
    expect(first).not.toContain('What brings you?')
    expect(first).toContain(SEND_OFF)
    expect(first).not.toContain('rare flower')
  })

  it('keeps today’s first meeting when all three signs are already seen', () => {
    const game = gameInMirasHut()
    game.state.setStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS, true)
    game.state.setStoryFlag(FLAG_VILLAGER_TALKED_TO, true)
    game.state.setStoryFlag(FLAG_WELL_EXAMINED, true)
    const first = executeCommands(game, ['talk to mira'])
    expect(first).toContain('What brings you?')
    expect(first).not.toContain(SEND_OFF)
    expect(first).toContain('None of that is weather.')
    expect(first).toContain('rare flower')
  })

  it('tells him he has not been looking when nothing is seen', () => {
    const game = gameInMirasHut()
    executeCommands(game, ['talk to mira'])
    const second = executeCommands(game, ['talk to mira'])
    expect(second).toContain('a sprig of sage')
    expect(second).toContain("You've not been looking. Go on.")
    expect(second).not.toContain("Tell me what you've seen")
  })

  it('drops the opening narration after her fox kit remark', () => {
    const game = gameInMirasHut()
    executeCommands(game, ['talk to mira'])
    game.state.setStoryFlag(FLAG_FOX_KIT_FREED, true)
    const second = executeCommands(game, ['talk to mira'])
    expect(second).toContain(REMARK)
    expect(second).not.toContain('a sprig of sage')
    expect(second).toContain("You've not been looking. Go on.")
  })

  it.each([
    [[FLAG_INVESTIGATED_WITHERED_CROPS], 'the grey crops'],
    [[FLAG_VILLAGER_TALKED_TO], 'the hushed square'],
    [[FLAG_WELL_EXAMINED], 'the sour smell of the well'],
    [
      [FLAG_WELL_EXAMINED, FLAG_INVESTIGATED_WITHERED_CROPS],
      'the grey crops and the sour smell of the well',
    ],
    [
      [FLAG_VILLAGER_TALKED_TO, FLAG_INVESTIGATED_WITHERED_CROPS],
      'the grey crops and the hushed square',
    ],
    [
      [FLAG_WELL_EXAMINED, FLAG_VILLAGER_TALKED_TO],
      'the hushed square and the sour smell of the well',
    ],
  ])('names what he has seen, in fixed order, for %j', (flags, told) => {
    const game = gameInMirasHut()
    executeCommands(game, ['talk to mira'])
    for (const flag of flags) game.state.setStoryFlag(flag, true)
    const answer = executeCommands(game, ['talk to mira'])
    expect(answer).toContain('a sprig of sage')
    expect(answer).toContain(`You tell her about ${told}. She keeps tying.`)
    expect(answer).toContain(PART)
    expect(answer).not.toContain('rare flower')
    expect(game.state.getStoryFlag(FLAG_CONNECT_WITH_NATURE)).toBe(false)
  })

  it('drops the opening narration for a partial telling after her remark', () => {
    const game = gameInMirasHut()
    executeCommands(game, ['talk to mira'])
    game.state.setStoryFlag(FLAG_INVESTIGATED_WITHERED_CROPS, true)
    game.state.setStoryFlag(FLAG_FOX_KIT_FREED, true)
    const answer = executeCommands(game, ['talk to mira'])
    expect(answer).toContain(REMARK)
    expect(answer).not.toContain('a sprig of sage')
    expect(answer).toContain('You tell her about the grey crops.')
  })

  it('works out the same lines after a reload', () => {
    const game = gameInMirasHut()
    executeCommands(game, ['talk to mira'])
    game.state.setStoryFlag(FLAG_VILLAGER_TALKED_TO, true)
    const loaded = new Game([new Act1()])
    loaded.loadSaveData(game.toSaveData())
    expect(loaded.state.getStoryFlag(FLAG_MIRA_MET)).toBe(true)
    expect(executeCommands(loaded, ['talk to mira'])).toContain(
      'You tell her about the hushed square.',
    )
  })
})

describe('Mira hears whole words (rq-483a)', () => {
  it('leaves a longer word than the byword to her usual answers', () => {
    const response = gameInMirasHut().commandParser.parse(
      'say malakarian to mira',
    )

    expect(response).not.toContain('hands stop on the sage')
    expect(response).toContain('glances up from the herbs')
  })

  it('stops at the byword with an ending after an apostrophe', () => {
    const response = gameInMirasHut().commandParser.parse(
      "say Malakar's tower to mira",
    )

    expect(response).toContain('hands stop on the sage')
  })

  it('hears "dreamt" as a dream', () => {
    const response = gameInMirasHut().commandParser.parse(
      'say I dreamt of it to mira',
    )

    expect(response).toContain('Some dreams are worth keeping')
  })

  it.each(['dreamy', 'dreamer'])('does not hear "%s" as a dream', (words) => {
    const response = gameInMirasHut().commandParser.parse(
      ['say', words, 'to mira'].join(' '),
    )

    expect(response).not.toContain('Some dreams are worth keeping')
    expect(response).toContain('glances up from the herbs')
  })
})
