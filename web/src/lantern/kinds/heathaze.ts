/** Heat haze: the painting redrawn in rows pushed sideways by climbing waves. */
import { defineKind } from '../motionKind'
import { drawStrip } from '../motionDrawing'
import { AMOUNT, SPEED } from '../motionSettings'
import { hazeEnvelope, hazePush, hazeSide } from '../heatHaze'

/** How tall a strip of the heat haze's picture is, in canvas pixels. */
const HAZE_ROW_PX = 4
/** How wide a column of a strip is, in canvas pixels: the push is taken at each column's two sides so it can vary along the row. */
const HAZE_COLUMN_PX = 32
/** How far a column carries on under its right-hand neighbour, so no hairline shows where the two meet. */
const HAZE_COLUMN_OVERLAP_PX = 1
/** How close a shape's side must lie to the picture's edge to count as running to it, in canvas pixels. */
const HAZE_EDGE_PX = 1.5

/**
 * Heat haze's module: the picture inside the layer's shape redrawn in rows
 * pushed sideways by the climbing waves. Each row is drawn in short columns,
 * each stretched or squeezed between the push at its two sides, which it
 * shares with its neighbours, so the row stays in one piece.
 * The push is strongest low in the shape and fades towards its top, its sides
 * and its very bottom, except along a side or the bottom that lies on the
 * picture's own visible edge, where it stays strong. It redraws the picture,
 * so it lies under every other layer but the lightning's flash.
 */
export const heathaze = defineKind({
  type: 'heathaze',
  title: 'Heat haze',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  pass: 'redraw',
  draw(c, _layer, rect, env, { amount, speed }) {
    if (amount <= 0) return
    const source = env.flatSource()
    if (!source) return
    const patches = source.patches?.() ?? []
    const { width, height } = env
    const drawnW = env.picture.width * env.cover()
    const drawnH = env.picture.height * env.cover()
    const left = (width - drawnW) / 2
    const top = (height - drawnH) / 2
    // The picture's edges as far as they show: a cropped picture runs past the canvas.
    const onEdge = (shape: number, edge: number): boolean =>
      Math.abs(shape - edge) <= HAZE_EDGE_PX
    const fadeLeft = !onEdge(rect.x, Math.max(0, left))
    const fadeRight = !onEdge(rect.x + rect.w, Math.min(width, left + drawnW))
    const fadeBottom = !onEdge(rect.y + rect.h, Math.min(height, top + drawnH))
    for (let y = rect.y; y < rect.y + rect.h; y += HAZE_ROW_PX) {
      const vertical = hazeEnvelope((y - rect.y) / rect.h, fadeBottom)
      const sy = ((y - top) / drawnH) * source.height
      // How far the picture at `x` in this row is pushed.
      const pushAt = (x: number): number => {
        const horizontal = Math.min(
          fadeLeft ? hazeSide((x - rect.x) / rect.w) : 1,
          fadeRight ? hazeSide((rect.x + rect.w - x) / rect.w) : 1,
        )
        return (
          hazePush(y - rect.y, x - rect.x, env.clock, amount, env.k(), speed) *
          vertical *
          horizontal
        )
      }
      let startPush = pushAt(rect.x)
      for (let x = rect.x; x < rect.x + rect.w; x += HAZE_COLUMN_PX) {
        const w = Math.min(HAZE_COLUMN_PX, rect.x + rect.w - x)
        const endPush = pushAt(x + w)
        const dw = w + endPush - startPush
        // The overlap takes as much more of the painting, so it stretches nothing.
        const reach = 1 + HAZE_COLUMN_OVERLAP_PX / w
        drawStrip(
          c,
          source,
          patches,
          {
            sx: ((x - left) / drawnW) * source.width,
            sy,
            sw: ((w * reach) / drawnW) * source.width,
            sh: (HAZE_ROW_PX / drawnH) * source.height,
          },
          {
            dx: x + startPush,
            dy: y,
            dw: dw * reach,
            dh: HAZE_ROW_PX + 0.2,
          },
        )
        startPush = endPush
      }
    }
  },
})
