// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref, type Ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { useGameStore, type Turn } from '@/stores/useGameStore'
import { useTutorialSwitchStore } from '@/stores/useTutorialSwitchStore'
import { appStorage } from '@/storage/appStorage'
import { TURNED_OFF_MS, useTutorial, type Tutorial } from './useTutorial'

describe('useTutorial', () => {
  let settled: Ref<boolean>
  let clear: Ref<boolean>
  let questsOpen: Ref<boolean>
  let textPage: Ref<boolean>
  let tutorial: Tutorial
  let turnId = 0

  beforeEach(() => {
    appStorage.removeItem('retroquest_tutorial')
    setActivePinia(createPinia())
    settled = ref(true)
    clear = ref(true)
    questsOpen = ref(false)
    textPage = ref(false)
    effectScope().run(() => {
      tutorial = useTutorial({
        settled: () => settled.value,
        clear: () => clear.value,
        covered: () => false,
        textPage: () => textPage.value,
        questsOpen: () => questsOpen.value,
      })
    })
    useGameStore().roomName = 'The Dream'
  })

  async function play(command: string): Promise<void> {
    useGameStore().turns.push({ id: ++turnId, command } as Turn)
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
})
