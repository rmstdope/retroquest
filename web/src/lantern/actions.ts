/**
 * The verbs of the Lantern action composer and how they become engine commands.
 *
 * Each verb lists its slots: where the slot's choices come from (room items,
 * characters, the bag, spells, exits, shop wares and sellers, or free text) and
 * the word that joins it to the previous part ("use X with Y"). Only canonical
 * command forms accepted by the engine's CommandParser are produced: every
 * verb's words and joining word come from the engine's grammar, which refuses
 * one it does not have. Save, load and quit belong to the game menu, not here.
 */
import { joinWordOf, verbWord } from '@/engine'
import type { RoomExits, RoomWare, SayWord } from '@/types/bridge'
import { displayName } from './displayName'
import { parseCountedName } from './inventoryChanges'

export type TargetSource =
  | 'roomItems'
  | 'characters'
  | 'inventory'
  | 'spells'
  | 'exits'
  | 'wares'
  | 'sellers'
  | 'text'

export interface Slot {
  sources: TargetSource[]
  /** Word placed before this slot's value, e.g. "with". */
  joiner?: string
}

export interface Verb {
  id: string
  label: string
  /** Command words before the first slot, e.g. "talk to". */
  words: string
  slots: Slot[]
  /** "main" verbs are shown first; "more" holds reference commands. */
  group: 'main' | 'more'
}

/** What the player can currently act on (as delivered by the bridge). */
export interface ActionContext {
  roomItems: string[]
  characters: string[]
  /** Bag entries as the bridge lists them, e.g. "[item_name]2 apple[/item_name]". */
  inventory: string[]
  /** Spell entries as the bridge lists them, e.g. "[spell_name]revive[/spell_name]". */
  spells: string[]
  exits: RoomExits
  /** What merchants in the room sell. */
  wares: RoomWare[]
  /**
   * Whether a ring offers Open on the named carried or room item (it opens, or
   * is read). Absent means nothing does. No ring ever offers Close.
   */
  canOpen?: (name: string) => boolean
  /** What Say… offers: Yes, No, then the words met in the act (see `SayWord`). */
  sayWords: SayWord[]
}

export type TargetKind = 'item' | 'character' | 'spell' | 'exit'

export interface Target {
  /** Text placed in the command. */
  value: string
  label: string
  kind: TargetKind
}

const THINGS: TargetSource[] = ['inventory', 'roomItems']
const ANYTHING: TargetSource[] = ['inventory', 'roomItems', 'characters']
/** The engine looks in the room and the bag for things to open or close. */
const THINGS_HERE_FIRST: TargetSource[] = ['roomItems', 'inventory']

