/**
 * Glow pulse: what is already bright in the painting inside a drawn shape
 * glows brighter and fades again, slowly, like breathing. With Flow, bands of
 * light travel along the shape's longer side instead (lava, runes). Only the
 * bright paint lights up, so a generous shape is fine; its edge is soft.
 */
import { defineKind } from '../motionKind'
import type { PictureSource, SceneEnv } from '../motionKind'
import { AMOUNT, FLOW, SPEED } from '../motionSettings'
import { paintPicture } from '../motionDrawing'
import { softLine } from '../shapeEdge'
import { pictureKey, shownPicture } from '../spotFrame'

/** How long one breath takes, as the period of its sine, in milliseconds at speed 1. */
const BREATH_MS = 1100
/** How long a band of light takes to travel one wavelength, in milliseconds at speed 1. */
const FLOW_MS = 2600
/** How long a band's wavelength is, for a 1920 pixel wide picture. */
const FLOW_LENGTH = 220

/** How strongly the glow shows at time `t`: between a quarter of `amount` and all of it, on a breath starting at `phase`. */
export function pulseStrength(
  t: number,
  amount: number,
  phase: number,
): number {
  const breath = 0.5 + 0.5 * Math.sin(t / BREATH_MS + phase)
  return amount * (0.25 + 0.75 * breath)
}

/** How much of the glow a band lets through at `phase` wavelengths along the shape at time `t`: all of it when it does not flow, dipping between bands as `flow` grows. */
export function flowBand(phase: number, t: number, flow: number): number {
  if (flow <= 0) return 1
  const wave = 0.5 + 0.5 * Math.sin(2 * Math.PI * (phase - ((t / FLOW_MS) % 1)))
  return 1 - Math.min(1, flow) * 0.85 * (1 - wave)
}

const hotCopies = new WeakMap<
  PictureSource,
  { key: string; canvas: OffscreenCanvas }
>()

/** The painting as shown multiplied by itself twice, so its bright paint stays bright and the rest falls away; made once a picture, its patches and size. */
function hotPicture(env: SceneEnv, pixels: number): OffscreenCanvas | null {
  const source = env.source
  const shown = shownPicture(env, pixels)
  if (!source || !shown) return null
  const key = `${pictureKey(source)}@${shown.width}x${shown.height}`
  const kept = hotCopies.get(source)
  if (kept && kept.key === key) return kept.canvas
  const hot = new OffscreenCanvas(shown.width, shown.height)
  const h = hot.getContext('2d')
  if (!h) return null
  h.drawImage(shown, 0, 0)
  h.globalCompositeOperation = 'multiply'
  h.drawImage(shown, 0, 0)
  h.drawImage(shown, 0, 0)
  hotCopies.set(source, { key, canvas: hot })
  return hot
}

/** Glow pulse's module: redraws the painting in its shape with its bright paint lifted, so it lies under every other layer but the lightning's flash. */
export const pulse = defineKind({
  type: 'pulse',
  title: 'Glow pulse',
  spot: true,
  edge: { fade: (_points, _rect, env) => softLine(12 * env.unit()) },
  settings: [AMOUNT, SPEED, FLOW],
  pass: 'redraw',
  draw(c, layer, rect, env, { amount, speed, edge }) {
    const source = env.source
    if (!source || amount <= 0) return
    const pixels = c.canvas ? c.canvas.width / env.width : 1
    const hot = hotPicture(env, pixels)
    const o = env.scratchContext(
      Math.max(1, Math.round(env.width * pixels)),
      Math.max(1, Math.round(env.height * pixels)),
    )
    if (!hot || !o) return
    const t = env.clock * speed
    const strength = pulseStrength(t, amount, (rect.x + rect.y) * 0.01)
    o.setTransform(pixels, 0, 0, pixels, 0, 0)
    o.globalCompositeOperation = 'source-over'
    o.globalAlpha = 1
    o.clearRect(0, 0, env.width, env.height)
    paintPicture(o, source, env)
    o.globalCompositeOperation = 'lighter'
    o.globalAlpha = Math.min(1, strength * 0.6)
    o.drawImage(hot, 0, 0, env.width, env.height)
    if (strength > 1) {
      o.globalAlpha = Math.min(1, (strength - 1) * 0.6)
      o.drawImage(hot, 0, 0, env.width, env.height)
    }
    o.globalAlpha = 1
    const flow = env.setting(layer, 'flow')
    if (flow > 0) {
      // Bands along the longer side of the shape, travelling.
      o.globalCompositeOperation = 'destination-in'
      const long = rect.w > rect.h
      const g = long
        ? o.createLinearGradient(
            rect.x,
            rect.y,
            rect.x + rect.w,
            rect.y + rect.h * 0.3,
          )
        : o.createLinearGradient(
            rect.x,
            rect.y + rect.h,
            rect.x + rect.w * 0.3,
            rect.y,
          )
      const span = (long ? rect.w : rect.h) / (FLOW_LENGTH * env.k())
      const STOPS = 24
      for (let i = 0; i <= STOPS; i++)
        g.addColorStop(
          i / STOPS,
          `rgba(0,0,0,${flowBand((i / STOPS) * span, t, flow)})`,
        )
      o.fillStyle = g
      o.fillRect(0, 0, env.width, env.height)
    }
    const mask = edge.mask()
    if (mask) {
      o.globalCompositeOperation = 'destination-in'
      o.drawImage(mask.canvas, mask.x, mask.y, mask.w, mask.h)
      o.globalCompositeOperation = 'source-over'
    }
    c.drawImage(o.canvas, 0, 0, env.width, env.height)
  },
})
