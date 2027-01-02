import { describe, it, expect } from 'vitest'
import { Game, GameRunState, dialogue } from '@/engine'
import { appliedPatchIds } from '@/lantern/roomPatchState'
import { Act4 } from '../Act4'
import { Grow } from '../spells/Grow'
import { ACT4_GOLDEN_PATH } from '../Act4GoldenPath'
import {
  FLAG_ACT4_CAPTAIN_APOLOGY_HEARD,
  FLAG_ACT4_CEDRIC_FORGAVE,
  FLAG_ACT4_ELENA_MESSAGE_HEARD,
  FLAG_ACT4_FIELD_GREEN,
  FLAG_ACT4_MALAKAR_MESSAGE_HEARD,
  VIRTUE_SELFLESS,
  VIRTUE_TRUTH,
} from '../Act4StoryFlags'
import {
  executeCommands,
  expectCurrentRoom,
  expectStoryFlag,
} from '@/testing/gameHelpers'

const ARCH_LINE =
  'Behind the throne an arch you had not noticed stands open. Beyond it, far off, the road runs home.'
const KNEEL_REMEMBER =
  'You kneel at the edge of the field. Your hands remember the spell you read from a stone in the glade, the one that was always yours.'
const KNEEL_KEPT =
  'You kneel at the edge of the field. The one spell you kept stirs in your hands, small and certain.'
const ARCH_SENTENCE = 'Behind the throne an arch stands open on the road home.'
const AMULET_STEP = ACT4_GOLDEN_PATH.indexOf('use ancient amulet') + 1

const MIRA_ELENA_TOLD =
  'You tell her, too, what the Sorceress asked you to carry: that she is sorry, and that Elena should hear it.'
const MIRA_ELENA_ANSWER =
  'Elena. I am going back through Greendale; I owe Lyria an answer to a letter. I will tell her.'
const CEDRIC_OLD =
  'I have walked a long way beside you. This is a good place to stop.'
const CEDRIC_FORGAVE =
  'The knight in grey said his piece to my face. I forgave him. I find I meant it.'
const CAPTAIN_TOLD =
  "You give him the captain of the guard's apology, for ever doubting him."
const CAPTAIN_ANSWER =
  'He had the gate that night, and I had the wall. I never blamed him. I am glad he remembers.'
/** Sir Cedric's first talk at home when Elior never heard the captain. */
const CEDRIC_FIRST = [
  'The knight in grey said his piece to my face. I have not forgiven him. Not yet.',
  'He looks out over the field for a while.',
  CEDRIC_OLD,
]

type Ending = 'redemption' | 'justice' | 'sacrifice'

/** A game at the end of the chosen ending, in the Throne Chamber. */
function ended(
  ending: Ending,
  restWarriors = false,
): { game: Game; text: string } {
  const game = new Game([new Act4()])
  game.newTurn()
  game.newTurn()
  const redeemAt = ACT4_GOLDEN_PATH.indexOf('say redemption to knight') + 1
  executeCommands(game, ACT4_GOLDEN_PATH.slice(0, redeemAt))
  if (restWarriors)
    executeCommands(game, ["cast redemption's light on ghostly warriors"])
  executeCommands(game, ACT4_GOLDEN_PATH.slice(redeemAt, AMULET_STEP))
  const virtue = ending === 'sacrifice' ? VIRTUE_SELFLESS : VIRTUE_TRUTH
  let text: string
  if (ending === 'redemption') {
    text = executeCommands(game, [
      'use lifelight elixir on malakar',
      'say forgiveness to malakar',
      'cast forgiveness on wound',
    ])
  } else {
    game.state.addVirtue(virtue)
    game.state.addVirtue(virtue)
    executeCommands(game, [
      'use lifelight elixir on prison',
      `say ${ending} to malakar`,
    ])
    text = executeCommands(game, ['use ancient amulet on wound'])
  }
  return { game, text }
}

function home(ending: Ending): Game {
  const { game } = ended(ending)
  executeCommands(game, ['north'])
  return game
}

