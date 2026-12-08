import { describe, it, expect } from 'vitest'
import { Lantern } from '../items/Lantern'
import { Game, GameController } from '@/engine'
import { Act1 } from '../Act1'
import { executeCommands } from '@/testing/gameHelpers'

/** A new Act I game standing in Elior's Cottage. */
function inCottage(): Game {
  const game = new Game([new Act1()])
  game.state.currentRoom = game.state.allRooms.EliorsCottage
  return game
}

/** The sentence of the cottage's room card that names Grandmother. */
function grandmotherSentence(game: Game = inCottage()): string {
  const text = new GameController(game).getRoomDescription()
  const sentence = text
    .split(/(?<=[.!?])\s+/)
    .find((s) => s.includes('Grandmother'))
  if (sentence === undefined) throw new Error('Grandmother is not described')
  return sentence
}

describe("Elior's Cottage room card", () => {
  it('shows Grandmother up and baking, as her own lines have her', () => {
    const sentence = grandmotherSentence()
    expect(sentence).not.toMatch(/\b(chair|sits?|sitting|seated)\b/i)
    expect(sentence).toMatch(/bread/i)
  })
})

describe("Elior's Cottage hearth", () => {
  function cottage(): Game {
    const game = new Game([new Act1()])
    game.state.currentRoom = game.state.allRooms.EliorsCottage
    return game
  }

  it('can be examined, and answers about the hearth', () => {
    const answer = cottage().examine('hearth')
    expect(answer).not.toContain("You don't see")
    expect(answer).toMatch(/hearth/i)
  })

  it('is scenery that stays put, and leaves the journal hidden', () => {
    const game = cottage()
    game.examine('hearth')
    expect(game.examine('journal')).toContain("You don't see a 'journal'")
    expect(game.state.currentRoom.getItemByName('hearth')).not.toBeNull()
  })

  it('is restored in a save made before it existed', () => {
    const game = cottage()
    const room = game.state.allRooms.EliorsCottage
    room.items = room.items.filter((item) => item.name !== 'hearth')
    new Act1().afterLoad(game.state)
    expect(game.examine('hearth')).toMatch(/hearth/i)
  })
})

describe("Elior's Cottage bread", () => {
  function cottage(): Game {
    const game = new Game([new Act1()])
    game.state.currentRoom = game.state.allRooms.EliorsCottage
    return game
  }

  it('lies on the table from the start, and the room card says so', () => {
    const game = cottage()
    expect(game.state.currentRoom.getItemByName('bread')).not.toBeNull()
    expect(new GameController(game).getRoomDescription()).toMatch(/loaf/i)
  })

  it('is no longer said to cool on the table once Elior has taken it', () => {
    const game = cottage()
    executeCommands(game, ['take bread'])
    const text = new GameController(game).getRoomDescription()
    expect(text).not.toMatch(/loaf/i)
    expect(text).toMatch(/sturdy wooden table sits in the center/i)
  })

  it('leaves Grandmother watching no bread once Elior has taken it', () => {
    const game = cottage()
    executeCommands(game, ['take bread'])
    const sentence = grandmotherSentence(game)
    expect(sentence).toMatch(/stands by your doorway, humming/)
    expect(sentence).not.toMatch(/bread|loaf/i)
  })

  it('can be taken without lighting the lantern', () => {
    const game = cottage()
    executeCommands(game, ['take bread'])
    expect(game.state.inventory.some((i) => i.name === 'bread')).toBe(true)
  })

  it('is restored in a save made while the lantern was still unlit', () => {
    const game = cottage()
    const room = game.state.allRooms.EliorsCottage
    room.items = room.items.filter((item) => item.name !== 'bread')
    new Act1().afterLoad(game.state)
    expect(room.getItemByName('bread')).not.toBeNull()
  })

  it('is not brought back once the lantern is lit', () => {
    const game = cottage()
    executeCommands(game, [
      'use lantern',
      'take bread',
      'use bread with chicken',
    ])
    const room = game.state.allRooms.EliorsCottage
    room.items = room.items.filter((item) => item.name !== 'bread')
    new Act1().afterLoad(game.state)
    expect(room.getItemByName('bread')).toBeNull()
  })

  it('is not brought back for a lit lantern in a save made before the lit field', () => {
    const game = cottage()
    executeCommands(game, ['use lantern', 'take bread'])
    game.state.inventory = game.state.inventory.filter(
      (item) => item.name !== 'bread',
    )
    const room = game.state.allRooms.EliorsCottage
    room.items = room.items.filter((item) => item.name !== 'bread')
    const lantern = room.items.find((item) => item instanceof Lantern)
    if (!lantern) throw new Error('no lantern in the cottage')
    Reflect.deleteProperty(lantern, 'lit')
    const loaded = cottage()

    expect(loaded.loadSaveData(game.toSaveData())).toContain('loaded')

    expect(
      loaded.state.allRooms.EliorsCottage.getItemByName('bread'),
    ).toBeNull()
  })

  it('is not copied when Elior already carries it, through a real save', () => {
    const game = cottage()
    executeCommands(game, ['take bread'])
    const loaded = cottage()
    expect(loaded.loadSaveData(game.toSaveData())).toContain('loaded')
    const loaves = [
      ...loaded.state.inventory,
      ...loaded.state.allRooms.EliorsCottage.items,
    ].filter((item) => item.name === 'bread')
    expect(loaves).toHaveLength(1)
  })
})

describe("Elior's Cottage door before the dream is told", () => {
  const DIRECTIONS = ['north', 'south', 'east', 'west']

  function cottage(): Game {
    const game = new Game([new Act1()])
    game.state.currentRoom = game.state.allRooms.EliorsCottage
    return game
  }

  /** What each direction answers, the player still in the cottage after. */
  function tryEveryDoor(game: Game): string[] {
    return DIRECTIONS.map((direction) => {
      const answer = game.move(direction)
      expect(game.state.currentRoom).toBe(game.state.allRooms.EliorsCottage)
      return answer
    })
  }

  it('points back to the dark corner while the lantern is unlit', () => {
    for (const answer of tryEveryDoor(cottage())) {
      expect(answer).not.toContain("can't go that way")
      expect(answer).toMatch(/lantern|corner/i)
    }
  })

  it.each([
    ['on the table', []],
    ['in Elior’s bag', ['take bread']],
  ])(
    'does not say the loaf is still baking when it lies %s',
    (_where, before) => {
      const game = cottage()
      executeCommands(game, before)
      for (const answer of tryEveryDoor(game)) {
        expect(answer).toContain("Not yet, you don't.")
        expect(answer).not.toMatch(/bread|baking/i)
      }
    },
  )

  it('points back to the journal once the lantern is lit', () => {
    const game = cottage()
    executeCommands(game, ['use lantern'])
    for (const answer of tryEveryDoor(game)) {
      expect(answer).not.toContain("can't go that way")
      expect(answer).toMatch(/journal/i)
    }
  })

  it('points back to Grandmother once the journal is read', () => {
    const game = cottage()
    executeCommands(game, ['use lantern', 'use journal'])
    for (const answer of tryEveryDoor(game)) {
      expect(answer).not.toContain("can't go that way")
      expect(answer).toMatch(/dream/i)
    }
  })

  it('lets Elior out once Grandmother has told the dream', () => {
    const game = cottage()
    executeCommands(game, ['use lantern', 'use journal', 'talk to grandmother'])
    executeCommands(game, ['go east'])
    expect(game.state.currentRoom).toBe(game.state.allRooms.VillageSquare)
  })
})
