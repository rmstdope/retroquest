import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Character } from './Character'
import { GameState } from './GameState'
import { Item } from './Item'
import { Quest } from './Quest'
import { Room } from './Room'
import { Spell } from './Spell'

/** A quest whose trigger, update and completion answers the test controls. */
class DummyQuest extends Quest {
  triggers: boolean
  completes: boolean
  updates = false
  main = false

  constructor(name: string, triggers = false, completes = false) {
    super({ name, description: `${name} description` })
    this.triggers = triggers
    this.completes = completes
  }

  override checkTrigger(): boolean {
    return this.triggers
  }

  override checkCompletion(): boolean {
    return this.completes
  }

  override checkUpdate(): boolean {
    return this.updates
  }

  override isMain(): boolean {
    return this.main
  }
}

function item(name: string, shortName?: string): Item {
  return new Item({ name, description: `A ${name}`, shortName })
}

describe('GameState', () => {
  let room: Room
  let quest1: DummyQuest
  let quest2: DummyQuest
  let gs: GameState

  beforeEach(() => {
    room = new Room({ name: 'TestRoom', description: 'A test room.' })
    quest1 = new DummyQuest('Quest1', true, false)
    quest2 = new DummyQuest('Quest2', false, true)
    gs = new GameState(room, { TestRoom: room }, [quest1, quest2])
  })

  it("keeps its own quest list, leaving the act's untouched", () => {
    const quests = [quest1, quest2]
    const state = new GameState(room, { TestRoom: room }, quests)
    state.nextActivatedQuest()
    expect(quests).toEqual([quest1, quest2])
  })

  it('starts in the starting room, which counts as visited', () => {
    expect(gs.currentRoom).toBe(room)
    expect(gs.visitedRooms).toEqual(['TestRoom'])
    expect(gs.inventory).toEqual([])
    expect(gs.knownSpells).toEqual([])
    expect(gs.nonActivatedQuests).toEqual([quest1, quest2])
    expect(gs.activatedQuests).toEqual([])
    expect(gs.completedQuests).toEqual([])
  })

  describe('refreshSavedText', () => {
    it('asks every saved room, room item and character, carried item, known spell and quest', () => {
      const lying = item('stone')
      const carried = item('coin')
      const person = new Character({ name: 'Ada', description: 'Ada.' })
      const spell = new Spell({
        id: 'glow',
        name: 'glow',
        description: 'Glow.',
      })
      room.addItem(lying)
      room.addCharacter(person)
      gs.addItemToInventory(carried)
      gs.learnSpell(spell)
      gs.nextActivatedQuest()
      const done = new DummyQuest('Done')
      gs.completedQuests.push(done)
      const asked = [room, lying, person, carried, spell, quest1, quest2, done]
      const spies = asked.map((target) => vi.spyOn(target, 'refreshSavedText'))

      gs.refreshSavedText()

      for (const spy of spies) expect(spy).toHaveBeenCalledWith(gs)
    })
  })

  describe('quests', () => {
    it('moves a triggered quest from non-activated to activated', () => {
      expect(gs.nextActivatedQuest()).toBe(quest1)
      expect(gs.activatedQuests).toContain(quest1)
      expect(gs.nonActivatedQuests).not.toContain(quest1)
      expect(gs.nextActivatedQuest()).toBeNull()
    })

    it('settles a quest completed before it was offered as completed, reporting only that', () => {
      class Early extends Quest {
        override checkUpdate(): boolean {
          if (this.latestStage) return false
          this.latestStage = 'news'
          return true
        }
      }
      const early = new Early({ name: 'Early', description: 'Early.' })
      gs = new GameState(room, { TestRoom: room }, [early])
      early.complete(gs)

      const changes = gs.settleQuests()

      expect(changes.activated).toEqual([])
      expect(changes.updated).toEqual([])
      expect(changes.completed).toEqual([early])
      expect(gs.isQuestCompleted('Early')).toBe(true)
    })

    it('moves quests already completed but not yet settled to completed, reporting nothing', () => {
      const waiting = new DummyQuest('Waiting')
      const active = new DummyQuest('Active')
      const open = new DummyQuest('Open')
      const later = new DummyQuest('Later')
      waiting.completed = true
      active.completed = true
      gs.nonActivatedQuests = [waiting, later]
      gs.activatedQuests = [active, open]

      gs.settleFinishedQuests()

      expect(gs.nonActivatedQuests).toEqual([later])
      expect(gs.activatedQuests).toEqual([open])
      expect(gs.completedQuests).toEqual([waiting, active])
      expect(gs.settleQuests()).toEqual({
        activated: [],
        updated: [],
        completed: [],
      })
    })

    it('returns the first activated quest reporting an update', () => {
      const q1 = new DummyQuest('Q1')
      const q2 = new DummyQuest('Q2')
      q2.updates = true
      gs.activatedQuests = [q1, q2]
      expect(gs.nextUpdatedQuest()).toBe(q2)
      q2.updates = false
      expect(gs.nextUpdatedQuest()).toBeNull()
    })

    it('moves a completed quest from activated to completed', () => {
      gs.activatedQuests = [quest1, quest2]
      expect(gs.nextCompletedQuest()).toBe(quest2)
      expect(gs.completedQuests).toContain(quest2)
      expect(gs.activatedQuests).not.toContain(quest2)
      expect(gs.nextCompletedQuest()).toBeNull()
    })

    it("raises a settled quest's declared flag, whatever completed it", () => {
      class Flagged extends DummyQuest {
        override completedFlag(): string {
          return 'ends_completed'
        }
      }
      const ends = new Flagged('Ends', false, true)
      gs.activatedQuests = [ends]
      gs.settleQuests()
      expect(ends.completed).toBe(true)
      expect(gs.getStoryFlag('ends_completed')).toBe(true)
    })

    it('settles every pending quest event in one call, then reports nothing', () => {
      const starts = new DummyQuest('Starts', true, false)
      const changes = new DummyQuest('Changes')
      changes.updates = true
      // a real quest reports its log change once, then settles
      changes.checkUpdate = (): boolean => {
        const changed = changes.updates
        changes.updates = false
        return changed
      }
      const ends = new DummyQuest('Ends', false, true)
      gs.nonActivatedQuests = [starts]
      gs.activatedQuests = [changes, ends]
      const settled = gs.settleQuests()
      expect(settled.activated).toEqual([starts])
      expect(settled.completed).toEqual([ends])
      expect(gs.completedQuests).toEqual([ends])
      expect(settled.updated).toEqual([changes])
      expect(gs.settleQuests()).toEqual({
        activated: [],
        updated: [],
        completed: [],
      })
    })

    it('tells whether a quest is activated or completed by name', () => {
      gs.activatedQuests = [quest1]
      expect(gs.isQuestActivated('Quest1')).toBe(true)
      expect(gs.isQuestCompleted('Quest1')).toBe(false)
      gs.completedQuests = [quest2]
      expect(gs.isQuestCompleted('Quest2')).toBe(true)
      expect(gs.isQuestActivated('Quest2')).toBe(false)
    })

    it('finds quests by name in every list, case-insensitively', () => {
      const quest3 = new DummyQuest('Quest3', true, true)
      gs.nonActivatedQuests = [quest1]
      gs.activatedQuests = [quest2]
      gs.completedQuests = [quest3]
      expect(gs.getQuest('Quest1')).toBe(quest1)
      expect(gs.getQuest('quest1')).toBe(quest1)
      expect(gs.getQuest('Quest2')).toBe(quest2)
      expect(gs.getQuest('Quest3')).toBe(quest3)
      expect(gs.getQuest('NotAQuest')).toBeNull()
    })
  })

  describe('story flags', () => {
    it('sets, reads and overwrites flags; unknown flags are false', () => {
      expect(gs.getStoryFlag('door_open')).toBe(false)
      gs.setStoryFlag('door_open', true)
      expect(gs.getStoryFlag('door_open')).toBe(true)
      gs.setStoryFlag('door_open', false)
      expect(gs.getStoryFlag('door_open')).toBe(false)
    })
  })

  describe('rooms', () => {
    it('marks rooms visited once', () => {
      const other = new Room({ name: 'AnotherRoom', description: '' })
      gs.markVisited(other)
      gs.markVisited(other)
      expect(gs.visitedRooms).toEqual(['TestRoom', 'AnotherRoom'])
    })

    it('finds rooms by display name, case-insensitively', () => {
      const other = new Room({ name: 'AnotherRoom', description: '' })
      gs.allRooms = { TestRoom: room, Other: other }
      expect(gs.getRoom('anotherroom')).toBe(other)
      expect(gs.getRoom('NonExistentRoom')).toBeNull()
    })
  })

  describe('inventory', () => {
    it('resolves a story name once: bag first, then room, short or full', () => {
      const roomKey = item('Rusted Locker Key', 'key')
      const bagKey = item("Miner's Key", 'key')
      room.addItem(roomKey)
      gs.addItemToInventory(bagKey)
      expect(gs.findItems('KEY')).toEqual([bagKey, roomKey])
      expect(gs.findItem('key')).toBe(bagKey)
      expect(gs.findItem('rusted locker key')).toBe(roomKey)
      expect(gs.findItems('key', { inventory: false })).toEqual([roomKey])
      expect(gs.findItems('key', { room: false })).toEqual([bagKey])
      expect(gs.findItem('nope')).toBeNull()
    })

    it('hands back the part an item names by the word, bag and room alike', () => {
      const lid = item('lid')
      /** A chest whose lid answers in its place. */
      class Chest extends Item {
        override answersTo(name: string): boolean {
          return super.answersTo(name) || name.toLowerCase() === 'lid'
        }
        override partNamed(name: string): Item {
          return name.toLowerCase() === 'lid' ? lid : this
        }
      }
      const chest = new Chest({ name: 'chest', description: 'Oak.' })
      room.addItem(chest)
      expect(gs.findItem('LID')).toBe(lid)
      expect(gs.findItem('chest')).toBe(chest)
      room.items.length = 0
      gs.addItemToInventory(chest)
      expect(gs.findItems('lid')).toEqual([lid])
    })

    it('puts an item that gives way on a word after those that do not', () => {
      /** A brooch that answers to "key" but leaves the word to a real key. */
      class KeyShapedBrooch extends Item {
        override answersTo(name: string): boolean {
          return super.answersTo(name) || name.toLowerCase() === 'key'
        }
        override givesWayOn(name: string): boolean {
          return name.toLowerCase() === 'key'
        }
      }
      const brooch = new KeyShapedBrooch({ name: 'brooch', description: '' })
      const roomKey = item('Rusted Locker Key', 'key')
      gs.addItemToInventory(brooch)
      expect(gs.findItem('key')).toBe(brooch)
      room.addItem(roomKey)
      expect(gs.findItems('KEY')).toEqual([roomKey, brooch])
      expect(gs.findItem('brooch')).toBe(brooch)
    })

    it('removes carried items by short name as well as full name', () => {
      gs.addItemToInventory(item('Rusty Hoe', 'hoe'), 2)
      expect(gs.removeItemFromInventory('hoe')).toBe(1)
      expect(gs.removeAllItemsFromInventory('hoe')).toBe(1)
      expect(gs.hasItem('Rusty Hoe')).toBe(false)
    })

    it('adds, finds (by name or short name) and removes items', () => {
      gs.addItemToInventory(item('item1', 'itm1'))
      expect(gs.hasItem('item1')).toBe(true)
      expect(gs.hasItem('itm1')).toBe(true)
      gs.removeItemFromInventory('item1')
      expect(gs.hasItem('item1')).toBe(false)
    })

    it('batches several items of the same kind', () => {
      for (let i = 0; i < 5; i++) gs.addItemToInventory(item('coin'))
      for (let i = 0; i < 3; i++) gs.addItemToInventory(item('key'))
      gs.addItemToInventory(item('sword'))

      expect(gs.getInventorySummary()).toEqual({ coin: 5, key: 3, sword: 1 })
      expect(gs.getItemCount('coin')).toBe(5)
      expect(gs.getItemCount('nonexistent')).toBe(0)
      expect(gs.hasItem('potion')).toBe(false)

      const stats = gs.stats()
      expect(stats).toContain('5 coin')
      expect(stats).toContain('3 key')
      expect(stats).toContain('sword')
      expect(stats).not.toContain('1 sword')

      expect(gs.removeItemFromInventory('coin', 2)).toBe(2)
      expect(gs.getItemCount('coin')).toBe(3)
      expect(gs.removeItemFromInventory('key', 5)).toBe(3)
      expect(gs.getItemCount('key')).toBe(0)
      expect(gs.removeAllItemsFromInventory('coin')).toBe(3)
      expect(gs.hasItem('coin')).toBe(false)
      expect(gs.inventory).toHaveLength(1)
    })

    it('adds an item several times with a count', () => {
      const coin = item('coin')
      gs.addItemToInventory(item('sword'))
      gs.addItemToInventory(coin, 5)
      gs.addItemToInventory(coin, 3)
      expect(gs.getItemCount('coin')).toBe(8)
      expect(gs.getInventorySummary()).toEqual({ coin: 8, sword: 1 })
      expect(gs.inventory).toHaveLength(9)
    })

    it('removes from the inventory first, then from the current room', () => {
      gs.addItemToInventory(item('coin'), 3)
      gs.addItemToInventory(item('sword'))
      room.items.push(item('coin'), item('coin'), item('gem'))

      expect(gs.removeItemFromInventoryOrRoom('sword', 1)).toBe(1)
      expect(room.items).toHaveLength(3)
      expect(gs.removeItemFromInventoryOrRoom('coin', 5)).toBe(5)
      expect(gs.getItemCount('coin')).toBe(0)
      expect(room.items).toHaveLength(1)
      expect(gs.removeItemFromInventoryOrRoom('gem', 3)).toBe(1)
      expect(room.items).toHaveLength(0)
      expect(gs.removeItemFromInventoryOrRoom('nonexistent', 1)).toBe(0)

      gs.addItemToInventory(item('Health Potion', 'potion'))
      expect(gs.removeItemFromInventoryOrRoom('potion', 1)).toBe(1)
      expect(gs.getItemCount('Health Potion')).toBe(0)
    })

    it('prefers the inventory over rooms when finding an item', () => {
      const inInventory = item('amulet')
      const inRoom = item('amulet')
      const chamber = new Room({ name: 'Chamber', description: '' })
      chamber.items = [inRoom]
      gs.addItemToInventory(inInventory)
      gs.allRooms = { Chamber: chamber }
      expect(gs.getItem('amulet')).toBe(inInventory)
    })

    it('finds items in the inventory and in any room by name or short name', () => {
      const carried = item('item1', 'itm1')
      const elsewhere = item('item2', 'itm2')
      const other = new Room({ name: 'RoomWithItem', description: '' })
      other.items = [elsewhere]
      gs.addItemToInventory(carried)
      gs.allRooms = { TestRoom: room, RoomWithItem: other }
      expect(gs.getItem('item1')).toBe(carried)
      expect(gs.getItem('itm1')).toBe(carried)
      expect(gs.getItem('item2')).toBe(elsewhere)
      expect(gs.getItem('itm2')).toBe(elsewhere)
      expect(gs.getItem('notfound')).toBeNull()
    })
  })

  describe('spells', () => {
    it('learns a spell once and finds it by name', () => {
      const fireball = new Spell({
        id: 'fireball',
        name: 'fireball',
        description: 'Burns.',
      })
      gs.learnSpell(fireball)
      gs.learnSpell(
        new Spell({
          id: 'Fireball',
          name: 'Fireball',
          description: 'Burns.',
        }),
      )
      expect(gs.hasSpell('fireball')).toBe(true)
      expect(gs.hasSpell('FIREBALL')).toBe(true)
      expect(gs.knownSpells).toEqual([fireball])
    })
  })

  describe('stats', () => {
    it('lists the room, items, spells, visited rooms and quests', () => {
      gs.addItemToInventory(item('item1'))
      gs.learnSpell(
        new Spell({ id: 'fireball', name: 'fireball', description: '' }),
      )
      gs.activatedQuests = [quest1]
      quest2.main = true
      gs.completedQuests = [quest2]
      const stats = gs.stats()
      expect(stats).toContain('item1')
      expect(stats).toContain('fireball')
      expect(stats).toContain('TestRoom')
      expect(stats).toContain('Quest1 (side)')
      expect(stats).toContain('Quest2 (main)')
    })

    it('lists a spell by its shown name, not its id', () => {
      gs.learnSpell(
        new Spell({
          id: 'foo_bar',
          name: 'foo bar',
          description: '',
        }),
      )
      expect(gs.stats()).toContain('[spell_name]foo bar[/spell_name]')
    })

    it('shows placeholders when there is nothing to list', () => {
      const stats = gs.stats()
      expect(stats).toContain('(empty)')
      expect(stats).toContain('(none)')
    })
  })

  describe('moments', () => {
    it('records each moment once, in order, and starts empty', () => {
      const state = new GameState(
        new Room({ name: 'A', description: '' }),
        {},
        [],
      )
      expect(state.momentIds()).toEqual([])
      state.recordMoment('a')
      state.recordMoment('b')
      state.recordMoment('a')
      expect(state.momentIds()).toEqual(['a', 'b'])
    })
  })

  describe('virtues', () => {
    it('counts every recorded moment of a virtue and reports unknown ones as absent', () => {
      const state = new GameState(
        new Room({ name: 'A', description: '' }),
        {},
        [],
      )
      expect(state.hasVirtue('mercy')).toBe(false)
      expect(state.virtueCount('mercy')).toBe(0)
      state.addVirtue('mercy')
      state.addVirtue('mercy')
      state.addVirtue('truth')
      expect(state.hasVirtue('mercy')).toBe(true)
      expect(state.virtueCount('mercy')).toBe(2)
      expect(state.virtueCount('truth')).toBe(1)
      expect(state.virtues).toEqual(['mercy', 'mercy', 'truth'])
    })
  })
  describe('sound triggers', () => {
    /** A room that declares the trigger 'bell'. */
    class BellRoom extends Room {
      override soundTriggers(): readonly string[] {
        return ['bell']
      }
    }

    it('records a declared trigger with the key of the room it was fired in', () => {
      const bells = new BellRoom({ name: 'Bells', description: 'Ding.' })
      const state = new GameState(bells, { BellRoom: bells }, [])
      state.fireSound('bell')
      expect(state.takeFiredSounds()).toEqual([
        { roomKey: 'BellRoom', trigger: 'bell' },
      ])
    })

    it('ignores a trigger the room does not declare', () => {
      const state = new GameState(room, { TestRoom: room }, [])
      state.fireSound('bell')
      expect(state.takeFiredSounds()).toEqual([])
    })

    it('hands each firing over once', () => {
      const bells = new BellRoom({ name: 'Bells', description: 'Ding.' })
      const state = new GameState(bells, { BellRoom: bells }, [])
      state.fireSound('bell')
      state.fireSound('bell')
      expect(state.takeFiredSounds()).toHaveLength(2)
      expect(state.takeFiredSounds()).toEqual([])
    })
  })
})

