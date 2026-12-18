import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SCENE_PAUSE_MS } from '@/lantern/narrationUnits'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useNarrationStore, type NarrationAudio } from './useNarrationStore'
import { useSettingsStore } from './useSettingsStore'
import { useSceneStore } from './useSceneStore'
import type { NarrationUnit } from '@/lantern/narrationUnits'
import type { NarrationClip } from '@/lantern/narrationManifest'
import { readingPauseMs } from '@/lantern/stageSpeech'

/** A recorded clip of `words` words, each a second long. */
function clip(words: number, duration = words): NarrationClip {
  return {
    file: `${words}.mp3`,
    speaker: 'narrator',
    duration,
    words: Array.from({ length: words }, (_, i) => ({
      word: `w${i}`,
      start: i,
      end: i + 1,
    })),
  }
}

/** A voiced one-part unit. */
function voiced(words = 2): NarrationUnit {
  return {
    kind: 'block',
    parts: [{ markup: 'a b', clip: clip(words) }],
  }
}

/** A silent unit (an event line, or a line with no recording). */
const silent: NarrationUnit = { kind: 'block', parts: [] }

/** Fake audio elements, kept so tests can end, fail or move them. */
class FakeAudio implements NarrationAudio {
  static all: FakeAudio[] = []
  volume = 1
  muted = false
  currentTime = 0
  paused = false
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  rejectPlay = false
  constructor(public src: string) {
    FakeAudio.all.push(this)
  }
  play(): Promise<void> {
    return this.rejectPlay
      ? Promise.reject(new Error('blocked'))
      : Promise.resolve()
  }
  pause(): void {
    this.paused = true
  }
}

const last = (): FakeAudio => FakeAudio.all[FakeAudio.all.length - 1]

