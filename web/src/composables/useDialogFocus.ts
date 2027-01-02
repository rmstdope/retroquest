import type { Ref } from 'vue'
import { canTakeFocus } from './canTakeFocus'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]'

/**
 * Where a dialog's focus starts when it opens: call `focusFirst`. An element
 * marked `data-autofocus` wins over the first focusable one (rendered, not
 * disabled, without a negative tabindex) and is scrolled into view; with
 * neither, the container gets focus, so give it `tabindex="-1"`. Tab walks
 * nowhere (`useNoTabWalk`), so nothing keeps focus inside: the arrows and Enter
 * of each dialog do the rest.
 */
export function useDialogFocus(root: Ref<HTMLElement | null>): {
  focusFirst: () => void
} {
  function focusFirst(): void {
    if (!root.value) return
    const marked = root.value.querySelector<HTMLElement>('[data-autofocus]')
    const first = [...root.value.querySelectorAll<HTMLElement>(FOCUSABLE)].find(
      (el) => el.tabIndex >= 0 && canTakeFocus(el),
    )
    const start = marked && canTakeFocus(marked) ? marked : null
    const target = start ?? first ?? root.value
    target.focus({ preventScroll: true })
    // A marked start may lie below a scrolling body's edge (jsdom cannot scroll).
    start?.scrollIntoView?.({ block: 'nearest' })
  }

  return { focusFirst }
}
