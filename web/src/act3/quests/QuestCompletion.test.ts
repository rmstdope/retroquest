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
  [new MirrorsOfEmberlightQuest(), FLAG_ACT3_MIRRORS_BEAM_FIRED],
  [new BreathOfTheMountain(), FLAG_ACT3_VENTS_CROSSED],
  [new TidewardSigilsQuest(), FLAG_ACT3_SIGILS_ENGRAVED],
  [new OathOfStillness(), FLAG_ACT3_OATH_CHANT_PERFORMED],
  [new MinersRescue(), FLAG_ACT3_MINERS_SPOKEN_TO],
  [new TheThreeVirtuesQuest(), FLAG_ACT3_LIFELIGHT_ELIXIR_CREATED],
] as const

describe('Act III quest completion', () => {
  it.each(CASES)(
    '%o completes on its event flag and Quest.complete raises its completed flag',
    (quest, event) => {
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
    '%o still completes in a save that only carries the completed flag',
    (quest) => {
      const game = new Game([new Act3()])
      game.state.setStoryFlag(quest.completedFlag() as string, true)
      expect(quest.checkCompletion(game.state)).toBe(true)
    },
  )
})
