/**
 * The foot of the picture, and how the words on the picture keep clear of it.
 *
 * What stands there is the bag (above the typing box while that is open) and,
 * while one is up, the caption of a bag thing: above the bag, or above a ring
 * opened from it. The layout knows how high the bag stands and measures how far
 * the caption reaches above it; the narrator's cards, the speech and the room's
 * opening words all end above what that makes by the rules here.
 */

/**
 * How far above the bag the words end at least, in every arrangement: the
 * narrator's cards end 18px above it (12px of the wrap, 6px of the story's
 * padding), the speech column and the one column higher.
 */
const WORDS_FOOT_GAP = 18
/** The room kept clear between the cards' last words and a caption. */
const CAPTION_CLEARANCE = 4
/** The room kept clear between what stands at the foot and the opening words' card. */
const OPENING_WORDS_GAP = 26

/** What stands at the foot of the picture, while a caption is up. */
export interface FootOfPicture {
  /** From the picture's foot up to the top of what stands there (px), 0 with no caption: the words' resting margins already clear the bag and the typing box. */
  height: number
  /** How far the narrator's cards and the speech move up so the caption covers none of them (px). */
  lift: number
}

/**
 * What the foot of the picture takes, from how far above the picture's foot the
 * top of the bag stands and how far the caption reaches above the bag (null
 * with no caption), both in px.
 */
export function footOfPicture(
  bagHeight: number,
  captionAboveBag: number | null,
): FootOfPicture {
  if (captionAboveBag === null) return { height: 0, lift: 0 }
  return {
    height: bagHeight + Math.max(0, captionAboveBag),
    lift: Math.max(
      0,
      Math.ceil(captionAboveBag - WORDS_FOOT_GAP + CAPTION_CLEARANCE),
    ),
  }
}

/** How far above the picture's foot the opening words' card ends at least (px), for a foot of `height`; 0 where nothing is measured. */
export function openingWordsClearance(height: number): number {
  return height > 0 ? height + OPENING_WORDS_GAP : 0
}

/** Whether a line of words, from `lineTop` down, ends above what stands at the foot, whose top is `footTop`. */
export function aLineFits(
  lineTop: number,
  lineHeight: number,
  footTop: number,
): boolean {
  return lineTop + lineHeight <= footTop
}
