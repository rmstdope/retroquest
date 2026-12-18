// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, type EffectScope } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useStageFigure } from './useStageFigure'
import { useGameStore, type Turn } from '@/stores/useGameStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'
import {
  columnLineId,
  columnLineKey,
  createFadeLedger,
  speechLineId,
} from '@/lantern/lineFade'
import {
  useNarrationStore,
  type NarrationAudio,
} from '@/stores/useNarrationStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import type { NarrationClip } from '@/lantern/narrationManifest'
import type { NarrationUnit } from '@/lantern/narrationUnits'
import { readingPauseMs } from '@/lantern/stageSpeech'

let nextId = 1

function turn(text: string, addressed: string | null): Turn {
  return {
    id: nextId++,
    command: 'talk to someone',
    text,
    room: 'Cottage',
    description: null,
    gained: [],
    lost: [],
    arrival: null,
    ...(addressed ? { addressed } : {}),
  }
}

const say = (name: string, words: string): string =>
  `[character_name]${name}[/character_name]\n[dialogue]${words}[/dialogue]`

/** The portraits of this test's cast: the Hermit has none. */
const PORTRAITS: Record<string, string> = {
  Blacksmith: '/blacksmith.png',
  Mira: '/mira.png',
}

let scope: EffectScope
const ledger = createFadeLedger()

function mounted() {
  const game = useGameStore()
  vi.spyOn(game, 'portraitFor').mockImplementation(
    (name) => PORTRAITS[name] ?? '',
  )
  const speech = useStageSpeechStore()
  scope = effectScope()
  const stand = scope.run(() => useStageFigure(ledger))!
  const talk = async (name: string, words: string): Promise<void> => {
    speech.observe(turn(say(name, words), name))
    speech.revealAll()
    await nextTick()
  }
  return { speech, stand, talk }
}

/** A voice that plays until the test ends it. */
class FakeAudio implements NarrationAudio {
  static all: FakeAudio[] = []
  volume = 1
  currentTime = 0
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  play(): Promise<void> {
    return Promise.resolve()
  }
  pause(): void {}
}

/** Say the voice now playing to its end. */
const finishVoice = (): void => FakeAudio.all.at(-1)!.onended!()

/** A recording one second long. */
const CLIP: NarrationClip = {
  file: 'a.mp3',
  speaker: 'narrator',
  duration: 1,
  words: [],
}

const VOICED: NarrationUnit = {
  kind: 'block',
  parts: [{ markup: 'a', clip: CLIP }],
}
const UNVOICED: NarrationUnit = { kind: 'block', parts: [] }

/** A turn of Mira's quotes, then narrator paragraphs, narrated by `units`. */
function narrate(
  units: NarrationUnit[],
  text = say('Mira', 'Hello.'),
): ReturnType<typeof mounted> {
  const narration = useNarrationStore()
  narration.setAudioFactory(() => {
    const audio = new FakeAudio()
    FakeAudio.all.push(audio)
    return audio
  })
  const stage = mounted()
  const next = turn(text, 'Mira')
  narration.begin(next.id, units, 'act1')
  stage.speech.observe(next)
  return stage
}

