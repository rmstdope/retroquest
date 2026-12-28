/** The clear space kept round a bag thing's caption (px). */
export const CAPTION_GAP = 6

/** What a caption over an open bag ring has to fit between, across in one set of pixels and `ringTop` from the window's top. */
export interface CaptionSpace {
  /** How tall the caption is where it lies above the ring. */
  height: number
  ringTop: number
  ringLeft: number
  ringRight: number
  areaLeft: number
  areaRight: number
}

/** A caption moved beside the ring: the side it is on and the width it has there. */
export interface CaptionBeside {
  side: 'left' | 'right'
  width: number
}

/**
 * Where a bag thing's caption goes while its ring is open: above the ring
 * (null) if it fits in the window there, else beside it, on the side with
 * more room (rq-d6en). The height beside it is not checked: in a window
 * narrow enough to squeeze the caption there, it grows taller.
 */
export function captionPlace(space: CaptionSpace): CaptionBeside | null {
  if (space.ringTop - CAPTION_GAP - space.height >= CAPTION_GAP) return null
  const left = space.ringLeft - space.areaLeft
  const right = space.areaRight - space.ringRight
  const side = left >= right ? 'left' : 'right'
  return { side, width: Math.max(left, right) - 2 * CAPTION_GAP }
}
