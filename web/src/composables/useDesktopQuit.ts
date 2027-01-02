import { computed, onScopeDispose, watch } from 'vue'
import { desktopShell } from '@/desktop/shell'
import { useGameStore } from '@/stores/useGameStore'

/**
 * Closing the desktop game from outside (the window's button, ⌘Q, Alt+F4): in
 * the middle of a game it asks first, on the title page, the end screen and the
 * demo's last page it closes at once. Does nothing in a browser.
 */
export function useDesktopQuit(): void {
  const shell = desktopShell()
  if (!shell) return
  const game = useGameStore()
  const inPlay = computed(() => !game.showTitle && !game.over)
  watch(inPlay, (now) => shell.setAskBeforeClose(now), { immediate: true })
  const stop = shell.onCloseRequest(() => {
    if (inPlay.value) game.askQuit('game')
    else shell.quit()
  })
  onScopeDispose(() => {
    stop()
    shell.setAskBeforeClose(false)
  })
}