describe('GameState words to say', () => {
  const vocabulary = ['Stay', 'Patches', 'Mira', 'Yes']
  let state: GameState

  beforeEach(() => {
    state = new GameState(
      new Room({ name: 'R', description: 'A room.' }),
      {},
      [],
    )
  })

  it('offers only Yes and No before any word is met', () => {
    expect(state.wordsToSay()).toEqual([
      { word: 'Yes', isNew: false },
      { word: 'No', isNew: false },
    ])
  })

  it('adds met words after Yes and No, A to Z, each new', () => {
    state.meetWords('Tell Patches to stay. [dim]Mira[/dim] waits.', vocabulary)
    expect(state.wordsToSay()).toEqual([
      { word: 'Yes', isNew: false },
      { word: 'No', isNew: false },
      { word: 'Mira', isNew: true },
      { word: 'Patches', isNew: true },
      { word: 'Stay', isNew: true },
    ])
  })

  it('lists a word once however often it is met, and Yes only as the fixed pill', () => {
    state.meetWords('yes, yes, stay', vocabulary)
    state.meetWords('Stay!', vocabulary)
    expect(state.wordsToSay().map((w) => w.word)).toEqual(['Yes', 'No', 'Stay'])
  })

  it('clears the dot of a word once it has been said', () => {
    state.meetWords('stay patches', vocabulary)
    state.sayWords('Stay, please', vocabulary)
    expect(state.wordsToSay().filter((w) => w.isNew)).toEqual([
      { word: 'Patches', isNew: true },
    ])
  })

  it('keeps a word said before it was met undotted', () => {
    state.sayWords('stay', vocabulary)
    state.meetWords('stay', vocabulary)
    expect(state.wordsToSay().find((w) => w.word === 'Stay')?.isNew).toBe(false)
  })
})
