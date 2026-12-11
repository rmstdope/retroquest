import { describe, expect, it } from 'vitest'
import { ACT_ACHIEVEMENTS, unlockActAchievements } from './actAchievements'
import type { SteamAchievements } from './spellAchievements'

/** A Steam account kept in memory: the order things unlocked. */
function fakeSteam(): SteamAchievements & { unlocked: string[] } {
  const steam = {
    unlocked: [] as string[],
    achievement: {
      activate: (name: string): boolean => {
        steam.unlocked.push(name)
        return true
      },
      isActivated: (name: string): boolean => steam.unlocked.includes(name),
    },
    stats: {
      getInt: (): number | null => null,
      setInt: (): boolean => true,
      store: (): boolean => true,
    },
  }
  return steam
}

describe('unlockActAchievements', () => {
  it('unlocks the act, whatever came before it', () => {
    const steam = fakeSteam()
    unlockActAchievements(steam, 3)
    expect(steam.unlocked).toEqual(['ACT_3_FINISHED'])
  })

  it('unlocks the last act and then the game, in that order', () => {
    const steam = fakeSteam()
    unlockActAchievements(steam, 4)
    expect(steam.unlocked).toEqual(['ACT_4_FINISHED', 'GAME_FINISHED'])
  })

  it('unlocks nothing already earned', () => {
    const steam = fakeSteam()
    unlockActAchievements(steam, 4)
    unlockActAchievements(steam, 4)
    expect(steam.unlocked).toHaveLength(2)
  })

  it('knows four acts and no other', () => {
    expect(Object.keys(ACT_ACHIEVEMENTS)).toEqual(['1', '2', '3', '4'])
    const steam = fakeSteam()
    unlockActAchievements(steam, 5)
    expect(steam.unlocked).toEqual([])
  })
})
