import { describe, expect, it } from 'vitest'
import {
  HIDDEN_MOMENTS,
  LORE_FINDS,
  MomentRecord,
  loreCountedStat,
  loreFoundStat,
} from './momentAchievements'
import type { SteamAchievements } from './spellAchievements'

/** A Steam account kept in memory: its stats, and the order things unlocked. */
function fakeSteam(refuseStore = false): SteamAchievements & {
  values: Record<string, number>
  unlocked: string[]
  stored: number
} {
  const steam = {
    values: {} as Record<string, number>,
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
      getInt: (name: string): number | null => steam.values[name] ?? 0,
      setInt: (name: string, value: number): boolean => {
        steam.values[name] = value
        return true
      },
      store: (): boolean => {
        steam.stored++
        return !refuseStore
      },
    },
  }
  return steam
}

describe('the moment tables', () => {
  it('hold the 18 hidden achievements and the lore of 5, 4, 3 and 3 finds', () => {
    expect(HIDDEN_MOMENTS).toHaveLength(18)
    expect(Object.values(LORE_FINDS).map((l) => l.length)).toEqual([5, 4, 3, 3])
    const ids = [
      ...HIDDEN_MOMENTS.map((m) => m.id),
      ...Object.values(LORE_FINDS).flat(),
    ]
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('MomentRecord', () => {
  it('unlocks a hidden moment once', () => {
    const steam = fakeSteam()
    const record = new MomentRecord()
    record.note(steam, ['fox_kit_freed'])
    record.note(steam, ['fox_kit_freed'])
    expect(steam.unlocked).toEqual(['FOX_KIT_FREED'])
    expect(new MomentRecord().note(steam, ['fox_kit_freed'])).toBeUndefined()
    expect(steam.unlocked).toEqual(['FOX_KIT_FREED'])
  })

  it('counts lore on the bar and unlocks the act only with its last find', () => {
    const steam = fakeSteam()
    const record = new MomentRecord()
    record.note(steam, LORE_FINDS[1].slice(0, 3))
    expect(steam.values[loreFoundStat(1)]).toBe(3)
    expect(steam.unlocked).toEqual([])
    record.note(steam, LORE_FINDS[1])
    expect(steam.values[loreFoundStat(1)]).toBe(5)
    expect(steam.unlocked).toEqual(['LORE_ACT_1'])
  })

  it('adds up finds from different games and never lowers the count', () => {
    const steam = fakeSteam()
    new MomentRecord().note(steam, LORE_FINDS[1].slice(0, 3))
    new MomentRecord().note(steam, [])
    new MomentRecord().note(steam, LORE_FINDS[1].slice(3))
    expect(steam.values[loreCountedStat(1)]).toBe(31)
    expect(steam.unlocked).toEqual(['LORE_ACT_1'])
  })

  it('ignores unknown ids and tries a refused lore count again', () => {
    const steam = fakeSteam(true)
    const record = new MomentRecord()
    record.note(steam, ['nonsense', LORE_FINDS[3][0]])
    expect(steam.stored).toBe(1)
    steam.stats.store = (): boolean => {
      steam.stored++
      return true
    }
    record.note(steam, [LORE_FINDS[3][0], 'nonsense'])
    expect(steam.stored).toBe(2)
    expect(steam.values[loreFoundStat(3)]).toBe(1)
    expect(steam.unlocked).toEqual([])
  })

  it('unlocks every hidden moment of a save in table order', () => {
    const steam = fakeSteam()
    new MomentRecord().note(
      steam,
      [...HIDDEN_MOMENTS].reverse().map((m) => m.id),
    )
    expect(steam.unlocked).toEqual(HIDDEN_MOMENTS.map((m) => m.name))
  })
})