function reload(game: Game): void {
  expect(game.loadSaveData(game.toSaveData())).toContain(
    'Game loaded successfully.',
  )
}

describe('the arch', () => {
  it('is refused before the ending', () => {
    const game = new Game([new Act4()])
    executeCommands(game, ACT4_GOLDEN_PATH.slice(0, AMULET_STEP))
    expect(executeCommands(game, ['north'])).toContain("You can't go that way.")
    expect(game.state.currentRoom.describe(game.state)).not.toContain('arch')
  })

  for (const ending of ['redemption', 'justice', 'sacrifice'] as const) {
    it(`opens with the ${ending} ending, and stays through a reload`, () => {
      const { game, text } = ended(ending)
      expect(text.trimEnd().endsWith(ARCH_LINE)).toBe(true)
      const look = game.state.currentRoom.describe(game.state)
      expect(look).toContain(`${ARCH_SENTENCE}\n`)
      expect(look).toContain('[exits]north[/exits] (the way home)')
      expect(look).toContain('[exits]south[/exits]')
      reload(game)
      expect(game.state.currentRoom.describe(game.state)).toContain(
        '[exits]north[/exits] (the way home)',
      )
      expect(game.state.currentRoom.descriptionFor(game.state)).toContain(
        ARCH_SENTENCE,
      )
    })
  }
})

describe('the farewell', () => {
  for (const ending of ['redemption', 'justice', 'sacrifice'] as const) {
    it(`says "proud of her" in the ${ending} ending`, () => {
      const { text } = ended(ending)
      expect(text).toContain(
        'The ward is finished, and so are we. Tell your grandmother we are proud of her. Tell her we are resting.',
      )
    })
  }
})

describe('Willowbrook Field', () => {
  it('is reached by a walk home, and teaches grow after Redemption or Justice', () => {
    for (const ending of ['redemption', 'justice'] as const) {
      const { game } = ended(ending)
      expect(game.state.knownSpells.map((s) => s.id)).not.toContain('grow')
      const text = executeCommands(game, ['north'])
      expect(text).toContain(
        'You walk out of the fortress and do not look back.',
      )
      expect(text).toContain(KNEEL_REMEMBER)
      expect(text).toContain('You have learned [spell_name]Grow[/spell_name].')
      expect(text).not.toContain('grow spell!')
      expect(text).not.toContain('[event]You remember')
      expectCurrentRoom(game.state, 'Willowbrook Field')
      expect(game.state.knownSpells.map((s) => s.id)).toContain('grow')
    }
  })

  it('remembers whether the field was watered in Act I, between the walk and the song', () => {
    const untouched = ended('redemption')
    const dry = executeCommands(untouched.game, ['north'])
    expect(dry).toContain('Nobody has touched it since you left.')
    expect(dry).not.toContain('Grandmother tried.')

    const watered = ended('sacrifice')
    watered.game.state.setStoryFlag('vegetable_field_watered', true)
    const text = executeCommands(watered.game, ['north'])
    const walk = text.indexOf('your own field.')
    const since = text.indexOf(
      'The field you watered once went grey again after you left. Grandmother tried.',
    )
    const song = text.indexOf('At the gate Grandmother is humming')
    expect(since).toBeGreaterThan(walk)
    expect(song).toBeGreaterThan(since)
    expect(text).not.toContain('Nobody has touched it')
  })

  it('keeps the spell after Sacrifice, with a different line and no event', () => {
    const { game } = ended('sacrifice')
    const text = executeCommands(game, ['north'])
    expect(text).toContain(KNEEL_KEPT)
    expect(text).not.toContain(
      'You have learned [spell_name]Grow[/spell_name].',
    )
    expect(game.state.knownSpells.map((s) => s.id)).toEqual(['grow'])
  })

  it('shows the field, its four companions and no exits', () => {
    const game = home('redemption')
    const look = game.state.currentRoom.describe(game.state)
    expect(look).toContain('rows of withered crops under a pale sky')
    expect(look).toContain(
      'Characters present: [character_name]Grandmother[/character_name], [character_name]Mira[/character_name], [character_name]Sir Cedric[/character_name], [character_name]Nyx[/character_name]',
    )
    expect(look).not.toContain('Exits:')
  })

  it('refuses every direction gently', () => {
    const game = home('justice')
    for (const dir of ['south', 'north', 'east', 'west']) {
      expect(executeCommands(game, [dir])).toContain(
        'You are home. There is nowhere else you need to go.',
      )
    }
    expectCurrentRoom(game.state, 'Willowbrook Field')
  })

  it('does not repeat the arrival on look or after a reload, and still casts', () => {
    const game = home('redemption')
    reload(game)
    expectCurrentRoom(game.state, 'Willowbrook Field')
    expect(game.state.knownSpells.map((s) => s.id)).toContain('grow')
    expect(executeCommands(game, ['look'])).not.toContain('You remember')
    expectStoryFlag(game.state, FLAG_ACT4_FIELD_GREEN, false)
    expect(executeCommands(game, ['cast grow'])).toContain(
      'You press your hands into the dry earth',
    )
  })
})