describe('useNarrationStore', () => {
  let narration: ReturnType<typeof useNarrationStore>

  beforeEach(() => {
    vi.useFakeTimers()
    FakeAudio.all = []
    setActivePinia(createPinia())
    narration = useNarrationStore()
    narration.setAudioFactory((src) => new FakeAudio(src))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows every unit of a turn that is not being narrated', () => {
    expect(narration.revealed(1, 0)).toBe(true)
    expect(narration.speaking(1)).toBeNull()
  })

  it('reveals a unit as its voice starts and the next one after a pause', async () => {
    narration.begin(7, [voiced(), voiced()], 'act1')
    expect(narration.revealed(7, 0)).toBe(true)
    expect(narration.revealed(7, 1)).toBe(false)
    expect(narration.speaking(7)).toMatchObject({ unit: 0, part: 0 })
    expect(last().src).toBe('/audio/narration/act1/2.mp3')

    last().onended?.()
    expect(narration.speaking(7)).toBeNull()
    expect(narration.revealed(7, 1)).toBe(false)
    await vi.advanceTimersByTimeAsync(350)
    expect(narration.revealed(7, 1)).toBe(true)
    expect(narration.speaking(7)).toMatchObject({ unit: 1 })

    last().onended?.()
    expect(narration.isNarrating).toBe(false)
    expect(narration.revealed(7, 1)).toBe(true)
  })

  it('ends its timers when its scope is disposed', async () => {
    narration.begin(7, [voiced(), voiced()], 'act1')
    last().onended?.()
    narration.$dispose()
    await vi.advanceTimersByTimeAsync(10000)
    expect(narration.revealed(7, 1)).toBe(false)
  })

  it('ends the hint timer when its scope is disposed', async () => {
    for (const id of [1, 2, 3]) {
      narration.begin(id, [voiced()], 'act1')
      last().onended?.()
    }
    narration.begin(4, [voiced()], 'act1')
    expect(narration.hintVisible).toBe(false)
    narration.nudgeHint()
    expect(narration.hintVisible).toBe(true)
    narration.$dispose()
    await vi.advanceTimersByTimeAsync(10000)
    expect(narration.hintVisible).toBe(true)
  })

  it('takes silent units in their place without a pause', async () => {
    narration.begin(1, [voiced(), silent, voiced()], 'act1')
    last().onended?.()
    await vi.advanceTimersByTimeAsync(350)
    expect(narration.revealed(1, 1)).toBe(true)
    expect(narration.speaking(1)).toMatchObject({ unit: 2 })
  })

  it('does not begin when nothing in the turn is voiced', () => {
    narration.begin(1, [silent, silent], 'act1')
    expect(narration.isNarrating).toBe(false)
  })

  it('begins at volume 0 as it does with the voice audible, only silently', () => {
    useSettingsStore().narrationVolume = 0
    narration.begin(1, [voiced()], 'act1')
    expect(narration.isNarrating).toBe(true)
    expect(last().volume).toBe(0)
  })

  it('mutes the clip at volume 0 (a phone ignores the volume) and unmutes it when raised', async () => {
    useSettingsStore().narrationVolume = 0
    narration.begin(1, [voiced()], 'act1')
    expect(last().muted).toBe(true)
    useSettingsStore().narrationVolume = 50
    await nextTick()
    expect(last().muted).toBe(false)
    useSettingsStore().narrationVolume = 0
    await nextTick()
    expect(last().muted).toBe(true)
  })

  it('plays at the narration volume', () => {
    useSettingsStore().narrationVolume = 40
    narration.begin(1, [voiced()], 'act1')
    expect(last().volume).toBeCloseTo(0.4)
  })

  describe('the reading owed for words shown unspoken', () => {
    /** A block of two recordings, the words of each in its markup. */
    const twoParts: NarrationUnit = {
      kind: 'block',
      parts: [
        { markup: 'w0 w1 w2 w3', clip: clip(4) },
        { markup: 'Forgive me if I am short with you.', clip: clip(8) },
      ],
    }
    const quest: NarrationUnit = { ...voiced(), kind: 'quest' }
    const event: NarrationUnit = {
      kind: 'block',
      parts: [],
      silent: 'You receive a coin.',
    }

    it('owes nothing for a turn read to its end', async () => {
      narration.begin(1, [voiced()], 'act1')
      last().onended?.()
      expect(narration.owedReadingMs(1)).toBe(0)
    })

    it('a skip owes the rest of the block being spoken and every block not yet shown, events included', () => {
      narration.begin(1, [twoParts, voiced(), event, quest], 'act1')
      last().currentTime = 1.5
      vi.advanceTimersByTime(50)
      narration.skipAll()
      expect(narration.owedReadingMs(1)).toBe(
        readingPauseMs('w2 w3') +
          readingPauseMs('Forgive me if I am short with you.') +
          readingPauseMs('a b') +
          readingPauseMs('You receive a coin.'),
      )
      vi.advanceTimersByTime(500)
      expect(narration.owedReadingMs(2)).toBe(0)
    })

    it('a skip between two recordings of a block owes the recordings still to come', async () => {
      narration.begin(1, [twoParts, quest], 'act1')
      last().onended?.()
      expect(narration.speaking(1)).toBeNull()
      narration.skipAll()
      expect(narration.owedReadingMs(1)).toBe(
        readingPauseMs('Forgive me if I am short with you.'),
      )
    })

    it('a hurry brings the news after it at once, not after the hurried words would have been read', async () => {
      narration.begin(1, [twoParts, quest], 'act1')
      narration.hurry()
      await vi.advanceTimersByTimeAsync(80)
      expect(narration.revealed(1, 1)).toBe(true)
      expect(narration.speaking(1)?.unit).toBe(1)
    })

    it('a hurry brings a learnt spell after it at once too', async () => {
      narration.begin(1, [twoParts, { ...voiced(), kind: 'spell' }], 'act1')
      narration.hurry()
      await vi.advanceTimersByTimeAsync(80)
      expect(narration.revealed(1, 1)).toBe(true)
      expect(narration.speaking(1)?.unit).toBe(1)
    })

    it('a hurry that passes an event line on its way to the news holds the news for the event line only', async () => {
      narration.begin(1, [twoParts, event, quest], 'act1')
      narration.hurry()
      // The event line shows after the short gap that follows a hurry, and is read from there.
      await vi.advanceTimersByTimeAsync(80)
      expect(narration.revealed(1, 1)).toBe(true)
      const owed = readingPauseMs('You receive a coin.')
      await vi.advanceTimersByTimeAsync(owed - 1)
      expect(narration.revealed(1, 2)).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(narration.revealed(1, 2)).toBe(true)
    })

    it('a second hurry while the news is held brings it now', async () => {
      narration.begin(1, [twoParts, event, quest], 'act1')
      narration.hurry()
      await vi.advanceTimersByTimeAsync(100)
      expect(narration.revealed(1, 2)).toBe(false)
      narration.hurry()
      expect(narration.revealed(1, 2)).toBe(true)
    })

    it('a hurry holds nothing but news: the next block of the turn follows at once', async () => {
      narration.begin(1, [twoParts, voiced()], 'act1')
      narration.hurry()
      await vi.advanceTimersByTimeAsync(100)
      expect(narration.revealed(1, 1)).toBe(true)
    })

    it('a hurry on the last voice owes nothing after the turn ends', () => {
      narration.begin(1, [twoParts, { ...quest, parts: [] }], 'act1')
      narration.hurry()
      expect(narration.isNarrating).toBe(false)
      expect(narration.owedReadingMs(1)).toBe(0)
    })
  })

  describe('storyReading', () => {
    it('is true while a story turn is narrated, not for the chapter page or a pop-up', () => {
      expect(narration.storyReading).toBe(false)
      narration.begin(-1, [voiced()], 'act1')
      expect(narration.storyReading).toBe(false)
      narration.begin(3, [voiced()], 'act1')
      expect(narration.storyReading).toBe(true)
      narration.skipAll()
      expect(narration.storyReading).toBe(false)
    })

    it('stays true through hurrying and ends with the turn', () => {
      narration.begin(3, [voiced(), voiced()], 'act1')
      narration.hurry()
      expect(narration.storyReading).toBe(true)
      narration.skipAll()
      expect(narration.storyReading).toBe(false)
    })
  })

  describe('the hint', () => {
    /** Begin narrating a one-block turn (its voice is left playing). */
    function narrateTurn(id: number): void {
      narration.begin(id, [voiced()], 'act1')
    }

    it('shows during the first three narrated turns, while they are narrated', () => {
      for (const id of [1, 2, 3]) {
        narrateTurn(id)
        expect(narration.hintVisible).toBe(true)
        last().onended?.()
        expect(narration.hintVisible).toBe(false)
      }
      narrateTurn(4)
      expect(narration.isNarrating).toBe(true)
      expect(narration.hintVisible).toBe(false)
    })

    it('does not count the chapter page or a pop-up as a turn', () => {
      narration.begin(-1, [voiced()], 'act1')
      expect(narration.narratedTurns).toBe(0)
      narration.skipAll()
      for (const id of [1, 2, 3]) {
        narrateTurn(id)
        expect(narration.hintVisible).toBe(true)
        last().onended?.()
      }
      expect(narration.narratedTurns).toBe(3)
    })

    it('goes when the turn is skipped', async () => {
      narrateTurn(1)
      narration.skipAll()
      expect(narration.hintVisible).toBe(false)
    })

    it('does not count a turn that is not narrated', () => {
      narration.begin(1, [silent], 'act1')
      narration.begin(2, [voiced()], 'act1')
      narration.begin(3, [voiced()], 'act1')
      expect(narration.hintVisible).toBe(true)
      expect(narration.narratedTurns).toBe(2)
    })

    it('starts counting again for a new game', async () => {
      for (const id of [1, 2, 3, 4]) narrateTurn(id)
      narration.skipAll()
      narration.resetGame()
      narrateTurn(5)
      expect(narration.hintVisible).toBe(true)
    })

    it('shows for two seconds after a scroll attempt, in any turn, and each attempt restarts the two seconds', async () => {
      for (const id of [1, 2, 3, 4]) narrateTurn(id)
      expect(narration.hintVisible).toBe(false)
      narration.nudgeHint()
      expect(narration.hintVisible).toBe(true)
      await vi.advanceTimersByTimeAsync(1500)
      narration.nudgeHint()
      await vi.advanceTimersByTimeAsync(1500)
      expect(narration.hintVisible).toBe(true)
      await vi.advanceTimersByTimeAsync(600)
      expect(narration.hintVisible).toBe(false)
    })

    it('does not show a nudge when nothing is narrated, nor linger into the next turn', async () => {
      narration.nudgeHint()
      expect(narration.hintVisible).toBe(false)
      for (const id of [1, 2, 3, 4]) narrateTurn(id)
      narration.nudgeHint()
      narration.skipAll()
      expect(narration.hintVisible).toBe(false)
      narrateTurn(5)
      expect(narration.hintVisible).toBe(false)
    })

    it('stays up when the volume is turned to 0 mid-turn', async () => {
      narrateTurn(1)
      useSettingsStore().narrationVolume = 0
      expect(narration.hintVisible).toBe(true)
    })
  })

  it('applies a volume change to the voice that is playing', () => {
    narration.begin(1, [voiced()], 'act1')
    useSettingsStore().narrationVolume = 30
    return nextTick().then(() => expect(last().volume).toBeCloseTo(0.3))
  })

  it('follows the spoken word', async () => {
    narration.begin(1, [voiced(3)], 'act1')
    expect(narration.speaking(1)?.word).toBe(-1)
    last().currentTime = 1.2
    await vi.advanceTimersByTimeAsync(60)
    expect(narration.speaking(1)?.word).toBe(1)
  })

  it('speaks the parts of a card in turn', async () => {
    const card: NarrationUnit = {
      kind: 'quest',
      parts: [
        { markup: 'a', clip: clip(1) },
        { markup: 'b', clip: clip(1) },
      ],
    }
    narration.begin(1, [card], 'act1')
    expect(narration.speaking(1)).toMatchObject({ unit: 0, part: 0 })
    last().onended?.()
    await vi.advanceTimersByTimeAsync(350)
    expect(narration.speaking(1)).toMatchObject({ unit: 0, part: 1 })
  })

  it('hurry completes the block, cuts its voice and plays the next one', async () => {
    narration.begin(1, [voiced(), voiced()], 'act1')
    const first = last()
    narration.hurry()
    expect(first.paused).toBe(true)
    await vi.advanceTimersByTimeAsync(80)
    expect(narration.revealed(1, 1)).toBe(true)
    expect(narration.speaking(1)).toMatchObject({ unit: 1 })
    expect(last()).not.toBe(first)
  })

  describe('pause and resume (a menu is open)', () => {
    it('pauses the voice mid-line and plays on from there without ending the part', async () => {
      narration.begin(1, [voiced(3), voiced(2)], 'act1')
      const first = last()
      first.currentTime = 1
      narration.pause()
      expect(first.paused).toBe(true)
      // Far longer than the clip: a paused voice does not run out its timers.
      await vi.advanceTimersByTimeAsync(60_000)
      expect(narration.revealed(1, 1)).toBe(false)
      first.paused = false
      narration.resume()
      expect(first.paused).toBe(false)
      first.onended?.()
      await vi.advanceTimersByTimeAsync(5_000)
      expect(narration.revealed(1, 1)).toBe(true)
    })

    it('holds the wait between parts and goes on after resume', async () => {
      narration.begin(1, [voiced(1), voiced(1)], 'act1')
      last().onended?.()
      narration.pause()
      await vi.advanceTimersByTimeAsync(60_000)
      expect(narration.revealed(1, 1)).toBe(false)
      narration.resume()
      await vi.advanceTimersByTimeAsync(5_000)
      expect(narration.revealed(1, 1)).toBe(true)
    })

    it('keeps the line when the pause comes before the clip has loaded (the browser rejects its play)', async () => {
      class LoadingAudio extends FakeAudio {
        override play(): Promise<void> {
          return new Promise((_resolve, reject) => {
            this.reject = () => reject(new Error('AbortError'))
          })
        }
        override pause(): void {
          super.pause()
          this.reject?.()
        }
        reject: (() => void) | null = null
      }
      narration.setAudioFactory((src) => new LoadingAudio(src))
      narration.begin(1, [voiced(3), voiced(2)], 'act1')
      narration.pause()
      await vi.advanceTimersByTimeAsync(60_000)
      expect(narration.revealed(1, 1)).toBe(false)
      narration.resume()
      last().onended?.()
      await vi.advanceTimersByTimeAsync(5_000)
      expect(narration.revealed(1, 1)).toBe(true)
    })

    it('does nothing when nothing is narrated', () => {
      expect(() => {
        narration.pause()
        narration.resume()
      }).not.toThrow()
    })
  })

  it('skipTo cuts the voice and plays from the given unit, skipping the ones between', () => {
    narration.begin(7, [voiced(), voiced(), voiced()], 'act1')
    const first = last()
    narration.skipTo(2)
    expect(first.paused).toBe(true)
    expect(narration.revealed(7, 2)).toBe(true)
    expect(narration.speaking(7)?.unit).toBe(2)
  })

  it('seekToWord moves the voice of the unit to that word', () => {
    narration.begin(7, [voiced(6), voiced(2)], 'act1')
    const playing = last()
    narration.seekToWord(0, 3)
    expect(last()).toBe(playing)
    expect(playing.currentTime).toBe(3)
    expect(narration.speaking(7)).toMatchObject({ unit: 0, word: 3 })
  })

  it('seekToWord into a later unit cuts the voice and starts that unit at the word', () => {
    narration.begin(7, [voiced(2), voiced(6)], 'act1')
    const first = last()
    narration.seekToWord(1, 4)
    expect(first.paused).toBe(true)
    expect(last().currentTime).toBe(4)
    expect(narration.speaking(7)).toMatchObject({ unit: 1 })
  })

  it('seekToWord never takes the narrator back to a unit he has passed', () => {
    narration.begin(7, [voiced(2), voiced(6)], 'act1')
    narration.skipTo(1)
    const playing = last()
    narration.seekToWord(0, 1)
    expect(last()).toBe(playing)
    expect(narration.speaking(7)).toMatchObject({ unit: 1 })
  })

  it('seekToWord does nothing when no voice is in the turn', () => {
    narration.seekToWord(0, 1)
    expect(narration.isNarrating).toBe(false)
  })

  it('skipTo past the last voice ends the turn', () => {
    narration.begin(7, [voiced(), silent], 'act1')
    narration.skipTo(1)
    expect(narration.isNarrating).toBe(false)
  })

  it('hurry during the pause brings the next block now', () => {
    narration.begin(1, [voiced(), voiced()], 'act1')
    last().onended?.()
    narration.hurry()
    expect(narration.speaking(1)).toMatchObject({ unit: 1 })
  })

  it('says whether a turn ended by a skip, a cut-in or by being read', async () => {
    narration.begin(1, [voiced()], 'act1')
    narration.skipAll()
    expect(narration.endedBySkip(1)).toBe(true)
    expect(narration.readToEnd).toBe(false)
    narration.begin(2, [voiced()], 'act1')
    narration.begin(3, [voiced()], 'act1')
    expect(narration.endedBySkip(2)).toBe(true)
    expect(narration.readToEnd).toBe(false)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(0)
    expect(narration.isNarrating).toBe(false)
    expect(narration.endedBySkip(3)).toBe(false)
    expect(narration.readToEnd).toBe(true)
  })

  it('skipAll shows the rest of the turn at once, silently', async () => {
    narration.begin(1, [voiced(), voiced(), silent, voiced()], 'act1')
    const first = last()
    narration.skipAll()
    expect(first.paused).toBe(true)
    expect(narration.isNarrating).toBe(false)
    expect(narration.revealed(1, 3)).toBe(true)
    await vi.advanceTimersByTimeAsync(5000)
    expect(FakeAudio.all).toHaveLength(1)
  })

  it('each tap hurries one block, however quick the taps; none skips (a hold does)', async () => {
    narration.begin(1, [voiced(), voiced(), voiced(), voiced()], 'act1')
    narration.tap()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.speaking(1)).toMatchObject({ unit: 1 })
    narration.tap()
    await vi.advanceTimersByTimeAsync(100)
    narration.tap()
    expect(narration.isNarrating).toBe(true)
  })

  it('a new turn cuts in on the one being narrated', () => {
    narration.begin(1, [voiced(), voiced()], 'act1')
    const first = last()
    narration.begin(2, [voiced()], 'act1')
    expect(first.paused).toBe(true)
    expect(narration.revealed(1, 1)).toBe(true)
    expect(narration.speaking(2)).toMatchObject({ unit: 0 })
  })

  it('carries on when the voice fails, is blocked or never finishes', async () => {
    narration.begin(1, [voiced(), voiced(), voiced(), voiced()], 'act1')
    last().onerror?.()
    await vi.advanceTimersByTimeAsync(350)
    expect(narration.speaking(1)).toMatchObject({ unit: 1 })

    last().rejectPlay = true
    // a rejected play ends the block; the third block's audio is blocked
    await vi.advanceTimersByTimeAsync((2 + 3) * 1000 + 350)
    expect(narration.speaking(1)).toMatchObject({ unit: 2 })
    FakeAudio.all[FakeAudio.all.length - 1].onerror?.()
    await vi.advanceTimersByTimeAsync(350)
    expect(narration.speaking(1)).toMatchObject({ unit: 3 })
  })

  it('ends the turn when the last voice never finishes', async () => {
    narration.begin(1, [voiced(2)], 'act1')
    await vi.advanceTimersByTimeAsync(5001)
    expect(narration.isNarrating).toBe(false)
  })

  it('counts the length of a clip from when it can play, not from when it was asked for', async () => {
    let start: () => void = () => undefined
    narration.setAudioFactory((src) => {
      const audio = new FakeAudio(src)
      audio.play = () => new Promise<void>((resolve) => (start = resolve))
      return audio
    })
    narration.begin(1, [voiced(2)], 'act1')
    // A slow fetch: more than the usual allowance passes before sound starts.
    await vi.advanceTimersByTimeAsync(8000)
    expect(narration.isNarrating).toBe(true)
    start()
    await vi.advanceTimersByTimeAsync(4000)
    expect(narration.isNarrating).toBe(true)
    await vi.advanceTimersByTimeAsync(1100)
    expect(narration.isNarrating).toBe(false)
  })

  it('treats a rejected play() as an ended block', async () => {
    narration.setAudioFactory((src) => {
      const audio = new FakeAudio(src)
      audio.rejectPlay = true
      return audio
    })
    narration.begin(1, [voiced(), voiced()], 'act1')
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(350)
    // Both blocks were tried, neither stalled the turn.
    expect(FakeAudio.all).toHaveLength(2)
    expect(narration.isNarrating).toBe(false)
  })

  describe('manifests', () => {
    it("loads an act's manifest once and keeps it", async () => {
      const manifest = { k: clip(1) }
      const fetcher = vi.fn(async () => ({
        ok: true,
        json: async () => manifest,
      }))
      vi.stubGlobal('fetch', fetcher)
      expect(narration.manifestFor('act1')).toBeNull()
      await narration.preload('act1')
      await narration.preload('act1')
      expect(fetcher).toHaveBeenCalledTimes(1)
      expect(fetcher).toHaveBeenCalledWith(
        '/audio/narration/act1/manifest.json',
      )
      expect(narration.manifestFor('act1')).toEqual(manifest)
      vi.unstubAllGlobals()
    })

    it('is silent for an act with no recordings', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({ ok: false })),
      )
      await narration.preload('act2')
      expect(narration.manifestFor('act2')).toEqual({})
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Promise.reject(new Error('x'))),
      )
      await narration.preload('act3')
      expect(narration.manifestFor('act3')).toEqual({})
      vi.unstubAllGlobals()
    })
  })

  describe('a room arrival', () => {
    const arrival = (): NarrationUnit => ({
      kind: 'arrival',
      pauseBefore: SCENE_PAUSE_MS,
      parts: [{ markup: 'a b', clip: clip(2) }],
    })

    it('waits a full second after the voice before it, then shows and reads the room', () => {
      narration.begin(1, [voiced(), arrival()], 'act1')
      last().onended?.()
      vi.advanceTimersByTime(SCENE_PAUSE_MS - 100)
      expect(narration.revealed(1, 1)).toBe(false)
      vi.advanceTimersByTime(200)
      expect(narration.revealed(1, 1)).toBe(true)
      expect(narration.speaking(1)?.unit).toBe(1)
    })

    it('waits a second before a room that opens the turn', () => {
      narration.begin(1, [silent, arrival()], 'act1')
      expect(narration.revealed(1, 0)).toBe(true)
      expect(narration.revealed(1, 1)).toBe(false)
      vi.advanceTimersByTime(SCENE_PAUSE_MS + 10)
      expect(narration.speaking(1)?.unit).toBe(1)
    })

    it('comes at once when the player hurries during the pause', () => {
      narration.begin(1, [silent, arrival()], 'act1')
      narration.hurry()
      expect(narration.speaking(1)?.unit).toBe(1)
    })

    it('comes at once when the player hurries in the gap before it', () => {
      narration.begin(1, [voiced(), arrival()], 'act1')
      last().onended?.()
      vi.advanceTimersByTime(100)
      narration.hurry()
      expect(narration.revealed(1, 1)).toBe(true)
      expect(narration.speaking(1)?.unit).toBe(1)
    })
  })
})

