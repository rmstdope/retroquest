import { describe, it, expect } from 'vitest'
import { nameActions, type NameAction } from './nameActions'
import { joinWordOf, verbWord } from '@/engine'

const HERE = {
  characters: ['grandmother'],
  items: ['bucket', 'lantern (lit)', "Elior's Journal", 'chicken'],
  bag: ['bread', 'map'],
  spells: ['light'],
  shortNames: { journal: "Elior's Journal", hoe: 'Rusty Hoe' },
}

/** Every command of the actions, those of their choices included. */
function commandsOf(actions: NameAction[]): string[] {
  return actions.flatMap((action) => [
    ...(action.command ? [action.command] : []),
    ...commandsOf(action.choices ?? []),
  ])
}

describe('the name menu and the grammar', () => {
  const offered = commandsOf([
    ...nameActions('character', 'grandmother', HERE),
    ...nameActions('item', 'bread', HERE),
    ...nameActions('item', 'bucket', HERE),
  ])

  it("starts every command with a verb of the engine's grammar", () => {
    for (const command of offered) {
      const words = command.split(' ')
      const verb = command.startsWith('talk to ') ? 'talk to' : words[0]
      expect(() => verbWord(verb), command).not.toThrow()
    }
  })

  it("joins two parts with the grammar's word", () => {
    expect(offered).toContain(`use bread ${joinWordOf('use')} grandmother`)
    expect(offered).toContain(`cast light ${joinWordOf('cast')} grandmother`)
  })
})

describe('nameActions', () => {
  it('offers talking to and examining a character who is here', () => {
    const emptyHanded = { ...HERE, bag: [], spells: [] }
    expect(nameActions('character', 'Grandmother', emptyHanded)).toEqual([
      { label: 'Talk to', command: 'talk to grandmother' },
      { label: 'Examine', command: 'examine grandmother' },
    ])
  })

  it('offers taking, using, opening, closing and examining an item in the room', () => {
    expect(nameActions('item', 'Lantern (lit)', HERE)).toEqual([
      { label: 'Take', command: 'take lantern (lit)' },
      { label: 'Use', command: 'use lantern (lit)' },
      { label: 'Open', command: 'open lantern (lit)' },
      { label: 'Close', command: 'close lantern (lit)' },
      { label: 'Examine', command: 'examine lantern (lit)' },
    ])
  })

  it('offers using and examining an item in the bag', () => {
    expect(nameActions('item', 'bread', HERE)).toEqual([
      { label: 'Use', command: 'use bread' },
      { label: 'Examine', command: 'examine bread' },
    ])
  })

  it('offers nothing for something that is not here', () => {
    expect(nameActions('character', 'Mira', HERE)).toEqual([])
    expect(nameActions('item', 'sword', HERE)).toEqual([])
  })

  it("knows an item by the story's short name", () => {
    expect(nameActions('item', 'journal', HERE)).toEqual([
      { label: 'Take', command: "take elior's journal" },
      { label: 'Use', command: "use elior's journal" },
      { label: 'Open', command: "open elior's journal" },
      { label: 'Close', command: "close elior's journal" },
      { label: 'Examine', command: "examine elior's journal" },
    ])
  })

  it('knows an item named in the plural', () => {
    expect(nameActions('item', 'chickens', HERE).map((a) => a.command)).toEqual(
      [
        'take chicken',
        'use chicken',
        'open chicken',
        'close chicken',
        'examine chicken',
      ],
    )
  })

  it('offers using a thing from the bag with a character, and casting a spell on them', () => {
    expect(nameActions('character', 'Grandmother', HERE)).toEqual([
      { label: 'Talk to', command: 'talk to grandmother' },
      {
        label: 'Use with…',
        choices: [
          { label: 'Bread', command: 'use bread with grandmother' },
          { label: 'Map', command: 'use map with grandmother' },
        ],
      },
      {
        label: 'Cast…',
        choices: [{ label: 'Light', command: 'cast light on grandmother' }],
      },
      { label: 'Examine', command: 'examine grandmother' },
    ])
  })

  it('knows the coin from the shop\'s "coin(s)"', () => {
    const shop = { ...HERE, bag: ['coin'] }
    expect(nameActions('item', 'coin(s)', shop)[0]).toEqual({
      label: 'Use',
      command: 'use coin',
    })
  })

  it('leaves the state text out of commands when the short name says it', () => {
    const full = {
      ...HERE,
      bag: ['bucket (full)'],
      shortNames: { bucket: 'bucket (full)' },
    }
    expect(nameActions('item', 'bucket (full)', full)[0]).toEqual({
      label: 'Use',
      command: 'use bucket',
    })
  })
})
