import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Act } from './Act'
import { Character } from './Character'
import { CommandParser } from './CommandParser'
import {
  Game,
  GameRunState,
  MemorySaveStorage,
  isOutdatedSave,
  normalizeSaveName,
  type SaveStorage,
} from './Game'
import { GameState } from './GameState'
import { GAME_NAME } from './gameName'
import { Item } from './Item'
import { Quest } from './Quest'
import { Room } from './Room'
import { Spell } from './Spell'

/** A carriable item with optional pickup hooks, as the take tests need. */
class TakeItem extends Item {
  pickupMessage: string

  constructor(name: string, canPickup = true, pickupMessage = '') {
    super({ name, description: 'A test item', canBeCarried: canPickup })
    this.pickupMessage = pickupMessage
  }

  override preventPickup(): string {
    return this.canBeCarried
      ? ''
      : `[failure]The ${this.name} is too heavy to lift.[/failure]`
  }

  override pickedUp(): string {
    return this.pickupMessage
  }
}

/** A character answering a few words. */
class Talker extends Character {
  constructor(name: string) {
    super({ name, description: `${name} the talker.` })
  }

  override sayTo(_gameState: GameState, words: string): string {
    if (words === 'hello') {
      return `[dialogue][character_name]${this.name}[/character_name] responds: 'Hello there!'[/dialogue]`
    }
    return `[dialogue][character_name]${this.name}[/character_name] looks confused and doesn't understand '${words}'.[/dialogue]`
  }
}

/** A spell that reports what it was cast on. */
class EchoSpell extends Spell {
  constructor(id: string, name: string = id) {
    super({ id, name, description: `A ${name} spell` })
  }

  override castSpell(): string {
    return `[event]You cast [spell_name]${this.name}[/spell_name] without a target.[/event]`
  }

  override castOnItem(_gameState: GameState, target: Item): string {
    return `[event]You cast [spell_name]${this.name}[/spell_name] on [item_name]${target.name}[/item_name].[/event]`
  }

  override castOnCharacter(_gameState: GameState, target: Character): string {
    return `[event]You cast [spell_name]${this.name}[/spell_name] on [character_name]${target.name}[/character_name].[/event]`
  }
}

function item(name: string, shortName?: string): Item {
  return new Item({
    name,
    description: `A ${name}.`,
    shortName,
    canBeCarried: true,
  })
}

function character(name: string): Character {
  return new Character({ name, description: `${name} description.` })
}

/** Cottage (south) <-> Field (north). */
function basicRooms(): Record<string, Room> {
  const cottage = new Room({
    name: 'EliorsCottage',
    description: 'A cozy cottage with a warm hearth.',
    exits: { south: 'VegetableField' },
  })
  const field = new Room({
    name: 'VegetableField',
    description: 'A patch of tilled earth.',
    exits: { north: 'EliorsCottage' },
  })
  return { EliorsCottage: cottage, VegetableField: field }
}

function makeGame(rooms = basicRooms(), quests: Quest[] = []): Game {
  return new Game([
    new Act({ name: 'TestAct', rooms, quests, musicFile: '', musicInfo: '' }),
  ])
}

