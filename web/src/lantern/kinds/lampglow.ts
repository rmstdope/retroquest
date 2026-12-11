/** Lamp glow: a warm pool of light around a lit lamp, flickering. */
import { defineKind } from '../motionKind'
import { AMOUNT, GLOW, SPEED } from '../motionSettings'
import { GLOW_REACH, edgeDistance, glowLight } from '../motionDrawing'
import { LAMP_REACH_PX, lampFlicker, lampGlowColour } from '../lampGlow'

/** How opaque a lamp's light is at the flame at Glow 1, before it flickers. */
const LAMP_PEAK_ALPHA = 0.5
/** Where a lamp's light is, and how much of its peak, from the flame (0) to the end of its reach (1): a smooth fall-off. */
const LAMP_FALLOFF: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.25, 0.6],
  [0.5, 0.28],
  [0.75, 0.08],
  [1, 0],
]

/** The lamp's module: a pool of warm light added to the picture, whose brightness wavers while its size stays. */
export const lampglow = defineKind({
  type: 'lampglow',
  title: 'Lamp glow',
  spot: true,
  settings: [AMOUNT, SPEED, GLOW],
  draw(c, layer, rect, env, { amount, speed }) {
    const glow = env.setting(layer, 'glow')
    if (amount <= 0 || glow <= 0) return
    // As the moon's glow: a mark outside the shape sends the light to the middle of the
    // shape's rectangle, and when that lies outside the shape too, nothing is drawn.
    const light = glowLight(layer, rect, env)
    // The pool keeps its size; only its brightness wavers.
    const radius = Math.min(
      LAMP_REACH_PX * env.k() * amount,
      GLOW_REACH * edgeDistance(light, layer, env),
    )
    if (radius <= 0) return
    const a = LAMP_PEAK_ALPHA * glow * lampFlicker(env.clock * speed)
    const g = c.createRadialGradient(
      light.x,
      light.y,
      0,
      light.x,
      light.y,
      radius,
    )
    for (const [at, share] of LAMP_FALLOFF)
      g.addColorStop(at, lampGlowColour(a * share))
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = g
    c.fillRect(rect.x, rect.y, rect.w, rect.h)
  },
})
