import { computed, type ComputedRef } from 'vue'
import { useGameStore } from '@/stores/useGameStore'

const ROMAN = ['I', 'II', 'III', 'IV', 'V']

/**
 * The small line above a journey window's heading (Journal, Quests, Map):
 * the act being played, as "Act II"; empty before there is one.
 */
export function useActEyebrow(): ComputedRef<string> {
  const game = useGameStore()
  return computed(() => {
    const act = game.questProgress?.actNumber
    return act ? `Act ${ROMAN[act - 1] ?? act}` : ''
  })
}