describe('Game', () => {
  let rooms: Record<string, Room>
  let game: Game

  beforeEach(() => {
    rooms = basicRooms()
    game = makeGame(rooms)
  })

  describe('golden path', () => {
    it('is the path of the act named Act<N>, empty when there is none', () => {
      const act = (name: string, goldenPath?: string[]): Act =>
        new Act({
          name,
          rooms: basicRooms(),
          quests: [],
          musicFile: '',
          musicInfo: '',
          goldenPath,
        })
      const two = new Game([
        act('Act1', ['look']),
        act('Act2', ['map', 'look']),
      ])
      expect(two.goldenPath(2)).toEqual(['map', 'look'])
      expect(two.goldenPath(3)).toEqual([])
      expect(new Game([act('Act4')]).goldenPath(4)).toEqual([])
    })

    it('runs through the cheat command', () => {
      const cheated = new Game([
        new Act({
          name: 'Act1',
          rooms: basicRooms(),
          quests: [],
          musicFile: '',
          musicInfo: '',
          goldenPath: ['go south'],
        }),
      ])
      cheated.commandParser.parse('cheat act 1')
      expect(cheated.state.currentRoom.name).toBe('VegetableField')
    })
  })

  describe('item lookup', () => {
    it('delegates to the state lookup, honouring the where-to-look options', () => {
      const roomKey = item('Cellar Key', 'key')
      const bagKey = item('Brass Key', 'key')
      game.state.currentRoom.addItem(roomKey)
      game.state.inventory.push(bagKey)
      expect(game.findAllItems('key')).toEqual(game.state.findItems('key'))
      expect(game.findItem('key')).toBe(bagKey)
      expect(game.findItem('key', { inventory: false })).toBe(roomKey)
      expect(game.findAllItems('key', { room: false })).toEqual([bagKey])
    })
  })

  describe('start', () => {
    it('begins in the first room, running, showing the logo and not accepting input', () => {
      expect(game.state.currentRoom).toBe(rooms.EliorsCottage)
      expect(game.isRunning).toBe(true)
      expect(game.state.inventory).toEqual([])
      expect(game.runState).toBe(GameRunState.ShowLogo)
      expect(game.acceptInput).toBe(false)
      expect(game.getActName()).toBe('Act 1')
    })

    it('calls the act set-up hook on its fresh state', () => {
      const act = new Act({
        name: 'A',
        rooms: basicRooms(),
        quests: [],
        musicFile: '',
        musicInfo: '',
      })
      act.setupGameState = (state) => state.setStoryFlag('ready', true)
      expect(new Game([act]).state.getStoryFlag('ready')).toBe(true)
    })

    it('shows the logo with the act music credits, lines ending cleanly', () => {
      const act = new Act({
        name: 'A',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'x.mp3',
        musicInfo: 'Song by X',
      })
      const logo = new Game([act]).getAsciiLogo()
      expect(logo).toContain('Welcome to')
      expect(logo.endsWith('[bold]Music track:[/bold] Song by X')).toBe(true)
      const art = logo.split('[bold yellow]')[1].split('[/bold yellow]')[0]
      const lines = art.split('\n').filter((line) => line.trim())
      expect(lines.length).toBeGreaterThan(0)
      expect(lines.every((line) => line.trimEnd().endsWith('#'))).toBe(true)
    })
  })

  describe('turns', () => {
    it('goes logo -> intro -> running and then accepts input', () => {
      game.acts[0].getActIntro = () => 'INTRO'
      expect(game.getResultText()).toContain('Welcome to')
      game.newTurn()
      expect(game.runState).toBe(GameRunState.ActIntro)
      expect(game.isActIntroShowing()).toBe(true)
      expect(game.getResultText()).toBe('INTRO')
      expect(game.getActIntro()).toBe('INTRO')
      expect(game.acceptInput).toBe(false)
      game.newTurn()
      expect(game.isActRunning()).toBe(true)
      expect(game.acceptInput).toBe(true)
      expect(game.hasChangedRoom).toBe(true)
    })

    it('ignores input until the act runs, then shows the command result', () => {
      game.handleInput('look')
      expect(game.getResultText()).not.toBe('')
      expect(game.commandResult).toBe('')
      game.newTurn()
      game.newTurn()
      game.handleInput('xyzzy')
      expect(game.getResultText()).toContain(
        "I don't understand the command: 'xyzzy'",
      )
      game.newTurn()
      expect(game.isActRunning()).toBe(true)
    })

    it('opens the act-complete text with the finished act’s hook, and only that act’s', () => {
      class HookedAct extends Act {
        /** A hook for the test. */
        override getCompletionHook(): string {
          return 'A hook.'
        }
      }
      const options = {
        rooms: basicRooms(),
        quests: [],
        musicFile: '',
        musicInfo: '',
      }
      const first = new HookedAct({ ...options, name: 'First' })
      const second = new Act({
        ...options,
        rooms: basicRooms(),
        name: 'Second',
      })
      let firstDone = false
      first.isCompleted = () => firstDone
      const game = new Game([first, second])
      game.newTurn()
      game.newTurn()
      firstDone = true
      game.newTurn()
      expect(game.getActCompleteText()).toMatch(
        /^A hook\.\n\nAct I ends here\./,
      )
      expect(
        new Act({ ...options, name: 'Plain' }).getCompletionHook(game.state),
      ).toBe('')
    })

    it('moves on to the next act when the act completes, then ends the game', () => {
      const first = new Act({
        name: 'First',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      const secondRooms = {
        Gate: new Room({ name: 'Gate', description: 'A gate.' }),
      }
      const second = new Act({
        name: 'Second',
        rooms: secondRooms,
        quests: [],
        musicFile: 'b.mp3',
        musicInfo: 'B',
      })
      let firstDone = false
      let secondDone = false
      first.isCompleted = () => firstDone
      second.isCompleted = () => secondDone
      const game = new Game([first, second])
      game.newTurn()
      game.newTurn()
      firstDone = true
      const firstState = game.state
      game.handleInput('look')
      game.newTurn()
      expect(game.isActTransitioning()).toBe(true)
      expect(game.acceptInput).toBe(false)
      expect(game.currentAct).toBe(0)
      expect(game.state).toBe(firstState)
      expect(game.getResultText()).toContain('Act I ends here.')
      expect(game.getResultText()).toContain('into Act II.')
      expect(game.getResultText()).not.toMatch(/Congratulations|coffee/)
      expect(game.getActCompleteText()).toMatch(
        /^Act I ends here\.\n\nThe road goes on, into Act II\.$/,
      )
      game.newTurn()
      expect(game.getActCompleteText()).toBeNull()
      expect(game.isActIntroShowing()).toBe(true)
      expect(game.currentAct).toBe(1)
      expect(game.state.currentRoom).toBe(second.rooms.Gate)
      expect(game.getActName()).toBe('Act 2')
      game.newTurn()
      secondDone = true
      game.newTurn()
      expect(game.getActCompleteText()).toBe(
        'Act II ends here, and the road ends with it.',
      )
      expect(game.isRunning).toBe(false)
      expect(game.acceptInput).toBe(false)
    })

    it('carries declared flags and virtues into the next act, and drops the rest', () => {
      const first = new Act({
        name: 'First',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      first.carriedFlags = () => ['field_watered']
      const second = new Act({
        name: 'Second',
        rooms: { Gate: new Room({ name: 'Gate', description: 'A gate.' }) },
        quests: [],
        musicFile: 'b.mp3',
        musicInfo: 'B',
      })
      const third = new Act({
        name: 'Third',
        rooms: { Field: new Room({ name: 'Field', description: 'A field.' }) },
        quests: [],
        musicFile: 'c.mp3',
        musicInfo: 'C',
      })
      let done = 0
      first.isCompleted = () => done >= 1
      second.isCompleted = () => done >= 2
      const game = new Game([first, second, third])
      game.newTurn()
      game.newTurn()
      game.state.setStoryFlag('field_watered', true)
      game.state.setStoryFlag('private_to_first', true)
      game.state.addVirtue('mercy')
      done = 1
      game.newTurn()
      game.newTurn()
      expect(game.currentAct).toBe(1)
      expect(game.state.getStoryFlag('field_watered')).toBe(true)
      expect(game.state.getStoryFlag('private_to_first')).toBe(false)
      expect(game.state.hasVirtue('mercy')).toBe(true)
      game.newTurn()
      game.newTurn()
      done = 2
      game.newTurn()
      game.newTurn()
      expect(game.currentAct).toBe(2)
      expect(game.state.getStoryFlag('field_watered')).toBe(true)
    })

    it('hints from the active quests, the main quest first, and is quiet with none', () => {
      const side = new Quest({ name: 'Side', description: 'Fetch the rope.' })
      class Main extends Quest {
        override isMain(): boolean {
          return true
        }
      }
      const main = new Main({ name: 'Main', description: 'Find the glade.' })
      const act = new Act({
        name: 'Hints',
        rooms: basicRooms(),
        quests: [side, main],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      const game = new Game([act])
      expect(game.hint()).toBe(
        '[dim]You think it over. Nothing presses on you just now.[/dim]',
      )
      game.state.activatedQuests.push(side, main)
      expect(game.hint()).toBe(
        'You stop and think over what you know.\n' +
          '[bold]Main:[/bold] Find the glade.\n' +
          '[bold]Side:[/bold] Fetch the rope.',
      )
    })

    it("falls back on the current room's hint when no quest has one", () => {
      class Hinting extends Room {
        override hint(_gameState: GameState): string {
          return 'The door is warm.'
        }
      }
      const act = new Act({
        name: 'Room hint',
        rooms: { Start: new Hinting({ name: 'Start', description: 'S.' }) },
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      const game = new Game([act])
      expect(game.hint()).toBe('The door is warm.')
      const quest = new Quest({ name: 'Q', description: 'Fetch the rope.' })
      game.state.activatedQuests.push(quest)
      expect(game.hint()).toBe(
        'You stop and think over what you know.\n' +
          '[bold]Q:[/bold] Fetch the rope.',
      )
    })

    it("keeps the finished act, its state and its music until the transition's page is passed", () => {
      const mk = (name: string, file: string): Act =>
        new Act({
          name,
          rooms: basicRooms(),
          quests: [],
          musicFile: file,
          musicInfo: name,
        })
      const first = mk('First', 'a.mp3')
      const second = mk('Second', 'b.mp3')
      let firstDone = false
      let secondDone = false
      first.isCompleted = () => firstDone
      second.isCompleted = () => secondDone
      const game = new Game([first, second])
      const empty = { musicFile: '', musicInfo: '' }
      expect(game.currentMusic()).toEqual(empty)
      game.newTurn()
      game.newTurn()
      expect(game.currentMusic()).toEqual({
        musicFile: 'a.mp3',
        musicInfo: 'First',
      })
      firstDone = true
      const firstState = game.state
      game.newTurn()
      expect(game.isActTransitioning()).toBe(true)
      expect(game.currentAct).toBe(0)
      expect(game.state).toBe(firstState)
      // The finished act's music plays on under its closing pages.
      expect(game.currentMusic()).toEqual({
        musicFile: 'a.mp3',
        musicInfo: 'First',
      })
      expect(game.nextActIntro()).toBe(second.getActIntro())
      game.newTurn()
      expect(game.currentAct).toBe(1)
      expect(game.state).not.toBe(firstState)
      expect(game.nextActIntro()).toBeNull()
      expect(game.currentMusic()).toEqual(empty)
      game.newTurn()
      expect(game.currentMusic()).toEqual({
        musicFile: 'b.mp3',
        musicInfo: 'Second',
      })
      secondDone = true
      game.newTurn()
      expect(game.isGameOver()).toBe(true)
      expect(game.currentMusic()).toEqual({
        musicFile: 'b.mp3',
        musicInfo: 'Second',
      })
    })

    it('names the act and the room the music plays in, once the act runs', () => {
      const act = new Act({
        name: 'Only',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      const game = new Game([act])
      expect(game.currentMusicPlace()).toEqual({
        actName: '',
        roomKey: '',
        soundState: '',
        pictureVariant: '',
      })
      game.newTurn()
      game.newTurn()
      expect(game.currentMusicPlace()).toEqual({
        actName: 'Only',
        roomKey: 'EliorsCottage',
        soundState: '',
        pictureVariant: '',
      })
      game.handleInput('go south')
      expect(game.currentMusicPlace().roomKey).toBe('VegetableField')
    })

    it("gives the room's sound state, as the room reads it from the game", () => {
      const rooms = basicRooms()
      rooms.VegetableField.soundState = (state) =>
        state.getStoryFlag('watered') ? 'green' : 'withered'
      const act = new Act({
        name: 'Only',
        rooms,
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      const game = new Game([act])
      game.newTurn()
      game.newTurn()
      game.handleInput('go south')
      expect(game.currentMusicPlace().soundState).toBe('withered')
      game.state.setStoryFlag('watered', true)
      expect(game.currentMusicPlace().soundState).toBe('green')
    })

    it('names the room after a save and load too', () => {
      const act = new Act({
        name: 'Only',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      const game = new Game([act])
      game.newTurn()
      game.newTurn()
      game.handleInput('go south')
      const data = game.toSaveData()
      game.handleInput('go north')
      game.loadSaveData(data)
      expect(game.currentMusicPlace().roomKey).toBe('VegetableField')
    })

    it('drops the sound triggers a save held, which sounded when they were fired', () => {
      const game = makeGame()
      game.newTurn()
      game.newTurn()
      game.state.firedSounds = [{ roomKey: 'EliorsCottage', trigger: 'bell' }]
      const data = game.toSaveData()
      game.loadSaveData(data)
      expect(game.state.takeFiredSounds()).toEqual([])
    })

    it('closes with the words of an act that has a successor when the story goes on elsewhere', () => {
      const only = new Act({
        name: 'Only',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      only.isCompleted = () => true
      const game = new Game([only], { storyContinues: true })
      game.newTurn()
      game.newTurn()
      game.newTurn()
      expect(game.isGameOver()).toBe(true)
      expect(game.getActCompleteText()).toBe(
        'Act I ends here.\n\nThe road goes on, into Act II.',
      )
    })

    it('enters game over when the last act completes, staying in that act', () => {
      const only = new Act({
        name: 'Only',
        rooms: basicRooms(),
        quests: [],
        musicFile: 'a.mp3',
        musicInfo: 'A',
      })
      let done = false
      only.isCompleted = () => done
      const game = new Game([only])
      game.newTurn()
      game.newTurn()
      expect(game.isGameOver()).toBe(false)
      done = true
      game.handleInput('look')
      game.newTurn()
      expect(game.isGameOver()).toBe(true)
      expect(game.isActRunning()).toBe(false)
      expect(game.isRunning).toBe(false)
      expect(game.acceptInput).toBe(false)
      expect(game.currentAct).toBe(0)
      expect(game.getActName()).toBe('Act 1')
      expect(game.getResultText()).toContain(
        'Act I ends here, and the road ends with it.',
      )
      expect(game.getActCompleteText()).toBe(
        'Act I ends here, and the road ends with it.',
      )
      game.newTurn()
      expect(game.isGameOver()).toBe(true)
      game.handleInput('look')
      expect(game.getResultText()).not.toContain('Vegetable')
    })
  })

  describe('move', () => {
    it('moves through an exit, enters the room and marks it visited', () => {
      const entered = vi.spyOn(rooms.VegetableField, 'onEnter')
      const result = game.move('south')
      expect(game.state.currentRoom).toBe(rooms.VegetableField)
      expect(result).toBe('')
      expect(entered).toHaveBeenCalledWith(game.state)
      expect(game.hasChangedRoom).toBe(true)
      expect(game.state.visitedRooms).toEqual([
        'EliorsCottage',
        'VegetableField',
      ])
      game.move('north')
      expect(game.state.visitedRooms).toEqual([
        'EliorsCottage',
        'VegetableField',
      ])
    })

    it('refuses directions without an exit or leading nowhere', () => {
      expect(game.move('west')).toBe(
        "[failure]You can't go that way.[/failure]",
      )
      rooms.EliorsCottage.exits.east = 'Nowhere'
      expect(game.move('east')).toBe(
        '[failure]That exit leads nowhere (room not found).[/failure]',
      )
    })

    it("answers a blocked direction with the room's own line", () => {
      class SealedRoom extends Room {
        /** Seal the north exit with a story line. */
        override blockedExit(
          _gameState: GameState,
          direction: string,
        ): string | null {
          return direction === 'north' ? '[event]Sealed shut.[/event]' : null
        }
      }
      const sealed = new SealedRoom({ name: 'Sealed', description: 'd' })
      const game = makeGame({ Sealed: sealed })
      expect(game.move('north')).toBe('[event]Sealed shut.[/event]')
      expect(game.move('west')).toBe(
        "[failure]You can't go that way.[/failure]",
      )
      expect(game.state.currentRoom).toBe(sealed)
    })

    it('lets a room handle a direction itself without leaving', () => {
      class WadeRoom extends Room {
        /** Take over east: wade in place instead of leaving. */
        override walk(_gameState: GameState, direction: string): string | null {
          return direction === 'east' ? '[event]You wade.[/event]' : null
        }
      }
      const wade = new WadeRoom({
        name: 'Wade',
        description: 'd',
        exits: { east: 'Wade', north: 'Other' },
      })
      const other = new Room({ name: 'Other', description: 'd' })
      const game = makeGame({ Wade: wade, Other: other })
      expect(game.move('east')).toBe('[event]You wade.[/event]')
      expect(game.state.currentRoom).toBe(wade)
      expect(game.move('north')).not.toContain('You move')
      expect(game.state.currentRoom).toBe(other)
    })

    it('shows the text a room says on departure, with no echo of the move', () => {
      class GateRoom extends Room {
        /** Say something when leaving east. */
        override departText(_gameState: GameState, direction: string): string {
          return direction === 'east' ? '[event]You slip out.[/event]\n\n' : ''
        }
      }
      const gate = new GateRoom({
        name: 'Gate',
        description: 'd',
        exits: { east: 'Other' },
      })
      const other = new Room({ name: 'Other', description: 'd' })
      const game = makeGame({ Gate: gate, Other: other })
      expect(game.move('west')).not.toContain('You slip out.')
      const moved = game.move('east')
      expect(moved.startsWith('[event]You slip out.[/event]')).toBe(true)
      expect(moved).not.toContain('You move')
    })

    it('lets the player leave a room named Main Square by any of its exits', () => {
      const square = new Room({
        name: 'Main Square',
        description: 'd',
        exits: { north: 'Castle', south: 'Gate' },
      })
      const castle = new Room({ name: 'Castle', description: 'd' })
      const gate = new Room({ name: 'Gate', description: 'd' })
      const game = makeGame({ MainSquare: square, Castle: castle, Gate: gate })
      expect(game.move('north')).not.toContain('You move')
      expect(game.state.currentRoom).toBe(castle)
    })
  })

  describe('map', () => {
    it('lists visited rooms with their exits', () => {
      const initial = game.map()
      expect(initial).toContain('[bold]Visited Rooms and Exits:[/bold]')
      expect(initial).toContain('- [room_name]EliorsCottage[/room_name]:')
      expect(initial).toContain(
        '    south -> [room_name]VegetableField[/room_name]',
      )
      expect(initial).not.toContain('- [room_name]VegetableField[/room_name]')
      game.move('south')
      game.move('north')
      const result = game.map()
      expect(result).toContain(
        '    north -> [room_name]EliorsCottage[/room_name]',
      )
      expect(result.split('- ').length - 1).toBe(2)
    })

    it('says so when a visited room has no exits', () => {
      const game = makeGame({
        Void: new Room({ name: 'Void', description: 'd' }),
      })
      expect(game.map()).toContain('    No exits')
    })
  })

  describe('take', () => {
    it('takes an item from the room into the inventory', () => {
      const egg = item('egg')
      rooms.EliorsCottage.items.push(egg)
      expect(game.take('egg')).toBe(
        'This might come in handy, so you decide to pick it up.',
      )
      expect(game.state.inventory).toEqual([egg])
      expect(rooms.EliorsCottage.items).toEqual([])
    })

    it('reports missing items', () => {
      expect(game.take('nonexistent')).toBe(
        "[failure]There is no 'nonexistent' here to take.[/failure]",
      )
    })

    it('takes every identical item at once', () => {
      for (let i = 0; i < 5; i++)
        rooms.EliorsCottage.items.push(new TakeItem('coins'))
      const result = game.commandParser.parse('take coins')
      expect(result).toBe(
        'This might come in handy, so you decide to pick it up.',
      )
      expect(rooms.EliorsCottage.items).toEqual([])
      expect(game.state.getItemCount('coins')).toBe(5)
    })

    it('takes what it can and explains what it cannot', () => {
      rooms.EliorsCottage.items.push(
        new TakeItem('book'),
        new TakeItem('book', true, 'This book is heavy!'),
        new TakeItem('book', false),
      )
      const result = game.take('book')
      expect(result).toBe(
        'This might come in handy, so you decide to pick it up.\n' +
          'This book is heavy!\n' +
          '[failure]The book is too heavy to lift.[/failure]',
      )
      expect(rooms.EliorsCottage.items).toHaveLength(1)
      expect(game.state.getItemCount('book')).toBe(2)
    })

    it('says only the pickup line of a single item that has one', () => {
      rooms.EliorsCottage.items.push(
        new TakeItem('gem', true, 'The gem glows!'),
      )
      expect(game.take('gem')).toBe('The gem glows!')
      expect(game.state.getItemCount('gem')).toBe(1)
    })

    it('says each pickup line once when every item taken has its own (rq-3uug)', () => {
      rooms.EliorsCottage.items.push(
        new TakeItem('coin', true, 'The coin is small.'),
        new TakeItem('coin', true, 'The coin is small.'),
        new TakeItem('coin', true, 'The other coin is worn.'),
      )
      expect(game.take('coin')).toBe(
        'The coin is small.\nThe other coin is worn.',
      )
      expect(game.state.getItemCount('coin')).toBe(3)
    })

    it('only reports the prevention when nothing could be taken', () => {
      rooms.EliorsCottage.items.push(new TakeItem('anvil', false))
      expect(game.take('anvil')).toBe(
        '[failure]The anvil is too heavy to lift.[/failure]',
      )
      expect(game.take('well')).toBe(
        "[failure]There is no 'well' here to take.[/failure]",
      )
    })

    it('does not understand drop or discard, and leaves the bag alone', () => {
      const lantern = item('lantern')
      game.state.inventory.push(lantern)
      expect(game.commandParser.parse('drop lantern')).toBe(
        "[failure]I don't understand the command: 'drop lantern'. Try 'help' for a list of valid commands.[/failure]",
      )
      expect(game.commandParser.parse('discard lantern')).toBe(
        "[failure]I don't understand the command: 'discard lantern'. Try 'help' for a list of valid commands.[/failure]",
      )
      expect(game.state.inventory).toEqual([lantern])
      expect(rooms.EliorsCottage.items).toEqual([])
    })
  })

  describe('inventory', () => {
    it('lists carried items', () => {
      expect(game.inventory()).toBe('Your bag is empty.')
      game.state.inventory.push(item('apple'), item('stick'))
      expect(game.inventory()).toBe(
        '[bold]You are carrying:[/bold]\n- [item_name]apple[/item_name]\n- [item_name]stick[/item_name]',
      )
    })

    it('lists identical items once with a count, as the Bag panel does', () => {
      game.state.inventory.push(
        item('coins'),
        item('apple'),
        item('coins'),
        item('coins'),
      )
      expect(game.inventory()).toBe(
        '[bold]You are carrying:[/bold]\n- [item_name]coins[/item_name] ×3\n- [item_name]apple[/item_name]',
      )
    })
  })

  describe('spells', () => {
    it('learns a spell once', () => {
      const light = new EchoSpell('light')
      game.state.learnSpell(light)
      game.state.learnSpell(light)
      expect(game.state.knownSpells).toEqual([light])
    })

    it('lists known spells', () => {
      expect(game.spells()).toBe("You don't know any spells yet.")
      game.state.learnSpell(new EchoSpell('light'))
      game.state.learnSpell(new EchoSpell('heal'))
      expect(game.spells()).toBe(
        '[bold]Known Spells:[/bold]\n' +
          '  - [spell_name]light[/spell_name]: A light spell\n' +
          '  - [spell_name]heal[/spell_name]: A heal spell',
      )
    })
  })

  describe('cast', () => {
    beforeEach(() => {
      game.state.knownSpells = [new EchoSpell('heal'), new EchoSpell('light')]
      rooms.EliorsCottage.addItem(item('test item', 'item'))
      rooms.EliorsCottage.addCharacter(character('test character'))
      game.state.inventory.push(item('inventory item'))
    })

    it('casts without a target, on items (room, inventory, short name) and characters', () => {
      expect(game.cast('heal')).toBe(
        '[event]You cast [spell_name]heal[/spell_name] without a target.[/event]',
      )
      const onItem =
        '[event]You cast [spell_name]heal[/spell_name] on [item_name]test item[/item_name].[/event]'
      expect(game.cast('heal on test item')).toBe(onItem)
      expect(game.cast('HEAL on TEST ITEM')).toBe(onItem)
      expect(game.cast('heal on item')).toBe(onItem)
      expect(game.cast('heal on inventory item')).toContain(
        '[item_name]inventory item[/item_name]',
      )
      expect(game.cast('heal on test character')).toBe(
        '[event]You cast [spell_name]heal[/spell_name] on [character_name]test character[/character_name].[/event]',
      )
    })

    it('lets a character answer a spell cast on it before the spell does', () => {
      class Wary extends Character {
        override receiveSpell(_gameState: GameState, spell: Spell): string {
          return `[event]${this.name} meets ${spell.name}.[/event]`
        }
      }
      rooms.EliorsCottage.addCharacter(
        new Wary({ name: 'wary one', description: 'd' }),
      )
      expect(game.cast('heal on wary one')).toBe(
        '[event]wary one meets heal.[/event]',
      )
    })

    it('casts a multi-word spell by its shown name as well as its id, never printing the id', () => {
      game.state.knownSpells.push(new EchoSpell('two_words', 'Two Words'))
      const expected =
        '[event]You cast [spell_name]Two Words[/spell_name] without a target.[/event]'
      expect(game.cast('two words')).toBe(expected)
      expect(game.cast('two_words')).toBe(expected)
      expect(game.cast('Two Words on test item')).toContain(
        '[item_name]test item[/item_name]',
      )
      const missing = game.cast('two words on dragon')
      expect(missing).toContain('[spell_name]Two Words[/spell_name]')
      expect(missing).not.toContain('two_words')
      expect(game.spells()).toContain('[spell_name]Two Words[/spell_name]')
      expect(game.spells()).not.toContain('two_words')
    })

    it('prefers items over characters with the same name', () => {
      rooms.EliorsCottage.addItem(item('target'))
      rooms.EliorsCottage.addCharacter(character('target'))
      const result = game.cast('heal on target')
      expect(result).toContain('[item_name]target[/item_name]')
      expect(result).not.toContain('[character_name]')
    })

    it('reports unknown spells and missing targets', () => {
      expect(game.cast('fireball')).toBe(
        "[failure]You don't know any spell called 'fireball'.[/failure]",
      )
      expect(game.cast('heal on dragon')).toBe(
        "[failure]You don't see a 'dragon' to cast [spell_name]heal[/spell_name] on.[/failure]",
      )
      expect(game.cast('')).toBe(
        "[failure]You don't know any spell called ''.[/failure]",
      )
      expect(game.cast('on')).toBe(
        "[failure]You don't know any spell called 'on'.[/failure]",
      )
      expect(game.cast('heal on')).toBe(
        "[failure]You don't know any spell called 'heal on'.[/failure]",
      )
    })
  })

  describe('examine', () => {
    it('examines items in the inventory or room, then characters', () => {
      const apple = item('Golden Apple')
      apple.description = 'A golden delicious apple.'
      game.state.inventory.push(apple)
      expect(game.examine('golden apple')).toBe('A golden delicious apple.')
      const rock = item('rock')
      rooms.EliorsCottage.addItem(rock)
      expect(game.examine('rock')).toBe('A rock.')
      const john = new Character({
        name: 'Blacksmith John',
        description: 'Strong and sturdy.',
      })
      rooms.EliorsCottage.addCharacter(john)
      expect(game.examine('blacksmith JOHN')).toBe('Strong and sturdy.')
    })

    it('asks what to examine when the verb is typed alone', () => {
      game.runState = GameRunState.ActRunning
      for (const verb of [
        'examine',
        'inspect',
        'check',
        'look at',
        'EXAMINE  ',
      ]) {
        game.handleInput(verb)
        expect(game.commandResult).toBe('Examine what?')
      }
    })

    it('asks what to examine and reports unknown targets', () => {
      expect(game.examine('')).toBe('Examine what?')
      expect(game.examine('dragon')).toBe(
        "[failure]You don't see a 'dragon' to examine here or in your inventory.[/failure]",
      )
      game.runState = GameRunState.ActRunning
      game.handleInput('look at dragon')
      expect(game.commandResult).toContain(
        "You don't see a 'dragon' to examine here or in your inventory.",
      )
      for (const [name, article] of [
        ['umbrella', 'an'],
        ['ewer', 'an'],
        ['user', 'a'],
        ['usual coin', 'a'],
        ['euphorbia', 'a'],
        ['one coin', 'a'],
      ]) {
        expect(game.examine(name)).toContain(`see ${article} '${name}'`)
      }
      expect(game.examine('apple')).toBe(
        "[failure]You don't see an 'apple' to examine here or in your inventory.[/failure]",
      )
    })
  })

  describe('"a", "an" and "the" in front of a name', () => {
    it('reaches the same thing as the bare name', () => {
      const merchant = character('Merchant')
      merchant.talkTo = () => 'Fresh goods.'
      merchant.sayTo = (_state, words) => `Heard: ${words}`
      merchant.buyItem = (_state, name) => `Sold: ${name}`
      merchant.giveItem = (_state, given) => `Given: ${given.name}`
      merchant.giveUnheld = (_state, name) =>
        name === 'patches' ? 'Took: patches' : null
      rooms.EliorsCottage.addCharacter(merchant)
      const apple = item('apple')
      apple.examine = () => 'Examined: apple'
      apple.open = () => 'Opened: apple'
      rooms.EliorsCottage.addItem(apple)
      const light = new EchoSpell('light')
      light.castOnName = (_state, name) =>
        name === 'field' ? 'Lit: field' : null
      game.state.knownSpells.push(light)

      expect(game.talk('a merchant')).toBe('Fresh goods.')
      expect(game.say('hello', 'a merchant')).toBe('Heard: hello')
      expect(game.buy('a candle from a merchant')).toBe('Sold: a candle')
      expect(game.buy('an egg from merchant')).toBe('Sold: an egg')
      expect(game.examine('an apple')).toBe('Examined: apple')
      expect(game.itemNamed('an apple', () => true)).toBe('apple')
      expect(game.open('an apple')).toBe('Opened: apple')
      game.take('an apple')
      expect(game.state.inventory).toContain(apple)
      expect(game.use('an apple', 'a merchant')).toBe('Given: apple')
      expect(game.use('a patches', 'merchant')).toBe('Took: patches')
      expect(game.cast('light on an apple')).toBe(game.cast('light on apple'))
      expect(game.cast('light on a field')).toBe('Lit: field')
      expect(game.cast('the light on a field')).toBe('Lit: field')
    })

    it('keeps an article typed on its own as a name', () => {
      rooms.EliorsCottage.addItem(item('apple'))
      expect(game.take('a')).toBe(
        "[failure]There is no 'a' here to take.[/failure]",
      )
      expect(game.examine('the')).toBe(
        "[failure]You don't see a 'the' to examine here or in your inventory.[/failure]",
      )
      expect(game.buy('a')).toBe('[failure]What do you want to buy?[/failure]')
    })

    it('leaves one word of an item name unmatched', () => {
      rooms.EliorsCottage.addItem(item('fishing rod'))
      expect(game.take('a rod')).toBe(
        "[failure]There is no 'rod' here to take.[/failure]",
      )
      expect(game.take('rod')).toBe(
        "[failure]There is no 'rod' here to take.[/failure]",
      )
    })
  })

  describe('a "not here" reply to a name typed with an article', () => {
    it('quotes the name without it', () => {
      game.state.inventory.push(item('rope'))
      game.state.knownSpells.push(new EchoSpell('light'))
      expect(game.examine('the unicorn')).toBe(
        "[failure]You don't see a 'unicorn' to examine here or in your inventory.[/failure]",
      )
      expect(game.open('the dragon')).toBe(
        "[failure]You don't see a 'dragon' to open here or in your inventory.[/failure]",
      )
      expect(game.use('a useful stone')).toBe(
        "[failure]You don't have a 'useful stone' to use, and there isn't one here.[/failure]",
      )
      expect(game.use('rope', 'the oak')).toBe(
        "[failure]You don't see an 'oak' to use with the [item_name]rope[/item_name].[/failure]",
      )
      expect(game.cast('light on an egg')).toBe(
        "[failure]You don't see an 'egg' to cast [spell_name]light[/spell_name] on.[/failure]",
      )
      expect(game.take('an owl')).toBe(
        "[failure]There is no 'owl' here to take.[/failure]",
      )
      expect(game.talk('the wizard')).toBe(
        "[failure]There is no character named '[character_name]wizard[/character_name]' here to talk to.[/failure]",
      )
      expect(game.say('hello', 'a ghost')).toBe(
        "[failure]There is no character named '[character_name]ghost[/character_name]' here to speak to.[/failure]",
      )
      expect(game.buy('rope from the wizard')).toBe(
        "[failure]There is no character named 'Wizard' here.[/failure]",
      )
    })
  })

  describe('the article of a "not here" reply', () => {
    it('goes by sound in every such reply', () => {
      game.state.inventory.push(item('rope'))
      game.state.knownSpells.push(new EchoSpell('light'))
      for (const verb of [
        'open',
        'close',
        'eat',
        'drink',
        'equip',
        'unequip',
      ] as const) {
        expect(game[verb]('apple')).toBe(
          `[failure]You don't see an 'apple' to ${verb} here or in your inventory.[/failure]`,
        )
      }
      expect(game.use('rope', 'oak')).toBe(
        "[failure]You don't see an 'oak' to use with the [item_name]rope[/item_name].[/failure]",
      )
      expect(game.use('useful stone')).toBe(
        "[failure]You don't have a 'useful stone' to use, and there isn't one here.[/failure]",
      )
      expect(game.cast('light on egg')).toBe(
        "[failure]You don't see an 'egg' to cast [spell_name]light[/spell_name] on.[/failure]",
      )
    })
  })

  describe('look, search, rest', () => {
    it('looks around and flags the room for re-description', () => {
      game.hasChangedRoom = false
      expect(game.look()).toBe('')
      expect(game.hasChangedRoom).toBe(true)
    })

    it('delegates search and rest to the room', () => {
      rooms.EliorsCottage.search = () => 'You find a coin.'
      rooms.EliorsCottage.rest = () => 'You nap.'
      expect(game.search()).toBe('You find a coin.')
      expect(game.rest()).toBe('You nap.')
    })
  })

  describe('talk and say', () => {
    it('lets the room answer when nobody by that name is there', () => {
      rooms.EliorsCottage.talkToNobody = () => 'quiet'
      expect(game.talk('ghost')).toBe('quiet')
    })

    it('talks to a character in the room', () => {
      rooms.EliorsCottage.addCharacter(character('Mira'))
      expect(game.talk('mira')).toContain('has nothing to say right now')
      expect(game.talk('')).toBe('[failure]Talk to whom?[/failure]')
      expect(game.talk('ghost')).toBe(
        "[failure]There is no character named '[character_name]ghost[/character_name]' here to talk to.[/failure]",
      )
    })

    it('says words to a character', () => {
      rooms.EliorsCottage.addCharacter(new Talker('Guard Captain'))
      expect(game.say('hello', 'guard captain')).toContain(
        "responds: 'Hello there!'",
      )
      expect(game.say('magic words', 'guard captain')).toContain(
        "doesn't understand 'magic words'",
      )
      expect(game.say('hello', 'ghost')).toBe(
        "[failure]There is no character named '[character_name]ghost[/character_name]' here to speak to.[/failure]",
      )
      expect(game.say('', 'guard captain')).toBe(
        '[failure]What do you want to say?[/failure]',
      )
      expect(game.say('hello', '')).toBe(
        '[failure]Who do you want to say that to?[/failure]',
      )
      expect(game.say('', '')).toBe(
        '[failure]What do you want to say?[/failure]',
      )
    })
  })

  describe('an item offered to a character', () => {
    it('answers use on and use with alike, as typed', () => {
      const families = new Talker('Families')
      families.acceptOffer = (_state, offered) => `Accepted: ${offered.name}`
      rooms.EliorsCottage.addCharacter(families)
      game.state.inventory.push(item('apple'))
      const parser = new CommandParser(game)
      for (const command of [
        'use apple with families',
        'use apple on families',
      ]) {
        expect(parser.parse(command)).toBe('Accepted: apple')
      }
    })

    it('refuses by default when nothing answers', () => {
      rooms.EliorsCottage.addCharacter(new Talker('Families'))
      game.state.inventory.push(item('apple'))
      expect(game.use('apple', 'families')).toContain('seem interested')
    })

    it('falls back to the item’s own answer when acceptOffer has none', () => {
      const families = new Talker('Families')
      families.giveItem = (_state, given) => `Given: ${given.name}`
      rooms.EliorsCottage.addCharacter(families)
      const apple = item('apple')
      game.state.inventory.push(apple)
      expect(game.use('apple', 'families')).toBe('Given: apple')
      apple.useOnCharacter = (_state, target) => `Used on ${target.name}`
      expect(game.use('apple', 'families')).toBe('Used on Families')
    })
  })

  describe('a leading "the" in a character target', () => {
    it('reaches the character through talk, say, use and buy', () => {
      const families = new Talker('Families')
      families.giveItem = (_state, given) => `Given: ${given.name}`
      families.buyItem = (_state, name) => `Sold: ${name}`
      rooms.EliorsCottage.addCharacter(families)
      game.state.inventory.push(item('apple'))
      expect(game.talk('the families')).toContain('has nothing to say')
      expect(game.say('hello', 'the families')).toContain(
        "responds: 'Hello there!'",
      )
      expect(game.use('apple', 'families')).toBe('Given: apple')
      expect(game.buy('rope from the families')).toBe('Sold: rope')
    })

    it('reaches the character through examine, use and cast', () => {
      const families = character('Families')
      families.examine = () => 'Examined'
      rooms.EliorsCottage.addCharacter(families)
      const apple = item('apple')
      apple.useOnCharacter = (_state, target) => `Used on ${target.name}`
      game.state.inventory.push(apple)
      game.state.knownSpells.push(new EchoSpell('light'))
      expect(game.examine('the families')).toBe('Examined')
      expect(game.use('apple', 'the families')).toBe('Used on Families')
      expect(game.cast('light on the families')).toContain(
        '[character_name]Families[/character_name]',
      )
    })

    it('still finds a character whose own name begins with "the"', () => {
      rooms.EliorsCottage.addCharacter(new Talker('The Hermit'))
      expect(game.say('hello', 'the hermit')).toContain(
        "responds: 'Hello there!'",
      )
    })

    it('does not treat "the" alone as a name', () => {
      rooms.EliorsCottage.addCharacter(new Talker('Families'))
      expect(game.say('hello', 'the')).toContain('There is no character')
    })
  })

  describe('a character found by a word of its name', () => {
    it('reaches the character through talk, say, use, examine and cast', () => {
      const guardian = new Talker('Tide-Born Guardian')
      guardian.giveItem = (_state, given) => `Given: ${given.name}`
      guardian.examine = () => 'Examined'
      rooms.EliorsCottage.addCharacter(guardian)
      rooms.EliorsCottage.addCharacter(new Talker('Pier Warden'))
      game.state.inventory.push(item('apple'))
      game.state.knownSpells.push(new EchoSpell('light'))
      expect(game.talk('guardian')).toContain('has nothing to say')
      expect(game.talk('the warden')).toContain('has nothing to say')
      expect(game.say('hello', 'Warden')).toContain("responds: 'Hello there!'")
      expect(game.use('apple', 'guardian')).toBe('Given: apple')
      expect(game.examine('guardian')).toBe('Examined')
      expect(game.cast('light on guardian')).toContain(
        '[character_name]Tide-Born Guardian[/character_name]',
      )
    })

    it('names the addressee and reaches the character through use and buy', () => {
      const warden = new Talker('Pier Warden')
      warden.buyItem = (_state, name) => `Sold: ${name}`
      rooms.EliorsCottage.addCharacter(warden)
      const apple = item('apple')
      apple.useOnCharacter = (_state, target) => `Used on ${target.name}`
      game.state.inventory.push(apple)
      expect(game.addresseeOf('talk to warden')).toBe('Pier Warden')
      expect(game.use('apple', 'warden')).toBe('Used on Pier Warden')
      expect(game.buy('rope from warden')).toBe('Sold: rope')
    })

    it('finds no one by a word two characters here share', () => {
      rooms.EliorsCottage.addCharacter(new Talker('Pier Warden'))
      rooms.EliorsCottage.addCharacter(new Talker('Gate Warden'))
      expect(game.talk('warden')).toContain('There is no character')
      expect(game.talk('pier warden')).toContain('has nothing to say')
    })

    it('does not take "of" alone for a name', () => {
      rooms.EliorsCottage.addCharacter(new Talker('Captain of the Guard'))
      expect(game.talk('of')).toContain('There is no character')
      expect(game.talk('captain')).toContain('has nothing to say')
    })
  })

  describe('a leading "the" in an item target', () => {
    it('reaches the item through take, use, use with and examine', () => {
      const bread = new TakeItem('bread', true, 'Taken: bread')
      rooms.EliorsCottage.addItem(bread)
      const lantern = item('lantern')
      lantern.use = () => 'Used: lantern'
      lantern.useWith = (_state, other) => `Used with: ${other.name}`
      lantern.examine = () => 'Examined: lantern'
      const matches = item('matches')
      game.state.inventory.push(lantern, matches)
      expect(game.take('the bread')).toBe('Taken: bread')
      expect(game.state.inventory).toContain(bread)
      expect(game.use('the lantern')).toBe('Used: lantern')
      expect(game.use('the lantern', 'the matches')).toBe('Used with: matches')
      expect(game.examine('the lantern')).toBe('Examined: lantern')
    })

    it('reaches the item through use, cast on and open', () => {
      const villager = character('Villager')
      villager.giveItem = (_state, given) => `Given: ${given.name}`
      rooms.EliorsCottage.addCharacter(villager)
      const chest = item('chest')
      chest.open = () => 'Opened: chest'
      rooms.EliorsCottage.addItem(chest)
      game.state.inventory.push(item('apple'))
      game.state.knownSpells.push(new EchoSpell('light'))
      expect(game.use('apple', 'villager')).toBe('Given: apple')
      expect(game.cast('light on the chest')).toBe(
        '[event]You cast [spell_name]light[/spell_name] on ' +
          '[item_name]chest[/item_name].[/event]',
      )
      expect(game.open('the chest')).toBe('Opened: chest')
    })

    it('reaches the name through buy, an unheld gift and a spell cast on a name', () => {
      const merchant = character('Merchant')
      merchant.buyItem = (_state, name) => `Sold: ${name}`
      merchant.giveUnheld = (_state, name) =>
        name === 'patches' ? 'Took: patches' : null
      rooms.EliorsCottage.addCharacter(merchant)
      const grow = new EchoSpell('grow')
      grow.castOnName = (_state, name) =>
        name === 'field' ? 'Grown: field' : null
      game.state.knownSpells.push(grow)
      expect(game.buy('the rope from merchant')).toBe('Sold: the rope')
      expect(game.use('patches', 'merchant')).toBe('Took: patches')
      expect(game.cast('grow on the field')).toBe('Grown: field')
    })

    it('still finds an item whose own name begins with "the"', () => {
      const tome = item('The Tome')
      tome.examine = () => 'Examined: tome'
      game.state.inventory.push(tome)
      expect(game.examine('the tome')).toBe('Examined: tome')
    })

    it('does not treat "the" alone as a name', () => {
      rooms.EliorsCottage.addItem(item('bread'))
      expect(game.take('the')).toContain("There is no 'the' here to take.")
    })
  })

  describe('use with a character', () => {
    it('hands an inventory item to a character in the room', () => {
      const apple = item('apple')
      const villager = character('Villager')
      villager.giveItem = (_state, given) => `Villager takes the ${given.name}.`
      game.state.inventory.push(apple)
      rooms.EliorsCottage.addCharacter(villager)
      expect(game.use('apple', 'villager')).toBe('Villager takes the apple.')
    })

    it('lets the character answer for something not held as an item', () => {
      const villager = character('Villager')
      villager.giveUnheld = (_state, name) =>
        name === 'cat' ? 'Villager takes the cat.' : null
      rooms.EliorsCottage.addCharacter(villager)
      expect(game.use('cat', 'villager')).toBe('Villager takes the cat.')
      expect(game.use('dog', 'villager')).toContain("You don't have a 'dog'")
    })

    it('refuses something not held to a missing character', () => {
      expect(game.use('cat', 'ghost')).toContain("You don't have a 'cat'")
    })

    it('does not hand over an item that lies in the room', () => {
      const villager = character('Villager')
      villager.giveItem = () => 'Villager takes it.'
      rooms.EliorsCottage.addCharacter(villager)
      rooms.EliorsCottage.addItem(item('apple'))
      expect(game.use('apple', 'villager')).toContain("aren't carrying")
    })

    it('uses the default refusal of a plain character', () => {
      game.state.inventory.push(item('stick'))
      rooms.EliorsCottage.addCharacter(character('Grumpy Person'))
      expect(game.use('stick', 'grumpy person')).toContain(
        "[character_name]Grumpy Person[/character_name] doesn't seem interested in the [item_name]stick[/item_name].",
      )
    })

    it('does not know give or hand any more', () => {
      game.state.inventory.push(item('stick'))
      rooms.EliorsCottage.addCharacter(character('Grumpy Person'))
      const parser = new CommandParser(game)
      for (const command of [
        'give stick to grumpy person',
        'hand stick to grumpy person',
      ]) {
        expect(parser.parse(command)).toContain("don't understand")
      }
    })
  })

  describe('buy', () => {
    it('asks the character to sell', () => {
      const shopkeeper = character('Shopkeeper')
      shopkeeper.buyItem = (_state, name) => `Sold: ${name}`
      rooms.EliorsCottage.addCharacter(shopkeeper)
      expect(game.buy('magic beans from shopkeeper')).toBe('Sold: magic beans')
      rooms.EliorsCottage.addCharacter(character('villager'))
      expect(game.buy('rope from villager')).toContain(
        '[character_name]Villager[/character_name] has nothing to sell you.',
      )
    })

    it('reports missing characters and bad formats', () => {
      expect(game.buy('rope from Ghostly Shopkeeper')).toBe(
        "[failure]There is no character named 'Ghostly shopkeeper' here.[/failure]",
      )
      expect(game.buy('rope')).toBe(
        '[failure]Buy the rope from whom?[/failure]',
      )
      expect(game.buy('the rope')).toBe(
        '[failure]Buy the rope from whom?[/failure]',
      )
      expect(game.buy('a rope')).toBe(
        '[failure]Buy the rope from whom?[/failure]',
      )
      expect(game.buy('the')).toBe(
        '[failure]What do you want to buy?[/failure]',
      )
      expect(game.buy('rope shopkeeper')).toBe(
        '[failure]Buy the rope shopkeeper from whom?[/failure]',
      )
      expect(game.buy('from shopkeeper')).toBe(
        '[failure]What do you want to buy?[/failure]',
      )
      expect(game.buy('rope from')).toBe(
        '[failure]Who/What should I buy rope from?[/failure]',
      )
    })
  })

  describe('use', () => {
    function using(name: string): Item {
      const it = item(name)
      it.use = () => `You used the [item]${name}[/item].`
      it.useWith = (_state, other) =>
        `You used the [item]${name}[/item] with [item]${other.name}[/item].`
      it.useOnCharacter = (_state, target) =>
        `You used the [item_name]${name}[/item_name] on [character_name]${target.name}[/character_name].`
      return it
    }

    it('uses an item from the inventory or the room', () => {
      game.state.addItemToInventory(using('widget'))
      rooms.EliorsCottage.addItem(using('lever'))
      expect(game.use('widget')).toBe('You used the [item]widget[/item].')
      expect(game.use('lever')).toBe('You used the [item]lever[/item].')
      expect(game.use('nonexistent_item')).toBe(
        "[failure]You don't have a 'nonexistent_item' to use, and there isn't one here.[/failure]",
      )
      expect(game.use('enhanced echo stone', 'banners')).toBe(
        "[failure]You don't have an 'enhanced echo stone' to use, and there isn't one here.[/failure]",
      )
    })

    it('uses an item with another item wherever they are', () => {
      game.state.addItemToInventory(using('key'))
      rooms.EliorsCottage.addItem(using('locked_door'))
      expect(game.use('key', 'locked_door')).toBe(
        'You used the [item]key[/item] with [item]locked_door[/item].',
      )
      expect(game.use('locked_door', 'key')).toBe(
        'You used the [item]locked_door[/item] with [item]key[/item].',
      )
      expect(game.use('key', 'key')).toBe(
        "[failure]You can't use the [item_name]key[/item_name] with itself.[/failure]",
      )
      expect(game.use('key', 'nonexistent_item2')).toBe(
        "[failure]You don't see a 'nonexistent_item2' to use with the [item_name]key[/item_name].[/failure]",
      )
      expect(game.use('nonexistent_item1', 'key')).toBe(
        "[failure]You don't have a 'nonexistent_item1' to use, and there isn't one here.[/failure]",
      )
    })

    it('uses an item on a character when no item matches the target', () => {
      game.state.addItemToInventory(using('Crystal Shard'))
      rooms.EliorsCottage.addCharacter(character('Wise Wizard'))
      expect(game.use('crystal shard', 'wise wizard')).toBe(
        'You used the [item_name]Crystal Shard[/item_name] on [character_name]Wise Wizard[/character_name].',
      )
      game.state.addItemToInventory(item('apple'))
      rooms.EliorsCottage.addCharacter(character('hungry person'))
      expect(game.use('apple', 'hungry person')).toBe(
        "[character_name]Hungry Person[/character_name] doesn't seem interested in the [item_name]apple[/item_name].",
      )
      expect(game.use('apple', 'unicorn')).toBe(
        "[failure]You don't see a 'unicorn' to use with the [item_name]apple[/item_name].[/failure]",
      )
    })

    it('prefers an item over a character with the same name', () => {
      game.state.addItemToInventory(using('hammer'))
      game.state.addItemToInventory(using('target'))
      rooms.EliorsCottage.addCharacter(character('target'))
      expect(game.use('hammer', 'target')).toBe(
        'You used the [item]hammer[/item] with [item]target[/item].',
      )
    })
  })

  describe('open, close, eat, drink, equip, unequip', () => {
    it('delegates to the item or reports it missing', () => {
      const box = item('box')
      box.open = () => 'opened'
      box.close = () => 'closed'
      box.eat = () => 'eaten'
      box.drink = () => 'drunk'
      box.equip = () => 'equipped'
      box.unequip = () => 'unequipped'
      rooms.EliorsCottage.addItem(box)
      expect(game.open('box')).toBe('opened')
      expect(game.close('box')).toBe('closed')
      expect(game.eat('box')).toBe('eaten')
      expect(game.drink('box')).toBe('drunk')
      expect(game.equip('box')).toBe('equipped')
      expect(game.unequip('box')).toBe('unequipped')
      expect(game.open('')).toBe('[failure]Open what?[/failure]')
      expect(game.close('')).toBe('[failure]Close what?[/failure]')
      expect(game.eat('')).toBe('[failure]Eat what?[/failure]')
      expect(game.drink('')).toBe('[failure]Drink what?[/failure]')
      expect(game.equip('')).toBe('[failure]Equip what?[/failure]')
      expect(game.unequip('')).toBe('[failure]Unequip what?[/failure]')
      expect(game.open('x')).toBe(
        "[failure]You don't see a 'x' to open here or in your inventory.[/failure]",
      )
      expect(game.close('x')).toBe(
        "[failure]You don't see a 'x' to close here or in your inventory.[/failure]",
      )
      expect(game.eat('x')).toBe(
        "[failure]You don't see a 'x' to eat here or in your inventory.[/failure]",
      )
      expect(game.drink('x')).toBe(
        "[failure]You don't see a 'x' to drink here or in your inventory.[/failure]",
      )
      expect(game.equip('x')).toBe(
        "[failure]You don't see a 'x' to equip here or in your inventory.[/failure]",
      )
      expect(game.unequip('x')).toBe(
        "[failure]You don't see a 'x' to unequip here or in your inventory.[/failure]",
      )
    })
  })

  describe('help, stats, quit, unknown', () => {
    it('lists the commands without revealing the cheat', () => {
      const help = game.help()
      expect(help).toContain('[bold]Available Commands:[/bold]')
      expect(help).toContain('cast <spell> on <object/character>')
      expect(help).toContain('sleep, rest, wait')
      expect(help.toLowerCase()).not.toContain('cheat')
      expect(help).not.toContain('drop')
      expect(help).not.toContain('listen')
      expect(help).toContain(
        '  search, investigate\n\n[bold]Inventory Management:[/bold]',
      )
      expect(help).not.toContain('discard')
      expect(game.getCommandCompletions()).not.toHaveProperty('cheat')
    })

    it('shows the stats, quits and reports unknown commands', () => {
      expect(game.stats()).toContain('[room_name]EliorsCottage[/room_name]')
      expect(game.quit()).toBe('')
      expect(game.isRunning).toBe(false)
      expect(game.unknown('xyzzy')).toBe(
        "[failure]I don't understand the command: 'xyzzy'. Try 'help' for a list of valid commands.[/failure]",
      )
    })
  })

  describe('completions', () => {
    it('offers the wares a character here sells, and that character as the seller', () => {
      const seller = character('Trader')
      seller.sells = () => ['rope', 'iron key']
      rooms.EliorsCottage.addCharacter(seller)
      rooms.EliorsCottage.addCharacter(character('Old Mira'))
      expect(game.getCommandCompletions().buy).toEqual({
        rope: { from: { trader: null } },
        iron: { key: { from: { trader: null } } },
      })
    })

    it('offers the available directions, items, characters and spells', () => {
      rooms.EliorsCottage.addItem(item("Elior's Journal", 'journal'))
      rooms.EliorsCottage.addCharacter(character('Old Mira'))
      game.state.inventory.push(item('rope'))
      game.state.knownSpells = [new EchoSpell('light')]
      const tree = game.getCommandCompletions()
      expect(tree.s).toBeNull()
      expect(tree.south).toBeNull()
      expect(tree).not.toHaveProperty('north')
      // The letters can always be sent, open way or not.
      expect(tree.n).toBeNull()
      expect(tree.go).toEqual({ south: null })
      expect(tree.talk).toEqual({ to: { old: { mira: null } } })
      expect(tree.take).toEqual({ "elior's": { journal: null }, journal: null })
      expect(tree).not.toHaveProperty('drop')
      expect(tree).not.toHaveProperty('discard')
      expect(tree).not.toHaveProperty('give')
      // Nobody here sells anything, so there is nothing to buy.
      expect(tree.buy).toEqual({})
      expect(tree.cast).toEqual({
        light: {
          '@': null,
          on: {
            "elior's": { journal: null },
            journal: null,
            rope: null,
            old: { mira: null },
          },
        },
      })
      expect(tree.use).toHaveProperty('rope')
      const useTargets = {
        "elior's": { journal: null },
        journal: null,
        rope: null,
        old: { mira: null },
      }
      expect((tree.use as Record<string, unknown>).rope).toEqual({
        '@': null,
        with: useTargets,
        on: useTargets,
      })
      expect(tree.look).toHaveProperty('at')
      expect(tree.look).toHaveProperty('@', null)
      expect(tree.help).toBeNull()
    })

    it('marks the words a thing answers to, short of its full name, as sendable', () => {
      class Herald extends Character {
        /** Also answers to "herald" alone. */
        override answersTo(name: string): boolean {
          return super.answersTo(name) || name.toLowerCase() === 'herald'
        }
      }
      class SilverMask extends Item {
        /** Also answers to "silver" alone. */
        override answersTo(name: string): boolean {
          return super.answersTo(name) || name.toLowerCase() === 'silver'
        }
      }
      rooms.EliorsCottage.addCharacter(
        new Herald({ name: 'Herald of Dawn', description: 'A herald.' }),
      )
      rooms.EliorsCottage.addItem(
        new SilverMask({ name: 'Silver Mask', description: 'A mask.' }),
      )
      game.state.knownSpells = [new EchoSpell('light')]
      const tree = game.getCommandCompletions()
      const herald = { '@': null, of: { dawn: null } }
      const silver = { '@': null, mask: null }

      expect(tree.talk).toEqual({ to: { herald } })
      expect(tree.take).toEqual({ silver })
      expect(tree.examine).toEqual({ silver, herald })
      expect(tree.cast).toEqual({
        light: { '@': null, on: { silver, herald } },
      })
      expect(tree.use).toEqual({
        silver: {
          '@': null,
          mask: {
            '@': null,
            with: { silver, herald },
            on: { silver, herald },
          },
        },
      })
      // A word that is only the start of a name still needs the rest.
      rooms.EliorsCottage.addCharacter(character('Old Mira'))
      expect(game.getCommandCompletions().talk).toEqual({
        to: { herald, old: { mira: null } },
      })
    })

    it('offers a word a thing answers to when a name only starts with it', () => {
      class Guardians extends Character {
        /** Also answers to "guardian". */
        override answersTo(name: string): boolean {
          return super.answersTo(name) || name.toLowerCase() === 'guardian'
        }
      }
      rooms.EliorsCottage.addCharacter(
        new Guardians({ name: 'Guardians', description: 'Still.' }),
      )
      game.state.inventory.push(item("Guardian's Chain"))
      const tree = game.getCommandCompletions()

      expect(tree.examine).toEqual({
        "guardian's": { chain: null },
        guardians: null,
        guardian: null,
      })
      expect(tree.take).toEqual({})
    })

    it('never asks a thing about a use target, so a full bag stays cheap each turn', () => {
      const asked: string[] = []
      class Listening extends Item {
        /** Records every phrase it is asked about. */
        override answersTo(name: string): boolean {
          asked.push(name)
          return super.answersTo(name)
        }
      }
      for (let i = 0; i < 20; i++) {
        game.state.inventory.push(
          new Listening({ name: `old relic ${i}`, description: 'Old.' }),
        )
      }

      const tree = game.getCommandCompletions()

      expect(asked.filter((phrase) => / (with|on)\b/.test(phrase))).toEqual([])
      // Phrases of the names times things; asking about targets too is far more.
      expect(asked.length).toBeLessThan(20_000)
      expect(tree.use).toHaveProperty('old.relic.0.with.old.relic.1', null)
    })

    it('treats item names that match object properties as plain tokens', () => {
      rooms.EliorsCottage.addItem(item('constructor'))
      const tree = game.getCommandCompletions()
      expect(tree.take).toEqual({ constructor: null })
    })
  })

  describe('save and load', () => {
    class StateAct extends Act {
      done = false

      constructor(label: string, classes = {}) {
        const room = new Room({
          name: `${label} Room`,
          description: `The ${label} room.`,
        })
        super({
          name: label,
          rooms: { [`${label}Room`]: room },
          quests: [],
          musicFile: `${label}.mp3`,
          musicInfo: '',
          classes,
        })
      }

      override isCompleted(): boolean {
        return this.done
      }
    }

    function twoActGame(storage: SaveStorage = new MemorySaveStorage()): Game {
      return new Game(
        [
          new StateAct('First', { StateAct, EchoSpell }),
          new StateAct('Second'),
        ],
        {
          saveStorage: storage,
        },
      )
    }

    function advanceToSecondAct(game: Game): void {
      game.newTurn()
      game.newTurn()
      ;(game.acts[0] as StateAct).done = true
      game.newTurn()
      game.newTurn()
      game.newTurn()
      expect(game.currentAct).toBe(1)
    }

    it('saves to the default and named slots and loads them back', () => {
      const storage = new MemorySaveStorage()
      const game = twoActGame(storage)
      expect(game.save()).toBe('[event]Game saved successfully.[/event]')
      expect(game.save('MySlot')).toBe(
        '[event]Game saved successfully.[/event]',
      )
      expect(storage.read('retroquest')).not.toBeNull()
      expect(storage.read('myslot')).not.toBeNull()
      expect(storage.read('MySlot')).toBeNull()
      expect(game.load()).toBe('[event]Game loaded successfully.[/event]')
      expect(game.load('MySlot')).toBe(
        '[event]Game loaded successfully.[/event]',
      )
      expect(game.load('unknown')).toBe(
        '[failure]No save file found.[/failure]',
      )
    })

    it.each([
      '../evil',
      '/absolute/path',
      'has spaces',
      'has\\backslash',
      'has\x00null',
      '',
    ])('rejects the save name %j', (name) => {
      const game = twoActGame()
      expect(game.save(name)).toContain('[failure]Invalid save name')
      expect(game.load(name)).toContain('[failure]Invalid save name')
    })

    it('reports storage failures', () => {
      const broken = {
        write: () => {
          throw new Error('quota')
        },
        read: () => {
          throw new Error('blocked')
        },
      }
      const game = twoActGame(broken)
      expect(game.save()).toBe('[failure]Failed to save game: quota[/failure]')
      expect(game.load()).toBe(
        '[failure]Failed to load game: blocked[/failure]',
      )
    })

    it('restores the saved act and state in a fresh game', () => {
      const storage = new MemorySaveStorage()
      const game = twoActGame(storage)
      advanceToSecondAct(game)
      game.state.setStoryFlag('seen', true)
      game.save()

      const fresh = twoActGame(storage)
      expect(fresh.load()).toContain('loaded')
      expect(fresh.currentAct).toBe(1)
      expect(fresh.getActName()).toBe('Act 2')
      expect(fresh.state.currentRoom.name).toBe('Second Room')
      expect(fresh.state.currentRoom).toBe(fresh.state.allRooms.SecondRoom)
      expect(fresh.state.getStoryFlag('seen')).toBe(true)
    })

    it('moves back to an earlier act when loading its save', () => {
      const game = twoActGame()
      game.save()
      advanceToSecondAct(game)
      game.load()
      expect(game.currentAct).toBe(0)
    })

    it('lets the loaded act migrate the loaded state', () => {
      const game = twoActGame()
      advanceToSecondAct(game)
      const data = game.toSaveData()
      const fresh = twoActGame()
      const afterLoad = vi.spyOn(fresh.acts[1], 'afterLoad')

      fresh.loadSaveData(data)

      expect(afterLoad).toHaveBeenCalledWith(fresh.state)
    })

    it('refreshes saved text after the act migrates and before quest logs rebuild', () => {
      const game = twoActGame()
      advanceToSecondAct(game)
      const data = game.toSaveData()
      const fresh = twoActGame()
      const order: string[] = []
      vi.spyOn(fresh.acts[1], 'afterLoad').mockImplementation(() => {
        order.push('afterLoad')
      })
      vi.spyOn(GameState.prototype, 'refreshSavedText').mockImplementation(
        () => {
          order.push('refreshSavedText')
        },
      )
      vi.spyOn(GameState.prototype, 'refreshQuestLogs').mockImplementation(
        () => {
          order.push('refreshQuestLogs')
        },
      )

      fresh.loadSaveData(data)
      vi.restoreAllMocks()

      expect(order).toEqual([
        'afterLoad',
        'refreshSavedText',
        'refreshQuestLogs',
      ])
    })

    it('loads a save made after the last act ended into that act', () => {
      const storage = new MemorySaveStorage()
      const game = twoActGame(storage)
      advanceToSecondAct(game)
      ;(game.acts[1] as StateAct).done = true
      game.newTurn()
      expect(game.isGameOver()).toBe(true)
      expect(game.isRunning).toBe(false)
      game.save()
      const fresh = twoActGame(storage)
      fresh.newTurn()
      fresh.newTurn()
      expect(fresh.load()).toContain('loaded')
      expect(fresh.currentAct).toBe(1)
      expect(fresh.isActRunning()).toBe(true)
      expect(fresh.state.currentRoom.name).toBe('Second Room')
      // Not complete as loaded, so completing it ends the game.
      ;(fresh.acts[1] as StateAct).done = true
      fresh.newTurn()
      expect(fresh.isGameOver()).toBe(true)
    })

    it('does not end a loaded finished game again', () => {
      const game = twoActGame()
      advanceToSecondAct(game)
      const data = game.toSaveData()
      const fresh = twoActGame()
      ;(fresh.acts[1] as StateAct).done = true

      fresh.loadSaveData(data)
      fresh.newTurn()

      expect(fresh.isActRunning()).toBe(true)
      expect(fresh.getActCompleteText()).toBeNull()
    })

    it('ends the last act again once an unfinished save is loaded', () => {
      const game = twoActGame()
      advanceToSecondAct(game)
      const unfinished = game.toSaveData()
      const last = game.acts[1] as StateAct
      last.done = true
      game.loadSaveData(unfinished)
      last.done = false
      game.loadSaveData(unfinished)
      last.done = true

      game.newTurn()

      expect(game.isGameOver()).toBe(true)
    })

    it('moves on from a loaded earlier act that is already complete', () => {
      const game = twoActGame()
      game.newTurn()
      game.newTurn()
      const data = game.toSaveData()
      ;(game.acts[0] as StateAct).done = true

      game.loadSaveData(data)
      game.newTurn()

      expect(game.isActTransitioning()).toBe(true)
    })

    it('saves the next act, as it will begin, when the save comes between acts', () => {
      const game = twoActGame()
      game.newTurn()
      game.newTurn()
      ;(game.acts[0] as StateAct).done = true
      game.newTurn()
      expect(game.isActTransitioning()).toBe(true)
      const data = game.toSaveData()
      expect(game.currentAct).toBe(0)

      const fresh = twoActGame()
      expect(fresh.loadSaveData(data)).toContain('loaded')
      expect(fresh.currentAct).toBe(1)
      expect(fresh.state.currentRoom.name).toBe('Second Room')
    })

    it('plays on from a load made between acts or after the last one', () => {
      const game = twoActGame()
      game.newTurn()
      game.newTurn()
      const data = game.toSaveData()
      ;(game.acts[0] as StateAct).done = true
      game.newTurn()
      expect(game.isActTransitioning()).toBe(true)

      expect(game.loadSaveData(data)).toContain('loaded')

      expect(game.isActRunning()).toBe(true)
      expect(game.acceptInput).toBe(true)
      expect(game.currentAct).toBe(0)

      const last = twoActGame()
      advanceToSecondAct(last)
      const secondData = last.toSaveData()
      ;(last.acts[1] as StateAct).done = true
      last.newTurn()
      expect(last.isGameOver()).toBe(true)

      last.loadSaveData(secondData)

      expect(last.isActRunning()).toBe(true)
      expect(last.isRunning).toBe(true)
      expect(last.acceptInput).toBe(true)
    })

    it('carries a virtue into the next act and through a save round-trip', () => {
      const game = twoActGame()
      game.newTurn()
      game.newTurn()
      game.state.addVirtue('mercy')
      ;(game.acts[0] as StateAct).done = true
      game.newTurn()
      game.newTurn()
      game.newTurn()
      expect(game.currentAct).toBe(1)
      expect(game.state.hasVirtue('mercy')).toBe(true)
      const fresh = twoActGame()
      expect(fresh.loadSaveData(game.toSaveData())).toContain('loaded')
      expect(fresh.state.hasVirtue('mercy')).toBe(true)
    })

    it('carries a recorded moment into the next act and through a save round-trip', () => {
      const game = twoActGame()
      game.newTurn()
      game.newTurn()
      game.state.recordMoment('lore_1_x')
      ;(game.acts[0] as StateAct).done = true
      game.newTurn()
      game.newTurn()
      game.newTurn()
      expect(game.currentAct).toBe(1)
      expect(game.state.momentIds()).toEqual(['lore_1_x'])
      const fresh = twoActGame()
      fresh.loadSaveData(game.toSaveData())
      expect(fresh.state.momentIds()).toEqual(['lore_1_x'])
    })

    it('exposes the save data for other storages and rejects broken data', () => {
      const game = twoActGame()
      const data = game.toSaveData()
      expect(JSON.parse(data)).toMatchObject({ version: 4, actIndex: 0 })
      expect(game.loadSaveData(data)).toBe(
        '[event]Game loaded successfully.[/event]',
      )
      expect(game.loadSaveData('not json')).toContain(
        '[failure]Failed to load game',
      )
      expect(game.loadSaveData('{"version":99,"state":{}}')).toContain(
        '[failure]Failed to load game',
      )
      expect(game.loadSaveData('{"version":1}')).toContain(
        `older version of ${GAME_NAME}`,
      )
      expect(game.loadSaveData('{"version":4}')).toContain(
        'unsupported save format',
      )
    })

    it('recognises a save from an older version and says so on load', () => {
      const game = twoActGame()
      const data = game.toSaveData()
      const older = (version: number): string =>
        JSON.stringify({
          ...(JSON.parse(data) as Record<string, unknown>),
          version,
        })
      expect(isOutdatedSave(older(2))).toBe(true)
      expect(isOutdatedSave(older(3))).toBe(true)
      expect(isOutdatedSave(data)).toBe(false)
      expect(isOutdatedSave('{"version":99}')).toBe(false)
      expect(isOutdatedSave('{}')).toBe(false)
      expect(isOutdatedSave('not json')).toBe(false)

      const state = game.state
      expect(game.loadSaveData(older(3))).toBe(
        `[failure]That save was made by an older version of ${GAME_NAME}` +
          ' and can no longer be loaded.[/failure]',
      )
      expect(game.state).toBe(state)
    })

    it('keeps a known spell castable by its shown name after a save round-trip', () => {
      const game = twoActGame()
      game.state.knownSpells.push(new EchoSpell('two_words', 'Two Words'))
      const reloaded = twoActGame()
      reloaded.loadSaveData(game.toSaveData())
      const [spell] = reloaded.state.knownSpells
      expect(spell).toMatchObject({ id: 'two_words', name: 'Two Words' })
      expect(reloaded.state.hasSpell('two_words')).toBe(true)
      expect(reloaded.cast('two words')).toContain('Two Words')
    })

    it('starts a later act fresh after a save of an earlier act is loaded', () => {
      const game = twoActGame()
      const second = game.acts[1]
      second.rooms.SecondRoom.items.push(item('pebble'))
      const firstActSave = game.toSaveData()
      const first = game.acts[0]
      if (!(first instanceof StateAct)) throw new Error('no first act')
      first.done = true
      /** Turn until the second act runs. */
      const enterSecondAct = (): void => {
        for (let turn = 0; turn < 10; turn++) {
          if (game.currentAct === 1 && game.isActRunning()) return
          game.newTurn()
        }
        throw new Error('the second act never started')
      }

      enterSecondAct()
      expect(game.take('pebble')).not.toContain('failure')
      expect(game.loadSaveData(firstActSave)).toContain('loaded')
      enterSecondAct()

      expect(game.state.currentRoom.items.map((i) => i.name)).toEqual([
        'pebble',
      ])
      expect(game.state.inventory).toEqual([])
    })

    it('names act classes after their act so acts may share class names', () => {
      const game = twoActGame()
      expect(game.registry.names()).toContain('First.StateAct')
      expect(game.registry.names()).toContain('GameState')
    })
  })
})

describe('Game.itemNamed', () => {
  /** An item that also answers to one word its name does not hold. */
  class Pendant extends Item {
    constructor() {
      super({ name: 'Token', description: 'A test item', canBeCarried: true })
    }

    /** Also answers to "pendant". */
    override answersTo(name: string): boolean {
      return super.answersTo(name) || name === 'pendant'
    }
  }

  const everything = (): boolean => true

  it('gives the full name of an item by a name only it knows', () => {
    const game = makeGame()
    game.state.inventory.push(new Pendant())

    expect(game.itemNamed('pendant', everything)).toBe('Token')
    expect(game.itemNamed('the pendant', everything)).toBe('Token')
    expect(game.itemNamed('bob', everything)).toBeNull()
  })

  it('looks only among the items offered', () => {
    const game = makeGame()
    game.state.currentRoom.items.push(new Pendant())

    expect(game.itemNamed('pendant', (name) => name === 'Other')).toBeNull()
    expect(game.itemNamed('pendant', (name) => name === 'Token')).toBe('Token')
  })
})

describe('normalizeSaveName', () => {
  it('trims and lowercases a valid name', () => {
    expect(normalizeSaveName('  My-Save_1 ')).toBe('my-save_1')
  })

  it.each(['', 'my save', 'a.b', 'a/b', 'é'])('rejects %j', (name) => {
    expect(normalizeSaveName(name)).toBeNull()
  })
})
