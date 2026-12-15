/**
 * How the room's picture fits the stage, as pure geometry. A stage of a shape
 * between `CROP_NARROWEST` and `CROP_WIDEST` is filled, the picture cropped at
 * its edges. Beyond those nothing is cropped: the picture is shown whole and
 * centred, and the strips left over are filled by the stage. Everything that
 * puts something on the picture maps through `pictureFrame`, so it stays on
 * what it marks. Knows nothing of Vue or the game.
 */
import type { PictureSize, Rect } from './motionKind'

/** The narrowest shape (width over height) the picture is cropped to fill. */
export const CROP_NARROWEST = 1.5
/** The shape (width over height) the room pictures are painted in: 16:9. */
export const PICTURE_SHAPE = 16 / 9
/** The widest shape (width over height) the picture is cropped to fill. */
export const CROP_WIDEST = 2

/** Whether a view of this size shows the picture whole; false for a view not laid out yet. */
export function isWhole(view: PictureSize): boolean {
  if (view.width <= 0 || view.height <= 0) return false
  const shape = view.width / view.height
  return shape < CROP_NARROWEST || shape > CROP_WIDEST
}

/**
 * The part of `view` the `picture` is drawn over: the whole view, which crops
 * the picture to fill it, or, where the picture is shown whole, the largest
 * centred rectangle of the picture's shape.
 */
export function pictureFrame(view: PictureSize, picture: PictureSize): Rect {
  if (!isWhole(view)) return { x: 0, y: 0, w: view.width, h: view.height }
  const scale = Math.min(
    view.width / picture.width,
    view.height / picture.height,
  )
  const w = picture.width * scale
  const h = picture.height * scale
  return { x: (view.width - w) / 2, y: (view.height - h) / 2, w, h }
}
