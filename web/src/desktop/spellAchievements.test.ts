import { describe, expect, it, vi } from 'vitest'
import { ACT1_CLASSES } from '../act1/classes'
import { ACT2_CLASSES } from '../act2/classes'
import { ACT3_CLASSES } from '../act3/classes'
import { ACT4_CLASSES } from '../act4/classes'
import { Spell } from '../engine/Spell'
import {
  serveSpellAchievements,
  SPELL_IDS,
  SPELLS_COUNTED,
  SPELLS_LEARNED,
  SpellRecord,
  type SteamAchievements,
} from './spellAchievements'
import { CHANNELS } from './channels'

/** A Steam account kept in memory: its stats, and the order things unlocked. */
function fakeSteam(
  stats: Record<string, number | null> = {},
): SteamAchievements & {
  values: Record<string, number | null>
  unlocked: string[]
  stored: number
} {
  const steam = {
    values: {
      [SPELLS_COUNTED]: 0,
      [SPELLS_LEARNED]: 0,
      ...stats,
    } as Record<string, number | null>,
    unlocked: [] as string[],
    stored: 0,
    achievement: {
      activate: (name: string): boolean => {
        steam.unlocked.push(name)
        return true
      },
      isActivated: (name: string): boolean => steam.unlocked.includes(name),
    },
    stats: {
      getInt: (name: string): number | null => steam.values[name] ?? null,
      setInt: (name: string, value: number): boolean => {
        steam.values[name] = value
        return true
      },
      store: (): boolean => {
        steam.stored++
        return true
      },
    },
  }
  return steam
}

/** The first `n` spells of the list. */
function first(n: number): string[] {
  return SPELL_IDS.slice(0, n)
}

describe('SPELL_IDS', () => {
  it('is every different spell of the four acts, each once', () => {
    const ids = new Set<string>()
    for (const classes of [
      ACT1_CLASSES,
      ACT2_CLASSES,
      ACT3_CLASSES,
      ACT4_CLASSES,
    ]) {
      for (const type of Object.values(classes)) {
        if (type.prototype instanceof Spell) {
          ids.add(new (type as new () => Spell)().id)
        }
      }
    }
    expect(SPELL_IDS).toHaveLength(17)
    expect([...SPELL_IDS].sort()).toEqual([...ids].sort())
  })
})

describe('SpellRecord', () => {
  it('earns nothing and shows no count before a spell is learned', () => {
    const steam = fakeSteam()
    new SpellRecord().note(steam, [])
    expect(steam.unlocked).toEqual([])
    expect(steam.values[SPELLS_LEARNED]).toBe(0)
  })

  it('earns The First Word with the first spell', () => {
    const steam = fakeSteam()
    new SpellRecord().note(steam, first(1))
    expect(steam.unlocked).toEqual(['FIRST_WORD'])
    expect(steam.values[SPELLS_LEARNED]).toBe(1)
    expect(steam.stored).toBe(1)
  })

  it('moves the count and earns nothing with the sixth spell', () => {
    const steam = fakeSteam()
    const record = new SpellRecord()
    record.note(steam, first(5))
    const activate = vi.spyOn(steam.achievement, 'activate')
    record.note(steam, first(6))
    expect(activate).not.toHaveBeenCalled()
    expect(steam.values[SPELLS_LEARNED]).toBe(6)
  })

  it('earns Nine Words with the ninth spell and Every Word Remembered with the seventeenth', () => {
    const steam = fakeSteam()
    const record = new SpellRecord()
    record.note(steam, first(8))
    record.note(steam, first(9))
    expect(steam.unlocked).toEqual(['FIRST_WORD', 'NINE_WORDS'])
    record.note(steam, first(16))
    record.note(steam, first(17))
    expect(steam.unlocked).toEqual(['FIRST_WORD', 'NINE_WORDS', 'EVERY_WORD'])
    expect(steam.values[SPELLS_LEARNED]).toBe(17)
  })

  it('earns several at once in order, as a loaded save may', () => {
    const steam = fakeSteam()
    new SpellRecord().note(steam, first(17))
    expect(steam.unlocked).toEqual(['FIRST_WORD', 'NINE_WORDS', 'EVERY_WORD'])
  })

  it('counts a spell met again only once, and makes no Steam call for it', () => {
    const steam = fakeSteam()
    const record = new SpellRecord()
    record.note(steam, ['light', 'grow'])
    const activate = vi.spyOn(steam.achievement, 'activate')
    const getInt = vi.spyOn(steam.stats, 'getInt')
    record.note(steam, ['grow', 'light', 'grow'])
    expect(steam.values[SPELLS_LEARNED]).toBe(2)
    expect(activate).not.toHaveBeenCalled()
    expect(getInt).not.toHaveBeenCalled()
  })

  it('never lowers the count when a new game knows fewer spells', () => {
    const steam = fakeSteam()
    new SpellRecord().note(steam, first(10))
    new SpellRecord().note(steam, ['light'])
    expect(steam.values[SPELLS_LEARNED]).toBe(10)
  })

  it('adds to what this Steam account counted in other games', () => {
    // The first eight spells were counted on another computer.
    const steam = fakeSteam({ [SPELLS_COUNTED]: 0xff, [SPELLS_LEARNED]: 8 })
    steam.unlocked.push('FIRST_WORD')
    new SpellRecord().note(steam, ['light', 'forgiveness'])
    expect(steam.values[SPELLS_LEARNED]).toBe(9)
    expect(steam.unlocked).toEqual(['FIRST_WORD', 'NINE_WORDS'])
  })

  it('does not earn again what is already earned', () => {
    const steam = fakeSteam()
    steam.unlocked.push('FIRST_WORD')
    new SpellRecord().note(steam, first(2))
    expect(steam.unlocked).toEqual(['FIRST_WORD'])
  })

  it('ignores ids that are not spells of the game', () => {
    const steam = fakeSteam()
    new SpellRecord().note(steam, ['not_a_spell'])
    expect(steam.values[SPELLS_LEARNED]).toBe(0)
    expect(steam.unlocked).toEqual([])
  })

  it('tries again when Steam refuses to store the count', () => {
    const steam = fakeSteam()
    const record = new SpellRecord()
    steam.stats.store = (): boolean => false
    record.note(steam, first(1))
    const getInt = vi.spyOn(steam.stats, 'getInt')
    steam.stats.store = (): boolean => true
    record.note(steam, first(1))
    expect(getInt).toHaveBeenCalled()
  })

  it('changes nothing while Steam has no stats, and counts once it has', () => {
    const steam = fakeSteam({ [SPELLS_COUNTED]: null })
    const record = new SpellRecord()
    record.note(steam, first(1))
    expect(steam.unlocked).toEqual([])
    expect(steam.stored).toBe(0)
    steam.values[SPELLS_COUNTED] = 0
    record.note(steam, first(1))
    expect(steam.unlocked).toEqual(['FIRST_WORD'])
  })
})

