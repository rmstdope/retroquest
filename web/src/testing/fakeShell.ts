/** A stand-in for the desktop game's shell, put on the window for a test. */
import { vi } from 'vitest'
import type { DesktopShell, DesktopSystem } from '@/desktop/shell'
import { createMemoryStorage } from '@/storage/appStorage'
import { installIdleShell } from './idleShell'

/** The fake shell, and what a test asks of it. Delete `window.desktopShell` afterwards. */
export function fakeShell({
  fullscreen = false,
  system = 'windows' as DesktopSystem,
} = {}) {
  let on = fullscreen
  const heardFullscreen = new Set<(on: boolean) => void>()
  const heardClose = new Set<() => void>()
  const heardOverlay = new Set<(open: boolean) => void>()
  const shell = {
    ...installIdleShell(system),
    isFullscreen: vi.fn(() => on),
    toggleFullscreen: vi.fn(() => {
      on = !on
      heardFullscreen.forEach((heard) => heard(on))
    }),
    onFullscreen: (heard: (on: boolean) => void) => {
      heardFullscreen.add(heard)
      return () => {
        heardFullscreen.delete(heard)
      }
    },
    setAskBeforeClose: vi.fn(),
    onCloseRequest: (heard: () => void) => {
      heardClose.add(heard)
      return () => {
        heardClose.delete(heard)
      }
    },
    quit: vi.fn(),
    openStore: vi.fn(() => Promise.resolve(false)),
    onSteamOverlay: (heard: (open: boolean) => void) => {
      heardOverlay.add(heard)
      return () => {
        heardOverlay.delete(heard)
      }
    },
    saves: createMemoryStorage(),
    demoProgress: createMemoryStorage(),
    keepSetting: vi.fn(),
    note: vi.fn(),
  } satisfies DesktopShell
  window.desktopShell = shell
  return {
    shell,
    /** The player closes the window from outside. */
    close: (): void => heardClose.forEach((heard) => heard()),
    fullscreenHeard: (): number => heardFullscreen.size,
    /** Steam's overlay opens (`true`) or closes over the window. */
    overlay: (open: boolean): void =>
      heardOverlay.forEach((heard) => heard(open)),
    overlayHeard: (): number => heardOverlay.size,
  }
}
