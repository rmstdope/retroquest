/**
 * A desktop shell that does nothing: the one stand-in that the unit fake and
 * the e2e specs start from, held to `DesktopShell` by the type check.
 */
import type { DesktopShell, DesktopSystem } from '../desktop/shell'

/**
 * Put a do-nothing shell on the window and return it. The e2e specs give this
 * function to `page.addInitScript`, which sends only its source to the page,
 * so it must use nothing from outside its own body. Its saves are the page's
 * own storage.
 */
export function installIdleShell(system: DesktopSystem): DesktopShell {
  const shell: DesktopShell = {
    system,
    isFullscreen: () => false,
    toggleFullscreen: () => undefined,
    onFullscreen: () => () => undefined,
    setAskBeforeClose: () => undefined,
    onCloseRequest: () => () => undefined,
    quit: () => undefined,
    openStore: () => Promise.resolve(false),
    onSteamOverlay: () => () => undefined,
    saves: localStorage,
    // No demo, unless a spec put one in the page's storage under `demo:`.
    demoProgress: { getItem: (key) => localStorage.getItem(`demo:${key}`) },
    keepSetting: () => undefined,
    note: () => undefined,
  }
  window.desktopShell = shell
  return shell
}