describe('Elior’s own words of a say command', () => {
  let narration: ReturnType<typeof useNarrationStore>
  const own = clip(1)
  own.file = 'elior.mp3'

  beforeEach(() => {
    vi.useFakeTimers()
    FakeAudio.all = []
    setActivePinia(createPinia())
    narration = useNarrationStore()
    narration.setAudioFactory((src) => new FakeAudio(src))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('are spoken before the answer, which waits for them', async () => {
    narration.begin(1, [voiced()], 'act1', false, -1, own)
    expect(last().src).toBe('/audio/narration/act1/elior.mp3')
    expect(narration.revealed(1, 0)).toBe(false)
    expect(narration.speaking(1)).toBeNull()

    last().onended?.()
    await vi.advanceTimersByTimeAsync(350)
    expect(narration.revealed(1, 0)).toBe(true)
    expect(narration.speaking(1)).toMatchObject({ unit: 0, part: 0 })
    expect(last().src).toBe('/audio/narration/act1/2.mp3')
  })

  it('are spoken when nothing of the answer has a recording', async () => {
    narration.begin(1, [silent], 'act1', false, -1, own)
    expect(narration.isNarrating).toBe(true)
    expect(last().src).toBe('/audio/narration/act1/elior.mp3')
    last().onended?.()
    expect(narration.isNarrating).toBe(false)
    expect(narration.revealed(1, 0)).toBe(true)
  })

  it('are cut by a hurry, and the answer follows', async () => {
    narration.begin(1, [voiced()], 'act1', false, -1, own)
    const words = last()
    narration.hurry()
    expect(words.paused).toBe(true)
    await vi.advanceTimersByTimeAsync(80)
    expect(narration.speaking(1)).toMatchObject({ unit: 0, part: 0 })
  })

  it('wait, like the answer, for a held turn to be started', () => {
    narration.begin(1, [voiced()], 'act1', true, -1, own)
    expect(FakeAudio.all).toHaveLength(0)
    narration.start(1)
    expect(last().src).toBe('/audio/narration/act1/elior.mp3')
  })
})

describe('a narrated move whose picture is still changing', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
    FakeAudio.all = []
    useNarrationStore().setAudioFactory((src) => new FakeAudio(src))
  })
  afterEach(() => vi.useRealTimers())

  it('shows nothing until the scene is up', () => {
    const scene = useSceneStore()
    const narration = useNarrationStore()
    scene.settled('a.png')
    scene.begin(7, 'b.png', () => {})
    expect(narration.revealed(7, 0)).toBe(false)
    expect(narration.revealed(8, 0)).toBe(true)
    scene.skip()
    expect(narration.revealed(7, 0)).toBe(true)
  })

  it('does not speak a held turn until it is started', () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced()], 'act1', true)
    expect(narration.narrates(1)).toBe(true)
    expect(FakeAudio.all).toHaveLength(0)
    narration.start(1)
    expect(FakeAudio.all).toHaveLength(1)
    expect(narration.revealed(1, 0)).toBe(true)
  })

  it('stops before the unit where the scene changes, and goes on once let through', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced(), voiced()], 'act1', false, 1)
    expect(narration.revealed(1, 0)).toBe(true)
    expect(narration.atSceneChange(1)).toBe(false)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.atSceneChange(1)).toBe(true)
    expect(narration.revealed(1, 1)).toBe(false)
    expect(FakeAudio.all).toHaveLength(1)
    // A hurry does not take the narrator past it.
    narration.hurry()
    expect(FakeAudio.all).toHaveLength(1)
    narration.passSceneChange(1)
    expect(narration.atSceneChange(1)).toBe(false)
    expect(narration.revealed(1, 1)).toBe(true)
    expect(FakeAudio.all).toHaveLength(2)
  })

  it('stops before the gate unit until the gate is passed (a hurry does not pass it)', async () => {
    const narration = useNarrationStore()
    narration.begin(
      1,
      [voiced(), voiced(), voiced()],
      'act1',
      false,
      -1,
      null,
      2,
    )
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.revealed(1, 1)).toBe(true)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.atGate(1)).toBe(true)
    expect(narration.narrates(1)).toBe(true)
    expect(narration.revealed(1, 2)).toBe(false)
    narration.hurry()
    narration.skipTo(2)
    expect(narration.revealed(1, 2)).toBe(false)
    expect(FakeAudio.all).toHaveLength(2)
    narration.passGate(1)
    expect(narration.atGate(1)).toBe(false)
    expect(narration.revealed(1, 2)).toBe(true)
    expect(FakeAudio.all).toHaveLength(3)
  })

  it('stops before a held unit until the hold is released (a hurry does not pass it)', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced()], 'act1')
    narration.holdBefore(1, 1)
    // The voice in hand plays on to its end.
    expect(narration.speaking(1)?.unit).toBe(0)
    expect(narration.atHold(1)).toBe(false)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.atHold(1)).toBe(true)
    expect(narration.revealed(1, 1)).toBe(false)
    narration.hurry()
    expect(narration.revealed(1, 1)).toBe(false)
    narration.releaseHold(1)
    expect(narration.atHold(1)).toBe(false)
    expect(narration.speaking(1)?.unit).toBe(1)
  })

  it('stops a wait already under way for a held unit, and goes on at once when released', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced()], 'act1')
    last().onended?.()
    narration.holdBefore(1, 1)
    expect(narration.atHold(1)).toBe(true)
    await vi.advanceTimersByTimeAsync(60000)
    expect(narration.revealed(1, 1)).toBe(false)
    narration.releaseHold(1)
    expect(narration.speaking(1)?.unit).toBe(1)
  })

  it('does not end while held before a unit nothing speaks, and ends once released', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), silent], 'act1')
    narration.holdBefore(1, 1)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.narrates(1)).toBe(true)
    expect(narration.revealed(1, 1)).toBe(false)
    narration.releaseHold(1)
    expect(narration.narrates(1)).toBe(false)
  })

  it('a hold released before the narrator gets there changes nothing', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced()], 'act1')
    narration.holdBefore(1, 1)
    narration.releaseHold(1)
    expect(narration.speaking(1)?.unit).toBe(0)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.speaking(1)?.unit).toBe(1)
  })

  it('going on to a unit lifts the hold', () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced()], 'act1')
    narration.holdBefore(1, 1)
    narration.skipTo(1)
    expect(narration.speaking(1)?.unit).toBe(1)
  })

  it('speaks nothing when a hold is released while it is paused, until it is resumed', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced()], 'act1')
    last().onended?.()
    narration.holdBefore(1, 1)
    narration.pause()
    narration.releaseHold(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(FakeAudio.all).toHaveLength(1)
    narration.resume()
    expect(narration.speaking(1)?.unit).toBe(1)
  })

  it('speaks a unit it is already in to its end, and holds before the one after', async () => {
    const narration = useNarrationStore()
    const two: NarrationUnit = {
      kind: 'block',
      parts: [...voiced().parts, ...voiced().parts],
    }
    narration.begin(1, [two, voiced()], 'act1')
    narration.holdBefore(1, 0)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(FakeAudio.all).toHaveLength(2)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(60000)
    expect(narration.atHold(1)).toBe(true)
    expect(narration.revealed(1, 1)).toBe(false)
  })

  it('does not stop at a gate when nothing after it has a recording', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), silent], 'act1', false, -1, null, 1)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.narrates(1)).toBe(false)
  })

  it('goes on past where the scene changes to a further stop, and stops there again', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), voiced(), voiced()], 'act1', false, 1)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.atSceneChange(1)).toBe(true)
    // The interlude (unit 1) is told in the dark; the room (unit 2) waits.
    narration.passSceneChange(1, 2)
    expect(narration.atSceneChange(1)).toBe(false)
    expect(narration.revealed(1, 1)).toBe(true)
    expect(FakeAudio.all).toHaveLength(2)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.atSceneChange(1)).toBe(true)
    expect(narration.revealed(1, 2)).toBe(false)
    narration.passSceneChange(1)
    expect(narration.revealed(1, 2)).toBe(true)
    expect(FakeAudio.all).toHaveLength(3)
  })

  it('waits for the scene to come up before going on past where it changed', async () => {
    const narration = useNarrationStore()
    const scene = useSceneStore()
    scene.settled('a.png')
    narration.begin(1, [voiced(), voiced()], 'act1', false, 1)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    scene.begin(1, 'b.png', () => narration.passSceneChange(1), 1)
    // The words already told stay; the narrator waits for the picture.
    expect(narration.revealed(1, 0)).toBe(true)
    expect(narration.revealed(1, 1)).toBe(false)
    scene.skip()
    expect(narration.revealed(1, 1)).toBe(true)
    expect(FakeAudio.all).toHaveLength(2)
  })

  it('stops at the scene change also when nothing after it has a recording', async () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced(), silent, silent], 'act1', false, 1)
    last().onended?.()
    await vi.advanceTimersByTimeAsync(400)
    expect(narration.narrates(1)).toBe(true)
    expect(narration.atSceneChange(1)).toBe(true)
    expect(narration.revealed(1, 1)).toBe(false)
    narration.passSceneChange(1)
    expect(narration.narrates(1)).toBe(false)
    expect(narration.revealed(1, 2)).toBe(true)
  })

  it('a turn cut in on while held is not started', () => {
    const narration = useNarrationStore()
    narration.begin(1, [voiced()], 'act1', true)
    narration.skipAll()
    narration.start(1)
    expect(FakeAudio.all).toHaveLength(0)
  })
})

