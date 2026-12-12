/**
 * Ghostly waver: the painting inside a drawn shape wavers from side to side in
 * slow ripples, with a faint pale breath of light over it, for something not
 * quite there (a spectre, a phantom, a reflection, a face in a wall).
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { insideFade, spotPoints } from '../spotFrame'

/** The height of the rows the shape is redrawn in, and the width of their pieces. */
const ROW = 3
const PIECE = 16

/** How far the row at height `y` (from the top of the shape) is pushed sideways at time `t`, for a picture detail size `k`. */
export function waverPush(
  y: number,
  t: number,
  amount: number,
  k: number,
): number {
  const wave =
    Math.sin((2 * Math.PI * y) / (70 * k) - t / 700) +
    0.4 * Math.sin((2 * Math.PI * y) / (23 * k) - t / 330)
  return 3.2 * k * amount * wave * (0.7 + 0.3 * Math.sin(t / 2100))
}

/** Ghostly waver's module: redraws the painting in its shape, so it lies under every other layer but the lightning's flash. */
export const waver = defineKind({
  type: 'waver',
  title: 'Ghostly waver',
  spot: true,
  settings: [AMOUNT, SPEED],
  pass: 'redraw',
  draw(c, layer, rect, env, { amount, speed }) {
    const source = env.source
    if (!source || amount <= 0) return
    const points = spotPoints(layer, env)
    const k = env.k()
    const t = env.clock * speed
    const drawnW = env.picture.width * env.cover()
    const drawnH = env.picture.height * env.cover()
    const left = (env.width - drawnW) / 2
    const top = (env.height - drawnH) / 2
    const margin = Math.min(36 * env.unit(), 0.3 * Math.min(rect.w, rect.h))
    for (let y = rect.y; y < rect.y + rect.h; y += ROW) {
      const push = waverPush(y - rect.y, t, amount, k)
      const sy = ((y - top) / drawnH) * source.height
      for (let x = rect.x; x < rect.x + rect.w; x += PIECE) {
        const fade = insideFade(points, x + PIECE / 2, y, margin)
        if (fade <= 0) continue
        c.drawImage(
          source.image,
          ((x - left) / drawnW) * source.width,
          sy,
          (PIECE / drawnW) * source.width,
          (ROW / drawnH) * source.height,
          x + push * fade,
          y,
          PIECE + 0.6,
          ROW + 0.3,
        )
      }
    }
    // A pale breath of light over it.
    const glow = 0.06 * amount * (0.5 + 0.5 * Math.sin(t / 1300 + rect.x))
    const cx = rect.x + rect.w / 2
    const cy = rect.y + rect.h / 2
    const g = c.createRadialGradient(
      cx,
      cy,
      0,
      cx,
      cy,
      Math.max(rect.w, rect.h) / 2,
    )
    g.addColorStop(0, `rgba(190,205,255,${glow})`)
    g.addColorStop(1, 'rgba(190,205,255,0)')
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = g
    c.fillRect(rect.x, rect.y, rect.w, rect.h)
    c.globalCompositeOperation = 'source-over'
  },
})
