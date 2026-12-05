import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { TUTORIAL_OFF, TUTORIAL_STORAGE_KEY } from '@/lantern/tutorial'
import { appStorage } from '@/storage/appStorage'

/** The stored choice; unreadable storage means on. */
function storedOn(): boolean {
  try {
    return appStorage.getItem(TUTORIAL_STORAGE_KEY) !== TUTORIAL_OFF
  } catch {
    return true
  }
}

/**
 * The Tutorial switch: whether a new game gets the newcomer's tutorial. On
 * unless stored off, and kept on the device under its own key.
 */
export const useTutorialSwitchStore = defineStore('tutorialSwitch', () => {
  const on = ref(storedOn())
  watch(
    on,
    (value) => {
      try {
        appStorage.setItem(TUTORIAL_STORAGE_KEY, value ? 'on' : TUTORIAL_OFF)
      } catch {
        // Storage unavailable: the choice still holds for this visit.
      }
    },
    // At once: a page closed right after the press keeps the choice.
    { flush: 'sync' },
  )
  return { on }
})