describe('the cradle song at the gate', () => {
  const GATE =
    'At the gate Grandmother is humming to herself: a slow tune that climbs three notes and settles home again. You are humming it with her before you know it. She stops.'

  for (const ending of ['redemption', 'justice', 'sacrifice'] as const) {
    it(`is sung on arrival after the ${ending} ending, between the walk and the kneel`, () => {
      const { game } = ended(ending)
      const text = executeCommands(game, ['north'])
      const walk = text.indexOf('your own field.')
      const gate = text.indexOf(GATE)
      const kneel = text.indexOf('You kneel at the edge of the field.')
      expect(gate).toBeGreaterThan(walk)
      expect(kneel).toBeGreaterThan(gate)
      expect(executeCommands(game, ['look'])).not.toContain('Hush')
    })
  }

  it('has no song in the Sacrifice Throne Chamber', () => {
    expect(ended('sacrifice').text).not.toContain('Hush')
  })

  it('has Grandmother name the song on the first talk only', () => {
    const game = home('justice')
    const first = executeCommands(game, ['talk to grandmother'])
    expect(first).toContain("Your mother's. I didn't think you'd remember.")
    expect(
      first.startsWith(
        '[character_name]Grandmother[/character_name]\n[dialogue]Your mother',
      ),
    ).toBe(true)
    expect(executeCommands(game, ['talk to grandmother'])).not.toContain(
      'Your mother',
    )
  })
})

