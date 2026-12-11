import { describe, expect, it } from 'vitest'
import { Game } from '@/engine'
import { executeCommands } from '@/testing/gameHelpers'
import { Act3 } from './Act3'
import {
  FLAG_ACT3_DRAGONS_SCALE_ACQUIRED,
  MOMENT_LORE_DRAGON,
  MOMENT_LORE_NOTEBOOK,
  MOMENT_LORE_STELES,
  MOMENT_NOTEBOOK_READ,
} from './Act3StoryFlags'
import { CharredNotebook } from './items/CharredNotebook'

/** An Act III game with Elior in the named room. */
function gameIn(room: string): Game {
  const game = new Game([new Act3()])
  game.state.currentRoom = game.state.allRooms[room]
  return game
}

describe('Act III secret and lore moments (Steam achievements)', () => {
  it('records the notebook as a secret and a lore find when it is read, and not before', () => {
    const game = gameIn('MirrorTerraces')
    expect(game.state.momentIds()).toEqual([])
    new CharredNotebook().examine(game.state)
    expect(game.state.momentIds()).toEqual([
      MOMENT_NOTEBOOK_READ,
      MOMENT_LORE_NOTEBOOK,
    ])
  })

  it('records the steles when they are examined', () => {
    const game = gameIn('ShorelineMarkers')
    executeCommands(game, ['examine steles'])
    expect(game.state.momentIds()).toContain(MOMENT_LORE_STELES)
  })

  it("records the dragon's line only when it says it", () => {
    const game = gameIn('DragonsHall')
    executeCommands(game, ['talk to dragon'])
    expect(game.state.momentIds()).not.toContain(MOMENT_LORE_DRAGON)
    game.state.setStoryFlag(FLAG_ACT3_DRAGONS_SCALE_ACQUIRED, true)
    executeCommands(game, ['talk to dragon'])
    expect(game.state.momentIds()).toContain(MOMENT_LORE_DRAGON)
  })
})
