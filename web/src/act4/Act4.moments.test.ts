import { describe, expect, it } from 'vitest'
import { Game } from '@/engine'
import { Act4 } from './Act4'
import {
  FLAG_ACT4_THRONE_BARGAIN_SEEN,
  MOMENT_BARGAIN,
  MOMENT_LORE_GATES,
  MOMENT_NYX_GIFTS,
} from './Act4StoryFlags'
import { Nyx } from './characters/Nyx'
import { ForestHeartCrystal } from './items/ForestHeartCrystal'
import { NyxToken } from './items/NyxToken'

describe('Act IV secret and lore moments (Steam achievements)', () => {
  it('records the moor when the gates are seen', () => {
    const game = new Game([new Act4()])
    game.state.currentRoom = game.state.allRooms.FortressGates
    expect(game.state.momentIds()).toEqual([])
    game.state.currentRoom.descriptionFor(game.state)
    expect(game.state.momentIds()).toEqual([MOMENT_LORE_GATES])
  })

  it("records Nyx's gifts only when the second is given back", () => {
    const game = new Game([new Act4()])
    const nyx = new Nyx()
    nyx.giveItem(game.state, new NyxToken())
    expect(game.state.momentIds()).toEqual([])
    nyx.giveItem(game.state, new ForestHeartCrystal())
    expect(game.state.momentIds()).toEqual([MOMENT_NYX_GIFTS])
  })
})

describe('a save made before moments were recorded', () => {
  it('gets the moments its flags already say happened, on load', () => {
    const game = new Game([new Act4()])
    game.state.setStoryFlag(FLAG_ACT4_THRONE_BARGAIN_SEEN, true)
    game.state.moments = []
    const loaded = new Game([new Act4()])
    loaded.loadSaveData(game.toSaveData())
    expect(loaded.state.momentIds()).toEqual([MOMENT_BARGAIN])
  })
})
