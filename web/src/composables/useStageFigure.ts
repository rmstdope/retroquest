import {
  computed,
  onScopeDispose,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from 'vue'
import {
  columnLineId,
  columnLineKey,
  speechLineId,
  type FadeLedger,
} from '@/lantern/lineFade'
import { readingPauseMs } from '@/lantern/stageSpeech'
import { useGameStore } from '@/stores/useGameStore'
import { useNarrationStore } from '@/stores/useNarrationStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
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
  /** Whether nobody stands because the dialog is over. */
  over: ComputedRef<boolean>
  /** The painting at `src` has loaded. */
  onLoad(src: string): void
  /** The painting at `src` is missing or broken. */
  onError(src: string): void
}

/**
 * Who stands on the stage: whoever said the newest line on the picture, if
 * they have a painting, until the dialog is over or that line has faded out of
 * sight (`ledger`, the layout's, holds each line's fade). The dialog is over
 * once every line is up and no voice is still to come; a last line nobody
 * voices (or with narration off, any last line) has its reading time first,
 * unless a hurry or a skip ended the talking. Nobody stands again until a
 * newer line. The words make room from the painting's
 * first showing until the conversation ends or a speaker with no painting
 * talks, so a line that fades never moves the lines still showing; while the
 * next speaker's painting loads, the room stays.
 */
export function useStageFigure(ledger: FadeLedger): StageFigureState {
  const game = useGameStore()
  const speech = useStageSpeechStore()
  const narration = useNarrationStore()
  const settings = useSettingsStore()
  /** Whether each painting asked for has loaded or failed, by URL. */
  const results = ref<Record<string, boolean>>({})

  const line = computed(() => speech.visible.at(-1))
  const speaker = computed<Figure | null>(() => {
    const name = line.value?.speaker
    const src = name ? game.portraitFor(name) : ''
    return name && src ? { name, src } : null
  })
  /** The key of the newest line once it has been up for its reading time. */
  const readKey = ref<number | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    () => line.value?.key,
    (key) => {
      clearTimeout(timer)
      const last = line.value
      if (key === undefined || !last) return
      timer = setTimeout(() => {
        readKey.value = key
      }, readingPauseMs(last.markup))
    },
    // `sync`: the reading time counts from the moment the line shows.
    { immediate: true, flush: 'sync' },
  )
  onScopeDispose(() => clearTimeout(timer))

  /** Whether everything has been said, so far as the newest line on the picture tells. */
  const talked = computed(() => {
    const last = line.value
    if (!last || speech.stillToShow) return false
    // A newer turn is being told and says nothing: the line's talk was cut.
    if (narration.stillSpeaking && !narration.narrates(last.turnId)) return true
    const read = readKey.value === last.key
    // Narration off: the muted voice paces the lines, but is nothing to hear.
    if (settings.narrationVolume === 0) return read
    return (
      !narration.stillSpeaking &&
      (read ||
        narration.cutShort(last.turnId) ||
        speech.hurried(last.key) ||
        narration.voiced(last.turnId, last.unit))
    )
  })
  /** The newest line's key when the dialog was last over: it and older ones stand nobody. */
  const leftKey = ref(0)
  watch(
    () => (talked.value ? line.value?.key : undefined),
    (key) => {
      if (key !== undefined) leftKey.value = Math.max(leftKey.value, key)
    },
    // Not `sync`: a store half way through a step is not a dialog that is over.
    { immediate: true },
  )
  const over = computed(
    () => talked.value || (!!line.value && line.value.key <= leftKey.value),
  )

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
    figure: computed(() => (over.value || faded.value ? null : speaker.value)),
    over,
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
