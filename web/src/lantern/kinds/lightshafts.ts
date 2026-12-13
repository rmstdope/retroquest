/** Light shafts: beams of light through a window, coloured from the picture, breathing, with faint streaks drifting across. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { pointPosition, spanAcross } from '../motionGeometry'
import { SAMPLE_HEIGHT, SAMPLE_WIDTH } from '../motionDrawing'
import {
  beamPhase,
  breathLevel,
  liftTowardsLight,
  streakBoost,
  streakCentres,
} from '../lightShafts'
import type { Rgb } from '../lightShafts'
import type { Pt } from '../motionKind'

/** How tall a row of a light beam is, in canvas pixels. */
const BEAM_ROW_PX = 3
/** How many steps the colours and strength across a light beam are cut into. */
const BEAM_STOPS = 32
/** How far down the shape, as a share of its height, a vertex still counts as part of its top edge. */
const BEAM_TOP_BAND = 0.1
/** How far below the shape's top edge, as a share of its height, the beam's top edge is read, so a pointed top still has width. */
const BEAM_TOP_INSET = 0.02
/**
 * How bright a beam is at its brightest at Amount 1: the row opacity at the
 * top, before the stops' own 1 / (1 + STREAK_LIFT) base. Between streaks the
 * beam is then 0.5 at the top of its breath, and a streak lifts it to 0.7.
 */
const BEAM_PEAK = 0.7
/** How much a streak lifts the beam's brightness where it passes, as a share of it. */
const STREAK_LIFT = 0.4
/** How much of a beam's width, at each side, it fades out over. */
const BEAM_SIDE = 0.2
/** The colour of light where the picture cannot be read. */
const PLAIN_LIGHT: Rgb = [255, 236, 190]

/** The lifted colour of the picture at the fractions (`fx`, `fy`) of it, or plain light where it cannot be read. */
function beamColour(
  data: Uint8ClampedArray | null,
  fx: number,
  fy: number,
): Rgb {
  if (!data) return PLAIN_LIGHT
  const x = Math.min(
    SAMPLE_WIDTH - 1,
    Math.max(0, Math.floor(fx * SAMPLE_WIDTH)),
  )
  const y = Math.min(
    SAMPLE_HEIGHT - 1,
    Math.max(0, Math.floor(fy * SAMPLE_HEIGHT)),
  )
  const at = (y * SAMPLE_WIDTH + x) * 4
  if (data[at + 3] === 0) return PLAIN_LIGHT
  return liftTowardsLight([data[at], data[at + 1], data[at + 2]])
}

/**
 * The light shafts' module: a beam in each drawn shape, rows laid from the
 * shape's top edge to its bottom edge, each as wide as the shape is at that
 * height, so a slanted shape gives a slanted beam. Every row is one soft-sided
 * gradient across it, coloured by the picture along the top edge (the same
 * colours all the way down), with the streaks lifting it as they drift
 * across. The rows grow clearer towards the bottom and breathe together.
 * One speck holds the beam's phase.
 */
export const lightshafts = defineKind({
  type: 'lightshafts',
  title: 'Light shafts',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  seed(layer, _rect, env, { amount }) {
    // Each beam on the picture takes the next phase of a fixed sequence, so
    // two beams never breathe together.
    if (amount > 0) {
      const at = env.layers.indexOf(layer)
      const before = at >= 0 ? env.layers.slice(0, at) : env.layers
      const slot = before.filter((l) => l.spec.kind === layer.spec.kind).length
      layer.parts.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 0,
        l: 0,
        m: 0,
        ph: beamPhase(slot),
      })
    }
  },
  draw(c, layer, rect, env, { amount, speed }) {
    const beam = layer.parts[0]
    if (!beam) return
    const { width, height, picture } = env
    const shape: Pt[] = layer.spec.polygon
      ? layer.spec.polygon.map((p) =>
          pointPosition(p, { width, height }, picture),
        )
      : [
          { x: rect.x, y: rect.y },
          { x: rect.x + rect.w, y: rect.y },
          { x: rect.x + rect.w, y: rect.y + rect.h },
          { x: rect.x, y: rect.y + rect.h },
        ]
    const topY = Math.min(...shape.map((p) => p.y))
    const bottomY = Math.max(...shape.map((p) => p.y))
    const span = bottomY - topY
    if (span < 1) return
    // The top edge as far as it reaches: the shape's upper vertices, or a thin cut below a pointed top.
    const upper = shape.filter((p) => p.y <= topY + span * BEAM_TOP_BAND)
    let topSpan = {
      min: Math.min(...upper.map((p) => p.x)),
      max: Math.max(...upper.map((p) => p.x)),
    }
    if (topSpan.max - topSpan.min < 1) {
      const cut = spanAcross(shape, 'row', topY + span * BEAM_TOP_INSET)
      if (!cut) return
      topSpan = cut
    }
    if (topSpan.max - topSpan.min < 1) return
    const data = env.pictureColours()
    const level = Math.min(
      1,
      BEAM_PEAK * amount * breathLevel(env.clock, speed, beam.ph),
    )
    const centres = streakCentres(env.clock, speed, beam.ph)
    const drawnW = picture.width * env.cover()
    const drawnH = picture.height * env.cover()
    const left = (width - drawnW) / 2
    const top = (height - drawnH) / 2
    // The colours and strength across the beam, the same for every row.
    const stops = Array.from({ length: BEAM_STOPS + 1 }, (_, i) => {
      const f = i / BEAM_STOPS
      const edge = Math.min(f, 1 - f) / BEAM_SIDE
      const side = edge >= 1 ? 1 : edge * edge * (3 - 2 * edge)
      // The beam sits at 1 / (1 + lift) of full, so a streak can raise it by the lift without the top being clamped away.
      const alpha =
        (side * (1 + STREAK_LIFT * streakBoost(f, centres))) / (1 + STREAK_LIFT)
      const x = topSpan.min + f * (topSpan.max - topSpan.min)
      // Read at this column's own top, where the glass is.
      const edgeY = spanAcross(shape, 'column', x)?.min ?? topY
      const [r, g, b] = beamColour(
        data,
        (x - left) / drawnW,
        (edgeY - top) / drawnH + 0.01,
      )
      return { f, colour: `rgba(${r},${g},${b},${alpha})` }
    })
    const rowCount = Math.ceil(span / BEAM_ROW_PX)
    let y0 = Math.round(topY)
    for (let i = 0; i < rowCount; i++) {
      const y1 =
        i === rowCount - 1
          ? Math.round(bottomY)
          : Math.round(topY + (i + 1) * BEAM_ROW_PX)
      const middle = (y0 + y1) / 2
      const row = spanAcross(shape, 'row', middle)
      if (row && row.max - row.min >= 1 && y1 > y0) {
        const fade = 1 - (middle - topY) / span
        const g2 = c.createLinearGradient(row.min, 0, row.max, 0)
        for (const stop of stops) g2.addColorStop(stop.f, stop.colour)
        c.globalAlpha = layer.alpha * level * fade
        c.fillStyle = g2
        c.fillRect(row.min, y0, row.max - row.min, y1 - y0)
      }
      y0 = y1
    }
  },
})
