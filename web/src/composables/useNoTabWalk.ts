import { onMounted, onUnmounted } from 'vue'

/**
 * Tab and Shift-Tab do nothing in the game: the mouse or touchpad is the way to
 * play, and the keyboard is for shortcuts, arrows in menus and typing. Only a
 * part marked `data-keeps-tab` (the command box, where Tab completes a word)
 * has Tab. The press is only kept from moving focus, never stopped, so the
 * part's own handler still sees it.
 */
export function useNoTabWalk(): void {
  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('[data-keeps-tab]')) return
    event.preventDefault()
  }
  onMounted(() => window.addEventListener('keydown', onKeydown, true))
  onUnmounted(() => window.removeEventListener('keydown', onKeydown, true))
}