describe('useStageFigure: once the dialog is over', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    for (const id of Object.keys(ledger.states)) ledger.forget(id)
    scope?.stop()
    FakeAudio.all = []
    useSettingsStore().narrationVolume = 100
  })
  afterEach(() => vi.useRealTimers())

  /** Two of Mira's lines, as one turn's answer. */
  const two = `${say('Mira', 'Hello.')}\n\n${say('Mira', 'Goodbye.')}`
  const pause = readingPauseMs('Goodbye.')

  it('leaves at once when the character’s voice stops, keeping the room', async () => {
    const { speech, stand } = narrate([VOICED])
    stand.onLoad('/mira.png')
    await nextTick()
    expect(stand.figure.value?.name).toBe('Mira')
    finishVoice()
    expect(stand.figure.value).toBeNull()
    expect(stand.over.value).toBe(true)
    expect(stand.room.value).toBe(true)
    expect(speech.visible).toHaveLength(1)
  })

  it('stays while the narrator finishes, and through the silence before', async () => {
    const { stand } = narrate([VOICED, VOICED])
    finishVoice()
    expect(stand.figure.value?.name).toBe('Mira')
    vi.advanceTimersByTime(1000)
    expect(stand.figure.value?.name).toBe('Mira')
    finishVoice()
    expect(stand.figure.value).toBeNull()
  })

  it('stays when a hurry only moves on to the next voice', () => {
    const { stand } = narrate([VOICED, VOICED])
    useNarrationStore().hurry()
    expect(stand.figure.value?.name).toBe('Mira')
  })

  it('leaves at once when a hurry ends the talking', () => {
    const { stand } = narrate([VOICED])
    useNarrationStore().hurry()
    expect(stand.figure.value).toBeNull()
  })

  it('never shows for a speaker skipped before they spoke', () => {
    const { stand } = narrate([VOICED, VOICED], `A hush.\n\n${two}`)
    useNarrationStore().skipAll()
    expect(stand.figure.value).toBeNull()
  })

  it('waits out the reading time of a last line with no recording', () => {
    const { stand } = narrate(
      [VOICED, UNVOICED],
      `${say('Mira', 'Hello.')}\n\n${say('Mira', 'Goodbye.')}`,
    )
    finishVoice()
    vi.advanceTimersByTime(pause - 1)
    expect(stand.figure.value?.name).toBe('Mira')
    vi.advanceTimersByTime(1)
    expect(stand.figure.value).toBeNull()
  })

  it('does not wait for a last line with no recording that was hurried past', () => {
    const { stand } = narrate([VOICED, UNVOICED], two)
    useNarrationStore().hurry()
    expect(stand.figure.value).toBeNull()
  })

  it('stays between lines read in silence, then for the last one’s reading time', async () => {
    const { speech, stand } = mounted()
    speech.observe(turn(two, 'Mira'))
    vi.advanceTimersByTime(readingPauseMs('Hello.') - 1)
    expect(stand.figure.value?.name).toBe('Mira')
    vi.advanceTimersByTime(1)
    await nextTick()
    vi.advanceTimersByTime(pause - 1)
    expect(stand.figure.value?.name).toBe('Mira')
    vi.advanceTimersByTime(1)
    expect(stand.figure.value).toBeNull()
  })

  it('with narration off, counts a press’s reading time from the press', async () => {
    useSettingsStore().narrationVolume = 0
    const { speech, stand } = mounted()
    speech.observe(turn(two, 'Mira'))
    vi.advanceTimersByTime(100)
    speech.revealAll()
    await nextTick()
    vi.advanceTimersByTime(pause - 1)
    expect(stand.figure.value?.name).toBe('Mira')
    vi.advanceTimersByTime(1)
    expect(stand.figure.value).toBeNull()
  })

  it('with narration off, does not count the muted voice as talking', () => {
    useSettingsStore().narrationVolume = 0
    const { stand } = narrate([VOICED, VOICED])
    vi.advanceTimersByTime(pause)
    expect(stand.figure.value).toBeNull()
  })

  it('with narration on and nothing recorded, leaves at once on a press', () => {
    const { speech, stand } = mounted()
    speech.observe(turn(two, 'Mira'))
    speech.revealAll()
    expect(stand.figure.value).toBeNull()
  })

  it.each([100, 0])(
    'leaves when a new command cuts into the talk (volume %i)',
    async (volume) => {
      useSettingsStore().narrationVolume = volume
      const { speech, stand } = narrate([VOICED, VOICED], two)
      const narration = useNarrationStore()
      const next = turn('A hush.', null)
      speech.noteSeen()
      narration.skipAll()
      narration.begin(next.id, [VOICED], 'act1')
      speech.observe(next)
      await nextTick()
      expect(speech.visible.at(-1)?.speaker).toBe('Mira')
      expect(stand.figure.value).toBeNull()
    },
  )

  it('does not come back until somebody says something new', async () => {
    const { speech, stand } = narrate([VOICED])
    finishVoice()
    await nextTick()
    const narration = useNarrationStore()
    const next = turn(say('Mira', 'Again.'), 'Mira')
    narration.begin(next.id, [VOICED, VOICED], 'act1')
    expect(stand.figure.value).toBeNull()
    speech.observe({ ...next, text: `A hush.\n\n${say('Mira', 'Again.')}` })
    expect(stand.figure.value).toBeNull()
    finishVoice()
    vi.advanceTimersByTime(1000)
    expect(stand.figure.value?.name).toBe('Mira')
  })
})

describe('useStageFigure', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    for (const id of Object.keys(ledger.states)) ledger.forget(id)
    scope?.stop()
  })

  it('stands nobody without a conversation', () => {
    const { stand } = mounted()
    expect(stand.figure.value).toBeNull()
    expect(stand.room.value).toBe(false)
  })

  it('stands whoever spoke last, under the name shown above their lines', async () => {
    const { stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    expect(stand.figure.value).toEqual({
      name: 'Blacksmith',
      src: '/blacksmith.png',
    })
    await talk('Mira', 'Hello.')
    expect(stand.figure.value?.name).toBe('Mira')
  })

  it('makes room for the figure only once the painting has loaded', async () => {
    const { stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    expect(stand.loaded.value).toBe(false)
    expect(stand.room.value).toBe(false)
    stand.onLoad('/blacksmith.png')
    await nextTick()
    expect(stand.loaded.value).toBe(true)
    expect(stand.room.value).toBe(true)
  })

  it('keeps the room while the next speaker’s painting is loading', async () => {
    const { stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    stand.onLoad('/blacksmith.png')
    await nextTick()
    await talk('Mira', 'Hello.')
    expect(stand.loaded.value).toBe(false)
    expect(stand.room.value).toBe(true)
  })

  it('stands nobody, and keeps no room, for a speaker with no painting', async () => {
    const { stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    stand.onLoad('/blacksmith.png')
    await nextTick()
    await talk('Hermit', 'Hm.')
    expect(stand.figure.value).toBeNull()
    expect(stand.room.value).toBe(false)
  })

  it('keeps no room for a painting that will not load', async () => {
    const { stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    stand.onLoad('/blacksmith.png')
    await nextTick()
    await talk('Mira', 'Hello.')
    stand.onError('/mira.png')
    await nextTick()
    expect(stand.loaded.value).toBe(false)
    expect(stand.room.value).toBe(false)
  })

  it('steps away when the newest line has faded from the speech, keeping the room', async () => {
    const { speech, stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    stand.onLoad('/blacksmith.png')
    await nextTick()
    ledger.set(speechLineId(speech.visible[0].key), 'spent')
    expect(stand.figure.value).toBeNull()
    expect(stand.room.value).toBe(true)
  })

  it('steps away when the newest line has faded from the one column', async () => {
    const { speech, stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    const line = speech.visible[0]
    ledger.set(
      columnLineId(line.turnId, columnLineKey(line.unit, line.firstWord)),
      'gone',
    )
    expect(stand.figure.value).toBeNull()
  })

  it('stands nobody once the conversation ends', async () => {
    const { speech, stand, talk } = mounted()
    await talk('Blacksmith', 'Ho there.')
    stand.onLoad('/blacksmith.png')
    await nextTick()
    speech.clear()
    await nextTick()
    expect(stand.figure.value).toBeNull()
    expect(stand.room.value).toBe(false)
  })
})
