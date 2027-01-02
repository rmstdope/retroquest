import { describe, expect, it } from 'vitest'
import { createMemoryStorage, type AppStorage } from '@/storage/appStorage'
import {
  AUTOSAVE_KEY,
  NAMED_KEY,
  QUICK_KEY,
  QUICK_META_KEY,
  SLOTS_KEY,
} from '@/storage/saveKeys'
import { demoSavesOf, readSave } from './savedGames'

const DATA = '{"version":4}'

/** A demo's storage holding one save of each kind. */
function fullDemo(): AppStorage {
  const storage = createMemoryStorage()
  const slots: unknown[] = Array(8).fill(null)
  slots[2] = { slot: 3, data: DATA, room: 'The Forge' }
  storage.setItem(
    AUTOSAVE_KEY,
    JSON.stringify({ data: DATA, room: 'Act I complete', finished: true }),
  )
  storage.setItem(QUICK_KEY, DATA)
  storage.setItem(QUICK_META_KEY, JSON.stringify({ room: 'The Mill' }))
  storage.setItem(SLOTS_KEY, JSON.stringify(slots))
  storage.setItem(NAMED_KEY, JSON.stringify([{ name: 'before', data: DATA }]))
  return storage
}

describe("the demo's saves", () => {
  it('lists only the saves there are, autosave, quick, slots, named', () => {
    const { cards, unreadable } = demoSavesOf(fullDemo())

    expect(cards.map((card) => [card.slot, card.room, card.name])).toEqual([
      [-2, 'Act I complete', undefined],
      [0, 'The Mill', undefined],
      [3, 'The Forge', undefined],
      [-1, null, 'before'],
    ])
    expect(cards.every((card) => card.demo)).toBe(true)
    expect(cards[0].finished).toBe(true)
    expect(unreadable).toBe(false)
  })

  it('says nothing of a demo that saved nothing', () => {
    expect(demoSavesOf(createMemoryStorage())).toEqual({
      cards: [],
      unreadable: false,
    })
  })

  it('offers what can be read and says that something cannot', () => {
    const storage = fullDemo()
    storage.setItem(AUTOSAVE_KEY, 'broken')
    storage.setItem(QUICK_KEY, '{cut off')

    const { cards, unreadable } = demoSavesOf(storage)

    expect(cards.map((card) => card.slot)).toEqual([3, -1])
    expect(unreadable).toBe(true)
  })

  it.each([
    [SLOTS_KEY, '[]'],
    [SLOTS_KEY, '[{"slot":1},null,null,null,null,null,null,null]'],
    [NAMED_KEY, '{}'],
    [NAMED_KEY, `[{"data":${JSON.stringify(DATA)}}]`],
  ])('counts a damaged %s as unreadable', (key, value) => {
    const storage = createMemoryStorage()
    storage.setItem(key, value)

    expect(demoSavesOf(storage)).toEqual({ cards: [], unreadable: true })
  })

  it('reads each of its files once, however many saves they hold', () => {
    const kept = fullDemo()
    const read: string[] = []

    demoSavesOf({
      getItem: (key) => {
        read.push(key)
        return kept.getItem(key)
      },
    })

    expect(read).toEqual([...new Set(read)])
  })

  it('counts a file that cannot be read', () => {
    const storage: AppStorage = {
      ...createMemoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
    }

    expect(demoSavesOf(storage)).toEqual({ cards: [], unreadable: true })
  })
})

describe('reading one save', () => {
  it('finds the save a card stands for, in the storage given', () => {
    const storage = fullDemo()

    for (const card of demoSavesOf(storage).cards)
      expect(readSave(storage, card)?.data).toBe(DATA)
    expect(readSave(storage, { slot: 1 })).toBeNull()
    expect(readSave(createMemoryStorage(), { slot: -2 })).toBeNull()
  })
})
