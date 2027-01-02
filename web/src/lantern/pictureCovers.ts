/**
 * What lies over a room's picture, and where a ring of actions may stand
 * because of it. Every ring is placed from here, and so its fan and the caption
 * beside it. Knows nothing of Vue or the page.
 */
import { visibleBox, type Box, type Point } from './pressRing'

/** A thing that can come to cover part of the picture. */
export type Cover = 'typingBox' | 'phonePlate' | 'bag'

/**
 * Every element that lies over the picture (`data-lq-obstacle` in its
 * template), by its class: the cover it is, which a ring keeps clear of while
 * it is up, or null for one a ring may lie on. A test fails until a new element
 * over the picture is entered here.
 */
export const OVER_PICTURE: Readonly<Record<string, Cover | null>> = {
  'lq-arrival-card': null,
  'lq-belt-bar': 'bag',
  'lq-belt-caption': null,
  'lq-card': null,
  'lq-cl': null,
  'lq-figure': null,
  'lq-float-menu': null,
  'lq-hand-strip': null,
  'lq-line-name': null,
  'lq-ln': null,
  'lq-more-below': null,
  'lq-narration-hint': null,
  'lq-phone-plate': 'phonePlate',
  'lq-stage-box': 'typingBox',
  'lq-stage-btn': null,
  'lq-stage-plate': null,
  'lq-turn': null,
  'lq-tutorial': null,
}

/** The selector of the covers that are up, '' when none is. */
export function coversUp(up: Readonly<Record<Cover, boolean>>): string {
  return Object.entries(OVER_PICTURE)
    .flatMap(([cls, cover]) => (cover && up[cover] ? [`.${cls}`] : []))
    .join(', ')
}

/** Where a ring is drawn and reckoned, in its layer's and the stage's pixels. */
export interface RingPlacement {
  /** The spot pressed, in the layer's pixels. */
  at: Point
  /** The layer's size. */
  bounds: { w: number; h: number }
  /** The part of the picture that can be seen, in the stage's pixels: the layer the ring is drawn in. */
  layer: Box
}

/**
 * Where a ring pressed at `at` (in the window) is drawn: in the part of the
 * `stage` the `covers` leave, so no button, word or name hides under or lies on
 * them (rq-aqlp, rq-o0fn). A cover cuts the picture's whole width
 * (`visibleBox`), so a low ring stands above the bag even where the bag is
 * short and off to the side.
 */
export function ringPlacement(
  stage: Box,
  at: Point,
  covers: Box[],
): RingPlacement {
  const seen = visibleBox(stage, covers)
  return {
    at: { x: at.x - seen.left, y: at.y - seen.top },
    bounds: { w: seen.width, h: seen.height },
    layer: {
      left: seen.left - stage.left,
      top: seen.top - stage.top,
      width: seen.width,
      height: seen.height,
    },
  }
}
