import { describe, expect, it } from 'vitest'
import { Game } from '@/engine'
import { executeCommands } from '@/testing/gameHelpers'
import { Act2 } from './Act2'
import {
  FLAG_CEDRIKS_HONOR_COMPLETED,
  FLAG_RESEARCHED_FAMILY_HERITAGE,
  FLAG_SPECTRAL_LIBRARIAN_FRIENDLY,
  MOMENT_LORE_CEDRIC,
  MOMENT_LORE_GRANT,
  MOMENT_LORE_LIBRARIAN,
  MOMENT_LORE_OATH,
} from './Act2StoryFlags'

/** An Act II game with Elior in the named room and `flag` set. */
function gameIn(room: string, flag: string): Game {
  const game = new Game([new Act2()])
  game.state.currentRoom = game.state.allRooms[room]
  game.state.setStoryFlag(flag, true)
  return game
}

describe('Act II lore moments (Steam achievements)', () => {
  it('records the grant and the oath when the Historians and the Herald say them', () => {
    const game = gameIn('GreatHall', FLAG_RESEARCHED_FAMILY_HERITAGE)
    expect(game.state.momentIds()).toEqual([])
    executeCommands(game, ['talk to historians'])
    expect(game.state.momentIds()).toEqual([MOMENT_LORE_GRANT])
    executeCommands(game, ['talk to court herald'])
    expect(game.state.momentIds()).toEqual([
      MOMENT_LORE_GRANT,
      MOMENT_LORE_OATH,
    ])
  })

  it("records the Librarian's and Sir Cedric's lines when said", () => {
    const library = gameIn('HiddenLibrary', FLAG_SPECTRAL_LIBRARIAN_FRIENDLY)
    executeCommands(library, ['talk to spectral librarian'])
    expect(library.state.momentIds()).toEqual([MOMENT_LORE_LIBRARIAN])
    const courtyard = gameIn('CastleCourtyard', FLAG_CEDRIKS_HONOR_COMPLETED)
    executeCommands(courtyard, ['talk to sir cedric'])
    expect(courtyard.state.momentIds()).toEqual([MOMENT_LORE_CEDRIC])
  })
})
