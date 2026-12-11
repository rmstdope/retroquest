import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appStorage,
  createMemoryStorage,
  type AppStorage,
} from '@/storage/appStorage'
import { NAMED_KEY, QUICK_KEY, SLOTS_KEY } from '@/storage/saveKeys'
import {
  desktopStorage,
  installDesktopSaves,
  moveSavesToFiles,
} from './desktopStorage'

describe('desktopStorage', () => {
  it('keeps saves in the files and everything else on the device', () => {
    const files = createMemoryStorage()
    const local = createMemoryStorage()
    const storage = desktopStorage(files, local)

    storage.setItem(SLOTS_KEY, 'slots')
    storage.setItem('retroquest_settings', 'settings')

    expect(files.getItem(SLOTS_KEY)).toBe('slots')
    expect(local.getItem(SLOTS_KEY)).toBeNull()
    expect(local.getItem('retroquest_settings')).toBe('settings')
    expect(files.getItem('retroquest_settings')).toBeNull()
    expect(storage.getItem(SLOTS_KEY)).toBe('slots')
    expect(storage.getItem('retroquest_settings')).toBe('settings')

    storage.removeItem(SLOTS_KEY)
    expect(files.getItem(SLOTS_KEY)).toBeNull()
  })

  it('passes a failed save on as a throw, as the browser does', () => {
    const files: AppStorage = {
      ...createMemoryStorage(),
      setItem: () => {
        throw new Error('disk full')
      },
    }
    const storage = desktopStorage(files, createMemoryStorage())
    expect(() => storage.setItem(QUICK_KEY, 'data')).toThrow('disk full')
  })
})

describe('moveSavesToFiles', () => {
  it("moves the saves kept before into files, and out of the browser's storage", () => {
    const files = createMemoryStorage()
    const local = createMemoryStorage()
    local.setItem(NAMED_KEY, 'named')
    local.setItem('retroquest_settings', 'settings')

    moveSavesToFiles(files, local)

    expect(files.getItem(NAMED_KEY)).toBe('named')
    expect(local.getItem(NAMED_KEY)).toBeNull()
    expect(local.getItem('retroquest_settings')).toBe('settings')
    expect(files.getItem('retroquest_settings')).toBeNull()
  })

  it('leaves both alone when a file is already there', () => {
    const files = createMemoryStorage()
    const local = createMemoryStorage()
    files.setItem(QUICK_KEY, 'from the cloud')
    local.setItem(QUICK_KEY, 'from before')

    moveSavesToFiles(files, local)

    expect(files.getItem(QUICK_KEY)).toBe('from the cloud')
    expect(local.getItem(QUICK_KEY)).toBe('from before')
  })

  it('keeps a save it could not move, to try again at the next start', () => {
    const files: AppStorage = {
      ...createMemoryStorage(),
      setItem: () => {
        throw new Error('disk full')
      },
    }
    const local = createMemoryStorage()
    local.setItem(SLOTS_KEY, 'slots')

    moveSavesToFiles(files, local)

    expect(local.getItem(SLOTS_KEY)).toBe('slots')
  })
})

describe('installDesktopSaves', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('changes nothing in a browser', () => {
    const local = createMemoryStorage()
    installDesktopSaves(local)
    appStorage.setItem(QUICK_KEY, 'data')
    expect(local.getItem(QUICK_KEY)).toBeNull()
  })

  it("moves the saves and sends them to the desktop game's files", () => {
    const files = createMemoryStorage()
    const local = createMemoryStorage()
    local.setItem(NAMED_KEY, 'named')
    vi.stubGlobal('window', { desktopShell: { saves: files } })

    installDesktopSaves(local)
    appStorage.setItem(QUICK_KEY, 'data')
    appStorage.setItem('retroquest_belt', 'belt')

    expect(files.getItem(NAMED_KEY)).toBe('named')
    expect(files.getItem(QUICK_KEY)).toBe('data')
    expect(local.getItem('retroquest_belt')).toBe('belt')
  })
})
