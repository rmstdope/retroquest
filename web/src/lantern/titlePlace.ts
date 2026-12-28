/**
 * Where the room's title stands so that no story card lies over its words: in
 * a low window the cards reach up past the middle of the picture (rq-5oep).
 */
import type { Rect } from './roomMotionScene'

/** The room kept between the title's words and a card below them, and above them at the top of the picture (px). */
const TITLE_GAP = 8

/**
 * How far the title has to rise (px) so that its `words` end above every one of
 * `cards` that they would otherwise meet, 0 where they are clear as they are,
 * and null where there is no such place below `top`, the top of the picture.
 */
export function titleRise(
  words: Rect,
  cards: readonly Rect[],
  top: number,
): number | null {
  let y = words.y
  // Lowest first: rising past one card can bring the words onto the one above.
  for (const card of [...cards].sort((a, b) => b.y - a.y)) {
    const beside = card.x >= words.x + words.w || words.x >= card.x + card.w
    const clear =
      card.y >= y + words.h + TITLE_GAP || card.y + card.h + TITLE_GAP <= y
    if (!beside && !clear) y = card.y - TITLE_GAP - words.h
  }
  if (y === words.y) return 0
  return y >= top + TITLE_GAP ? words.y - y : null
}
