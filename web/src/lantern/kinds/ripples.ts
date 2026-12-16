/** Pond ripples: the painting of a pond redrawn in rows, each pushed sideways by waves. */
import { defineKind } from '../motionKind'
import { drawStrip } from '../motionDrawing'
import { AMOUNT, SPEED, STRENGTH } from '../motionSettings'

/** Ripples' module: redraws the picture, patches included, so it lies under every other layer but the lightning's flash. */
export const ripples = defineKind({
  type: 'ripples',
  title: 'Pond ripples',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED, STRENGTH],
  pass: 'redraw',
  draw(c, layer, rect, env, { amount, speed }) {
    if (amount <= 0) return
    const source = env.flatSource()
    if (!source) return
    const patches = source.patches?.() ?? []
    const t = env.clock
    const strength = env.setting(layer, 'strength')
    const drawnW = env.picture.width * env.cover()
    const drawnH = env.picture.height * env.cover()
    const left = (env.width - drawnW) / 2
    const top = (env.height - drawnH) / 2
    const step = 2
    for (let y = rect.y; y < rect.y + rect.h; y += step) {
      const depth = (y - rect.y) / rect.h
      const wave =
        Math.sin(y * 0.11 * amount - (t * speed) / 650) * (0.6 + depth * 3.2) +
        Math.sin(y * 0.031 * amount + (t * speed) / 1700) * (0.4 + depth * 1.5)
      const sy = ((y - top) / drawnH) * source.height
      drawStrip(
        c,
        source,
        patches,
        {
          sx: 0,
          sy,
          sw: source.width,
          sh: (step / drawnH) * source.height,
        },
        {
          dx: left + wave * strength * env.k(),
          dy: y,
          dw: drawnW,
          dh: step + 0.2,
        },
      )
    }
  },
})
