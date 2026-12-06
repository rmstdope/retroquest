/**
 * The one rule for whether an element can take keyboard focus now, shared by
 * every component that walks its own list of stops: rendered
 * (`checkVisibility`, where the browser has it), not disabled and not inside a
 * shut part of the screen (`inert`, as a tutorial note shuts it). Shutting
 * another part of the screen changes no walker.
 */

/** Whether `el` can take focus now: rendered, enabled and not inside `[inert]`. */
export function canTakeFocus(el: HTMLElement): boolean {
  return (
    el.checkVisibility?.() !== false &&
    !el.matches(':disabled') &&
    !el.closest('[inert]')
  )
}

/** The elements of `stops` that can take focus now, in their order. */
export function takeFocusStops<T extends HTMLElement>(stops: Iterable<T>): T[] {
  return [...stops].filter(canTakeFocus)
}
