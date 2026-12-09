import { onScopeDispose, ref, type Ref } from 'vue'
import { desktopShell } from '@/desktop/shell'

/**
 * The page in full screen: whether the browser supports it at all (iPhone
 * Safari does not), whether it is on, and a toggle. Follows changes made
 * outside the button too (Esc, the browser's own controls). In the desktop game
 * it is the window's own full screen instead, which the game remembers.
 */
export function useFullscreen(): {
  supported: boolean
  active: Ref<boolean>
  toggle: () => void
} {
  const shell = desktopShell()
  if (shell) {
    const active = ref(shell.isFullscreen())
    onScopeDispose(shell.onFullscreen((on) => (active.value = on)))
    return { supported: true, active, toggle: () => shell.toggleFullscreen() }
  }
  const supported = document.fullscreenEnabled === true
  const active = ref(!!document.fullscreenElement)
  const sync = (): void => {
    active.value = !!document.fullscreenElement
  }
  document.addEventListener('fullscreenchange', sync)
  onScopeDispose(() => document.removeEventListener('fullscreenchange', sync))

  function toggle(): void {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen().catch(() => {})
  }

  return { supported, active, toggle }
}
