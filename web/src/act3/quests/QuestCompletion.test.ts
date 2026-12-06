import { describe, expect, it } from 'vitest'
import { Game } from '@/engine'
import { Act3 } from '../Act3'
import { BreathOfTheMountain } from './BreathOfTheMountain'
import { MinersRescue } from './MinersRescue'
import { MirrorsOfEmberlightQuest } from './MirrorsOfEmberlight'
import { OathOfStillness } from './OathOfStillness'
import { TheThreeVirtuesQuest } from './TheThreeVirtues'
import { TidewardSigilsQuest } from './TidewardSigils'
import {
  FLAG_ACT3_LIFELIGHT_ELIXIR_CREATED,
  FLAG_ACT3_MINERS_SPOKEN_TO,
  FLAG_ACT3_MIRRORS_BEAM_FIRED,
  FLAG_ACT3_OATH_CHANT_PERFORMED,
  FLAG_ACT3_SIGILS_ENGRAVED,
  FLAG_ACT3_VENTS_CROSSED,
} from '../Act3StoryFlags'

const CASES = [
  [
    'MirrorsOfEmberlightQuest',
    () => new MirrorsOfEmberlightQuest(),
    FLAG_ACT3_MIRRORS_BEAM_FIRED,
  ],
  [
    'BreathOfTheMountain',
    () => new BreathOfTheMountain(),
    FLAG_ACT3_VENTS_CROSSED,
  ],
  [
    'TidewardSigilsQuest',
    () => new TidewardSigilsQuest(),
    FLAG_ACT3_SIGILS_ENGRAVED,
  ],
  [
    'OathOfStillness',
    () => new OathOfStillness(),
    FLAG_ACT3_OATH_CHANT_PERFORMED,
  ],
  ['MinersRescue', () => new MinersRescue(), FLAG_ACT3_MINERS_SPOKEN_TO],
  [
    'TheThreeVirtuesQuest',
    () => new TheThreeVirtuesQuest(),
    FLAG_ACT3_LIFELIGHT_ELIXIR_CREATED,
  ],
] as const

describe('Act III quest completion', () => {
  it.each(CASES)(
    '%s completes on its event flag and Quest.complete raises its completed flag',
    (_name, make, event) => {
      const quest = make()
      const game = new Game([new Act3()])
      const flag = quest.completedFlag()
      expect(flag).not.toBeNull()
      expect(quest.checkCompletion(game.state)).toBe(false)
      game.state.setStoryFlag(event, true)
      expect(quest.checkCompletion(game.state)).toBe(true)
      expect(game.state.getStoryFlag(flag as string)).toBe(false)
      quest.complete(game.state)
      expect(game.state.getStoryFlag(flag as string)).toBe(true)
    },
  )

  it.each(CASES)(
    '%s still completes in a save that only carries the completed flag',
    (_name, make) => {
      const quest = make()
      const game = new Game([new Act3()])
      game.state.setStoryFlag(quest.completedFlag() as string, true)
      expect(quest.checkCompletion(game.state)).toBe(true)
    },
  )
})
