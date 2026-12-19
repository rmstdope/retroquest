// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import { useArrivalStore } from '@/stores/useArrivalStore'
import { useGameStore, type Turn } from '@/stores/useGameStore'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'
import { startedHoldStore } from '@/testing/holdGame'
import {
  useNarrationStore,
  type NarrationAudio,
} from '@/stores/useNarrationStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import type { NarrationClip } from '@/lantern/narrationManifest'
import type { NarrationUnit } from '@/lantern/narrationUnits'
import {
  PHONE_QUERY,
  SHORT_QUERY,
  SIDES_QUERY,
} from '@/composables/useMediaQuery'
import { READING_TIME_MAX_MS } from '@/lantern/stageSpeech'

/** Where the speaker's figure stands in the layout: which screens show it, and the room the words make for it. */
describe('LanternLayout: the speaker on the stage', () => {
  let w: VueWrapper

  /** Mount the game on a picture 1280 × 720, on a screen where `matches` says which queries hold. */
  async function mountOn(matches: (query: string) => boolean): Promise<void> {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: matches(query),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    await startedHoldStore()
    useGameStore().showTitle = false
    w = mount(LanternLayout, { attachTo: document.body })
    await flushPromises()
  }

  const laptop = (query: string): boolean => query.includes('min-width')
  const narrow = (query: string): boolean =>
    query.includes('min-width') && query !== SIDES_QUERY

  /** Elior says something, and his painting loads. */
  async function talk(): Promise<void> {
    const speech = useStageSpeechStore()
    const turn: Turn = {
      id: 9001,
      command: 'talk to elior',
      text: '[character_name]Elior[/character_name]\n[dialogue]Hello.[/dialogue]',
      room: 'Cottage',
      description: null,
      gained: [],
      lost: [],
      arrival: null,
      addressed: 'Elior',
    }
    speech.observe(turn)
    speech.revealAll()
    await flushPromises()
    const img = w.find('[data-testid="stage-figure"] img')
    if (img.exists()) await img.trigger('load')
    await flushPromises()
  }

  const figure = () => w.find('[data-testid="stage-figure"]')
  const madeRoom = () => w.find('.lq-with-figure')

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1280)
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(720)
  })
  afterEach(() => {
    w.unmount()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each([
    ['a laptop screen', laptop],
    ['a window too narrow for two sides', narrow],
  ])('stands the speaker on %s, sized from the picture', async (_, screen) => {
    await mountOn(screen)
    await talk()
    expect(figure().exists()).toBe(true)
    expect(figure().attributes('style')).toContain('width: 324px')
    expect(figure().element.closest('.lq-stage')).toBeNull()
    expect(madeRoom().attributes('style')).toContain('--lq-figure-room: 356px')
  })

  it('leaves the words where they are while nobody talks', async () => {
    await mountOn(laptop)
    expect(figure().exists()).toBe(false)
    expect(madeRoom().exists()).toBe(false)
  })

  it('stands nobody on a phone', async () => {
    await mountOn((query) => query === PHONE_QUERY)
    await talk()
    expect(figure().exists()).toBe(false)
    expect(madeRoom().exists()).toBe(false)
  })

  it('stands nobody on the text page of a short window, which has no picture', async () => {
    await mountOn((query) => query === SHORT_QUERY)
    await talk()
    expect(figure().exists()).toBe(false)
    expect(madeRoom().exists()).toBe(false)
  })

  it('stands nobody before the picture is measured', async () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(0)
    await mountOn(laptop)
    await talk()
    expect(figure().exists()).toBe(false)
  })

  it('stands nobody on a picture narrower than 600px', async () => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(390)
    await mountOn(narrow)
    await talk()
    expect(figure().exists()).toBe(false)
    expect(madeRoom().exists()).toBe(false)
  })

  it('takes the speaker away once the dialog is over, keeping the room', async () => {
    await mountOn(laptop)
    vi.useFakeTimers()
    await talk()
    expect(figure().exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(READING_TIME_MAX_MS)
    expect(figure().exists()).toBe(false)
    expect(madeRoom().exists()).toBe(true)
    vi.useRealTimers()
  })

  it('keeps the speaker while the narrator reads on after their line has faded', async () => {
    await mountOn(laptop)
    vi.useFakeTimers()
    useSettingsStore().narrationVolume = 100
    const voices: NarrationAudio[] = []
    const narration = useNarrationStore()
    narration.setAudioFactory(() => {
      const voice: NarrationAudio = {
        volume: 1,
        currentTime: 0,
        onended: null,
        onerror: null,
        play: () => Promise.resolve(),
        pause: () => {},
      }
      voices.push(voice)
      return voice
    })
    // Long recordings, so the narrator outlasts the line's time on the picture.
    const clip: NarrationClip = {
      file: 'a.mp3',
      speaker: 'narrator',
      duration: 60,
      words: [],
    }
    const unit: NarrationUnit = {
      kind: 'block',
      parts: [{ markup: 'a', clip }],
    }
    narration.begin(9001, [unit, unit], 'act1')
    useStageSpeechStore().observe({
      id: 9001,
      command: 'talk to elior',
      text:
        '[character_name]Elior[/character_name]\n[dialogue]Hello.[/dialogue]' +
        '\n\nA long hush.',
      room: 'Cottage',
      description: null,
      gained: [],
      lost: [],
      arrival: null,
      addressed: 'Elior',
    })
    await flushPromises()
    await w.find('[data-testid="stage-figure"] img').trigger('load')
    voices[0].onended?.()
    await vi.advanceTimersByTimeAsync(2 * READING_TIME_MAX_MS)
    const fading = w.findAll('.lq-speech [data-fade="away"]')
    expect(fading).toHaveLength(1)
    // jsdom runs no animations: end the line's fade by hand.
    fading[0].element.dispatchEvent(
      Object.assign(new Event('animationend', { bubbles: true }), {
        animationName: 'lq-fade-away',
      }),
    )
    await flushPromises()
    expect(w.findAll('.lq-speech [data-fade="gone"]')).toHaveLength(1)
    expect(figure().exists()).toBe(true)
    // The narrator is done: the dialog is over, and the portrait leaves.
    voices[1].onended?.()
    await flushPromises()
    expect(figure().exists()).toBe(false)
    vi.useRealTimers()
  })

  it('puts the figure away with the words while an arrival is told', async () => {
    await mountOn(laptop)
    await talk()
    expect(figure().classes()).not.toContain('lq-figure-away')
    useArrivalStore().show(
      99,
      [
        {
          kind: 'description',
          lines: [{ unit: 0, markup: 'A fire crackles.' }],
          voiced: true,
        },
      ],
      false,
    )
    await w.vm.$nextTick()
    expect(figure().classes()).toContain('lq-figure-away')
  })
})