export const VERBS: readonly Verb[] = [
  {
    id: 'look',
    label: 'Look',
    words: verbWord('look'),
    slots: [],
    group: 'main',
  },
  {
    id: 'examine',
    label: 'Examine',
    words: verbWord('examine'),
    slots: [{ sources: ['roomItems', 'characters', 'inventory'] }],
    group: 'main',
  },
  {
    id: 'search',
    label: 'Search',
    words: verbWord('search'),
    slots: [],
    group: 'main',
  },
  {
    id: 'take',
    label: 'Take',
    words: verbWord('take'),
    slots: [{ sources: ['roomItems'] }],
    group: 'main',
  },
  {
    id: 'use',
    label: 'Use',
    words: verbWord('use'),
    slots: [{ sources: THINGS }],
    group: 'main',
  },
  {
    id: 'usewith',
    label: 'Use with',
    words: verbWord('use'),
    slots: [
      { sources: THINGS },
      { sources: ANYTHING, joiner: joinWordOf('use') },
    ],
    group: 'main',
  },
  {
    id: 'talk',
    label: 'Talk',
    words: verbWord('talk to'),
    slots: [{ sources: ['characters'] }],
    group: 'main',
  },
  {
    id: 'say',
    label: 'Say',
    words: verbWord('say'),
    slots: [
      { sources: ['text'] },
      { sources: ['characters'], joiner: joinWordOf('say') },
    ],
    group: 'main',
  },
  {
    id: 'buy',
    label: 'Buy',
    words: verbWord('buy'),
    slots: [
      { sources: ['wares'] },
      // The engine asks for the seller: the slot is not optional.
      { sources: ['sellers'], joiner: joinWordOf('buy') },
    ],
    group: 'main',
  },
  {
    id: 'open',
    label: 'Open',
    words: verbWord('open'),
    slots: [{ sources: THINGS_HERE_FIRST }],
    group: 'main',
  },
  {
    id: 'close',
    label: 'Close',
    words: verbWord('close'),
    slots: [{ sources: THINGS_HERE_FIRST }],
    group: 'main',
  },
  {
    id: 'cast',
    label: 'Cast',
    words: verbWord('cast'),
    slots: [{ sources: ['spells'] }],
    group: 'main',
  },
  {
    id: 'caston',
    label: 'Cast on',
    words: verbWord('cast'),
    slots: [
      { sources: ['spells'] },
      {
        sources: ['characters', 'roomItems', 'inventory'],
        joiner: joinWordOf('cast'),
      },
    ],
    group: 'main',
  },
  {
    id: 'go',
    label: 'Go',
    words: verbWord('go'),
    slots: [{ sources: ['exits'] }],
    group: 'main',
  },
  {
    id: 'rest',
    label: 'Rest',
    words: verbWord('rest'),
    slots: [],
    group: 'main',
  },
  {
    id: 'inventory',
    label: 'Inventory',
    words: verbWord('inventory'),
    slots: [],
    group: 'more',
  },
  {
    id: 'spells',
    label: 'Spells',
    words: verbWord('spells'),
    slots: [],
    group: 'more',
  },
  { id: 'map', label: 'Map', words: verbWord('map'), slots: [], group: 'more' },
  {
    id: 'stats',
    label: 'Stats',
    words: verbWord('stats'),
    slots: [],
    group: 'more',
  },
  {
    id: 'help',
    label: 'Help',
    words: verbWord('help'),
    slots: [],
    group: 'more',
  },
]

export function verbById(id: string): Verb {
  const verb = VERBS.find((v) => v.id === id)
  if (!verb) throw new Error(`Unknown verb: ${id}`)
  return verb
}

/**
 * The command for `verb` with one value per slot (null/empty = not chosen),
 * or null while a slot is still empty. A command is performed as soon as it
 * is complete.
 */
export function buildCommand(
  verb: Verb,
  args: Array<string | null | undefined>,
): string | null {
  const parts = [verb.words]
  for (const [index, slot] of verb.slots.entries()) {
    const value = args[index]?.trim()
    if (!value) return null
    if (slot.joiner) parts.push(slot.joiner)
    parts.push(value)
  }
  return parts.join(' ')
}

/** The command of the verb `id` with `args`, each of which fills a slot; '' while one is empty. */
export function commandOf(id: string, args: string[]): string {
  return buildCommand(verbById(id), args) ?? ''
}

/** The choices for one slot in the current situation (no duplicates). */
export function targetsFor(slot: Slot, context: ActionContext): Target[] {
  const targets: Target[] = []
  const seen = new Set<string>()
  function add(value: string, label: string, kind: TargetKind): void {
    const key = value.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    targets.push({ value, label, kind })
  }
  for (const source of slot.sources) {
    if (source === 'roomItems') {
      for (const name of context.roomItems) add(name, displayName(name), 'item')
    } else if (source === 'characters') {
      for (const name of context.characters)
        add(name, displayName(name), 'character')
    } else if (source === 'inventory') {
      for (const entry of context.inventory) {
        const { name } = parseCountedName(entry)
        add(name, displayName(name), 'item')
      }
    } else if (source === 'spells') {
      for (const entry of context.spells) {
        const { name } = parseCountedName(entry)
        add(name, displayName(name), 'spell')
      }
    } else if (source === 'wares') {
      for (const ware of context.wares) {
        const coins = ware.price === 1 ? 'coin' : 'coins'
        add(
          ware.name,
          `${displayName(ware.name)} · ${ware.price} ${coins}`,
          'item',
        )
      }
    } else if (source === 'sellers') {
      const sellers = new Set(context.wares.map((ware) => ware.seller))
      for (const name of context.characters)
        if (sellers.has(name)) add(name, displayName(name), 'character')
    } else if (source === 'exits') {
      for (const [direction, room] of Object.entries(context.exits))
        add(direction, `${displayName(direction)} · ${room}`, 'exit')
    }
  }
  return targets
}
