// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTutorialSwitchStore } from './useTutorialSwitchStore'
import { appStorage } from '@/storage/appStorage'

describe('useTutorialSwitchStore', () => {
  beforeEach(() => {
    appStorage.removeItem('retroquest_tutorial')
    setActivePinia(createPinia())
  })

  it('starts on, and is remembered on the device', () => {
    const tutorial = useTutorialSwitchStore()
    expect(tutorial.on).toBe(true)
    tutorial.on = false
    expect(appStorage.getItem('retroquest_tutorial')).toBe('off')
    setActivePinia(createPinia())
    expect(useTutorialSwitchStore().on).toBe(false)
  })

  it('is remembered when switched on again', () => {
    appStorage.setItem('retroquest_tutorial', 'off')
    useTutorialSwitchStore().on = true
    setActivePinia(createPinia())
    expect(useTutorialSwitchStore().on).toBe(true)
  })
})
