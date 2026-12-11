import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appStorage,
  createMemoryStorage,
  type AppStorage,
} from '@/storage/appStorage'
import {
  NAMED_KEY,
  QUICK_KEY,
  QUICK_META_KEY,
  QUICK_STORY_KEY,
  SLOTS_KEY,
} from '@/storage/saveKeys'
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

  it('moves the quick save whole or not at all, never mixing two', () => {
    const files = createMemoryStorage()
    const local = createMemoryStorage()
    // The cloud's quick save has no story; the old one on this computer has.
    files.setItem(QUICK_KEY, 'cloud data')
    files.setItem(QUICK_META_KEY, 'cloud meta')
    local.setItem(QUICK_KEY, 'old data')
    local.setItem(QUICK_META_KEY, 'old meta')
    local.setItem(QUICK_STORY_KEY, 'old story')

    moveSavesToFiles(files, local)

    expect(files.getItem(QUICK_STORY_KEY)).toBeNull()
    expect(local.getItem(QUICK_STORY_KEY)).toBe('old story')
  })

  it('moves all three parts of a quick save together', () => {
    const files = createMemoryStorage()
    const local = createMemoryStorage()
    local.setItem(QUICK_KEY, 'data')
    local.setItem(QUICK_META_KEY, 'meta')
    local.setItem(QUICK_STORY_KEY, 'story')

    moveSavesToFiles(files, local)

    expect(files.getItem(QUICK_KEY)).toBe('data')
    expect(files.getItem(QUICK_META_KEY)).toBe('meta')
    expect(files.getItem(QUICK_STORY_KEY)).toBe('story')
    expect(local.getItem(QUICK_STORY_KEY)).toBeNull()
  })

  it('takes back a quick save that failed part-way, keeping it to move next time', () => {
    const memory = createMemoryStorage()
    const files: AppStorage = {
      ...memory,
      setItem: (key: string, value: string) => {
        if (key === QUICK_STORY_KEY) throw new Error('disk full')
        memory.setItem(key, value)
      },
    }
    const local = createMemoryStorage()
    local.setItem(QUICK_KEY, 'data')
    local.setItem(QUICK_STORY_KEY, 'story')

    moveSavesToFiles(files, local)

    expect(files.getItem(QUICK_KEY)).toBeNull()
    expect(local.getItem(QUICK_KEY)).toBe('data')
    expect(local.getItem(QUICK_STORY_KEY)).toBe('story')
  })

  it('keeps every moved file when clearing the old copies fails', () => {
    const files = createMemoryStorage()
    const memory = createMemoryStorage()
    const local: AppStorage = {
      ...memory,
      removeItem: (key: string) => {
        if (key === QUICK_STORY_KEY) throw new Error('blocked')
        memory.removeItem(key)
      },
    }
    local.setItem(QUICK_KEY, 'data')
    local.setItem(QUICK_STORY_KEY, 'story')

    moveSavesToFiles(files, local)

    expect(files.getItem(QUICK_KEY)).toBe('data')
    expect(files.getItem(QUICK_STORY_KEY)).toBe('story')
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
