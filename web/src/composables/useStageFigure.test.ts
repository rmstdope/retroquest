// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
