/** Lightning: the sky flashing now and then, the painting added to itself. */
import { defineKind } from '../motionKind'
import { AMOUNT, GLOW } from '../motionSettings'
import { rnd } from '../motionGeometry'
import { addPicture, flareInside, paintPicture } from '../motionDrawing'
import { softLine } from '../shapeEdge'
import { FLASH_MS, flashGapMs, lightningEnvelope } from '../lightning'

/** The motion tick, in milliseconds (60 frames a second). */
const TICK_MS = 1000 / 60
/** How strongly a lightning flash brightens the picture outside its shape, against inside it. */
const OUTSIDE_FLASH = 0.12

/**
 * Lightning's module. One speck holds the flash: `l` is the milliseconds since
 * its strike (-1 while the sky is dark), `m` the milliseconds to the next. The
 * effects canvas lies over the painting, so a flash repaints the painting a
 * little brighter instead of laying colour on it: the whole picture a little,
 * and inside the shape (softly) a lot, the bolts and lit cloud edges flaring
 * while the dark sky stays deep. It is drawn first and not held to the shape.
 */
export const lightning = defineKind({
  type: 'lightning',
  title: 'Lightning',
  spot: true,
  settings: [AMOUNT, GLOW],
  edge: {
    fade: (_points, _rect, env) => softLine(24 * env.unit()),
    clip: false,
  },
  pass: 'flash',
  seed(layer, _rect, _env, { amount }) {
    if (amount > 0)
      layer.parts.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 0,
        l: -1,
        m: flashGapMs(amount, rnd()),
        ph: 0,
      })
  },
  tick(layer, _rect, _env, _t, { amount }) {
    for (const p of layer.parts) {
      if (p.l >= 0) {
        p.l += TICK_MS
        if (p.l >= FLASH_MS) p.l = -1
      }
      p.m -= TICK_MS
      if (p.m <= 0) {
        p.l = 0
        p.m = flashGapMs(amount, rnd())
      }
    }
  },
  draw(c, layer, rect, env, { edge }) {
    const flash = layer.parts[0]
    const source = env.source
    if (!source || !flash) return
    // Made while the sky is still dark, so no flash waits for it.
    const mask = edge.mask()
    if (flash.l < 0) return
    const glow = env.setting(layer, 'glow')
    const strength = lightningEnvelope(flash.l) * glow * layer.alpha
    if (strength <= 0) return
    c.globalAlpha = 1
    paintPicture(c, source, env)
    addPicture(c, source, env, Math.min(1, OUTSIDE_FLASH * strength), 1)
    c.globalAlpha = 1
    flareInside(c, layer, rect, env, source, Math.min(1, strength), mask)
  },
})
