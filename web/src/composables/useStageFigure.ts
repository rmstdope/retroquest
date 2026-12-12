import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import {
  columnLineId,
  columnLineKey,
  speechLineId,
  type FadeLedger,
} from '@/lantern/lineFade'
import { useGameStore } from '@/stores/useGameStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'

/** Who stands on the stage: the name shown on the plate and the painting. */
export interface Figure {
  /** The speaker's name as the game shows it. */
  name: string
  /** The painting's URL. */
  src: string
}

/** What the layout and the figure learn about who stands on the stage. */
export interface StageFigureState {
  /** Who to draw now; null for nobody. */
  figure: ComputedRef<Figure | null>
  /** Whether that painting has loaded, so it may show. */
  loaded: ComputedRef<boolean>
  /** Whether the talk column keeps out of the figure's way. */
  room: Readonly<Ref<boolean>>
  /** The painting at `src` has loaded. */
  onLoad(src: string): void
  /** The painting at `src` is missing or broken. */
  onError(src: string): void
}

/**
 * Who stands on the stage: whoever said the newest line on the picture, if
 * they have a painting, until that line has faded out of sight (`ledger`, the
 * layout's, holds each line's fade). The words make room from the painting's
 * first showing until the conversation ends or a speaker with no painting
 * talks, so a line that fades never moves the lines still showing; while the
 * next speaker's painting loads, the room stays.
 */
export function useStageFigure(ledger: FadeLedger): StageFigureState {
  const game = useGameStore()
  const speech = useStageSpeechStore()
  /** Whether each painting asked for has loaded or failed, by URL. */
  const results = ref<Record<string, boolean>>({})

  const line = computed(() => speech.visible.at(-1))
  const speaker = computed<Figure | null>(() => {
    const name = line.value?.speaker
    const src = name ? game.portraitFor(name) : ''
    return name && src ? { name, src } : null
  })
  const faded = computed(() => {
    const last = line.value
    if (!last) return false
    const inColumn = columnLineKey(last.unit, last.firstWord)
    return (
      ledger.outOfSight(speechLineId(last.key)) ||
      ledger.outOfSight(columnLineId(last.turnId, inColumn))
    )
  })

  const room = ref(false)
  watch(
    () => {
      const src = speaker.value?.src
      return src ? (results.value[src] ?? null) : false
    },
    (painted) => {
      if (painted !== null) room.value = painted
    },
    // Not `sync`: a new conversation clears before it fills, which is no change of speaker.
    { immediate: true },
  )

  return {
    figure: computed(() => (faded.value ? null : speaker.value)),
    loaded: computed(() => results.value[speaker.value?.src ?? ''] === true),
    room,
    onLoad: (src) => {
      results.value[src] = true
    },
    onError: (src) => {
      results.value[src] = false
    },
  }
}
