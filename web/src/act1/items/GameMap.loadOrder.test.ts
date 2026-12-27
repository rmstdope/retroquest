import { beforeEach, describe, it, expect, vi } from 'vitest'

/**
 * The map's leads name quest classes, and these three quest files reach
 * `GameMap` through their own imports, so any of them may be loaded first.
 */
const QUESTS_THAT_REACH_THE_MAP = [
  {
    file: 'CuriosityKilledTheCat',
    load: () => import('../quests/CuriosityKilledTheCat'),
  },
  { file: 'LetThereBeLight', load: () => import('../quests/LetThereBeLight') },
  {
    file: 'MagnetFishingExpedition',
    load: () => import('../quests/MagnetFishingExpedition'),
  },
]

describe('GameMap leads, whatever is loaded first', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it.each(QUESTS_THAT_REACH_THE_MAP)(
    'gives every lead when $file is loaded first',
    async ({ load }) => {
      await load()
      const { Game } = await import('@/engine')
      const { Act1 } = await import('../Act1')
      const { GameMap } = await import('./GameMap')
      const game = new Game([new Act1()])

      expect(GameMap.unstartedLeads(game.state)).toHaveLength(6)
    },
  )
})
