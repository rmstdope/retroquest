/**
 * The demo's end in the store: Act I is played to its end on the real engine,
 * the finished game is saved by itself, and Continue leads to the last page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { Act1 } from '@/act1/Act1'
import { ACT1_COMPLETING_COMMANDS } from '@/act1/Act1GoldenPath'
import { useBridge, type ActClass } from '@/composables/useBridge'
import { AUTOSAVE_SLOT } from '@/lantern/saveKind'
import { createMemoryStorage, setAppStorage } from '@/storage/appStorage'
import { AUTOSAVE_KEY } from '@/storage/saveKeys'
import { useGameStore } from './useGameStore'

vi.mock('@/demo', () => ({ isDemo: (): boolean => true }))

/** A storage that takes no autosave while `full` says so. */
function testStorage(full: () => boolean) {
  const memory = createMemoryStorage()
  return {
    ...memory,
    setItem: (key: string, value: string): void => {
      if (full() && key === AUTOSAVE_KEY) throw new Error('full')
      memory.setItem(key, value)
    },
  }
}

/** A started demo in its first room. */
async function startedDemo() {
  const store = useGameStore()
  const bridge = useBridge(async (): Promise<ActClass[]> => [Act1])
  store.setBridge(bridge)
  await store.initGame()
  store.startFromTitle(() => {})
  store.dismissModal()
  return { store, bridge }
}

/** Every command that plays Act I from its start to its end. */
function wholeAct(bridge: ReturnType<typeof useBridge>): string[] {
  return [...bridge.controller.goldenPath(1), ...ACT1_COMPLETING_COMMANDS]
}

/** Play Act I to its end, as typed. */
async function finishedDemo() {
  const demo = await startedDemo()
  for (const command of wholeAct(demo.bridge)) demo.store.submitCommand(command)
  return demo
}

describe('the demo', () => {
  let full = false

  beforeEach(() => {
    setActivePinia(createPinia())
    full = false
    setAppStorage(testStorage(() => full))
  })

  afterEach(() => setAppStorage(null))

  it('ends Act I on its complete page, whose button only goes on', async () => {
    const { store } = await finishedDemo()

    expect(store.modalChapter).toMatchObject({ kind: 'complete', act: 'Act I' })
    expect(store.modalChapter?.nextAct).toBeUndefined()
    expect(store.modalChapter?.final).toBeUndefined()
    expect(store.modalChapter?.body).toContain('into Act II.')
    expect(store.demoEnd).toBeNull()
  })

  it('saves the finished game by itself, with no word about it', async () => {
    const { store, bridge } = await startedDemo()
    const path = wholeAct(bridge)
    for (const command of path.slice(0, -1)) store.submitCommand(command)
    const marked = store.autosaved?.id

    store.submitCommand(path.at(-1)!)

    expect(store.autosaved?.id).toBe(marked)
    expect(bridge.getAutosave()).toMatchObject({
      slot: AUTOSAVE_SLOT,
      room: 'Act I complete',
      finished: true,
    })
  })

  it('goes on to the last page, and Act II never starts', async () => {
    const { store } = await finishedDemo()

    store.continueChapter()

    expect(store.demoEnd).toEqual({ saved: true })
    expect(store.showModal).toBe(false)
    expect(store.acceptInput).toBe(false)
    expect(store.actLabel).toBe('Act I')
  })

  it('says on the last page that the finished game was not saved', async () => {
    const { store, bridge } = await startedDemo()
    const path = wholeAct(bridge)
    for (const command of path.slice(0, -1)) store.submitCommand(command)
    full = true

    store.submitCommand(path.at(-1)!)
    store.continueChapter()

    expect(store.demoEnd).toEqual({ saved: false })
    expect(bridge.getAutosave()?.finished).toBeUndefined()
  })

  it('goes back to the title from the last page, and Continue shows it again', async () => {
    const { store } = await finishedDemo()
    store.continueChapter()

    store.restartGame()
    expect(store.demoEnd).toBeNull()
    expect(store.showTitle).toBe(true)

    expect(store.loadFromTitle({ slot: AUTOSAVE_SLOT })).toBe(true)
    expect(store.demoEnd).toEqual({ saved: true })
    expect(store.showTitle).toBe(false)
    expect(store.showModal).toBe(false)
    expect(store.acceptInput).toBe(false)
    expect(store.turns).toEqual([])
    expect(store.notice).toBeNull()
  })

  it('loads an unfinished game as usual', async () => {
    const { store } = await startedDemo()
    store.submitCommand('save')
    store.restartGame()

    store.loadFromTitle({ slot: 0 })

    expect(store.demoEnd).toBeNull()
    expect(store.acceptInput).toBe(true)
  })
})
