import { emptyPicture } from '@/lantern/pictureState'
import { AUTOSAVE_SLOT } from '@/lantern/saveKind'
import { setAppStorage } from '@/storage/appStorage'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useBridge, type ActClass } from '@/composables/useBridge'
import {
  Act,
  Character,
  GAME_NAME,
  Item,
  Quest,
  Room,
  type ImagePatch,
} from '@/engine'
import type { SaveSlot } from '@/types/bridge'

/** Minimal localStorage mock shared across all tests in this file. */
const localStorageMock = (() => {
  let store: Record<string, string | null> = {}
  let blocked: string[] = []
  return {
    getItem: vi.fn((key: string) => {
      if (blocked.includes(key)) throw new Error('EBUSY')
      return store[key] ?? null
    }),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key]
    }),
    clear: vi.fn(() => {
      store = {}
      blocked = []
    }),
    _setRaw: (key: string, value: string | null) => {
      store[key] = value
    },
    /** What is kept under `key`, read past any block. */
    _peek: (key: string): string | null => store[key] ?? null,
    /** Reading `key` fails from now on, as a save file another program holds does. */
    _block: (key: string) => {
      blocked.push(key)
    },
  }
})()

function storageFull() {
  localStorageMock.setItem.mockImplementationOnce(() => {
    throw new Error('QuotaExceededError')
  })
}

/** The one thing of the fixture act that can be carried. */
class Pear extends Item {
  constructor() {
    super({ name: 'pear', description: 'A pear.', canBeCarried: true })
  }
}

/** The fixture act's one person. */
class Warden extends Character {
  constructor() {
    super({ name: 'warden', description: 'The warden.' })
  }
}

/** A quest of the fixture act, never started: the save cards only count it. */
class OrchardQuest extends Quest {
  constructor(name = 'Orchard Quest') {
    super({ name, description: 'Look after the orchard.' })
  }

  /** Never started. */
  override checkTrigger(): boolean {
    return false
  }

  /** Never done. */
  override checkCompletion(): boolean {
    return false
  }
}

/** The patches of the orchard's picture. */
const ORCHARD_PATCHES: ImagePatch[] = [
  {
    id: 'pear-taken',
    title: 'Pear taken',
    text: 'The pear is gone.',
    area: 'pear',
    when: 'absent',
  },
  {
    id: 'warden-waiting',
    title: 'Warden waiting',
    text: 'The warden waits.',
    area: 'warden',
    when: 'present',
  },
]

/** The act the bridge is tested on, so that no real act's content is. */
class OrchardAct extends Act {
  constructor() {
    super({
      name: 'Orchard Act',
      rooms: {
        Orchard: new Room({
          name: 'Orchard',
          description: 'An orchard.',
          items: [new Pear()],
          characters: [new Warden()],
        }),
      },
      quests: [new OrchardQuest('First'), new OrchardQuest('Second')],
      classes: { Pear, Warden, OrchardQuest },
      musicFile: '',
      musicInfo: '',
    })
  }

  /** The orchard's patches. */
  override declaredPatches(): readonly ImagePatch[] {
    return ORCHARD_PATCHES
  }
}

/** The bridge under test. */
type Bridge = ReturnType<typeof useBridge>

/** A bridge that loads the fixture act only. */
function fixtureBridge(): Bridge {
  return useBridge(async (): Promise<ActClass[]> => [OrchardAct])
}

/** A bridge with the game running in the fixture act. */
async function runningBridge() {
  const bridge = fixtureBridge()
  await bridge.init()
  bridge.controller.advanceToRunning()
  return bridge
}

