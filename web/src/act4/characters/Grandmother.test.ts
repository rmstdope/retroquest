import { describe, it, expect } from 'vitest'
import { Game } from '@/engine'
import { Act4 } from '../Act4'
import {
  FLAG_ACT4_FIELD_GREEN,
  FLAG_ACT4_REDEMPTION_ENDING,
} from '../Act4StoryFlags'
import { AncientAmulet } from '../items/AncientAmulet'
import { NyxToken } from '../items/NyxToken'
import {
  executeCommands,
  expectDialogueSpeaker,
  expectNoStockReply,
} from '@/testing/gameHelpers'

/** A game with Elior home in Willowbrook Field after the Redemption ending. */
function inField(): Game {
  const act = new Act4()
  act.musicFile = ''
  const game = new Game([act])
  game.state.setStoryFlag(FLAG_ACT4_REDEMPTION_ENDING, true)
  game.state.currentRoom = game.state.allRooms.WillowbrookField
  return game
}

describe('Grandmother at the gate', () => {
  it.each([
    ['you knew', 'I did. Every day of it.'],
    ['i love you', 'Hush. I know you do.'],
    ['welcome home', 'That is my line, dear. Welcome home.'],
    ['i forgive you', 'I did not ask it of you.'],
    ['you should have told me', 'I promised her, and I should have told you'],
    ['the weather', 'The bread will keep.'],
  ])('answers "%s" in her own words', (words, line) => {
    const answer = executeCommands(inField(), [`say ${words} to grandmother`])
    expect(answer).toContain(line)
    expectDialogueSpeaker(answer, 'Grandmother')
    expectNoStockReply(answer)
  })

  it('takes turns with her deflections', () => {
    const game = inField()
    expect(executeCommands(game, ['say thank you to grandmother'])).toContain(
      'Tell me at the table, dear.',
    )
    expect(executeCommands(game, ['say thank you to grandmother'])).toContain(
      'Later, dear. The field first.',
    )
  })

  it('takes neither the amulet nor the token, and says why', () => {
    const game = inField()
    game.state.inventory.push(new AncientAmulet(), new NyxToken())
    const amulet = executeCommands(game, [
      'use ancient amulet with grandmother',
    ])
    expect(amulet).toContain('That was never mine to hold')
    expectNoStockReply(amulet)
    const token = executeCommands(game, ["use nyx's token with grandmother"])
    expect(token).toContain('Someone in that hedge')
    expectNoStockReply(token)
    expect(game.state.inventory.some((i) => i instanceof AncientAmulet)).toBe(
      true,
    )
    expect(game.state.inventory.some((i) => i instanceof NyxToken)).toBe(true)
  })
})

describe('Grandmother once the field is green', () => {
  /** A finished game: Elior in the field, and the field green. */
  function inGreenField(): Game {
    const game = inField()
    game.state.setStoryFlag(FLAG_ACT4_FIELD_GREEN, true)
    return game
  }

  it('gives the message without sending Elior to the field', () => {
    const game = inGreenField()
    const first = executeCommands(game, ['talk to grandmother'])
    expect(first).toContain(
      'Resting. Good. Then so can we. Go on, dear. The bread will keep.',
    )
    expect(first).not.toContain('The field first')
    const later = executeCommands(game, ['talk to grandmother'])
    expect(later).toContain('Go on, dear. The bread will keep.')
    expect(later).not.toContain('The field first')
    expectDialogueSpeaker(later, 'Grandmother')
  })

  it('has only the table to put off other words to', () => {
    const game = inGreenField()
    for (let turn = 0; turn < 3; turn++) {
      const answer = executeCommands(game, ['say thank you to grandmother'])
      expect(answer).toContain('Tell me at the table, dear.')
      expect(answer).not.toContain('The field first')
    }
  })
})
