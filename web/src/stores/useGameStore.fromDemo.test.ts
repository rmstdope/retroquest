// @vitest-environment jsdom
/**
 * The full game going on from the demo's saves, on the real engine: a demo is
 * played on a bridge of its own, and what it saved is handed to the full game
 * as the desktop shell's `demoProgress`.
 */
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { Act1 } from '@/act1/Act1'
import { ACT1_COMPLETING_COMMANDS } from '@/act1/Act1GoldenPath'
import { Act2 } from '@/act2/Act2'
import { useBridge, type ActClass } from '@/composables/useBridge'
import * as demo from '@/demo'
import { AUTOSAVE_SLOT } from '@/lantern/saveKind'
import {
  createMemoryStorage,
  setAppStorage,
  type AppStorage,
} from '@/storage/appStorage'
import { AUTOSAVE_KEY, SLOTS_KEY } from '@/storage/saveKeys'
import { fakeShell } from '@/testing/fakeShell'
import { useGameStore } from './useGameStore'

/** A started game in its first room, on a bridge playing `acts`. */
async function started(acts: ActClass[]) {
  setActivePinia(createPinia())
  const store = useGameStore()
  const bridge = useBridge(async () => acts)
  store.setBridge(bridge)
  await store.initGame()
  return { store, bridge }
}

/** Copy every save in `from` to `to`. */
function copySaves(from: AppStorage, to: AppStorage): void {
  for (const key of [AUTOSAVE_KEY, SLOTS_KEY]) {
    const value = from.getItem(key)
    if (value !== null) to.setItem(key, value)
  }
}

/** Play a demo, finishing Act I when `finish`, and keep its saves in `kept`. */
async function playDemo(kept: AppStorage, finish: boolean): Promise<void> {
  const spy = vi.spyOn(demo, 'isDemo').mockReturnValue(true)
  const storage = createMemoryStorage()
  setAppStorage(storage)
  const { store, bridge } = await started([Act1])
  store.startFromTitle(() => {})
  store.dismissModal()
  if (finish) {
    for (const command of [
      ...bridge.controller.goldenPath(1),
      ...ACT1_COMPLETING_COMMANDS,
    ])
      store.submitCommand(command)
  } else {
    store.saveToSlot(1)
  }
  copySaves(storage, kept)
  spy.mockRestore()
}

describe('the full game after the demo', () => {
  /** What a part-played and a finished demo saved; each is played once. */
  const partPlayed = createMemoryStorage()
  const finished = createMemoryStorage()
  let shell: ReturnType<typeof fakeShell>['shell']
  let own: AppStorage

  // A whole act is played here: more than a test's time on a busy machine.
  beforeAll(async () => {
    await playDemo(partPlayed, false)
    await playDemo(finished, true)
    setAppStorage(null)
  }, 60_000)

  beforeEach(() => {
    shell = fakeShell().shell
    own = createMemoryStorage()
  })

  afterEach(() => {
    delete window.desktopShell
    setAppStorage(null)
    vi.restoreAllMocks()
  })

  /** The full game on its title page, after a demo. */
  async function afterDemo(finish: boolean) {
    copySaves(finish ? finished : partPlayed, shell.demoProgress)
    setAppStorage(own)
    shell.note.mockClear()
    return started([Act1, Act2])
  }

  it("offers the demo's saves, leaving its own slots empty", async () => {
    const { store } = await afterDemo(false)

    expect(store.getDemoSaves().cards).toMatchObject([
      { slot: 1, act: 'Act 1', demo: true },
    ])
    expect(store.getSaveSlots().every((card) => card.room === null)).toBe(true)
    expect(store.getQuickSave()).toBeNull()
  })

  it('goes on from a part-played demo where it was saved', async () => {
    const { store } = await afterDemo(false)
    const [card] = store.getDemoSaves().cards

    expect(store.loadFromTitle(card)).toBe(true)

    expect(store.showTitle).toBe(false)
    expect(store.showModal).toBe(false)
    expect(store.acceptInput).toBe(true)
    expect(store.roomName).toBe(card.room)
  })

  it("goes on from a finished demo to Act II's opening page", async () => {
    const { store } = await afterDemo(true)
    const [card] = store.getDemoSaves().cards

    expect(store.loadFromTitle(card)).toBe(true)

    expect(store.modalChapter).toMatchObject({ kind: 'intro', act: 'Act II' })
    expect(store.showModal).toBe(true)
    expect(store.demoEnd).toBeNull()
    expect(store.acceptInput).toBe(false)
    expect(store.actLabel).toBe('Act II')
    expect(store.notice).toBeNull()
    expect(shell.note).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'saveLoaded', finishedActs: 1 }),
    )
  })

  it("saves its own Act II from there, and never touches the demo's", async () => {
    const { store } = await afterDemo(true)
    const kept = shell.demoProgress.getItem(AUTOSAVE_KEY)
    store.loadFromTitle(store.getDemoSaves().cards[0])

    store.dismissModal()

    expect(store.acceptInput).toBe(true)
    expect(store.getAutosave()).toMatchObject({
      slot: AUTOSAVE_SLOT,
      act: 'Act 2',
    })
    expect(shell.demoProgress.getItem(AUTOSAVE_KEY)).toBe(kept)
  })

  it('goes on to Act II when the finished demo is loaded during play', async () => {
    const { store } = await afterDemo(true)
    store.startFromTitle(() => {})
    store.dismissModal()

    store.loadSave(store.getDemoSaves().cards[0])

    expect(store.modalChapter).toMatchObject({ kind: 'intro', act: 'Act II' })
    expect(store.acceptInput).toBe(false)
  })

  it('never looks for a demo in the demo itself', async () => {
    copySaves(partPlayed, shell.demoProgress)
    setAppStorage(own)
    vi.spyOn(demo, 'isDemo').mockReturnValue(true)
    const { store } = await started([Act1])

    expect(store.getDemoSaves()).toEqual({ cards: [], unreadable: false })
  })

  it('finds nothing of a demo in a browser', async () => {
    copySaves(partPlayed, shell.demoProgress)
    setAppStorage(own)
    delete window.desktopShell
    const { store } = await started([Act1, Act2])

    expect(store.getDemoSaves()).toEqual({ cards: [], unreadable: false })
  })
})
