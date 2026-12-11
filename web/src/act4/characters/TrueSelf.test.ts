import { describe, it, expect } from 'vitest'
import { Game } from '@/engine'
import { Act4 } from '../Act4'
import { TrueSelf } from './TrueSelf'
import {
  FLAG_ACT4_JUSTICE_ENDING,
  FLAG_ACT4_REDEMPTION_ENDING,
  FLAG_ACT4_SACRIFICE_ENDING,
  FLAG_ACT4_TRUTH_TOLD,
  MOMENT_REFLECTION_TRUTH,
} from '../Act4StoryFlags'
import {
  expectDialogueSpeaker,
  expectMarkupWellFormed,
} from '@/testing/gameHelpers'

describe('TrueSelf', () => {
  it('answers to reflection and asks why Elior came', () => {
    const game = new Game([new Act4()])
    const self = new TrueSelf()
    expect(self.answersTo('reflection')).toBe(true)
    expect(self.answersTo('true self')).toBe(true)
    const talk = self.talkTo(game.state)
    expectDialogueSpeaker(talk, 'True Self')
    expect(talk).toContain(
      'You tell everyone you came for the king. Tell me the truth: why did you really come?',
    )
    expect(talk).not.toContain('You told Mira')
  })

  it.each([
    'the truth',
    'I will tell you the truth',
    'revenge',
    'I want vengeance',
  ])('takes %s as the truth', (words) => {
    const game = new Game([new Act4()])
    const told = new TrueSelf().sayTo(game.state, words)
    expect(told).toContain('[event]✦ Truth — this will be remembered[/event]')
    expect(game.state.getStoryFlag(FLAG_ACT4_TRUTH_TOLD)).toBe(true)
    expect(game.state.momentIds()).toContain(MOMENT_REFLECTION_TRUTH)
  })

  it.each([
    "I don't want revenge",
    'not the truth',
    'I never wanted vengeance',
  ])('does not take the denial %s as the truth', (words) => {
    const game = new Game([new Act4()])
    new TrueSelf().sayTo(game.state, words)
    expect(game.state.getStoryFlag(FLAG_ACT4_TRUTH_TOLD)).toBe(false)
    expect(game.state.hasVirtue('truth')).toBe(false)
  })

  it.each([
    'king',
    'for the king',
    'alden',
    'the truth is I came for the king',
    'not for revenge, for the king',
  ])('answers %s with the part of the truth it is', (words) => {
    const game = new Game([new Act4()])
    const answer = new TrueSelf().sayTo(game.state, words)
    expect(answer).toContain(
      'That is what you tell everyone. It is true. It is not all of it.',
    )
    expectDialogueSpeaker(answer, 'True Self')
    expect(game.state.hasVirtue('truth')).toBe(false)
  })

  it('takes revenge as the truth even when the king is named too', () => {
    const game = new Game([new Act4()])
    new TrueSelf().sayTo(game.state, 'I came for the king, and for revenge')
    expect(game.state.hasVirtue('truth')).toBe(true)
  })

  it('records the truth once, however it is typed', () => {
    const game = new Game([new Act4()])
    const self = new TrueSelf()
    const told = self.sayTo(game.state, ' "Truth" ')
    expect(told).toContain('[event]✦ Truth — this will be remembered[/event]')
    expectMarkupWellFormed(told)
    expect(game.state.getStoryFlag(FLAG_ACT4_TRUTH_TOLD)).toBe(true)
    expect(game.state.hasVirtue('truth')).toBe(true)
    const again = self.sayTo(game.state, 'truth')
    expect(again).toContain('has heard your truth')
    expect(again).not.toContain('will be remembered')
    expect(game.state.virtues).toEqual(['truth'])
  })

  it('accepts the truth with trailing punctuation', () => {
    const game = new Game([new Act4()])
    new TrueSelf().sayTo(game.state, '"truth."')
    expect(game.state.getStoryFlag(FLAG_ACT4_TRUTH_TOLD)).toBe(true)
  })

  it('waits at other words', () => {
    const game = new Game([new Act4()])
    const answer = new TrueSelf().sayTo(game.state, 'hello')
    expect(answer).toBe(
      '[failure][clue]The reflection waits. It has heard you say easier things than that.[/clue][/failure]',
    )
    expect(answer).not.toContain('shakes its head')
    expect(game.state.hasVirtue('truth')).toBe(false)
  })
})

describe('TrueSelf markup', () => {
  it('writes well-formed answers before and after the truth', () => {
    const game = new Game([new Act4()])
    const self = new TrueSelf()
    const answers = [self.examine(game.state), self.talkTo(game.state)]
    self.sayTo(game.state, 'truth')
    answers.push(self.talkTo(game.state), self.sayTo(game.state, 'truth'))
    for (const answer of answers) expectMarkupWellFormed(answer)
  })
})

describe('TrueSelf after an ending', () => {
  it.each([
    FLAG_ACT4_REDEMPTION_ENDING,
    FLAG_ACT4_JUSTICE_ENDING,
    FLAG_ACT4_SACRIFICE_ENDING,
  ])('looks back on what Elior told it after %s', (ending) => {
    const game = new Game([new Act4()])
    const self = new TrueSelf()
    game.state.setStoryFlag(FLAG_ACT4_TRUTH_TOLD, true)
    expect(self.talkTo(game.state)).toContain('when you stand before him')
    game.state.setStoryFlag(ending, true)
    const talk = self.talkTo(game.state)
    expect(talk).toContain(
      'You told me the truth. It is over now, and you are still you.',
    )
    expect(talk).not.toContain('when you stand before him')
    expectDialogueSpeaker(talk, 'True Self')
  })

  it('says the same when the truth is told only after the ending', () => {
    const game = new Game([new Act4()])
    const self = new TrueSelf()
    game.state.setStoryFlag(FLAG_ACT4_JUSTICE_ENDING, true)
    self.sayTo(game.state, 'truth')
    expect(self.talkTo(game.state)).toContain(
      'You told me the truth. It is over now, and you are still you.',
    )
  })
})