describe('the companions', () => {
  it('Grandmother tells the message first, then her short line', () => {
    const game = home('redemption')
    const first = executeCommands(game, ['talk to grandmother'])
    expect(first).toContain('You saw them. I can see it in your face.')
    expect(first).toContain(
      dialogue('Elior', 'You knew.') + '\nIt is not a question.',
    )
    expect(first).toContain(
      'I knew. She made me promise, the night she went. I have not slept a whole night since.',
    )
    expect(first.indexOf('You knew')).toBeLessThan(
      first.indexOf('I knew. She made me promise'),
    )
    expect(first.indexOf('I knew. She made me promise')).toBeLessThan(
      first.indexOf('You tell her what they said'),
    )
    expect(first).toContain(
      'You tell her what they said: that they are proud of her, that they are resting.',
    )
    expect(first).toContain(
      'Resting. Good. Then so can we. Go on, dear. The field first. The bread will keep.',
    )
    reload(game)
    const later = executeCommands(game, ['talk to grandmother'])
    expect(later).toContain(
      'Go on, dear. The field first. The bread will keep.',
    )
    expect(later).not.toContain('You saw them')
  })

  it('Mira follows the ending and passes on no message Elior never heard', () => {
    const endingLines = {
      redemption: 'Himself. Then I will go and see him, one day. Not yet.',
      justice:
        'Good. And I am sorry, both at once. He taught me my first spell.',
      sacrifice:
        'All of it? Oh, Elior. Then I will teach you herbs, the slow way, if you want to learn.',
    }
    for (const ending of Object.keys(endingLines) as Ending[]) {
      const game = home(ending)
      const first = executeCommands(game, ['talk to mira'])
      expect(first).toContain(endingLines[ending])
      expect(first).not.toContain(MIRA_ELENA_TOLD)
      expect(first).not.toContain('teach you again')
      expect(first).not.toContain('what Malakar said')
    }
    expect(executeCommands(home('redemption'), ['talk to mira'])).toContain(
      'You tell her Malakar is himself again, and alive.',
    )
  })

  it("Mira hears Malakar's and Elena's messages once Elior heard them", () => {
    const endingLines = {
      redemption: 'He remembers. Then I will go and see him, one day. Not yet.',
      justice:
        'Good. And I am sorry, both at once. He taught me my first spell.',
      sacrifice:
        'All of it? Oh, Elior. Then I will teach you herbs, the slow way, if you want to learn.',
    }
    for (const ending of Object.keys(endingLines) as Ending[]) {
      const game = home(ending)
      game.state.setStoryFlag(FLAG_ACT4_MALAKAR_MESSAGE_HEARD, true)
      game.state.setStoryFlag(FLAG_ACT4_ELENA_MESSAGE_HEARD, true)
      const first = executeCommands(game, ['talk to mira'])
      expect(first).toContain(endingLines[ending])
      expect(first.indexOf(endingLines[ending])).toBeLessThan(
        first.indexOf(MIRA_ELENA_TOLD),
      )
      expect(first.indexOf(MIRA_ELENA_ANSWER)).toBeGreaterThan(
        first.indexOf(MIRA_ELENA_TOLD),
      )
      reload(game)
      const later = executeCommands(game, ['talk to mira'])
      expect(later).toContain(endingLines[ending])
      expect(later).not.toContain(MIRA_ELENA_TOLD)
    }
  })

  it("Sir Cedric gets the captain's apology only if Elior heard it", () => {
    const game = home('justice')
    game.state.setStoryFlag(FLAG_ACT4_CAPTAIN_APOLOGY_HEARD, true)
    const first = executeCommands(game, ['talk to sir cedric'])
    const order = [
      CAPTAIN_TOLD,
      CAPTAIN_ANSWER,
      'And the knight in grey said his piece to my face. I have not forgiven him. Not yet.',
      CEDRIC_OLD,
    ].map((line) => first.indexOf(line))
    expect(order.every((i) => i >= 0)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(first).not.toContain('Later.')
    expect(first).not.toContain('youngest on the walls')
  })

  it('Sir Cedric says his piece once, then keeps his old line', () => {
    for (const ending of ['redemption', 'justice', 'sacrifice'] as const) {
      const game = home(ending)
      const first = executeCommands(game, ['talk to sir cedric'])
      let at = -1
      for (const line of CEDRIC_FIRST) {
        const next = first.indexOf(line)
        expect(next).toBeGreaterThan(at)
        at = next
      }
      expect(first).not.toContain(CAPTAIN_TOLD)
      expect(first).not.toContain('And the knight')
      expect(first).not.toContain('Tell me where he is')
      expect(first).not.toContain('what the knight in grey said')
      reload(game)
      for (let i = 0; i < 2; i++) {
        const later = executeCommands(game, ['talk to cedric'])
        expect(later).toContain(CEDRIC_OLD)
        expect(later).not.toContain('The knight in grey')
      }
    }
  })

  it('Sir Cedric forgives after the real cast in the hall, then says so at home', () => {
    const { game } = ended('justice', true)
    executeCommands(game, ['north'])
    expectStoryFlag(game.state, FLAG_ACT4_CEDRIC_FORGAVE)
    const first = executeCommands(game, ['talk to cedric'])
    expect(first).toContain(CEDRIC_FORGAVE)
    expect(first).not.toContain('Not yet')
  })

  it('Sir Cedric says he forgave the knight when he did', () => {
    const game = home('justice')
    game.state.setStoryFlag(FLAG_ACT4_CEDRIC_FORGAVE, true)
    const first = executeCommands(game, ['talk to cedric'])
    expect(first).toContain(CEDRIC_FORGAVE)
    expect(first).not.toContain('Not yet')
    expect(first).not.toContain('what the knight in grey said')
    expect(first.indexOf(CEDRIC_FORGAVE)).toBeLessThan(
      first.indexOf(CEDRIC_OLD),
    )
  })

  it('Nyx answers with a touch before the cast', () => {
    const game = home('justice')
    for (let i = 0; i < 2; i++) {
      expect(executeCommands(game, ['talk to nyx'])).toContain(
        'The little light brushes your cheek, warm, and settles back into the hedge.',
      )
    }
  })
})

describe('casting grow at home', () => {
  it('refuses the companions by name', () => {
    const game = home('redemption')
    expect(executeCommands(game, ['cast grow on grandmother'])).toContain(
      'Grow is for the field, not for people.',
    )
    expect(executeCommands(game, ['cast grow on sir cedric'])).toContain(
      'Grow is for the field, not for people.',
    )
    expectStoryFlag(game.state, FLAG_ACT4_FIELD_GREEN, false)
  })

  for (const cast of [
    'cast grow',
    'cast grow on field',
    'cast grow on crops',
  ]) {
    it(`"${cast}" greens the field and ends the act`, () => {
      const game = home('sacrifice')
      const text = executeCommands(game, [cast])
      expect(text).not.toContain('You cast')
      expect(text).toContain('Green runs out from your fingers along the rows.')
      const order = [
        'the whole field breathes out at once.',
        'Across the village, the chapel bell rings once, with no hand on the rope.',
        'That is the third time. The first was for her, the night she went. The second was for you, the morning you left. I do not know who this one is for.',
        'You do.',
        'In the hedge the little light brightens. For the last time you hear Nyx, very small:',
        'Power follows purpose; purpose follows truth.',
        'Grandmother opens the gate.',
        'Welcome home, Elior.',
        'That night the moor water holds two moons again.',
      ].map((line) => text.indexOf(line))
      expect(order[0]).toBeGreaterThanOrEqual(0)
      expect(order).toEqual([...order].sort((x, y) => x - y))
      expect(
        text
          .trimEnd()
          .endsWith('That night the moor water holds two moons again.'),
      ).toBe(true)
      expectStoryFlag(game.state, FLAG_ACT4_FIELD_GREEN, true)
      game.newTurn()
      expect(game.runState).toBe(GameRunState.GameOver)
    })
  }

  for (const ending of ['redemption', 'justice', 'sacrifice'] as const) {
    it(`closes the ${ending} ending on the moor, after Grandmother's welcome`, () => {
      const text = executeCommands(home(ending), ['cast grow'])
      expect(text.indexOf('Welcome home, Elior.')).toBeGreaterThan(-1)
      expect(text.trimEnd()).toMatch(
        /Welcome home, Elior\.\[\/dialogue\]\nThat night the moor water holds two moons again\.$/,
      )
    })
  }

  it('names the ending on the complete page', () => {
    const hooks: Record<Ending, string> = {
      redemption: 'Malakar is himself again. And Elior is home.',
      justice:
        'Malakar is sealed away, and the kingdom is set right. Elior is home.',
      sacrifice:
        "Elior gave his parents' gift away and kept the one spell that was his. He is home.",
    }
    for (const ending of Object.keys(hooks) as Ending[]) {
      const game = home(ending)
      executeCommands(game, ['cast grow'])
      game.newTurn()
      const page = game.getActCompleteText() ?? ''
      expect(page.startsWith(hooks[ending])).toBe(true)
      expect(page).toContain('the road ends with it.')
    }
  })

  it('leaves other spells working after Redemption, and gone after Sacrifice', () => {
    expect(executeCommands(home('redemption'), ['cast bless'])).not.toContain(
      'That magic is gone from you now.',
    )
    expect(executeCommands(home('sacrifice'), ['cast bless'])).toContain(
      'That magic is gone from you now.',
    )
  })

  it('does not change grow elsewhere in the fortress', () => {
    const { game } = ended('sacrifice')
    expect(executeCommands(game, ['cast grow'])).toContain(
      'Nothing here was waiting for it.',
    )
  })
})

describe('more of the field', () => {
  it('answers to Cedric and refuses grow for every companion', () => {
    const game = home('justice')
    expect(executeCommands(game, ['talk to cedric'])).toContain(
      'good place to stop',
    )
    for (const name of ['Mira', 'Nyx', 'Cedric']) {
      expect(executeCommands(game, [`cast grow on ${name}`])).toContain(
        'Grow is for the field, not for',
      )
    }
    expectStoryFlag(game.state, FLAG_ACT4_FIELD_GREEN, false)
  })

  it('finds no field to grow in the fortress', () => {
    const { game } = ended('redemption')
    game.state.learnSpell(new Grow())
    expect(executeCommands(game, ['cast grow on field'])).toContain(
      "You don't see a 'field'",
    )
  })

  it('keeps the ending for Mira and the last page through a reload', () => {
    for (const ending of ['redemption', 'sacrifice'] as const) {
      const game = home(ending)
      reload(game)
      expectCurrentRoom(game.state, 'Willowbrook Field')
      expect(game.state.knownSpells.map((s) => s.id)).toContain('grow')
      expect(executeCommands(game, ['talk to mira'])).toContain(
        ending === 'redemption' ? 'see him, one day' : 'teach you herbs',
      )
      executeCommands(game, ['cast grow'])
      reload(game)
      game.newTurn()
      expect(game.getActCompleteText()).toContain('is home.')
    }
  })
})

describe('the field itself (rq-xrtb)', () => {
  const WITHERED =
    'Row after row of withered crops, the earth between them cracked and grey. You have worked these rows since you could walk.'

  it('answers examine field and examine crops in-world', () => {
    const game = home('redemption')
    expect(executeCommands(game, ['examine field'])).toBe(WITHERED)
    expect(executeCommands(game, ['examine crops'])).toBe(WITHERED)
  })

  it('still ends the story when grow is cast on the field item', () => {
    const game = home('sacrifice')
    expect(executeCommands(game, ['cast grow on field'])).toContain(
      'You press your hands into the dry earth',
    )
    expectStoryFlag(game.state, FLAG_ACT4_FIELD_GREEN, true)
  })

  it('gives a save made before the field could be looked at its field back', () => {
    const game = home('justice')
    game.state.currentRoom.removeItem('field')
    reload(game)
    expect(executeCommands(game, ['examine field'])).toBe(WITHERED)
  })
})

describe('the field after the story (rq-9t0c)', () => {
  const GREEN_ROOM = 'rows of green crops under a pale sky'
  const GREEN_FIELD =
    'Row after row of green leaves, the earth between them dark and soft. You have worked these rows since you could walk.'

  for (const cast of ['cast grow', 'cast grow on field']) {
    it(`shows the field green when a game finished with "${cast}" is loaded`, () => {
      const game = home('redemption')
      executeCommands(game, [cast])
      reload(game)
      const look = game.state.currentRoom.describe(game.state)
      expect(look).toContain(GREEN_ROOM)
      expect(look).not.toContain('withered')
      expect(executeCommands(game, ['examine field'])).toBe(GREEN_FIELD)
    })
  }

  it('lays the green field patch over the picture only once grow is cast', () => {
    const game = home('redemption')
    const applied = (): string[] =>
      appliedPatchIds(new Act4(), 'WillowbrookField', game.state)
    expect(applied()).not.toContain('field-green')
    executeCommands(game, ['cast grow'])
    reload(game)
    expect(applied()).toContain('field-green')
  })
})
