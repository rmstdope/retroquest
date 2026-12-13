/**
 * Sway in the wind: the painting inside a drawn shape bends as cloth or
 * leaves do in wind. The first side drawn holds still (a flag's pole, a
 * banner's rod); waves run out from it and the far end moves most, and gusts
 * come and go. It works where what sways stands against a plain ground (sky,
 * a wall), since what lies behind it in the shape moves with it.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED, WAVES } from '../motionSettings'
import { framedBox, framedPicture, shapeFrame, spotPoints } from '../spotFrame'

/** How far the far end of what sways moves at amount 1, for a 1920 pixel wide picture. */
const SWAY_REACH = 9
/** The width of the strips the shape is redrawn in, across the waves, and their length along them. */
const STRIP = 3
const SEGMENT = 18

/** What a sway moves by: its amount, speed and waves, and the size of a picture detail (`k`). */
export interface SwayRun {
  amount: number
  speed: number
  waves: number
  k: number
}

/**
 * How far the strip `share` of the way from the held side (0) to the far end
 * (1) is pushed along that side at time `t`: nothing at the held side, most at
 * the far end, in waves that run outwards, with gusts that come and go.
 */
export function swayPush(share: number, t: number, run: SwayRun): number {
  const time = t * run.speed
  const gust = 0.7 + 0.3 * Math.sin(time / 3100) + 0.15 * Math.sin(time / 1300)
  const reach = SWAY_REACH * run.k * run.amount * Math.pow(share, 1.2) * gust
  const wave =
    Math.sin(2 * Math.PI * (run.waves * share - time / 1500)) +
    0.35 * Math.sin(2 * Math.PI * (1.7 * run.waves * share - time / 950) + 1)
  return reach * wave
}

/** Sway's module: redraws the painting in its shape, so it lies under every other layer but the lightning's flash. */
export const sway = defineKind({
  type: 'sway',
  title: 'Sway in the wind',
  spot: true,
  edge: {
    fade: (points, _rect, env) => {
      const f = shapeFrame(points)
      const across = Math.min(f.depth, f.to - f.from)
      return { to: Math.min(40 * env.unit(), 0.3 * across) }
    },
  },
  settings: [AMOUNT, SPEED, WAVES],
  pass: 'redraw',
  draw(c, layer, _rect, env, { amount, speed, edge }) {
    if (!env.source || amount <= 0) return
    const points = spotPoints(layer, env)
    if (points.length < 3) return
    const f = shapeFrame(points)
    const k = env.k()
    const box = framedBox(f, SWAY_REACH * k * amount + 2)
    const pixels = c.canvas ? c.canvas.width / env.width : 1
    const copy = framedPicture(layer, env, f, box, pixels)
    if (!copy) return
    const run = { amount, speed, waves: env.setting(layer, 'waves'), k }
    c.transform(
      f.into.x,
      f.into.y,
      f.along.x,
      f.along.y,
      f.anchor.x,
      f.anchor.y,
    )
    for (let x = 0; x < box.w; x += STRIP) {
      const v = x + box.x
      const push = swayPush(
        Math.max(0, Math.min(1, v / Math.max(1, f.depth))),
        env.clock,
        run,
      )
      for (let y = 0; y < box.h; y += SEGMENT) {
        const u = y + box.y + SEGMENT / 2
        const fade = edge.shows(
          f.anchor.x + v * f.into.x + u * f.along.x,
          f.anchor.y + v * f.into.y + u * f.along.y,
        )
        if (fade <= 0) continue
        c.drawImage(
          copy,
          x * pixels,
          y * pixels,
          STRIP * pixels,
          SEGMENT * pixels,
          v,
          y + box.y + push * fade,
          STRIP + 0.6,
          SEGMENT + 0.6,
        )
      }
    }
  },
})
