import { describe, expect, it } from 'vitest'
import { Game } from '@/engine'
import { executeCommands } from '@/testing/gameHelpers'
import { Act1 } from './Act1'
import {
  FLAG_FOUND_RUNE_TOKEN,
  FLAG_GRANDMOTHER_SAW_LOCKET,
  MOMENT_LORE_GRANDMOTHER,
  MOMENT_LORE_MARK,
  MOMENT_LORE_NAMING,
  MOMENT_LORE_RUMOUR,
  MOMENT_LORE_ROAD,
  MOMENT_STRANGER_AT_MILL,
} from './Act1StoryFlags'

/** An Act I game with Elior standing in the named room. */
function gameIn(room: string): Game {
  const game = new Game([new Act1()])
  game.state.currentRoom = game.state.allRooms[room]
  return game
}

describe('Act I optional moments (Steam achievements)', () => {
  it('records the naming only when the priest tells it, and the mark when examined', () => {
    const game = gameIn('VillageChapel')
    expect(game.state.momentIds()).toEqual([])
    executeCommands(game, ['examine mark over the door'])
    expect(game.state.momentIds()).toEqual([MOMENT_LORE_MARK])
    executeCommands(game, ['talk to priest', 'talk to priest'])
    expect(game.state.momentIds()).toEqual([
      MOMENT_LORE_MARK,
      MOMENT_LORE_NAMING,
    ])
  })

  it("records Tilda's moon rumour only when it is her seventh", () => {
    const game = gameIn('VillageSquare')
    executeCommands(game, Array(6).fill('talk to villager'))
    expect(game.state.momentIds()).not.toContain(MOMENT_LORE_RUMOUR)
    executeCommands(game, ['talk to villager'])
    expect(game.state.momentIds()).toContain(MOMENT_LORE_RUMOUR)
  })

  it('records the moor when the road is seen', () => {
    const game = gameIn('RoadToGreendale')
    expect(game.state.momentIds()).toEqual([])
    game.state.currentRoom.descriptionFor(game.state)
    expect(game.state.momentIds()).toContain(MOMENT_LORE_ROAD)
  })

  it("records Grandmother's moor line when she says it", () => {
    const game = gameIn('EliorsCottage')
    game.state.setStoryFlag(FLAG_GRANDMOTHER_SAW_LOCKET, true)
    executeCommands(game, ['talk to grandmother'])
    expect(game.state.momentIds()).toContain(MOMENT_LORE_GRANDMOTHER)
  })

  it('records the stranger when seen at the Old Mill, and keeps it through a save', () => {
    const game = gameIn('OldMill')
    game.state.setStoryFlag(FLAG_FOUND_RUNE_TOKEN, true)
    game.state.currentRoom.enterText(game.state)
    expect(game.state.momentIds()).toEqual([MOMENT_STRANGER_AT_MILL])
    const loaded = new Game([new Act1()])
    loaded.loadSaveData(game.toSaveData())
    expect(loaded.state.momentIds()).toEqual([MOMENT_STRANGER_AT_MILL])
  })
})
