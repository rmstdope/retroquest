/** The moon's glow: a pale light that swells and ebbs around the moon. */
import { defineKind } from '../motionKind'
import { AMOUNT, GLOW, SPEED } from '../motionSettings'
import { glowLight } from '../motionDrawing'
import { glowRadius } from '../shapeEdge'

/** The moon's module: a radial glow added to the picture, kept inside the drawn shape. */
export const moonglow = defineKind({
  type: 'moonglow',
  title: "The moon's glow",
  spot: true,
  edge: 'stops-short',
  settings: [AMOUNT, SPEED, GLOW],
  draw(c, layer, rect, env, { amount, speed, edge }) {
    const glow = env.setting(layer, 'glow')
    if (amount <= 0) return
    // A mark outside the drawn shape would leave the glow cut off at its edge, so the glow
    // then shines from the middle of the shape's rectangle instead; when that middle lies
    // outside the shape too (a hollow shape), no glow is drawn.
    const light = glowLight(layer, rect, env)
    const a = (0.2 + 0.08 * Math.sin((env.clock * speed) / 1800)) * glow
    // The fade ends just inside the nearest drawn edge, so no amount lights the shape evenly.
    const radius = Math.min(
      (Math.max(rect.w, rect.h) / 2) * amount,
      glowRadius(light, edge.outline),
    )
    if (radius <= 0) return
    const g = c.createRadialGradient(
      light.x,
      light.y,
      Math.min(4 * env.k(), radius / 2),
      light.x,
      light.y,
      radius,
    )
    g.addColorStop(0, `rgba(235,240,255,${a})`)
    g.addColorStop(1, 'rgba(235,240,255,0)')
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = g
    c.fillRect(rect.x, rect.y, rect.w, rect.h)
  },
})
