import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import type { Turn } from '@/stores/useGameStore'
import { startsFresh, turnHasCard, turnTells } from '@/lantern/turnTells'

/** The most cards the laptop stage keeps; older ones are gone. */
export const MAX_CARDS = 8

/** What the narration paper offers the layout. */
export interface NarrationPaper {
  /** The paper is slid down to its tab. */
  hidden: Ref<boolean>
  /** The turns the paper holds: the current one only, or on the laptop the cards since the last room change. */
  shownTurns: ComputedRef<Turn[]>
  /** There is a paper (or its tab): the current turn has something to tell, or on the laptop a card exists. */
  visible: ComputedRef<boolean>
  hide(): void
  show(): void
  toggle(): void
}

/**
 * State of the narration paper. Nothing is saved: a new turn, or a change of
 * `resetKey` (a new game, a load, a new act), opens the paper on the current
 * turn again. On the laptop (`wide`) the paper is the column of narration
 * cards: one for every turn that leaves one since the last room change (see
 * `startsFresh`), at most `MAX_CARDS`, derived from the turns themselves; with
 * the speech told beside the paper (`speechBeside`) a turn told only as speech
 * leaves none. A turn a load brought back (`Turn.restored`) leaves no card
 * and no paper: the loaded room starts with nothing on it, and the story
 * Journal keeps those turns. A talk that moves Elior clears the cards before it only once
 * its room has changed (`movePending` says it has not yet).
 */
export function useNarrationPaper(
  turns: () => Turn[],
  resetKey: () => string,
  wide: () => boolean = () => false,
  speechBeside: () => boolean = () => false,
  movePending: (turn: Turn) => boolean = () => false,
): NarrationPaper {
  const hidden = ref(false)
  /** The newest turn, unless a load brought it back (told when it was played). */
  const last = computed(() => {
    const turn = turns().at(-1)
    return turn && !turn.restored ? turn : undefined
  })
  const cards = computed(() => {
    const all = turns()
    let fresh = all.length - 1
    // The newest turn's move still to come (a talk told over the old picture) clears nothing yet.
    const starts = (index: number): boolean =>
      startsFresh(all[index]) &&
      !(index === all.length - 1 && movePending(all[index]))
    while (fresh > 0 && !starts(fresh)) fresh--
    return all
      .slice(Math.max(fresh, 0))
      .filter((turn) => !turn.restored && turnHasCard(turn, speechBeside()))
      .slice(-MAX_CARDS)
  })
  const visible = computed(() =>
    wide() ? cards.value.length > 0 : !!last.value && turnTells(last.value),
  )
  const shownTurns = computed(() =>
    wide() ? cards.value : last.value ? [last.value] : [],
  )

  // A new turn that tells something on the stage, on the paper or as speech
  // beside it, opens the words again; one with nothing leaves them as they
  // are. A new game, a load or a new act always do.
  watch(
    () => last.value?.id,
    () => {
      if (!wide() || (last.value && turnHasCard(last.value)))
        hidden.value = false
    },
  )
  watch(resetKey, () => {
    hidden.value = false
  })

  return {
    hidden,
    shownTurns,
    visible,
    hide: () => {
      hidden.value = true
    },
    show: () => {
      hidden.value = false
    },
    toggle: () => {
      hidden.value = !hidden.value
    },
  }
}
