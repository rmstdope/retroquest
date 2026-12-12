/**
 * The size of the speaker's upright painting standing at the lower right of
 * the room's picture (`StageFigure`), and the room the talk column leaves it.
 * The painting is 3:4 (head to chest, as painted).
 */

/** How much of the picture's height the figure stands. */
const HEIGHT_SHARE = 0.6
/** The most of the picture's width it takes, so a tall window keeps room for the words. */
const WIDTH_SHARE = 0.26
/** The narrowest picture the figure stands on: below it the words could not make room. */
export const FIGURE_MIN_STAGE = 600
/** The painting's width over its height. */
const PAINTING_ASPECT = 3 / 4
/** The figure's margin at the picture's right edge, and the gap to the column beside it (px). */
export const FIGURE_EDGE = 16

/** The figure's width in px on a picture of this size (its height follows from the painting's shape); 0 for no figure. */
export function figureWidth(stageWidth: number, stageHeight: number): number {
  if (stageWidth < FIGURE_MIN_STAGE) return 0
  return Math.round(
    Math.min(
      stageHeight * HEIGHT_SHARE * PAINTING_ASPECT,
      stageWidth * WIDTH_SHARE,
    ),
  )
}

/** How far from the picture's right edge the words end to stay clear of the figure (0 before the picture is measured). */
export function figureRoom(stageWidth: number, stageHeight: number): number {
  const width = figureWidth(stageWidth, stageHeight)
  return width === 0 ? 0 : width + 2 * FIGURE_EDGE
}
