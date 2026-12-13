import { appStorage, setAppStorage } from '@/storage/appStorage'
import { roomTrackId } from '@/lantern/musicLists'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import {
  GEM,
  HALL_CHIME,
  HALL_LIT,
  HALL_GEM_TAKEN,
  startedHoldStore as startedStore,
} from '@/testing/holdGame'
import { roomPictureUrl, setPictureProbe } from '@/lantern/roomPicture'
import { useBridge, type ActClass } from '@/composables/useBridge'
import { FadedPhotograph } from '@/act1/items/FadedPhotograph'
import { Act1 } from '@/act1/Act1'
import { Key } from '@/act1/items/Key'
import { Game } from '@/engine'
import { PANEL_GROUPS, useGameStore } from './useGameStore'

describe('useGameStore: panels held while a turn is narrated', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const stored: Record<string, string> = {}
    setAppStorage({
      getItem: (key: string): string | null => stored[key] ?? null,
      setItem: (key: string, value: string): void => {
        stored[key] = value
      },
      removeItem: (key: string): void => {
        delete stored[key]
      },
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('keeps the place and its exits until the place is released', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    const turn = store.turns.at(-1)!
    expect(store.heldTurn).toBe(turn.id)
    expect(store.roomName).toBe('Hall')
    expect(store.exits).toEqual({ north: 'Garden' })
    store.releasePanels(turn.id, ['place'], true)
    expect(store.roomName).toBe('Garden')
    expect(store.exits).toEqual({})
    expect(store.panelFlash.place).toBe(1)
  })

  it('lets commands address the room the player has moved to while the panels still show the last (rq-l4l8)', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    expect(store.roomName).toBe('Hall')
    expect(store.items).toEqual([GEM])
    expect(store.commandPlace.roomName).toBe('Garden')
    expect(store.commandPlace.items).toEqual([])
    expect(store.commandPlace.exits).toEqual({})
    expect(store.completionState('take g').candidates).toEqual([])
    expect(store.tabComplete('take g').candidates).toEqual([])
    // A shorter name of someone in the new room is not an unknown word.
    expect(store.completionState('talk to gardener').sendable).toBe(true)
  })

  it('keeps a turn that stays in its room offering what the panels show', async () => {
    const store = await startedStore()
    store.submitCommand(`take ${GEM}`)
    const turn = store.turns.at(-1)!
    expect(store.heldTurn).toBe(turn.id)
    expect(store.commandPlace.items).toEqual([GEM])
  })

  it('holds the music room for the narrator, but not on a picture stage', async () => {
    const held = await startedStore()
    held.submitCommand('go north')
    expect(held.musicRoomKey).not.toBe('Garden')

    setActivePinia(createPinia())
    const staged = await startedStore()
    staged.setScenePicture(true)
    staged.submitCommand('go north')
    expect(staged.heldTurn).not.toBeNull()
    expect(staged.musicRoomKey).toBe('Garden')
  })

  it('on a picture stage holds the music for a talk that moves Elior, until its scene', async () => {
    const store = useGameStore()
    store.setBridge(useBridge(async (): Promise<ActClass[]> => [Act1]))
    await store.initGame()
    store.dismissModal()
    store.setPanelHold(true)
    store.setScenePicture(true)
    expect(store.musicRoomKey).toBe('TheDream')
    store.submitCommand('talk to voice')
    const turn = store.turns.at(-1)!
    expect(store.musicRoomKey).toBe('TheDream')
    store.releaseMusic(turn.id)
    expect(store.musicRoomKey).toBe('EliorsCottage')
  })

  it("holds the room's sound state with the music, until the place is released", async () => {
    const store = await startedStore()
    expect(store.musicSoundState).toBe('')
    store.submitCommand(`take ${GEM.toLowerCase()}`)
    const turn = store.turns.at(-1)!
    expect(store.musicSoundState).toBe('')
    store.releasePanels(turn.id, ['place'], true)
    expect(store.musicSoundState).toBe(HALL_GEM_TAKEN)
  })

  it("holds a sound trigger the turn fired with the music's room, then publishes it once", async () => {
    const store = await startedStore()
    expect(store.musicSoundFirings).toEqual([])
    store.submitCommand(`take ${GEM.toLowerCase()}`)
    const turn = store.turns.at(-1)!
    expect(store.musicSoundFirings).toEqual([])
    store.releasePanels(turn.id, ['place'], true)
    expect(store.musicSoundFirings).toEqual([
      { roomKey: 'Hall', trigger: HALL_CHIME },
    ])
    const published = store.musicSoundFirings
    store.refreshPanels()
    expect(store.musicSoundFirings).toBe(published)
  })

  it('never publishes the firings of a turn whose hold was dropped', async () => {
    const store = await startedStore()
    store.submitCommand(`take ${GEM.toLowerCase()}`)
    store.restartGame()
    expect(store.musicSoundFirings).toEqual([])
  })

  it('says whether a group of panels is still held for the narrator', async () => {
    const store = await startedStore()
    expect(store.groupHeld('stock')).toBe(false)
    store.submitCommand(`take ${GEM.toLowerCase()}`)
    const turn = store.turns.at(-1)!
    expect(store.groupHeld('stock')).toBe(true)
    store.releasePanels(turn.id, ['stock'], true)
    expect(store.groupHeld('stock')).toBe(false)
  })

  it('on a picture stage does not hold the music for a talk that stays in the room', async () => {
    const store = useGameStore()
    store.setBridge(useBridge(async (): Promise<ActClass[]> => [Act1]))
    await store.initGame()
    store.dismissModal()
    store.setPanelHold(true)
    store.setScenePicture(true)
    store.submitCommand('talk to voice')
    store.submitCommand('talk to grandmother')
    // The second talk stays in the cottage: the music is not held for it.
    expect(store.musicRoomKey).toBe('EliorsCottage')
  })

  it('shows the room a debug script ends in as soon as it ends', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('go north\n')),
    )
    const store = await startedStore()
    await store.runDebugScript('walk')
    expect(store.panelsHeld).toBe(false)
    expect(store.roomName).toBe('Garden')
  })

  it('shows the room a debug script reached when a later line fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('go north\ntake nothing\n')),
    )
    const store = await startedStore()
    await store.runDebugScript('walk')
    expect(store.panelsHeld).toBe(false)
    expect(store.roomName).toBe('Garden')
  })

  it('keeps the bag, its dot, the quest count and its dot until each is released', async () => {
    const store = await startedStore()
    expect(store.activeQuests).toHaveLength(1)
    store.markSeen('quests')
    store.submitCommand(`take ${GEM}`)
    const id = store.turns.at(-1)!.id
    expect(store.rawInventory).toHaveLength(0)
    expect(store.bagHasNew).toBe(false)
    expect(store.activeQuests).toHaveLength(1)
    expect(store.questsHaveNew).toBe(false)
    store.releasePanels(id, ['quests'], true)
    expect(store.activeQuests).toHaveLength(2)
    expect(store.questsHaveNew).toBe(true)
    expect(store.rawInventory).toHaveLength(0)
    store.releasePanels(id, ['stock'], true)
    expect(store.rawInventory).toHaveLength(1)
    expect(store.bagHasNew).toBe(true)
    expect(store.panelsHeld).toBe(true)
    store.releasePanels(id, ['place'], true)
    expect(store.panelsHeld).toBe(false)
    // The room picture's patches are not a panel: they wait without holding a press.
    expect(store.heldTurn).toBe(id)
    store.releasePanels(id, ['picture'], true)
    expect(store.heldTurn).toBe(null)
  })

  it('shows what an Examine tells of a carried thing in the bag at once, while the bag is held (rq-d19b)', async () => {
    const store = useGameStore()
    const bridge = useBridge(async (): Promise<ActClass[]> => [Act1])
    store.setBridge(bridge)
    await store.initGame()
    store.dismissModal()
    store.setPanelHold(true)
    store.setScenePicture(true)
    // A save made before rq-2qkb can carry it with its back still unread.
    bridge.controller.game.state.addItemToInventory(new FadedPhotograph())
    store.submitCommand('look')
    store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
    const photograph = (): string =>
      store.rawInventory.find((entry) => entry.name.includes('photograph'))!
        .description
    expect(photograph()).not.toContain('Seek the truth where the river bends.')
    const entries = store.bagEntries
    store.submitCommand('examine faded photograph')
    const id = store.turns.at(-1)!.id
    // The turn is still told (its quest news is to come): the bag is held.
    expect(store.groupHeld('stock')).toBe(true)
    expect(photograph()).toContain('Seek the truth where the river bends.')
    expect(store.bagEntries).toBe(entries)
    // Already shown, the description does not flash the Bag on release.
    const flashes = store.panelFlash.stock
    store.releasePanels(id, ['stock'], true)
    expect(store.panelFlash.stock).toBe(flashes)
  })

  it('keeps the bag dot back for a gain that will fly until it lands, and never dims an earlier dot (rq-xxd8)', async () => {
    const store = await startedStore()
    store.setDotGate((tab) => tab === 'bag')
    store.submitCommand(`take ${GEM}`)
    const id = store.turns.at(-1)!.id
    store.releasePanels(id, ['stock'], true)
    expect(store.rawInventory).toHaveLength(1)
    expect(store.bagHasNew).toBe(false)
    store.showLandedDots()
    expect(store.bagHasNew).toBe(true)
    // A later gain flying while the dot is lit leaves it lit.
    store.submitCommand('drop gem')
    store.releasePanels(store.turns.at(-1)!.id, ['stock'], true)
    store.submitCommand(`take ${GEM}`)
    store.releasePanels(store.turns.at(-1)!.id, ['stock'], true)
    expect(store.bagHasNew).toBe(true)
  })

  it('lights only the tab that landed (rq-xxd8)', async () => {
    const store = await startedStore()
    store.setDotGate((tab) => tab === 'bag')
    store.submitCommand(`take ${GEM}`)
    store.releasePanels(store.turns.at(-1)!.id, ['stock'], true)
    store.showLandedDots('spells')
    expect(store.bagHasNew).toBe(false)
    store.showLandedDots('bag')
    expect(store.bagHasNew).toBe(true)
  })

  it('lights the dot at once for a gain that will not fly', async () => {
    const store = await startedStore()
    store.setDotGate(() => false)
    store.submitCommand(`take ${GEM}`)
    store.releasePanels(store.turns.at(-1)!.id, ['stock'], true)
    expect(store.bagHasNew).toBe(true)
  })

  it('releases without a flash when asked, and ignores another turn', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    const id = store.turns.at(-1)!.id
    store.releasePanels(id + 1, ['place'], true)
    expect(store.roomName).toBe('Hall')
    store.releasePanels(id, [...PANEL_GROUPS], false)
    expect(store.roomName).toBe('Garden')
    expect(store.panelFlash.place).toBe(0)
  })

  it('flashes only the groups whose values changed (the gem leaves the room, so Here changes)', async () => {
    const store = await startedStore()
    store.submitCommand('look')
    store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], true)
    expect(store.panelFlash).toEqual({
      place: 0,
      quests: 0,
      stock: 0,
      picture: 0,
    })
    store.submitCommand(`take ${GEM}`)
    store.releasePanels(
      store.turns.at(-1)!.id,
      ['place', 'quests', 'stock'],
      true,
    )
    expect(store.panelFlash).toEqual({
      place: 1,
      quests: 1,
      stock: 1,
      picture: 0,
    })
  })

  it('shows a command at once when holding is off', async () => {
    const store = await startedStore()
    store.setPanelHold(false)
    store.submitCommand('go north')
    expect(store.roomName).toBe('Garden')
    expect(store.heldTurn).toBe(null)
  })

  it('applies the older turn when a new one cuts in on it', async () => {
    const store = await startedStore()
    store.submitCommand('go north')
    store.submitCommand('go south')
    expect(store.roomName).toBe('Garden')
    expect(store.heldTurn).toBe(store.turns.at(-1)!.id)
  })

  it('drops the hold on a load', async () => {
    const store = await startedStore()
    store.saveGame()
    store.submitCommand('go north')
    store.loadGame()
    expect(store.heldTurn).toBe(null)
    expect(store.roomName).toBe('Hall')
  })

  describe("a room's other picture", () => {
    const hallPicture = (variant = ''): string =>
      roomPictureUrl('Hold Act', 'Hall', variant)

    afterEach(() => setPictureProbe(null))

    /** A staged store whose picture check says `painted`, with the first turn's flush done. */
    async function stagedStore(
      painted: boolean,
    ): Promise<ReturnType<typeof useGameStore>> {
      setPictureProbe(() => Promise.resolve(painted))
      const store = await startedStore()
      store.setScenePicture(true)
      return store
    }

    it('holds the old picture for a command that changes it, and marks the turn', async () => {
      const store = await stagedStore(true)
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      await Promise.resolve()
      const turn = store.turns.at(-1)!
      expect(turn.pictureChanged).toBe(true)
      expect(store.musicPicture).toBe('')
      expect(store.roomPicture).toBe(hallPicture())
      store.releasePicture(turn.id)
      expect(store.musicPicture).toBe(HALL_LIT)
    })

    it('shows the other picture only once it is known to exist', async () => {
      let answer: (exists: boolean) => void = () => {}
      setPictureProbe(
        () =>
          new Promise<boolean>((resolve) => {
            answer = resolve
          }),
      )
      const store = await startedStore()
      store.setScenePicture(true)
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      store.releasePicture(store.turns.at(-1)!.id)
      expect(store.roomPicture).toBe(hallPicture())
      answer(true)
      await new Promise((resolve) => setTimeout(resolve))
      expect(store.roomPicture).toBe(hallPicture(HALL_LIT))
    })

    it('knows which pictures are painted before the player gets there', async () => {
      const store = await stagedStore(true)
      store.submitCommand('look')
      await new Promise((resolve) => setTimeout(resolve))
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      store.releasePicture(store.turns.at(-1)!.id)
      // The other picture is there the moment the story reaches it, not the room's own first.
      expect(store.roomPicture).toBe(hallPicture(HALL_LIT))
    })

    it("reads the size and the marked spots from the picture that is up, not the room's own", async () => {
      const store = await stagedStore(true)
      const own = roomTrackId('Hold Act', 'Hall')
      store.imageManifest = {
        [own]: { width: 1920, height: 1080 },
        [`${own}-${HALL_LIT}`]: { width: 640, height: 360 },
      }
      expect(store.roomPictureSize).toEqual({ width: 1920, height: 1080 })
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
      await new Promise((resolve) => setTimeout(resolve))
      expect(store.roomPictureSize).toEqual({ width: 640, height: 360 })
    })

    it('is not held when the layout does not hold panels', async () => {
      setPictureProbe(() => Promise.resolve(true))
      const store = await startedStore()
      store.setPanelHold(false)
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      expect(store.turns.at(-1)?.pictureChanged).toBeUndefined()
      expect(store.musicPicture).toBe(HALL_LIT)
    })

    it('keeps the room picture when the other one is not painted', async () => {
      const store = await stagedStore(false)
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      store.releasePicture(store.turns.at(-1)!.id)
      await new Promise((resolve) => setTimeout(resolve))
      expect(store.musicPicture).toBe(HALL_LIT)
      expect(store.roomPicture).toBe(hallPicture())
    })

    it('lets the picture go with the place panels, and music stays put', async () => {
      const store = await stagedStore(true)
      const key = store.musicRoomKey
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      expect(store.musicRoomKey).toBe(key)
      store.releasePanels(store.turns.at(-1)!.id, ['place'], true)
      expect(store.musicPicture).toBe(HALL_LIT)
      expect(store.musicRoomKey).toBe(key)
    })

    it('brings it up when a newer command comes, and ignores another turn', async () => {
      const store = await stagedStore(true)
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      const turn = store.turns.at(-1)!
      store.releasePicture(turn.id + 1)
      expect(store.musicPicture).toBe('')
      store.submitCommand('look')
      expect(store.musicPicture).toBe(HALL_LIT)
      expect(store.turns.at(-1)?.pictureChanged).toBeUndefined()
    })

    it('is dropped by a restart', async () => {
      const store = await stagedStore(true)
      store.submitCommand(`take ${GEM.toLowerCase()}`)
      store.restartGame()
      expect(store.musicPicture).toBe('')
      expect(store.turns.some((turn) => turn.pictureChanged)).toBe(false)
    })
  })

  describe('the patches of the room picture', () => {
    /** Act 1 in the cottage with every patch of the cottage "made", narration holding the panels. */
    async function cottage(): Promise<ReturnType<typeof useGameStore>> {
      const store = useGameStore()
      store.setBridge(useBridge(async (): Promise<ActClass[]> => [Act1]))
      await store.initGame()
      store.dismissModal()
      store.setPanelHold(true)
      store.setScenePicture(true)
      store.submitCommand('talk to voice')
      store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
      return store
    }

    /** Pretend the studio has made these patches of the cottage. */
    function made(store: ReturnType<typeof useGameStore>, ids: string[]): void {
      const patches = Object.fromEntries(ids.map((id) => [id, { file: id }]))
      store.imageManifest = { 'act1-eliors-cottage': { patches } }
    }

    it('lists only the patches that apply and have been made', async () => {
      const store = await cottage()
      made(store, ['bread-taken', 'lantern-lit'])
      expect(store.roomPatchUrls).toEqual([])
      store.submitCommand('take bread')
      store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
      store.releaseGains()
      expect(store.roomPatchUrls).toEqual([
        expect.stringContaining('act1-eliors-cottage.bread-taken.webp'),
      ])
    })

    it('keeps the lit corner under the carried lantern picture, which shows once it is made', async () => {
      const store = await cottage()
      for (const command of ['use lantern', 'take lantern']) {
        store.submitCommand(command)
        store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
        store.releaseGains()
      }
      made(store, ['lantern-lit'])
      expect(store.roomPatchUrls).toEqual([
        expect.stringContaining('act1-eliors-cottage.lantern-lit.webp'),
      ])
      made(store, ['lantern-lit', 'lantern-carried'])
      expect(store.roomPatchUrls).toEqual([
        expect.stringContaining('act1-eliors-cottage.lantern-lit.webp'),
        expect.stringContaining('act1-eliors-cottage.lantern-carried.webp'),
      ])
    })

    it('keeps the old patches until the narration reaches the picture group', async () => {
      const store = await cottage()
      made(store, ['bread-taken'])
      store.submitCommand('take bread')
      const id = store.turns.at(-1)!.id
      expect(store.roomPatchUrls).toEqual([])
      store.releasePanels(id, ['place'], true)
      expect(store.roomPatchUrls).toEqual([])
      store.releasePanels(id, ['picture'], true)
      // The taken thing waits for its name (rq-sm83).
      expect(store.roomPatchUrls).toEqual([])
      store.releaseGains()
      expect(store.roomPatchUrls).toHaveLength(1)
    })

    it('keeps a taken thing painted until its gain is released (rq-sm83)', async () => {
      const store = await cottage()
      made(store, ['bread-taken'])
      store.submitCommand('take bread')
      const turn = store.turns.at(-1)!
      expect(turn.gained[0].areaId).toBe('bread')
      store.releasePanels(turn.id, [...PANEL_GROUPS], true)
      expect(store.heldGains).toEqual(['bread'])
      expect(store.roomPatchUrls).toEqual([])
      expect(store.shownPicture.things.map((t) => t.areaId)).toContain('bread')
      store.releaseGain('bread')
      expect(store.heldGains).toEqual([])
      expect(store.roomPatchUrls).toHaveLength(1)
      expect(store.shownPicture.things.map((t) => t.areaId)).not.toContain(
        'bread',
      )
    })

    it('lets a held gain go when a newer command starts (rq-sm83)', async () => {
      const store = await cottage()
      store.submitCommand('take bread')
      store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
      expect(store.heldGains).toEqual(['bread'])
      store.submitCommand('look')
      expect(store.heldGains).toEqual([])
    })

    it('lists the movement the manifest gives the room, the spots with the shape the navigator drew', async () => {
      const store = await cottage()
      expect(store.roomMotion).toEqual([])
      const points = [
        { x: 0.1, y: 0.4 },
        { x: 0.3, y: 0.4 },
        { x: 0.3, y: 0.7 },
      ]
      store.imageManifest = {
        'act1-eliors-cottage': {
          width: 1920,
          height: 1080,
          effects: [
            { kind: 'dust', settings: { amount: 2 } },
            { kind: 'fire', spot: [points.map((p) => [p.x, p.y])] },
            { kind: 'water' },
          ],
        },
      }
      expect(store.roomMotion).toEqual([
        { kind: 'dust', settings: { amount: 2 } },
        {
          kind: 'fire',
          polygon: points,
          box: { x: 0.1, y: 0.4, width: 0.2, height: 0.3 },
        },
      ])
      expect(store.roomPictureSize).toEqual({ width: 1920, height: 1080 })
    })

    it('lists the things of the room that the studio has placed', async () => {
      const store = await cottage()
      expect(store.roomAreas.things).toEqual([])
      const bread = { x: 0.4, y: 0.5, width: 0.1, height: 0.1 }
      store.imageManifest = {
        'act1-eliors-cottage': {
          width: 1920,
          height: 1080,
          areas: { bread, 'no-such-thing-here': bread },
        },
      }
      expect(store.roomAreas.things.map((t) => t.areaId)).toEqual(['bread'])
      expect(store.roomAreas.boxes.bread).toEqual(bread)
      store.submitCommand('take bread')
      store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
      store.releaseGains()
      expect(store.roomAreas.things).toEqual([])
    })

    it('lists the placed ways out that are closed right now, with the direction to ask for', async () => {
      const store = await cottage()
      const box = { x: 0.4, y: 0.5, width: 0.1, height: 0.1 }
      store.imageManifest = {
        'act1-eliors-cottage': {
          width: 1920,
          height: 1080,
          areas: { 'exit-south': box, bread: box },
        },
      }
      expect(store.roomAreas.things.map((t) => t.areaId)).toEqual(['bread'])
      expect(store.roomAreas.closedWays.map((t) => t.direction)).toEqual([
        'south',
      ])
    })

    it('moves nothing when the manifest cannot be fetched', async () => {
      const store = await cottage()
      vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')))
      await store.loadImageManifest()
      vi.unstubAllGlobals()
      expect(store.imageManifest).toBeNull()
      expect(store.roomMotion).toEqual([])
    })

    it('has no picture size while the manifest does not say', async () => {
      const store = await cottage()
      expect(store.roomPictureSize).toBeUndefined()
      store.imageManifest = { 'act1-eliors-cottage': { width: 'x' } }
      expect(store.roomPictureSize).toBeUndefined()
    })

    it('shows a patch that is not made yet as nothing', async () => {
      const store = await cottage()
      made(store, [])
      store.submitCommand('take bread')
      store.releasePanels(store.turns.at(-1)!.id, [...PANEL_GROUPS], false)
      expect(store.roomPatchUrls).toEqual([])
    })
  })

  describe('Patches carried and handed over (rq-v29l.14)', () => {
    /** Act I in the unlocked shed with Patches hiding, and the shed's other pictures painted. */
    async function shedWithPatches(
      carriedTo?: string,
    ): Promise<ReturnType<typeof useGameStore>> {
      setPictureProbe(() => Promise.resolve(true))
      const game = new Game([new Act1()])
      game.state.currentRoom = game.state.allRooms.AbandonedShed
      game.state.addItemToInventory(new Key())
      game.commandParser.parse('use key with door')
      if (carriedTo) {
        game.commandParser.parse('talk to patches')
        game.state.currentRoom = game.state.allRooms[carriedTo]
      }
      appStorage.setItem('retroquest_save', game.toSaveData())
      const store = useGameStore()
      store.setBridge(useBridge(async (): Promise<ActClass[]> => [Act1]))
      await store.initGame()
      store.dismissModal()
      store.loadGame()
      await new Promise((resolve) => setTimeout(resolve))
      store.setPanelHold(true)
      store.setScenePicture(true)
      return store
    }

    afterEach(() => setPictureProbe(null))

    it('flies her into the bag from the area she hid in', async () => {
      const store = await shedWithPatches()
      const hiding = store.shownPicture.things.find(
        (thing) => thing.name.toLowerCase() === 'patches',
      )
      expect(hiding).toBeDefined()
      store.submitCommand('talk to patches')
      const gained = store.turns.at(-1)!.gained
      expect(gained.map((chip) => chip.name)).toEqual(['Patches'])
      expect(gained[0].areaId).toBe(hiding!.areaId)
    })

    it('does not tell her handover as a lost thing', async () => {
      const store = await shedWithPatches('GeneralStore')
      store.submitCommand('use patches with hemlock')
      const handover = store.turns.at(-1)!
      expect(handover.text).toContain('You found her!')
      expect(handover.lost).toEqual([])
    })
  })

  describe("the patches of a room's other picture", () => {
    /** A saved Act I game with the shed door opened, loaded into the store; the inside is `painted` or not. */
    async function openShedStore(
      painted: boolean,
    ): Promise<ReturnType<typeof useGameStore>> {
      setPictureProbe(() => Promise.resolve(painted))
      const act = new Act1()
      const game = new Game([act])
      game.state.currentRoom = game.state.allRooms.AbandonedShed
      game.state.addItemToInventory(new Key())
      game.commandParser.parse('use key with door')
      game.commandParser.parse('take broken shovel')
      appStorage.setItem('retroquest_save', game.toSaveData())
      const store = useGameStore()
      store.setBridge(useBridge(async (): Promise<ActClass[]> => [Act1]))
      await store.initGame()
      store.dismissModal()
      store.loadGame()
      await new Promise((resolve) => setTimeout(resolve))
      const patches = { 'broken-shovel-taken': { file: 'x' } }
      store.imageManifest = { 'act1-abandoned-shed-inside': { patches } }
      return store
    }

    afterEach(() => setPictureProbe(null))

    it('show over the picture they belong to', async () => {
      const store = await openShedStore(true)
      expect(store.roomPicture).toBe(
        roomPictureUrl('Act1', 'AbandonedShed', 'inside'),
      )
      expect(store.roomPatchUrls).toEqual([
        expect.stringContaining(
          'act1-abandoned-shed-inside.broken-shovel-taken',
        ),
      ])
    })

    it('stay hidden while the inside is not painted and the outside shows', async () => {
      const store = await openShedStore(false)
      expect(store.roomPicture).toBe(roomPictureUrl('Act1', 'AbandonedShed'))
      expect(store.roomPatchUrls).toEqual([])
    })

    it('keep the areas of the room’s own picture while the inside is not painted', async () => {
      const store = await openShedStore(false)
      const box = { x: 0.4, y: 0.5, width: 0.1, height: 0.1 }
      store.imageManifest = {
        'act1-abandoned-shed': {
          width: 1920,
          height: 1080,
          areas: { 'mysterious-box': box },
        },
      }
      expect(store.roomAreas.things.map((t) => t.areaId)).toEqual([
        'mysterious-box',
      ])
    })
  })
})
