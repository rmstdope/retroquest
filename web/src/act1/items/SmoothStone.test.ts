import { describe, it, expect, beforeEach } from 'vitest'
import { Game } from '@/engine'
import { executeCommands } from '@/testing/gameHelpers'
import { Act1 } from '../Act1'
import { BrokenShovel } from './BrokenShovel'
import { MothersLetter } from './MothersLetter'
import { SmoothStone } from './SmoothStone'
import {
  FLAG_FISHERMAN_TOLD_OF_TIN,
  FLAG_FOUND_MOTHERS_LETTER,
} from '../Act1StoryFlags'

/** How many mother's letters lie at the Riverbank. */
function lettersInRoom(game: Game): number {
  return game.state.allRooms.Riverbank.items.filter(
    (item) => item instanceof MothersLetter,
  ).length
}

describe('SmoothStone', () => {
  let game: Game

  beforeEach(() => {
    game = new Game([new Act1()])
    game.state.currentRoom = game.state.allRooms.Riverbank
    game.state.addItemToInventory(new BrokenShovel())
  })

  describe('before the fisherman has told of the tin', () => {
    it('is lifted and set back when taken, and nothing is found', () => {
      const response = executeCommands(game, ['take smooth stone'])

      expect(response).toContain('set it back')
      expect(game.state.getStoryFlag(FLAG_FOUND_MOTHERS_LETTER)).toBe(false)
      expect(lettersInRoom(game)).toBe(0)
    })

    it('turns up nothing when the shovel is used with it', () => {
      const response = executeCommands(game, [
        'use broken shovel with smooth stone',
      ])

      expect(response).toContain("can't use")

      expect(game.state.getStoryFlag(FLAG_FOUND_MOTHERS_LETTER)).toBe(false)
      expect(lettersInRoom(game)).toBe(0)
    })
  })

  describe('after the fisherman has told of the tin', () => {
    beforeEach(() => {
      game.state.setStoryFlag(FLAG_FISHERMAN_TOLD_OF_TIN, true)
    })

    it('finds the tin when the stone is taken', () => {
      const response = executeCommands(game, ['take smooth stone'])

      expect(response).toContain('small tin')
      expect(game.state.getStoryFlag(FLAG_FOUND_MOTHERS_LETTER)).toBe(true)
      expect(lettersInRoom(game)).toBe(1)
    })

    it('finds the tin when the shovel is used with the stone', () => {
      const response = executeCommands(game, [
        'use broken shovel with smooth stone',
      ])

      expect(response).toContain('small tin')
      expect(game.state.getStoryFlag(FLAG_FOUND_MOTHERS_LETTER)).toBe(true)
      expect(lettersInRoom(game)).toBe(1)
    })

    it('finds the tin only once, however it is looked for', () => {
      executeCommands(game, [
        'take smooth stone',
        'use broken shovel with smooth stone',
        'search',
        'take smooth stone',
      ])

      expect(lettersInRoom(game)).toBe(1)
    })

    it('is no longer described as never moved once the tin is dug out', () => {
      const before = executeCommands(game, ['examine smooth stone'])
      expect(before).toContain('as if it has always been there')

      const after = executeCommands(game, [
        'take smooth stone',
        'examine smooth stone',
      ])

      expect(after).not.toContain('as if it has always been there')
      expect(after).toContain('dug')
    })

    it('stays at the bend after the tin is found', () => {
      const response = executeCommands(game, ['search', 'take smooth stone'])

      expect(response).toContain('set it back')
      expect(game.state.allRooms.Riverbank.items.map((i) => i.name)).toContain(
        'smooth stone',
      )
    })
  })

  describe('when used', () => {
    /** The answer to `command` after `before`, from the Riverbank of a fresh game. */
    function answer(before: string[], told: boolean, command: string): string {
      const fresh = new Game([new Act1()])
      fresh.state.currentRoom = fresh.state.allRooms.Riverbank
      fresh.state.setStoryFlag(FLAG_FISHERMAN_TOLD_OF_TIN, told)
      executeCommands(fresh, before)
      return executeCommands(fresh, [command])
    }

    it.each([
      ['before the fisherman has told of the tin', [], false, 'set it back'],
      ['after he has told of it', [], true, 'small tin'],
      ['once the tin is dug out', ['search'], true, 'set it back'],
    ])('answers as when taken %s', (_state, before, told, expected) => {
      const used = answer(before, told, 'use smooth stone')

      expect(used).toContain(expected)
      expect(used).toBe(answer(before, told, 'take smooth stone'))
    })

    it('uncovers the tin once the fisherman has told of it', () => {
      game.state.setStoryFlag(FLAG_FISHERMAN_TOLD_OF_TIN, true)

      executeCommands(game, ['use smooth stone'])

      expect(game.state.getStoryFlag(FLAG_FOUND_MOTHERS_LETTER)).toBe(true)
      expect(lettersInRoom(game)).toBe(1)
    })

    it('uncovers nothing from the bag of an older save, away from the bend', () => {
      game.state.setStoryFlag(FLAG_FISHERMAN_TOLD_OF_TIN, true)
      const room = game.state.allRooms.Riverbank
      const [stone] = room.items.splice(
        room.items.findIndex((item) => item instanceof SmoothStone),
        1,
      )
      game.state.addItemToInventory(stone)
      game.state.currentRoom = game.state.allRooms.ForestPath

      const response = executeCommands(game, ['use smooth stone'])

      expect(response).toContain("can't use")
      expect(game.state.getStoryFlag(FLAG_FOUND_MOTHERS_LETTER)).toBe(false)
    })
  })
})
