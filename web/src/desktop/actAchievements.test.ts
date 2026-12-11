import { describe, expect, it, vi } from 'vitest'
import {
  ACT_ACHIEVEMENTS,
  serveActAchievements,
  unlockActAchievements,
} from './actAchievements'
import { CHANNELS } from './channels'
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

/** An `ipcMain` that can be sent to. */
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

describe('serveActAchievements', () => {
  it('unlocks the act the page names while Steam is connected', () => {
    const ipc = fakeIpc()
    const steam = fakeSteam()
    serveActAchievements(ipc, () => steam)
    ipc.send(CHANNELS.actFinished, 1)
    expect(steam.unlocked).toEqual(['ACT_1_FINISHED'])
  })

  it('does nothing without Steam', () => {
    const ipc = fakeIpc()
    serveActAchievements(ipc, () => null)
    expect(() => ipc.send(CHANNELS.actFinished, 1)).not.toThrow()
  })

  it('ignores a message that is not an act number', () => {
    const ipc = fakeIpc()
    const steam = fakeSteam()
    serveActAchievements(ipc, () => steam)
    ipc.send(CHANNELS.actFinished, '1')
    ipc.send(CHANNELS.actFinished)
    expect(steam.unlocked).toEqual([])
  })

  it('logs a failing Steam and says nothing to the game', () => {
    const ipc = fakeIpc()
    const steam = fakeSteam()
    steam.achievement.isActivated = (): boolean => {
      throw new Error('Steam went away')
    }
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    serveActAchievements(ipc, () => steam)
    expect(() => ipc.send(CHANNELS.actFinished, 1)).not.toThrow()
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })
})
