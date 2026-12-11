import { onScopeDispose, ref, type Ref } from 'vue'
import { desktopShell } from '@/desktop/shell'

/**
 * Whether Steam's overlay is open over the game. Only the Steam copy of the
 * desktop game hears of it; in a browser, or a copy without Steam, it is never
 * open. Stops listening when the calling scope ends.
 */
export function useSteamOverlay(): Readonly<Ref<boolean>> {
  const open = ref(false)
  const shell = desktopShell()
  if (shell) onScopeDispose(shell.onSteamOverlay((on) => (open.value = on)))
  return open
}
