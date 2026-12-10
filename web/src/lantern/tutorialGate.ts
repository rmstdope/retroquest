/**
 * Dims and shuts everything under `root` that a tutorial note does not leave
 * open. It walks the page from `root`: an element matching `open` is left as
 * it is; one matching `read` is dimmed but still takes presses; one with
 * either somewhere inside is walked into; every other one is dimmed and made
 * `inert` (no press, no focus, nothing for a screen reader). The page changing
 * under it is followed, and releasing it undoes only what it did.
 */

/** What stays open under a note, as CSS selectors. */
export interface TutorialGate {
  /** Open: neither dimmed nor shut. */
  open: readonly string[]
  /** Dimmed, but still pressable (reading the story on). */
  read: readonly string[]
}

/** Marks a dimmed element (styled in `lantern.css`). */
export const DIM_ATTRIBUTE = 'data-tutorial-dim'
/** Marks an element this module made `inert`. */
export const SHUT_ATTRIBUTE = 'data-tutorial-inert'

/** Set or clear the dimming and the shutting of one element, writing only what differs. */
function mark(element: Element, dim: boolean, shut: boolean): void {
  if (dim !== element.hasAttribute(DIM_ATTRIBUTE)) {
    if (dim) element.setAttribute(DIM_ATTRIBUTE, '')
    else element.removeAttribute(DIM_ATTRIBUTE)
  }
  if (shut) {
    if (!element.hasAttribute('inert')) {
      element.setAttribute('inert', '')
      element.setAttribute(SHUT_ATTRIBUTE, '')
    }
  } else if (element.hasAttribute(SHUT_ATTRIBUTE)) {
    element.removeAttribute('inert')
    element.removeAttribute(SHUT_ATTRIBUTE)
  }
}

/** Take every mark off what is inside `element`. */
function clearInside(element: Element): void {
  element
    .querySelectorAll(`[${DIM_ATTRIBUTE}], [${SHUT_ATTRIBUTE}]`)
    .forEach((inner) => mark(inner, false, false))
}

/** Take every mark off `element` and what is inside it. */
function clear(element: Element): void {
  mark(element, false, false)
  clearInside(element)
}

/** Walk into the children of `parent`. */
function walk(parent: Element, open: string, read: string): void {
  for (const child of parent.children) {
    if (child.matches(open)) clear(child)
    else if (child.matches(read)) {
      clearInside(child)
      mark(child, true, false)
    } else if (child.querySelector(`${open}, ${read}`)) {
      mark(child, false, false)
      walk(child, open, read)
    } else {
      clearInside(child)
      mark(child, true, true)
    }
  }
}

/** Apply `gate` to what is under `root`, following changes; the returned function releases it. */
export function applyGate(root: Element, gate: TutorialGate): () => void {
  const open = gate.open.join(', ')
  // A selector that matches nothing stands for an empty list.
  const read = gate.read.join(', ') || ':not(*)'
  const apply = (): void => walk(root, open, read)
  apply()
  const observer = new MutationObserver(apply)
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      'class',
      'inert',
      'data-area-press',
      'data-area-mark',
      'data-area-name',
      'data-belt-pic',
    ],
  })
  return () => {
    observer.disconnect()
    clear(root)
  }
}