describe('what the portrait needs to know of the voices', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    FakeAudio.all = []
  })
  afterEach(() => vi.useRealTimers())

  /** A store narrating turn 1 with `units`. */
  function narrating(
    units: NarrationUnit[],
  ): ReturnType<typeof useNarrationStore> {
    const narration = useNarrationStore()
    narration.setAudioFactory((src) => new FakeAudio(src))
    narration.begin(1, units, 'act1')
    return narration
  }

  it('is still speaking while a voice plays or is still to come', () => {
    const narration = narrating([voiced(), voiced()])
    expect(narration.stillSpeaking).toBe(true)
    last().onended!()
    expect(narration.stillSpeaking).toBe(true)
    vi.advanceTimersByTime(1000)
    last().onended!()
    expect(narration.stillSpeaking).toBe(false)
  })

  it('knows which units have a voice, during and after the turn', () => {
    const narration = narrating([voiced(), silent])
    expect(narration.voiced(1, 0)).toBe(true)
    expect(narration.voiced(1, 1)).toBe(false)
    expect(narration.voiced(1, -1)).toBe(false)
    last().onended!()
    expect(narration.voiced(1, 0)).toBe(true)
    expect(narration.voiced(1, 1)).toBe(false)
    expect(narration.voiced(2, 0)).toBe(false)
  })

  it('counts Elior’s own words as unit -1', () => {
    const narration = useNarrationStore()
    narration.setAudioFactory((src) => new FakeAudio(src))
    narration.begin(1, [voiced()], 'act1', false, -1, clip(1))
    expect(narration.voiced(1, -1)).toBe(true)
  })

  it('says a turn read to its end was not cut short', () => {
    const narration = narrating([voiced()])
    last().onended!()
    expect(narration.cutShort(1)).toBe(false)
  })

  it.each(['hurry', 'skipAll'] as const)(
    'says a turn whose talking %s ended was cut short',
    (how) => {
      const narration = narrating([voiced(), silent])
      narration[how]()
      expect(narration.stillSpeaking).toBe(false)
      expect(narration.cutShort(1)).toBe(true)
    },
  )

  it('forgets a hurry in the middle once a later voice has finished', () => {
    const narration = narrating([voiced(), voiced()])
    narration.hurry()
    vi.advanceTimersByTime(1000)
    last().onended!()
    expect(narration.cutShort(1)).toBe(false)
  })

  it('says a turn gone on past its last voice by skipTo was cut short', () => {
    const narration = narrating([voiced(), silent])
    narration.skipTo(1)
    expect(narration.cutShort(1)).toBe(true)
  })
})
