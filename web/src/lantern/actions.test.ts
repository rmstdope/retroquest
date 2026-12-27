import { describe, it, expect } from 'vitest'
import {
  VERBS,
  verbById,
  buildCommand,
  targetsFor,
  type ActionContext,
} from './actions'
import { joinWordOf, verbWord } from '@/engine'

const CONTEXT: ActionContext = {
  roomItems: ['bucket', 'old notice'],
  characters: ['villager', 'mira'],
  inventory: [
    '[item_name]lantern[/item_name]',
    '[item_name]2 apple[/item_name]',
  ],
  spells: [
    '[spell_name]revive[/spell_name]',
    '[spell_name]greater_heal[/spell_name]',
  ],
  exits: { north: "Mira's Hut", east: 'General Store' },
  wares: [
    { name: 'rope', price: 1, seller: 'shopkeeper' },
    { name: 'matches', price: 4, seller: 'shopkeeper' },
  ],
  sayWords: [],
}

describe('the verbs and the grammar', () => {
  it.each(VERBS.map((verb) => [verb.id, verb] as const))(
    "%s takes its words and joiners from the engine's grammar",
    (_id, verb) => {
      expect(verbWord(verb.words)).toBe(verb.words)
      // Every part after the first is joined to it: none may lack its word.
      for (const slot of verb.slots.slice(1)) {
        expect(slot.joiner).toBe(joinWordOf(verb.words))
      }
    },
  )
})

describe('buildCommand', () => {
  it.each([
    ['look', [], 'look'],
    ['search', [], 'search'],
    ['rest', [], 'rest'],
    ['inventory', [], 'inventory'],
    ['spells', [], 'spells'],
    ['map', [], 'map'],
    ['stats', [], 'stats'],
    ['help', [], 'help'],
    ['go', ['north'], 'go north'],
    ['examine', ['old notice'], 'examine old notice'],
    ['take', ['bucket'], 'take bucket'],
    ['use', ['lantern'], 'use lantern'],
    ['usewith', ['bucket', 'well'], 'use bucket with well'],
    ['talk', ['mira'], 'talk to mira'],
    ['say', ['hello there', 'mira'], 'say hello there to mira'],
    ['buy', ['rope', 'shopkeeper'], 'buy rope from shopkeeper'],
    ['open', ['chest'], 'open chest'],
    ['close', ['chest'], 'close chest'],
    ['cast', ['revive'], 'cast revive'],
    ['caston', ['revive', 'withered carrot'], 'cast revive on withered carrot'],
  ] as const)('%s %j → "%s"', (id, args, expected) => {
    expect(buildCommand(verbById(id), [...args])).toBe(expected)
  })

  it('is incomplete while a required slot is empty', () => {
    expect(buildCommand(verbById('take'), [])).toBeNull()
    expect(buildCommand(verbById('usewith'), ['apple'])).toBeNull()
    expect(buildCommand(verbById('say'), ['', 'mira'])).toBeNull()
    // The engine rejects "buy rope": the seller is required.
    expect(buildCommand(verbById('buy'), ['rope'])).toBeNull()
  })

  it('leaves out an empty optional slot', () => {
    expect(buildCommand(verbById('use'), ['lantern', null])).toBe('use lantern')
  })

  it('trims free text', () => {
    expect(buildCommand(verbById('say'), ['  hello  ', 'mira'])).toBe(
      'say hello to mira',
    )
  })
})

describe('targetsFor', () => {
  it('lists room items and characters for examine, with display names', () => {
    const targets = targetsFor(verbById('examine').slots[0], CONTEXT)

    expect(targets).toContainEqual({
      value: 'old notice',
      label: 'Old Notice',
      kind: 'item',
    })
    expect(targets).toContainEqual({
      value: 'mira',
      label: 'Mira',
      kind: 'character',
    })
  })

  it('uses plain bag names without markup or stack counts', () => {
    const targets = targetsFor({ sources: ['inventory'] }, CONTEXT)

    expect(targets.map((t) => t.value)).toEqual(['lantern', 'apple'])
    expect(targets[1].label).toBe('Apple')
  })

  it('lists spells by id with readable labels', () => {
    const targets = targetsFor(verbById('cast').slots[0], CONTEXT)

    expect(targets).toEqual([
      { value: 'revive', label: 'Revive', kind: 'spell' },
      { value: 'greater_heal', label: 'Greater Heal', kind: 'spell' },
    ])
  })

  it('lists exits by direction with the destination', () => {
    expect(targetsFor(verbById('go').slots[0], CONTEXT)).toEqual([
      { value: 'north', label: "North · Mira's Hut", kind: 'exit' },
      { value: 'east', label: 'East · General Store', kind: 'exit' },
    ])
  })

  it('has no choices for a free-text slot', () => {
    expect(targetsFor(verbById('say').slots[0], CONTEXT)).toEqual([])
  })

  it('does not list the same name twice', () => {
    const targets = targetsFor(verbById('use').slots[0], {
      ...CONTEXT,
      roomItems: ['lantern'],
    })

    expect(targets.filter((t) => t.value === 'lantern')).toHaveLength(1)
  })
})

describe('VERBS', () => {
  it('has unique ids', () => {
    const ids = VERBS.map((v) => v.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('puts reference commands in the "more" group', () => {
    const more = VERBS.filter((v) => v.group === 'more').map((v) => v.id)
    expect(more).toEqual(['inventory', 'spells', 'map', 'stats', 'help'])
  })
})

describe('buying from a shop', () => {
  it('offers the wares with their prices', () => {
    expect(targetsFor(verbById('buy').slots[0], CONTEXT)).toEqual([
      { value: 'rope', label: 'Rope · 1 coin', kind: 'item' },
      { value: 'matches', label: 'Matches · 4 coins', kind: 'item' },
    ])
  })

  it('offers only characters who sell something as the seller', () => {
    expect(
      targetsFor(verbById('buy').slots[1], {
        ...CONTEXT,
        characters: ['shopkeeper', 'villager'],
      }),
    ).toEqual([{ value: 'shopkeeper', label: 'Shopkeeper', kind: 'character' }])
  })
})

describe('opening and closing', () => {
  it('offers things in the room and in the bag', () => {
    const values = targetsFor(verbById('open').slots[0], CONTEXT).map(
      (t) => t.value,
    )
    expect(values).toEqual(['bucket', 'old notice', 'lantern', 'apple'])
  })
})

describe('Use, Use with, Cast and Cast on', () => {
  it('splits one-thing and two-thing verbs, each complete on its last slot', () => {
    expect(verbById('use').slots).toHaveLength(1)
    expect(verbById('cast').slots).toHaveLength(1)
    expect(buildCommand(verbById('usewith'), ['rope', null])).toBeNull()
    expect(buildCommand(verbById('caston'), ['revive', null])).toBeNull()
  })

  it('labels the new verbs and sits them beside Use and Cast', () => {
    const ids = VERBS.map((v) => v.id)
    expect(verbById('usewith').label).toBe('Use with')
    expect(verbById('caston').label).toBe('Cast on')
    expect(ids.indexOf('usewith')).toBe(ids.indexOf('use') + 1)
    expect(ids.indexOf('caston')).toBe(ids.indexOf('cast') + 1)
  })
})
