/** The store autosaves as the player walks, over the real engine. */
import { beforeEach, describe, expect, it } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { Act, Item, Quest, Room, type GameState } from '@/engine'
import { useBridge, type ActClass } from '@/composables/useBridge'
import { AUTOSAVE_SLOT } from '@/lantern/saveKind'
import { createMemoryStorage, setAppStorage } from '@/storage/appStorage'
import { AUTOSAVE_KEY } from '@/storage/saveKeys'
import { useGameStore } from './useGameStore'

const CROWN = 'Crown'

/** Done, and its act with it, when the crown is carried. */
class CrownQuest extends Quest {
  constructor() {
    super({ name: 'Wear the Crown', description: 'Take the crown.' })
  }

  /** Active from the start. */
  override checkTrigger(): boolean {
    return true
  }

  /** Done when the crown is carried. */
  override checkCompletion(gameState: GameState): boolean {
    return gameState.inventory.some((item) => item.name === CROWN)
  }
}

/** Two rooms, the hall and the yard north of it, where the crown lies. */
class WalkAct extends Act {
  constructor(
    name = 'Act 1',
    quest: Quest = new CrownQuest(),
    classes: Record<string, typeof CrownQuest> = { CrownQuest },
  ) {
    super({
      name,
      rooms: {
        Hall: new Room({
          name: 'Hall',
          description: 'A hall.',
          exits: { north: 'Yard' },
        }),
        Yard: new Room({
          name: 'Yard',
          description: 'A yard.',
          exits: { south: 'Hall' },
          items: [
            new Item({
              name: CROWN,
              description: 'A crown.',
              canBeCarried: true,
            }),
          ],
        }),
      },
      quests: [quest],
      classes,
      musicFile: '',
      musicInfo: '',
    })
  }

  /** Complete when the crown is carried. */
  override isCompleted(gameState: GameState): boolean {
    return gameState.inventory.some((item) => item.name === CROWN)
  }
}

/** The quest of the second act (each act registers its own classes). */
class NextCrownQuest extends CrownQuest {}

/** A second act, so the game leads on from the first. */
class NextWalkAct extends WalkAct {
  constructor() {
    super('Act 2', new NextCrownQuest(), { NextCrownQuest })
  }

  /** A one-line intro page. */
  override getActIntro(): string {
    return 'Act 2: Onward'
  }
}

type Store = ReturnType<typeof useGameStore>

async function startedStore(acts: ActClass[] = [WalkAct]): Promise<Store> {
  const store = useGameStore()
  store.setBridge(useBridge(async (): Promise<ActClass[]> => acts))
  await store.initGame()
  store.dismissModal()
  return store
}

describe('useGameStore: the autosave', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setAppStorage(createMemoryStorage())
  })

  it('is not written when a new game opens its first room', async () => {
    const store = await startedStore()
    expect(store.getAutosave()).toBeNull()
    expect(store.autosaved).toBeNull()
  })

  it('is written on each walk into a room, one already visited too', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    expect(store.getAutosave()?.room).toBe('Yard')
    const first = store.autosaved
    expect(first?.ok).toBe(true)

    store.submitCommand('go south')
    expect(store.getAutosave()?.room).toBe('Hall')
    expect(store.autosaved?.id).not.toBe(first?.id)
  })

  it('is written by a walk taken from the map', async () => {
    const store = await startedStore()
    store.travelTo('Yard')
    expect(store.getAutosave()?.room).toBe('Yard')
  })

  it('is not written by a turn that leaves the player in the room', async () => {
    const store = await startedStore()
    store.submitCommand('look')
    store.submitCommand('go east')
    expect(store.getAutosave()).toBeNull()
  })

  it('is not written by a load, and the story it holds is the one walked', async () => {
    const store = await startedStore()
    store.saveGame()
    store.submitCommand('go north')
    const walked = store.autosaved

    store.loadGame()
    expect(store.roomName).toBe('Hall')
    expect(store.autosaved).toStrictEqual(walked)
    expect(store.getAutosave()?.room).toBe('Yard')

    store.loadSave({ slot: AUTOSAVE_SLOT })
    expect(store.roomName).toBe('Yard')
    expect(store.autosaved).toStrictEqual(walked)
    expect(store.turns.some((turn) => turn.command === 'go north')).toBe(true)
  })

  it('loads from the title page', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    store.restartGame()
    store.dismissModal()
    expect(store.getAutosave()?.room).toBe('Yard')

    expect(store.loadFromTitle({ slot: AUTOSAVE_SLOT })).toBe(true)
    expect(store.roomName).toBe('Yard')
    expect(store.notice?.text).toBe('Game loaded')
  })

  it('is written in the first room of the next act, not on the way out of the last', async () => {
    const store = await startedStore([WalkAct, NextWalkAct])
    store.submitCommand('go north')
    store.submitCommand(`take ${CROWN}`)
    expect(store.getAutosave()).toMatchObject({ act: 'Act 1', room: 'Yard' })

    store.continueChapter()
    store.dismissModal()
    expect(store.getAutosave()).toMatchObject({ act: 'Act 2', room: 'Hall' })
  })

  it('says it could not be written, keeps the last one and plays on', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    const kept = createMemoryStorage()
    let full = false
    setAppStorage({
      ...kept,
      setItem: (key: string, value: string): void => {
        if (full && key === AUTOSAVE_KEY) throw new Error('full')
        kept.setItem(key, value)
      },
    })
    store.submitCommand('go south')
    full = true
    store.submitCommand('go north')

    expect(store.autosaved?.ok).toBe(false)
    expect(store.getAutosave()?.room).toBe('Hall')
    expect(store.roomName).toBe('Yard')
    expect(store.turns.at(-1)?.text).not.toContain('[failure]')
    expect(store.acceptInput).toBe(true)
  })
})
