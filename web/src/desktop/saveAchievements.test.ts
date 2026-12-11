import { describe, expect, it, vi } from 'vitest'
import { CHANNELS } from './channels'
import { catchUpAchievements, serveSaveAchievements } from './saveAchievements'
import {
  SPELL_IDS,
  SpellRecord,
  type SteamAchievements,
} from './spellAchievements'

/** A Steam account kept in memory: the order things unlocked. */
function fakeSteam(
  options: { unlocked?: string[]; stats?: boolean } = {},
): SteamAchievements & { unlocked: string[] } {
  let counted = 0
  const steam = {
    unlocked: options.unlocked ?? [],
    achievement: {
      activate: (name: string): boolean => {
        steam.unlocked.push(name)
        return true
      },
      isActivated: (name: string): boolean => steam.unlocked.includes(name),
    },
    stats: {
      getInt: (name: string): number | null =>
        options.stats === false
          ? null
          : name === 'SPELLS_COUNTED'
            ? counted
            : 0,
      setInt: (name: string, value: number): boolean => {
        if (name === 'SPELLS_COUNTED') counted = value
        return true
      },
      store: (): boolean => true,
    },
  }
  return steam
}

describe('catchUpAchievements', () => {
  it('unlocks an Act III save with 13 spells in the order they were earned', () => {
    const steam = fakeSteam()
    catchUpAchievements(steam, new SpellRecord(), SPELL_IDS.slice(0, 13), 2)
    expect(steam.unlocked).toEqual([
      'FIRST_WORD',
      'ACT_1_FINISHED',
      'NINE_WORDS',
      'ACT_2_FINISHED',
    ])
  })

  it('unlocks everything for a save on the last closing page', () => {
    const steam = fakeSteam()
    catchUpAchievements(steam, new SpellRecord(), SPELL_IDS, 4)
    expect(steam.unlocked).toEqual([
      'FIRST_WORD',
      'ACT_1_FINISHED',
      'NINE_WORDS',
      'ACT_2_FINISHED',
      'ACT_3_FINISHED',
      'EVERY_WORD',
      'ACT_4_FINISHED',
      'GAME_FINISHED',
    ])
  })

  it('shows only what Steam does not have yet, and nothing the second time', () => {
    const steam = fakeSteam({ unlocked: ['FIRST_WORD', 'ACT_1_FINISHED'] })
    const spells = SPELL_IDS.slice(0, 13)
    catchUpAchievements(steam, new SpellRecord(), spells, 2)
    expect(steam.unlocked.slice(2)).toEqual(['NINE_WORDS', 'ACT_2_FINISHED'])
    catchUpAchievements(steam, new SpellRecord(), spells, 2)
    expect(steam.unlocked).toHaveLength(4)
  })

  it('unlocks nothing for a save with nothing earned', () => {
    const steam = fakeSteam()
    steam.achievement.activate = vi.fn()
    catchUpAchievements(steam, new SpellRecord(), [], 0)
    expect(steam.achievement.activate).not.toHaveBeenCalled()
  })

  it('still unlocks the acts while Steam has no stats to give', () => {
    const steam = fakeSteam({ stats: false })
    catchUpAchievements(steam, new SpellRecord(), SPELL_IDS.slice(0, 3), 1)
    expect(steam.unlocked).toEqual(['ACT_1_FINISHED'])
  })

  it('leaves the later spell count nothing to unlock twice', () => {
    const steam = fakeSteam()
    const record = new SpellRecord()
    const spells = SPELL_IDS.slice(0, 3)
    catchUpAchievements(steam, record, spells, 0)
    record.note(steam, spells)
    expect(steam.unlocked).toEqual(['FIRST_WORD'])
  })
})

describe('serveSaveAchievements', () => {
  function serve(client: () => SteamAchievements | null): {
    send: (...args: unknown[]) => void
  } {
    let listener: (event: unknown, ...args: unknown[]) => void = () => {}
    serveSaveAchievements(
      {
        on: (channel, heard) => {
          if (channel === CHANNELS.saveLoaded) listener = heard
        },
      },
      client,
      new SpellRecord(),
    )
    return { send: (...args) => listener({}, ...args) }
  }

  it('catches up the save the page names', () => {
    const steam = fakeSteam()
    serve(() => steam).send(['light'], 1)
    expect(steam.unlocked).toEqual(['FIRST_WORD', 'ACT_1_FINISHED'])
  })

  it('does nothing without Steam or with a message that is not a save', () => {
    const steam = fakeSteam()
    serve(() => null).send(['light'], 1)
    const served = serve(() => steam)
    served.send('light', 1)
    served.send(['light'], 'one')
    expect(steam.unlocked).toEqual([])
  })

  it('says nothing to the game when Steam fails', () => {
    const steam = fakeSteam()
    steam.achievement.isActivated = () => {
      throw new Error('Steam is gone')
    }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => serve(() => steam).send(['light'], 1)).not.toThrow()
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })
})
