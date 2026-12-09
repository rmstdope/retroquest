// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref, type Ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useGameStore, type Turn } from '@/stores/useGameStore'
import { useTutorialSwitchStore } from '@/stores/useTutorialSwitchStore'
import { appStorage } from '@/storage/appStorage'
import { COTTAGE_ROOM } from '@/lantern/tutorial'
import { TURNED_OFF_MS, useTutorial, type Tutorial } from './useTutorial'

describe('useTutorial', () => {
  let settled: Ref<boolean>
  let clear: Ref<boolean>
  let questsOpen: Ref<boolean>
  let dialogOpen: Ref<boolean>
  let textPage: Ref<boolean>
  let ready: Ref<boolean>
  let appeared: string[]
  let tutorial: Tutorial
  let turnId = 0

  beforeEach(() => {
    appStorage.removeItem('retroquest_tutorial')
    setActivePinia(createPinia())
    settled = ref(true)
    clear = ref(true)
    questsOpen = ref(false)
    dialogOpen = ref(false)
    textPage = ref(false)
    ready = ref(true)
    appeared = []
    effectScope().run(() => {
      tutorial = useTutorial({
        settled: () => settled.value,
        clear: () => clear.value,
        covered: () => false,
        textPage: () => textPage.value,
        questsOpen: () => questsOpen.value,
        dialogOpen: () => dialogOpen.value,
        ready: () => ready.value,
        appearing: (lesson) => appeared.push(lesson),
      })
    })
    useGameStore().roomName = 'The Dream'
  })

  async function play(
    command: string,
    gained: Turn['gained'] = [],
  ): Promise<void> {
    useGameStore().turns.push({ id: ++turnId, command, gained } as Turn)
    await nextTick()
  }

  async function enter(room: string): Promise<void> {
    useGameStore().roomName = room
    await nextTick()
  }

  async function begin(): Promise<void> {
    tutorial.begin()
    await nextTick()
  }

  it('shows no picture note over an open menu, and brings it back when the menu closes', async () => {
    await begin()
    expect(tutorial.note.value).toBe('look')
    dialogOpen.value = true
    await nextTick()
    expect(tutorial.note.value).toBeNull()
    dialogOpen.value = false
    await nextTick()
    expect(tutorial.note.value).toBe('look')
  })

  it('keeps the quests note over the menu it asks the player to open', async () => {
    await begin()
    await play('examine man')
    await play('hint')
    await play('talk to voice')
    await enter(COTTAGE_ROOM)
    expect(tutorial.note.value).toBe('quests')
    dialogOpen.value = true
    await nextTick()
    expect(tutorial.note.value).toBe('quests')
  })

  it('gives the notes in order, each ended by what it asks for', async () => {
    await begin()
    expect(tutorial.note.value).toBe('look')
    await play('look')
    expect(tutorial.note.value).toBe('look')
    await play('examine man')
    expect(tutorial.note.value).toBe('place')
    await play('hint')
    expect(tutorial.note.value).toBe('talk')
    await play('talk to voice')
    await enter("Elior's Cottage")
    expect(tutorial.note.value).toBe('quests')
    questsOpen.value = true
    clear.value = false
    await nextTick()
    // The taking note waits until what is open is closed.
    expect(tutorial.note.value).toBeNull()
    questsOpen.value = false
    clear.value = true
    await nextTick()
    expect(tutorial.note.value).toBe('take')
    await play('take bread')
    // No note until the ways out open.
    expect(tutorial.note.value).toBeNull()
    useGameStore().exits = { south: 'Vegetable Field' }
    await nextTick()
    expect(tutorial.note.value).toBe('move')
    dialogOpen.value = true
    await nextTick()
    expect(tutorial.note.value).toBe('move')
    dialogOpen.value = false
    await enter('Vegetable Field')
    expect(tutorial.note.value).toBe('save')
    tutorial.gotIt()
    expect(tutorial.note.value).toBeNull()
    expect(tutorial.active.value).toBe(false)
  })

  it('waits for the telling to end, and keeps the note once it is up', async () => {
    settled.value = false
    await begin()
    expect(tutorial.note.value).toBeNull()
    settled.value = true
    await nextTick()
    expect(tutorial.note.value).toBe('look')
    clear.value = false
    await nextTick()
    expect(tutorial.note.value).toBe('look')
  })

  it('shows no picture note on a page with no picture, and is not stuck there', async () => {
    textPage.value = true
    await begin()
    expect(tutorial.note.value).toBeNull()
    await play('examine man')
    expect(tutorial.note.value).toBe('place')
  })

  it('shows no moving note on a page with no picture', async () => {
    textPage.value = true
    await begin()
    await enter("Elior's Cottage")
    questsOpen.value = true
    await nextTick()
    useGameStore().exits = { south: 'Vegetable Field' }
    await play('take bread')
    expect(tutorial.note.value).toBeNull()
    await enter('Vegetable Field')
    expect(tutorial.note.value).toBe('save')
    dialogOpen.value = true
    await nextTick()
    expect(tutorial.note.value).toBe('save')
  })

  it('does not start when it is switched off', async () => {
    useTutorialSwitchStore().on = false
    await begin()
    expect(tutorial.active.value).toBe(false)
    expect(tutorial.note.value).toBeNull()
  })

  it('turns off from a note: switches the setting off and says so', async () => {
    await begin()
    tutorial.turnOff()
    expect(tutorial.note.value).toBeNull()
    expect(tutorial.active.value).toBe(false)
    expect(useTutorialSwitchStore().on).toBe(false)
    expect(tutorial.waiting.value).toBe(true)
    expect(useGameStore().notice).toMatchObject({
      text: 'Tutorial turned off. You can turn it back on in Settings.',
      ms: TURNED_OFF_MS,
    })
  })

  it('ends at once, silently, when switched off, and stays ended when switched on', async () => {
    await begin()
    expect(tutorial.waiting.value).toBe(false)
    useTutorialSwitchStore().on = false
    expect(tutorial.active.value).toBe(false)
    expect(useGameStore().notice).toBeNull()
    useTutorialSwitchStore().on = true
    await nextTick()
    expect(tutorial.active.value).toBe(false)
    expect(tutorial.note.value).toBeNull()
    expect(tutorial.waiting.value).toBe(true)
    await begin()
    expect(tutorial.waiting.value).toBe(false)
    expect(tutorial.note.value).toBe('look')
  })

  it('does not wait for a new game once the tutorial has run to its end', async () => {
    await begin()
    tutorial.gotIt()
    expect(tutorial.waiting.value).toBe(false)
    expect(useTutorialSwitchStore().on).toBe(true)
  })

  it('has its lessons again in a loaded save, as far as the switch is on', async () => {
    await begin()
    useTutorialSwitchStore().on = false
    useTutorialSwitchStore().on = true
    useGameStore().loadNumber++
    expect(tutorial.waiting.value).toBe(false)
    useTutorialSwitchStore().on = false
    useGameStore().loadNumber++
    expect(tutorial.waiting.value).toBe(true)
    expect(tutorial.note.value).toBeNull()
  })

  it('ends when a saved game is loaded', async () => {
    await begin()
    useGameStore().loadNumber++
    expect(tutorial.active.value).toBe(false)
    expect(tutorial.note.value).toBeNull()
  })

  const bread = { kind: 'item' as const, name: 'bread', count: 1 }
  const revive = { kind: 'spell' as const, name: 'revive', count: 1 }

  /** A new game brought to the taking note. */
  async function toTaking(): Promise<void> {
    await begin()
    await play('examine man')
    await play('hint')
    await enter("Elior's Cottage")
    questsOpen.value = true
    await nextTick()
    questsOpen.value = false
    await nextTick()
  }

  it('explains items once, when the first is gained and on the strap', async () => {
    await toTaking()
    ready.value = false
    await play('take bread', [bread])
    expect(tutorial.note.value).toBeNull()
    expect(tutorial.holdsStrap('item')).toBe(true)
    ready.value = true
    await nextTick()
    expect(tutorial.note.value).toBe('items')
    expect(tutorial.subject.value).toBe('item:bread')
    expect(tutorial.holdsStrap('item')).toBe(false)
    await play('use bread')
    expect(tutorial.note.value).toBe('items')
    tutorial.gotIt()
    await nextTick()
    expect(tutorial.note.value).toBeNull()
    expect(tutorial.active.value).toBe(true)
    await play('take lantern', [{ ...bread, name: 'lantern' }])
    expect(tutorial.note.value).toBeNull()
    expect(appeared).toEqual(['items'])
  })

  it('explains spells before the moving note, one note at a time', async () => {
    await toTaking()
    await play('take bread', [bread])
    tutorial.gotIt()
    useGameStore().exits = { south: 'Vegetable Field' }
    await play('talk to grandmother', [revive])
    for (const lesson of ['cast', 'switch', 'fold']) {
      expect(tutorial.note.value).toBe(lesson)
      expect(tutorial.subject.value).toBe('spell:revive')
      expect(tutorial.holdsStrap('spell')).toBe(false)
      tutorial.gotIt()
      await nextTick()
    }
    expect(tutorial.note.value).toBe('move')
    expect(appeared).toEqual(['items', 'cast', 'switch', 'fold'])
  })

  it('keeps a note already up until it has gone', async () => {
    await begin()
    await play('look', [bread])
    expect(tutorial.note.value).toBe('look')
    await play('examine man')
    expect(tutorial.note.value).toBe('items')
  })

  it('gives no lesson when off, turned off or loaded', async () => {
    await begin()
    tutorial.turnOff()
    await play('take bread', [bread])
    expect(tutorial.note.value).toBeNull()
    await begin()
    useGameStore().loadNumber++
    await play('take bread', [bread])
    expect(tutorial.note.value).toBeNull()
  })

  it('drops a lesson on a page with no strap to point at', async () => {
    textPage.value = true
    await begin()
    await play('take bread', [bread])
    textPage.value = false
    await nextTick()
    expect(tutorial.note.value).toBe('look')
  })
})
