// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appStorage,
  createMemoryStorage,
  setAppStorage,
  type AppStorage,
} from '@/storage/appStorage'
import {
  NAMED_KEY,
  QUICK_KEY,
  QUICK_META_KEY,
  QUICK_STORY_KEY,
  SETTINGS_KEY,
  SLOTS_KEY,
  TUTORIAL_KEY,
} from '@/storage/saveKeys'
import { fakeShell } from '@/testing/fakeShell'
import * as demo from '@/demo'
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

describe("the demo's settings", () => {
  afterEach(() => {
    delete window.desktopShell
    setAppStorage(null)
    vi.restoreAllMocks()
  })

  /** A desktop shell whose demo kept `kept`. */
  function withDemo(kept: Record<string, string>) {
    const { shell } = fakeShell()
    for (const [key, value] of Object.entries(kept))
      shell.demoProgress.setItem(key, value)
    return shell
  }

  it('are taken over the first time the full game opens with none of its own', () => {
    withDemo({ [SETTINGS_KEY]: 'loud', [TUTORIAL_KEY]: 'off' })
    const local = createMemoryStorage()

    installDesktopSaves(local)

    expect(appStorage.getItem(SETTINGS_KEY)).toBe('loud')
    expect(appStorage.getItem(TUTORIAL_KEY)).toBe('off')
  })

  it("leave the full game's own settings alone", () => {
    withDemo({ [SETTINGS_KEY]: 'loud', [TUTORIAL_KEY]: 'off' })
    const local = createMemoryStorage()
    local.setItem(TUTORIAL_KEY, 'on')

    installDesktopSaves(local)

    expect(local.getItem(SETTINGS_KEY)).toBeNull()
    expect(local.getItem(TUTORIAL_KEY)).toBe('on')
  })

  it('are not taken at a later start, whether or not there was a demo', () => {
    const shell = withDemo({})
    const local = createMemoryStorage()
    installDesktopSaves(local)
    shell.demoProgress.setItem(SETTINGS_KEY, 'loud')

    installDesktopSaves(local)

    expect(local.getItem(SETTINGS_KEY)).toBeNull()
  })

  it('are left standard, saying nothing, when they cannot be read', () => {
    const shell = withDemo({})
    shell.demoProgress = {
      ...createMemoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
    }
    const local = createMemoryStorage()

    expect(() => installDesktopSaves(local)).not.toThrow()
    expect(local.getItem(SETTINGS_KEY)).toBeNull()
  })

  it('are copied by the demo, what it has and what it changes', () => {
    vi.spyOn(demo, 'isDemo').mockReturnValue(true)
    const shell = withDemo({})
    const local = createMemoryStorage()
    local.setItem(SETTINGS_KEY, 'before')

    installDesktopSaves(local)
    appStorage.setItem(TUTORIAL_KEY, 'off')
    appStorage.setItem(SLOTS_KEY, 'slots')

    expect(shell.keepSetting.mock.calls).toEqual([
      [SETTINGS_KEY, 'before'],
      [TUTORIAL_KEY, 'off'],
    ])
    expect(local.getItem(TUTORIAL_KEY)).toBe('off')
  })

  it('do not stop the demo when they cannot be read at its start', () => {
    vi.spyOn(demo, 'isDemo').mockReturnValue(true)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    withDemo({})
    const local: AppStorage = {
      ...createMemoryStorage(),
      getItem: () => {
        throw new Error('blocked')
      },
    }

    expect(() => installDesktopSaves(local)).not.toThrow()
  })

  it('stay in the demo when the copy fails', () => {
    vi.spyOn(demo, 'isDemo').mockReturnValue(true)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const shell = withDemo({})
    shell.keepSetting.mockImplementation(() => {
      throw new Error('disk full')
    })
    const local = createMemoryStorage()

    installDesktopSaves(local)
    appStorage.setItem(SETTINGS_KEY, 'loud')

    expect(local.getItem(SETTINGS_KEY)).toBe('loud')
  })
})