/** An `ipcMain` stand-in that keeps the listener of each channel. */
function fakeIpc(): {
  on: (
    channel: string,
    listener: (event: unknown, ...args: unknown[]) => void,
  ) => void
  send: (channel: string, ...args: unknown[]) => void
} {
  const listeners: Record<
    string,
    (event: unknown, ...args: unknown[]) => void
  > = {}
  return {
    on: (channel, listener) => {
      listeners[channel] = listener
    },
    send: (channel, ...args) => listeners[channel]?.({}, ...args),
  }
}

describe('serveSpellAchievements', () => {
  it('counts the spells the page names while Steam is connected', () => {
    const ipc = fakeIpc()
    const steam = fakeSteam()
    serveSpellAchievements(ipc, () => steam)
    ipc.send(CHANNELS.spellsKnown, ['light'])
    expect(steam.unlocked).toEqual(['FIRST_WORD'])
  })

  it('does nothing without Steam', () => {
    const ipc = fakeIpc()
    serveSpellAchievements(ipc, () => null)
    expect(() => ipc.send(CHANNELS.spellsKnown, ['light'])).not.toThrow()
  })

  it('ignores a message that is not a list of ids', () => {
    const ipc = fakeIpc()
    const steam = fakeSteam()
    serveSpellAchievements(ipc, () => steam)
    ipc.send(CHANNELS.spellsKnown, 'light')
    ipc.send(CHANNELS.spellsKnown, [1, 2])
    expect(steam.values[SPELLS_LEARNED]).toBe(0)
  })

  it('logs a failing Steam and says nothing to the game', () => {
    const ipc = fakeIpc()
    const steam = fakeSteam()
    steam.stats.getInt = (): number => {
      throw new Error('Steam went away')
    }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    serveSpellAchievements(ipc, () => steam)
    expect(() => ipc.send(CHANNELS.spellsKnown, ['light'])).not.toThrow()
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })
})

describe('SpellRecord.count', () => {
  it('stores the new spells and returns how many Steam has counted', () => {
    const steam = fakeSteam()
    const count = new SpellRecord().count(steam, SPELL_IDS.slice(0, 4))
    expect(count).toBe(4)
    expect(steam.values[SPELLS_LEARNED]).toBe(4)
    expect(steam.unlocked).toEqual([])
  })

  it('returns null while Steam has no stats to give', () => {
    const steam = fakeSteam({ [SPELLS_COUNTED]: null })
    expect(new SpellRecord().count(steam, SPELL_IDS.slice(0, 4))).toBeNull()
  })

  it('returns null when Steam refuses to store, and counts again next time', () => {
    const steam = fakeSteam()
    const record = new SpellRecord()
    steam.stats.store = () => false
    expect(record.count(steam, SPELL_IDS.slice(0, 4))).toBeNull()
    steam.stats.store = () => true
    expect(record.count(steam, SPELL_IDS.slice(0, 4))).toBe(4)
  })
})
