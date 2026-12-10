import { onMounted, onUnmounted } from 'vue'

/**
 * Tab and Shift-Tab never move focus in the game: the mouse or touchpad is
 * the way to play, and the keyboard is for shortcuts, arrows in menus and
 * typing. The press is only kept from moving focus, never stopped, so the
 * typing box's own handler still completes a word with it.
 */
export function useNoTabWalk(): void {
  function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab') event.preventDefault()
  }
  onMounted(() => window.addEventListener('keydown', onKeydown, true))
  onUnmounted(() => window.removeEventListener('keydown', onKeydown, true))
}
