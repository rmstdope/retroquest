import { describe, expect, it } from 'vitest'
import { failureReason } from './failure'

describe('failureReason (rq-doxb)', () => {
  it('gives the words of the first refusal in an answer, with its markup taken off', () => {
    expect(
      failureReason(
        "[failure]There is no '[item_name]hearth[/item_name]' here to take.[/failure]",
      ),
    ).toBe("There is no 'hearth' here to take.")
  })

  it('gives null for a clue, which is narration and not a refusal', () => {
    expect(
      failureReason('[failure][clue]Not into your bag yet.[/clue][/failure]'),
    ).toBeNull()
  })

  it('gives null for an answer that refuses nothing', () => {
    expect(failureReason('You take the bread.')).toBeNull()
    expect(failureReason('')).toBeNull()
  })
})
