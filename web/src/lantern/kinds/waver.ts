/**
 * Ghostly waver: the painting inside a drawn shape (patches laid) wavers from side to side in
 * slow ripples, with a faint pale breath of light over it, for something not
 * quite there (a spectre, a phantom, a reflection, a face in a wall).
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { fittedPicture } from '../spotFrame'
import { fadeOver } from '../shapeEdge'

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
  edge: fadeOver(36, 0.3),
  settings: [AMOUNT, SPEED],
  pass: 'redraw',
  draw(c, _layer, rect, env, { amount, speed, edge }) {
    if (amount <= 0) return
    const pixels = c.canvas ? c.canvas.width / env.width : 1
    const shown = fittedPicture(env, pixels)
    if (!shown) return
    const k = env.k()
    const t = env.clock * speed
    for (let y = rect.y; y < rect.y + rect.h; y += ROW) {
      const push = waverPush(y - rect.y, t, amount, k)
      for (let x = rect.x; x < rect.x + rect.w; x += PIECE) {
        const fade = edge.shows(x + PIECE / 2, y)
        if (fade <= 0) continue
        c.drawImage(
          shown,
          x * pixels,
          y * pixels,
          PIECE * pixels,
          ROW * pixels,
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
