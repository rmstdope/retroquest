/**
 * The movement of Bubbles: how many spots on the water send bubbles up, how
 * long they rest between runs, and what a single bubble looks like at each
 * moment of its short life (surfacing, sitting on the water, popping into a
 * ring). Pure, so the scene only has to ask. Times are in milliseconds of the
 * effect at speed 1; the scene scales its clock by the Speed setting.
 */

/** How many spots send bubbles up at amount 1. */
export const BUBBLE_SPOTS = 5
/** The shortest and longest rest of a spot between two runs, at amount 1 and speed 1. */
export const BUBBLE_GAP_MIN_MS = 2000
export const BUBBLE_GAP_MAX_MS = 5000
/** How many bubbles a run holds, at least and at most. */
export const BUBBLE_RUN_MIN = 2
export const BUBBLE_RUN_MAX = 4
/** How long a bubble takes to grow to its size as it surfaces. */
export const BUBBLE_GROW_MS = 250
/** The shortest and longest time a bubble sits on the water before it pops. */
export const BUBBLE_SIT_MIN_MS = 1000
export const BUBBLE_SIT_MAX_MS = 2000
/** How long the popped ring takes to widen and fade out. */
export const BUBBLE_POP_MS = 500
/** How many times the bubble's radius the ring widens to. */
export const RING_REACH = 5
/** The bubble's faint green fill. Every bubble is this green, whatever water is under it. */
export const BUBBLE_FILL = 'rgba(150,200,110,0.25)'
/** The pale green rim of a bubble. */
export const BUBBLE_RIM = 'rgba(185,225,140,0.8)'
/** The small bright highlight on a bubble's upper left. */
export const BUBBLE_HIGHLIGHT = 'rgba(235,255,215,0.9)'
/** The colour of the popped ring, `alpha` (1 to 0) as visible. */
export function bubbleRingColour(alpha: number): string {
  return `rgba(185,225,140,${(0.7 * alpha).toFixed(3)})`
}
/** How far from its spot a bubble of a run may come up, in pixels of a 1920 pixel wide picture. */
export const BUBBLE_JITTER = 3
/** The bubble's radius, from least to most, in pixels of a 1920 pixel wide picture (2 to 4 of a 960 wide one). */
export const BUBBLE_RADIUS_MIN = 4
export const BUBBLE_RADIUS_MAX = 8
/** How far apart in time the bubbles of a run come, from least to most. */
export const BUBBLE_STAGGER_MIN_MS = 100
export const BUBBLE_STAGGER_MAX_MS = 300
/** How far a spot keeps from the shape's edge, in pixels of a 1920 pixel wide picture. */
export const BUBBLE_EDGE_CLEARANCE = 28
/** The most the sitting bubble's size is off from its own, as a share. */
const WOBBLE = 0.06
/** How long a wobble takes, in milliseconds. */
const WOBBLE_MS = 700

/** What a bubble looks like at one moment of its life. */
export interface BubbleLook {
  /** The bubble's size as a share of its full radius: 0 while it is not there. */
  scale: number
  /** How far the ring has widened, 0 (no ring) to 1 (full width, RING_REACH times the radius). */
  ring: number
  /** How much of the ring shows, 1 to 0. */
  ringAlpha: number
}

/** How many spots send bubbles up at `amount`: none at 0, never fewer than one above it. */
export function bubbleSpotCount(amount: number): number {
  if (amount <= 0) return 0
  return Math.max(1, Math.round(BUBBLE_SPOTS * amount))
}

/** How long a spot rests before its next run, for a `roll` from 0 to 1 and `amount`: more amount brings the runs sooner. */
export function bubbleGapMs(amount: number, roll: number): number {
  const base =
    BUBBLE_GAP_MIN_MS + roll * (BUBBLE_GAP_MAX_MS - BUBBLE_GAP_MIN_MS)
  return base / Math.sqrt(Math.max(amount, 0.0001))
}

/** How many bubbles a run holds, for a `roll` from 0 up to but not including 1. */
export function bubbleRunSize(roll: number): number {
  return (
    BUBBLE_RUN_MIN + Math.floor(roll * (BUBBLE_RUN_MAX - BUBBLE_RUN_MIN + 1))
  )
}

/** How long a bubble that sits for `sitMs` lives, from first appearing to its ring being gone. */
export function bubbleLifeMs(sitMs: number): number {
  return BUBBLE_GROW_MS + sitMs + BUBBLE_POP_MS
}

/** What a bubble that sits for `sitMs` looks like `ageMs` after it began to surface; null once its ring is gone. */
export function bubbleLook(ageMs: number, sitMs: number): BubbleLook | null {
  if (ageMs >= bubbleLifeMs(sitMs)) return null
  if (ageMs < BUBBLE_GROW_MS) {
    const p = Math.max(0, ageMs) / BUBBLE_GROW_MS
    return { scale: 1 - (1 - p) * (1 - p), ring: 0, ringAlpha: 0 }
  }
  const popAt = BUBBLE_GROW_MS + sitMs
  if (ageMs < popAt) {
    const wobble = Math.sin(
      (2 * Math.PI * (ageMs - BUBBLE_GROW_MS)) / WOBBLE_MS,
    )
    return { scale: 1 + WOBBLE * wobble, ring: 0, ringAlpha: 0 }
  }
  const p = (ageMs - popAt) / BUBBLE_POP_MS
  return { scale: 0, ring: 1 - (1 - p) * (1 - p), ringAlpha: 1 - p }
}
