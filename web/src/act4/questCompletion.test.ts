import { describe, expect, it } from 'vitest'
import { Game } from '@/engine'
import { Act4 } from './Act4'
import * as flags from './Act4StoryFlags'

/** Each side quest, the flag its content raises when the player finishes it, and the completed flag the engine raises. */
const QUESTS: [string, string, string][] = [
  [
    'The Maze of Mirrors',
    flags.FLAG_ACT4_MAZE_SOLVED,
    flags.FLAG_ACT4_MAZE_OF_MIRRORS_COMPLETED,
  ],
  [
    'The Trapped Servants',
    flags.FLAG_ACT4_SERVANTS_FREED,
    flags.FLAG_ACT4_TRAPPED_SERVANTS_COMPLETED,
  ],
  [
    'Shattered Ward Guardians',
    flags.FLAG_ACT4_BARRIERS_DISABLED,
    flags.FLAG_ACT4_SHATTERED_WARD_GUARDIANS_COMPLETED,
  ],
  [
    'The Knight of Despair',
    flags.FLAG_ACT4_KNIGHTS_REDEMPTION_ACQUIRED,
    flags.FLAG_ACT4_KNIGHT_OF_DESPAIR_COMPLETED,
  ],
  [
    'The Shadow of the Past',
    flags.FLAG_ACT4_SHADOW_AT_PEACE,
    flags.FLAG_ACT4_SHADOW_OF_THE_PAST_COMPLETED,
  ],
  [
    'The Sorceress of Lies',
    flags.FLAG_ACT4_SORCERESS_TRUTH_ACQUIRED,
    flags.FLAG_ACT4_SORCERESS_OF_LIES_COMPLETED,
  ],
  [
    "The Parents' Legacy",
    flags.FLAG_ACT4_MEMORIES_SEEN,
    flags.FLAG_ACT4_PARENTS_LEGACY_COMPLETED,
  ],
  [
    'The Final Stand',
    flags.FLAG_ACT4_REDEMPTION_ENDING,
    flags.FLAG_ACT4_FINAL_STAND_COMPLETED,
  ],
  [
    'The Final Stand',
    flags.FLAG_ACT4_JUSTICE_ENDING,
    flags.FLAG_ACT4_FINAL_STAND_COMPLETED,
  ],
  [
    'The Final Stand',
    flags.FLAG_ACT4_SACRIFICE_ENDING,
    flags.FLAG_ACT4_FINAL_STAND_COMPLETED,
  ],
]

function completedNames(game: Game): string[] {
  return game.state.completedQuests.map((quest) => quest.name)
}

describe('Act IV quest completion', () => {
  it.each(QUESTS)(
    '%s completes through the engine on %s',
    (name, done, completed) => {
      const game = new Game([new Act4()])
      game.state.setStoryFlag(done, true)
      expect(game.state.getStoryFlag(completed)).toBe(false)
      game.state.settleQuests()
      expect(game.state.getStoryFlag(completed)).toBe(true)
      expect(completedNames(game)).toContain(name)
    },
  )

  it.each(QUESTS)(
    '%s still completes in a save that has only %s raised',
    (name, _done, completed) => {
      const game = new Game([new Act4()])
      game.state.setStoryFlag(completed, true)
      game.state.settleQuests()
      expect(completedNames(game)).toContain(name)
    },
  )

  const sources = import.meta.glob<string>(
    './{rooms,items,characters,spells}/*.ts',
    {
      query: '?raw',
      import: 'default',
      eager: true,
    },
  )

  it('no room, item, character or spell raises a completed flag by hand', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !path.endsWith('.test.ts'))
      .filter(([, source]) =>
        /setStoryFlag\(\s*FLAG_ACT4_\w+_COMPLETED/.test(source),
      )
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })
})
