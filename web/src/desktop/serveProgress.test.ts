import { describe, expect, it, vi } from 'vitest'
import { CHANNELS } from './channels'
import type { ShellProgress } from './progress'
import { serveProgress } from './serveProgress'
import type { SteamAchievements } from './spellAchievements'

/** A Steam account kept in memory: the order things unlocked, and its stats. */
function fakeSteam(): SteamAchievements & { unlocked: string[] } {
  const stats: Record<string, number> = {}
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
      getInt: (name: string): number | null => stats[name] ?? 0,
      setInt: (name: string, value: number): boolean => {
        stats[name] = value
        return true
      },
      store: (): boolean => true,
    },
  }
  return steam
}

/** Serve with a Steam client and return what the page would send. */
function serve(steam: SteamAchievements | null): (message: unknown) => void {
  let listener: (event: unknown, ...args: unknown[]) => void = () => {}
  serveProgress(
    {
      on: (channel, heard) => {
        expect(channel).toBe(CHANNELS.progress)
        listener = heard
      },
    },
    () => steam,
  )
  return (message) => listener({}, message)
}

describe('serveProgress', () => {
  it.each<[ShellProgress, string[]]>([
    [{ kind: 'spellsKnown', spellIds: ['light'] }, ['FIRST_WORD']],
    [{ kind: 'momentsFound', ids: ['bargain'] }, ['BARGAIN']],
    [{ kind: 'actFinished', act: 1 }, ['ACT_1_FINISHED']],
    [
      { kind: 'saveLoaded', spellIds: ['light'], finishedActs: 1 },
      ['FIRST_WORD', 'ACT_1_FINISHED'],
    ],
  ])('hands %o to its achievements', (progress, unlocked) => {
    const steam = fakeSteam()
    serve(steam)(progress)
    expect(steam.unlocked).toEqual(unlocked)
  })

  it('counts a loaded save and the spells known in one record', () => {
    const steam = fakeSteam()
    const send = serve(steam)
    send({ kind: 'saveLoaded', spellIds: ['light'], finishedActs: 0 })
    steam.stats.getInt = vi.fn(() => 1)
    // Counted by the save already, so Steam is not asked again.
    send({ kind: 'spellsKnown', spellIds: ['light'] })
    expect(steam.stats.getInt).not.toHaveBeenCalled()
    expect(steam.unlocked).toEqual(['FIRST_WORD'])
  })

  it('does nothing without Steam or with a message that is not progress', () => {
    const steam = fakeSteam()
    serve(null)({ kind: 'actFinished', act: 1 })
    serve(steam)({ kind: 'actFinished', act: '1' })
    serve(steam)(undefined)
    expect(steam.unlocked).toEqual([])
  })

  it('logs a failing Steam and says nothing to the game', () => {
    const steam = fakeSteam()
    steam.achievement.isActivated = (): boolean => {
      throw new Error('Steam went away')
    }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const send = serve(steam)
    expect(() => send({ kind: 'actFinished', act: 1 })).not.toThrow()
    expect(log).toHaveBeenCalledWith(
      'Steam could not note actFinished:',
      expect.any(Error),
    )
    log.mockRestore()
  })
})