describe('useBridge', () => {
  beforeEach(() => {
    localStorageMock.clear()
    setAppStorage(localStorageMock)
    vi.clearAllMocks()
  })

  describe('init', () => {
    it('reports progress and becomes ready', async () => {
      const bridge = fixtureBridge()
      const progress = vi.fn()
      expect(bridge.isReady()).toBe(false)
      await bridge.init(progress)
      expect(progress).toHaveBeenCalledWith('Starting game...')
      expect(progress).toHaveBeenCalledWith('Ready!')
      expect(bridge.isReady()).toBe(true)
    })

    it('loads all four acts', async () => {
      const bridge = useBridge()
      await bridge.init()
      for (const act of [1, 2, 3, 4]) {
        expect(bridge.controller.goldenPath(act).length).toBeGreaterThan(0)
      }
    })

    it('throws when used before init', () => {
      expect(() => useBridge().controller.getRoomName()).toThrow(
        'Game not started',
      )
    })
  })

  describe('newGame', () => {
    it('starts a fresh game from the first act', async () => {
      const bridge = await runningBridge()
      bridge.controller.takeTurn('take pear')
      bridge.newGame()
      bridge.controller.advanceToRunning()
      expect(bridge.controller.getActName()).toBe('Act 1')
      expect(bridge.controller.getInventory()).toEqual([])
      expect(bridge.controller.getRoomItems()).toContain('pear')
    })
  })

  describe('saveData', () => {
    it('is the running game as save data, ready to send with a report', async () => {
      const bridge = await runningBridge()
      expect(JSON.parse(bridge.saveData())).toMatchObject({
        version: 4,
        actIndex: 0,
      })
    })
  })

  describe('quick save', () => {
    it('stores the save data and its details', async () => {
      const bridge = await runningBridge()
      bridge.controller.takeTurn('take pear')
      expect(bridge.quickSaveGame()).toBe('Game saved.')
      const data = localStorageMock.getItem('retroquest_save')
      expect(JSON.parse(data!)).toMatchObject({ version: 4, actIndex: 0 })
      const quick = bridge.getQuickSave()!
      expect(quick.slot).toBe(0)
      expect(quick.act).toBe('Act 1')
      expect(quick.room).toBe('Orchard')
      expect(typeof quick.timestamp).toBe('string')
      expect(quick.quests).toEqual({ completed: 0, total: 2 })
    })

    it('quick save and load restore the game', async () => {
      const bridge = await runningBridge()
      expect(bridge.quickLoadGame()).toBe(
        '[failure]No save file found.[/failure]',
      )
      bridge.controller.takeTurn('take pear')
      expect(bridge.quickSaveGame()).toBe('Game saved.')
      bridge.newGame()
      bridge.controller.advanceToRunning()
      expect(bridge.controller.getInventory()).toEqual([])
      expect(bridge.quickLoadGame()).toContain('loaded')
      expect(bridge.controller.getInventory()[0].name).toContain('pear')
    })

    it('is a failure when storage is full', async () => {
      const bridge = await runningBridge()
      storageFull()
      expect(bridge.quickSaveGame()).toMatch(
        /^\[failure\]The game could not be saved/,
      )
    })

    it("blames this computer's storage on the desktop", async () => {
      const bridge = await runningBridge()
      storageFull()
      vi.stubGlobal('window', { desktopShell: {} })
      try {
        expect(bridge.quickSaveGame()).toBe(
          "[failure]The game could not be saved: this computer's storage is " +
            'full or blocked.[/failure]',
        )
      } finally {
        vi.unstubAllGlobals()
      }
    })

    it('drops the old details when the new ones cannot be stored', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw(
        'retroquest_save_meta',
        JSON.stringify({ act: 'Act 1', room: 'Square', timestamp: 'old' }),
      )
      localStorageMock.setItem
        .mockImplementationOnce((key: string, value: string) =>
          localStorageMock._setRaw(key, value),
        )
        .mockImplementationOnce(() => {
          throw new Error('QuotaExceededError')
        })
      bridge.quickSaveGame()
      expect(localStorageMock.getItem('retroquest_save')).not.toBeNull()
      expect(bridge.getQuickSave()!.room).toBe(null)
    })

    it('has no quick save until one is made', async () => {
      const bridge = await runningBridge()
      expect(bridge.getQuickSave()).toBe(null)
    })

    it('shows an older quick save without its details', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw('retroquest_save', '{}')
      localStorageMock._setRaw('retroquest_save_meta', 'not json')
      expect(bridge.getQuickSave()!.room).toBe(null)
      localStorageMock.removeItem('retroquest_save_meta')
      expect(bridge.getQuickSave()).toEqual({
        slot: 0,
        act: null,
        room: null,
        timestamp: null,
        quests: null,
        outdated: false,
      })
      localStorageMock._setRaw('retroquest_save_meta', 'null')
      expect(bridge.getQuickSave()!.room).toBe(null)
    })

    it('treats a save of the old Python engine as no save', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw('retroquest_save', 'gASVbQAAAAAAAAB9lC4=')
      expect(bridge.getQuickSave()).toBeNull()
      expect(bridge.quickLoadGame()).toBe(
        '[failure]No save file found.[/failure]',
      )
      localStorageMock._setRaw('retroquest_save', '{"version":99}')
      expect(bridge.getQuickSave()).not.toBeNull()
      expect(bridge.quickLoadGame()).toMatch(/^\[failure\]Failed to load game/)
    })

    it('reports progress while the acts load', async () => {
      const progress = vi.fn()
      await fixtureBridge().init(progress)
      expect(progress.mock.calls.map((c) => c[0])).toEqual([
        'Loading the acts...',
        'Starting game...',
        'Ready!',
      ])
    })
  })

  describe('the story kept with a save', () => {
    const STORY = [{ text: 'You look around.' }]

    it.each([
      [
        'the quick save',
        (b: Bridge) => b.quickSaveGame(STORY),
        (b: Bridge) => b.quickLoadGame(),
      ],
      [
        'a slot',
        (b: Bridge) => b.saveToSlot(3, STORY),
        (b: Bridge) => b.loadFromSlot(3),
      ],
      [
        'a named save',
        (b: Bridge) => b.saveNamedGame('story', STORY),
        (b: Bridge) => b.loadNamedGame('story'),
      ],
    ])(
      'gives back the story saved with %s once, after it loads',
      async (_kind, save, load) => {
        const bridge = await runningBridge()
        save(bridge)
        const reloaded = await runningBridge()
        expect(reloaded.takeLoadedStory()).toBe(null)
        expect(load(reloaded)).not.toContain('[failure]')
        expect(reloaded.takeLoadedStory()).toEqual(STORY)
        expect(reloaded.takeLoadedStory()).toBe(null)
      },
    )

    it('keeps the quick save, and no older story, when its story cannot be stored', async () => {
      const bridge = await runningBridge()
      bridge.quickSaveGame(STORY)
      const real = localStorageMock.setItem.getMockImplementation()
      localStorageMock.setItem.mockImplementation(
        (key: string, value: string) => {
          if (key === 'retroquest_save_story')
            throw new Error('QuotaExceededError')
          real?.(key, value)
        },
      )
      try {
        expect(bridge.quickSaveGame([{ text: 'Newer.' }])).toBe('Game saved.')
      } finally {
        localStorageMock.setItem.mockImplementation(real ?? (() => undefined))
      }
      expect(bridge.quickLoadGame()).not.toContain('[failure]')
      expect(bridge.takeLoadedStory()).toBe(null)
    })

    it.each([
      [
        'a slot',
        (b: Bridge) => b.saveToSlot(4, STORY),
        (b: Bridge) => b.loadFromSlot(4),
      ],
      [
        'a named save',
        (b: Bridge) => b.saveNamedGame('full', STORY),
        (b: Bridge) => b.loadNamedGame('full'),
      ],
    ])(
      'keeps %s without its story when the storage cannot hold both',
      async (_kind, save, load) => {
        const bridge = await runningBridge()
        storageFull()
        expect(save(bridge)).toBe('Game saved.')
        expect(load(bridge)).not.toContain('[failure]')
        expect(bridge.takeLoadedStory()).toBe(null)
      },
    )

    it('gives back no story for a save made without one, nor for a failed load', async () => {
      const bridge = await runningBridge()
      bridge.quickSaveGame(STORY)
      bridge.quickSaveGame()
      bridge.quickLoadGame()
      expect(bridge.takeLoadedStory()).toBe(null)
      bridge.saveToSlot(1, STORY)
      localStorageMock._setRaw(
        'retroquest_save_slots',
        localStorageMock
          .getItem('retroquest_save_slots')
          ?.replace(/"data":"(\\.|[^"\\])*"/, '"data":"{}"') ?? null,
      )
      expect(bridge.loadFromSlot(1)).toContain('[failure]')
      expect(bridge.takeLoadedStory()).toBe(null)
    })
  })

  describe('named saves', () => {
    it('stores, overwrites and loads named saves', async () => {
      const bridge = await runningBridge()
      expect(bridge.loadNamedGame('morning')).toBe(
        '[failure]No save file found.[/failure]',
      )
      expect(bridge.saveNamedGame('morning')).toBe('Game saved.')
      bridge.controller.takeTurn('take pear')
      expect(bridge.saveNamedGame('evening')).toBe('Game saved.')
      expect(bridge.saveNamedGame('morning')).toBe('Game saved.')
      const saves = JSON.parse(
        localStorageMock.getItem('retroquest_named_saves')!,
      ) as {
        name: string
      }[]
      expect(saves.map((s) => s.name)).toEqual(['morning', 'evening'])
      bridge.newGame()
      bridge.controller.advanceToRunning()
      expect(bridge.loadNamedGame('evening')).toContain('loaded')
      expect(bridge.controller.getInventory()[0].name).toContain('pear')
      expect(bridge.loadNamedGame('missing')).toBe(
        '[failure]No save file found.[/failure]',
      )
    })

    it('lists named saves as cards, newest first, with their details', async () => {
      const bridge = await runningBridge()
      expect(bridge.getNamedSaves()).toEqual([])
      bridge.saveNamedGame('first')
      bridge.saveNamedGame('second')
      const stored = JSON.parse(
        localStorageMock.getItem('retroquest_named_saves')!,
      ) as { name: string; timestamp: string }[]
      stored[0].timestamp = '2026-01-01T10:00:00.000Z'
      stored[1].timestamp = '2026-02-01T10:00:00.000Z'
      localStorageMock._setRaw('retroquest_named_saves', JSON.stringify(stored))
      const cards = bridge.getNamedSaves()
      expect(cards.map((c) => c.name)).toEqual(['second', 'first'])
      expect(cards[0]).toMatchObject({
        slot: -1,
        act: 'Act 1',
        outdated: false,
      })
      expect(cards[0].room).toBeTruthy()
      expect(cards[0].quests).not.toBeNull()
    })

    it('lists a named save made before details were kept with the name and time only', async () => {
      const bridge = await runningBridge()
      bridge.saveNamedGame('oldrun')
      const stored = JSON.parse(
        localStorageMock.getItem('retroquest_named_saves')!,
      ) as Record<string, unknown>[]
      delete stored[0].act
      delete stored[0].room
      delete stored[0].quests
      delete stored[0].picture
      localStorageMock._setRaw('retroquest_named_saves', JSON.stringify(stored))
      expect(bridge.getNamedSaves()).toEqual([
        {
          slot: -1,
          name: 'oldrun',
          act: null,
          room: null,
          timestamp: stored[0].timestamp,
          quests: null,
          outdated: false,
        },
      ])
    })

    it('keeps storage order for ties and unusable timestamps', async () => {
      const bridge = await runningBridge()
      const entry = (name: string, timestamp: string) => ({
        name,
        timestamp,
        data: '{"version":99}',
      })
      localStorageMock._setRaw(
        'retroquest_named_saves',
        JSON.stringify([
          entry('a', 'garbage'),
          entry('b', '2026-01-01T10:00:00.000Z'),
          entry('c', '2026-01-01T10:00:00.000Z'),
          entry('d', 'garbage'),
        ]),
      )
      expect(bridge.getNamedSaves().map((c) => c.name)).toEqual([
        'b',
        'c',
        'a',
        'd',
      ])
    })

    it('marks a named save from an older version as outdated', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw(
        'retroquest_named_saves',
        JSON.stringify([
          {
            name: 'python',
            timestamp: '2026-01-01T10:00:00.000Z',
            data: '{"version":0}',
          },
        ]),
      )
      expect(bridge.getNamedSaves()[0].outdated).toBe(true)
    })

    it('is a failure when storage is full', async () => {
      const bridge = await runningBridge()
      storageFull()
      expect(bridge.saveNamedGame('morning')).toMatch(/^\[failure\]/)
    })

    it('ignores unreadable named saves', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw('retroquest_named_saves', '{"not":"a list"}')
      expect(bridge.loadNamedGame('x')).toBe(
        '[failure]No save file found.[/failure]',
      )
      localStorageMock._setRaw('retroquest_named_saves', 'garbage')
      expect(bridge.saveNamedGame('x')).toBe('Game saved.')
    })
  })

  describe('save slots (8-slot system)', () => {
    it('returns exactly 8 empty slots when storage is empty', async () => {
      const bridge = await runningBridge()
      const slots = bridge.getSaveSlots()
      expect(slots).toHaveLength(8)
      expect(slots.every((s) => s.act === null && s.room === null)).toBe(true)
      expect(slots.map((s) => s.slot)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    })

    it('stores slot data with act, room, timestamp and quest count', async () => {
      const bridge = await runningBridge()
      expect(bridge.saveToSlot(3)).toBe('Game saved.')
      const slots = JSON.parse(
        localStorageMock.getItem('retroquest_save_slots')!,
      ) as ({
        slot: number
        act: string
        room: string
        timestamp: string
        data: string
      } | null)[]
      expect(slots[2]).toMatchObject({
        slot: 3,
        act: 'Act 1',
        room: 'Orchard',
      })
      expect(typeof slots[2]!.timestamp).toBe('string')
      expect(JSON.parse(slots[2]!.data)).toMatchObject({ version: 4 })
      expect(bridge.getSaveSlots()[2].quests).toEqual({
        completed: 0,
        total: 2,
      })
    })

    it('keeps the picture the player was looking at, and an older save lists without one', async () => {
      const bridge = await runningBridge()
      bridge.saveToSlot(3)
      const saved = bridge.getSaveSlots()[2].picture
      expect(saved).toMatchObject({
        actName: 'Orchard Act',
        roomKey: expect.any(String) as string,
        variant: expect.any(String) as string,
        patchIds: expect.any(Array) as string[],
      })
      expect(saved?.roomKey).not.toBe('')
      const old = Array.from({ length: 8 }, (_, i) =>
        i === 0
          ? {
              slot: 1,
              act: 'Act 1',
              room: 'Square',
              timestamp: 't',
              data: '{}',
            }
          : null,
      )
      localStorageMock._setRaw('retroquest_save_slots', JSON.stringify(old))
      const card = bridge.getSaveSlots()[0]
      expect(card.room).toBe('Square')
      expect(card.picture).toBeUndefined()
    })

    it('reads a picture stored without one of its fields as that field empty', async () => {
      const bridge = await runningBridge()
      bridge.saveToSlot(1)
      const stored = JSON.parse(
        localStorageMock.getItem('retroquest_save_slots')!,
      ) as { picture: Record<string, unknown> }[]
      delete stored[0].picture.patchIds
      localStorageMock._setRaw('retroquest_save_slots', JSON.stringify(stored))
      expect(bridge.getSaveSlots()[0].picture).toMatchObject({
        roomKey: 'Orchard',
        patchIds: [],
      })
    })

    it('lists a save whose stored picture is null, without a picture', async () => {
      const bridge = await runningBridge()
      bridge.saveToSlot(1)
      const stored = JSON.parse(
        localStorageMock.getItem('retroquest_save_slots')!,
      ) as { picture: unknown }[]
      stored[0].picture = null
      localStorageMock._setRaw('retroquest_save_slots', JSON.stringify(stored))
      const card = bridge.getSaveSlots()[0]
      expect(card.room).toBe('Orchard')
      expect(card.picture).toBeUndefined()
    })

    it('overwrites existing data in the same slot and keeps the others', async () => {
      const bridge = await runningBridge()
      const existing = Array.from({ length: 8 }, (_, i) =>
        i === 1
          ? {
              slot: 2,
              act: 'Act 1',
              room: 'Old Room',
              timestamp: 'old',
              data: '{}',
            }
          : i === 0
            ? {
                slot: 1,
                act: 'Act 1',
                room: 'Square',
                timestamp: 't',
                data: '{}',
              }
            : null,
      )
      localStorageMock._setRaw(
        'retroquest_save_slots',
        JSON.stringify(existing),
      )
      bridge.saveToSlot(2)
      const slots = bridge.getSaveSlots()
      expect(slots[1].room).toBe('Orchard')
      expect(slots[0]).toMatchObject({
        act: 'Act 1',
        room: 'Square',
        quests: null,
      })
    })

    it('loads a slot and reports empty or missing slots', async () => {
      const bridge = await runningBridge()
      bridge.controller.takeTurn('take pear')
      bridge.saveToSlot(5)
      bridge.newGame()
      bridge.controller.advanceToRunning()
      expect(bridge.loadFromSlot(5)).toContain('loaded')
      expect(bridge.controller.getInventory()[0].name).toContain('pear')
      expect(bridge.loadFromSlot(6)).toBe(
        '[failure]No save file found.[/failure]',
      )
      localStorageMock.clear()
      expect(bridge.loadFromSlot(5)).toBe(
        '[failure]No save file found.[/failure]',
      )
      expect(bridge.loadFromSlot(0)).toBe(
        '[failure]No save file found.[/failure]',
      )
    })

    it('refuses slots out of range and reports a full storage', async () => {
      const bridge = await runningBridge()
      expect(bridge.saveToSlot(0)).toMatch(/^\[failure\]Invalid save slot/)
      expect(bridge.saveToSlot(9)).toMatch(/^\[failure\]Invalid save slot/)
      storageFull()
      expect(bridge.saveToSlot(2)).toMatch(/^\[failure\]/)
    })

    it('falls back to empty slots when the stored list is unreadable', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw('retroquest_save_slots', '[1,2]')
      expect(bridge.getSaveSlots().every((s) => s.act === null)).toBe(true)
      const old = Array.from({ length: 8 }, (_, i) =>
        i === 0
          ? {
              slot: 1,
              act: 'Act 1',
              room: 'Square',
              timestamp: 't',
              data: 'gASV',
            }
          : null,
      )
      localStorageMock._setRaw('retroquest_save_slots', JSON.stringify(old))
      expect(bridge.getSaveSlots()[0].act).toBeNull()
      expect(bridge.loadFromSlot(1)).toBe(
        '[failure]No save file found.[/failure]',
      )
      localStorageMock._setRaw('retroquest_save_slots', 'garbage')
      expect(bridge.getSaveSlots()).toHaveLength(8)
    })

    it('marks saves from an older version, keeps them, and clears the mark once saved over', async () => {
      const bridge = await runningBridge()
      bridge.saveToSlot(1)
      const older = JSON.stringify({ version: 2, actIndex: 2, state: {} })
      const stored = JSON.parse(
        localStorageMock.getItem('retroquest_save_slots')!,
      ) as ({ data: string } | null)[]
      stored[1] = { ...stored[0]!, data: older }
      const slotsRaw = JSON.stringify(stored)
      localStorageMock._setRaw('retroquest_save_slots', slotsRaw)
      localStorageMock._setRaw('retroquest_save', older)

      expect(bridge.getQuickSave()!.outdated).toBe(true)
      const slots = bridge.getSaveSlots()
      expect(slots.map((s) => s.outdated ?? false)).toEqual([
        false,
        true,
        false,
        false,
        false,
        false,
        false,
        false,
      ])
      expect(slots[1].room).toBe('Orchard')
      expect(bridge.loadFromSlot(2)).toMatch(
        new RegExp(`older version of ${GAME_NAME}`),
      )
      expect(bridge.quickLoadGame()).toMatch(
        new RegExp(`older version of ${GAME_NAME}`),
      )
      expect(localStorageMock.getItem('retroquest_save_slots')).toBe(slotsRaw)
      expect(localStorageMock.getItem('retroquest_save')).toBe(older)

      bridge.saveToSlot(2)
      bridge.quickSaveGame()
      expect(bridge.getSaveSlots()[1].outdated).toBe(false)
      expect(bridge.getQuickSave()!.outdated).toBe(false)
    })
  })

  describe('the autosave', () => {
    it('is not listed until the game has written one', async () => {
      const bridge = await runningBridge()
      expect(bridge.getAutosave()).toBeNull()
      expect(bridge.loadAutosave()).toMatch(/No save file found/)
    })

    it('is a card of its own, with where and when it was made', async () => {
      const bridge = await runningBridge()
      expect(bridge.autosaveGame()).toBe('Game saved.')
      expect(bridge.getAutosave()).toMatchObject({
        slot: AUTOSAVE_SLOT,
        act: 'Act 1',
        room: 'Orchard',
        quests: { completed: 0, total: 2 },
        outdated: false,
      })
      expect(typeof bridge.getAutosave()?.timestamp).toBe('string')
      expect(bridge.getQuickSave()).toBeNull()
      expect(bridge.getSaveSlots().every((s) => s.room === null)).toBe(true)
    })

    it('replaces the last one and loads back with its story', async () => {
      const bridge = await runningBridge()
      bridge.autosaveGame(['first'])
      bridge.controller.handleCommand('take pear')
      bridge.autosaveGame(['second'])
      bridge.newGame()
      expect(bridge.loadAutosave()).not.toMatch(/failure/)
      expect(bridge.controller.getInventory()).toHaveLength(1)
      expect(bridge.takeLoadedStory()).toEqual(['second'])
    })

    it('keeps the game without its story when the story does not fit', async () => {
      const bridge = await runningBridge()
      storageFull()
      expect(bridge.autosaveGame(['long'])).toBe('Game saved.')
      expect(bridge.loadAutosave()).not.toMatch(/failure/)
      expect(bridge.takeLoadedStory()).toBeNull()
    })

    it('leaves the previous one as it was when it cannot be written', async () => {
      const bridge = await runningBridge()
      bridge.autosaveGame()
      const before = localStorageMock._peek('retroquest_autosave')
      storageFull()
      storageFull()
      expect(bridge.autosaveGame(['story'])).toMatch(/^\[failure\]/)
      expect(localStorageMock._peek('retroquest_autosave')).toBe(before)
    })

    it('is marked outdated when an older version made it, and none when unreadable', async () => {
      const bridge = await runningBridge()
      localStorageMock._setRaw(
        'retroquest_autosave',
        JSON.stringify({ data: '{"version":1}', room: 'Square' }),
      )
      expect(bridge.getAutosave()?.outdated).toBe(true)
      localStorageMock._setRaw('retroquest_autosave', 'garbage')
      expect(bridge.getAutosave()).toBeNull()
    })
  })

  describe('saves that cannot be read', () => {
    it('keeps the other slots when the slots cannot be read', async () => {
      const bridge = await runningBridge()
      bridge.saveToSlot(1)
      const before = localStorageMock._peek('retroquest_save_slots')
      localStorageMock._block('retroquest_save_slots')

      expect(bridge.saveToSlot(2)).toMatch(/^\[failure\]/)
      expect(localStorageMock._peek('retroquest_save_slots')).toBe(before)
    })

    it('keeps the other named saves when they cannot be read', async () => {
      const bridge = await runningBridge()
      bridge.saveNamedGame('first')
      const before = localStorageMock._peek('retroquest_named_saves')
      localStorageMock._block('retroquest_named_saves')

      expect(bridge.saveNamedGame('second')).toMatch(/^\[failure\]/)
      expect(localStorageMock._peek('retroquest_named_saves')).toBe(before)
    })

    it('shows no quick save, without failing, when it cannot be read', async () => {
      const bridge = await runningBridge()
      bridge.quickSaveGame()
      localStorageMock._block('retroquest_save')

      expect(bridge.getQuickSave()).toBe(null)
    })
  })

  describe('what every kind of save remembers', () => {
    const STORY = [{ text: 'You look around.' }]
    const kinds: [
      string,
      (b: Bridge) => string,
      (b: Bridge) => SaveSlot | null,
      (b: Bridge) => string,
    ][] = [
      [
        'quick',
        (b) => b.quickSaveGame(STORY),
        (b) => b.getQuickSave(),
        (b) => b.quickLoadGame(),
      ],
      [
        'slot',
        (b) => b.saveToSlot(3, STORY),
        (b) => b.getSaveSlots()[2],
        (b) => b.loadFromSlot(3),
      ],
      [
        'named',
        (b) => b.saveNamedGame('fixture', STORY),
        (b) => b.getNamedSaves()[0],
        (b) => b.loadNamedGame('fixture'),
      ],
    ]

    it.each(kinds)(
      'a %s save keeps the same details and story from one fixture',
      async (_kind, save, card, load) => {
        const bridge = await runningBridge()
        bridge.controller.takeTurn('take pear')
        expect(save(bridge)).toBe('Game saved.')
        expect(card(bridge)).toMatchObject({
          act: 'Act 1',
          room: 'Orchard',
          quests: { completed: 0, total: 2 },
          outdated: false,
        })
        expect(typeof card(bridge)!.timestamp).toBe('string')
        const reloaded = await runningBridge()
        expect(load(reloaded)).not.toContain('[failure]')
        expect(reloaded.takeLoadedStory()).toEqual(STORY)
        expect(reloaded.controller.getInventory()[0].name).toContain('pear')
      },
    )
  })

  describe('a save with data this engine did not write', () => {
    const NO_SAVE = '[failure]No save file found.[/failure]'

    it('is no save at all, whichever way it is filed', async () => {
      const bridge = await runningBridge()
      const corrupt = 'gASVbQAAAAAAAAB9lC4='
      localStorageMock._setRaw('retroquest_save', corrupt)
      localStorageMock._setRaw(
        'retroquest_save_slots',
        JSON.stringify([{ slot: 1, data: corrupt }, ...Array(7).fill(null)]),
      )
      localStorageMock._setRaw(
        'retroquest_named_saves',
        JSON.stringify([{ name: 'old', data: corrupt }]),
      )
      expect(bridge.getQuickSave()).toBe(null)
      expect(bridge.getSaveSlots()[0].act).toBe(null)
      expect(bridge.getNamedSaves()).toEqual([])
      expect(bridge.quickLoadGame()).toBe(NO_SAVE)
      expect(bridge.loadFromSlot(1)).toBe(NO_SAVE)
      expect(bridge.loadNamedGame('old')).toBe(NO_SAVE)
    })
  })

  describe('pictureState', () => {
    it('names the area of each patch that is about one', async () => {
      const bridge = await runningBridge()
      expect(bridge.pictureState().patchAreas).toEqual({
        'pear-taken': 'pear',
        'warden-waiting': 'warden',
      })
    })

    it('names the room and the patches of its picture that apply', async () => {
      const bridge = await runningBridge()
      expect(bridge.pictureState().roomKey).toBe('Orchard')
      expect(bridge.pictureState().patchIds).not.toContain('pear-taken')
      bridge.controller.takeTurn('take pear')
      expect(bridge.pictureState().patchIds).toContain('pear-taken')
    })

    it('is the same after a save is loaded', async () => {
      const bridge = await runningBridge()
      bridge.controller.takeTurn('take pear')
      const before = bridge.pictureState()
      bridge.quickSaveGame()
      bridge.newGame()
      bridge.quickLoadGame()
      expect(bridge.pictureState()).toEqual(before)
    })

    it('is empty before any room is known', async () => {
      const bridge = fixtureBridge()
      await bridge.init()
      expect(bridge.pictureState()).toEqual(emptyPicture())
    })

    it('lists what is in the room that its picture can mark, and follows a pick-up', async () => {
      const bridge = await runningBridge()
      const ids = (): string[] =>
        bridge.pictureState().things.map((thing) => thing.areaId)
      expect(ids()).toContain('pear')
      expect(ids()).toContain('warden')
      bridge.controller.takeTurn('take pear')
      expect(ids()).not.toContain('pear')
    })
  })
})
