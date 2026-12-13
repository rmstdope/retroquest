/** Leaves: a few leaves falling now and then over the picture, or inside a drawn shape. */
import { defineKind } from '../motionKind'
import { SPECK_EDGE } from '../shapeEdge'
import { AMOUNT, SPEED, WHOLE_PICTURE } from '../motionSettings'
import { BASE_HEIGHT, BASE_WIDTH, rnd, spanAcross } from '../motionGeometry'
import { allowed, areaOf, fade, placeIn } from '../motionDrawing'

/** The least chance a leaf starts to fall on a tick over a drawn shape: about one every half minute. */
const LEAF_FLOOR = 0.0005

/**
 * The chance a new leaf starts to fall on a tick. One leaf is a bigger share of
 * a small picture than of a large one, so the chance falls faster than the area
 * does, and a small picture has no more leaves for its size.
 */
function leafChance(area: number): number {
  const share = area / (BASE_WIDTH * BASE_HEIGHT)
  return 0.005 * Math.min(1, share * share)
}

/** The leaves' module: leaves that come loose, sway down and are gone at the bottom. */
export const leaves = defineKind({
  type: 'leaves',
  title: 'Leaves',
  spot: false,
  edge: SPECK_EDGE,
  settings: [AMOUNT, SPEED],
  defaultSpot: WHOLE_PICTURE,
  tick(layer, rect, env, t, { u, amount, speed }) {
    const parts = layer.parts
    const area = areaOf(layer)
    const baseCap = area < 0.5 * BASE_WIDTH * BASE_HEIGHT ? 1 : 2
    const cap = amount > 0 ? Math.max(1, Math.round(baseCap * amount)) : 0
    // A shape is a share of the canvas, so it holds that share of the leaves, but never fewer than one every half minute.
    const chance = layer.points
      ? Math.max(
          leafChance(env.width * env.height) *
            (area / (env.width * env.height)),
          LEAF_FLOOR,
        )
      : leafChance(area)
    if (parts.length < cap && rnd() < chance * amount) {
      const loose = layer.points ? placeIn(layer, rect) : null
      const top = loose
        ? spanAcross(layer.points ?? [], 'column', loose.x)
        : null
      if (!layer.points || top)
        parts.push({
          // A leaf comes loose along the top of the shape.
          x: loose ? loose.x : rect.x + rnd() * rect.w,
          y: top ? top.min + 1 : rect.y,
          vx: 0,
          vy: (0.5 + rnd() * 0.3) * u * speed,
          r: u,
          l: 0,
          m: 0,
          ph: rnd() * 6,
        })
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      p.y += p.vy
      const sway = Math.sin(t / 500 + p.ph) * 0.9 * u * speed
      if (allowed(layer, p.x + sway, p.y)) p.x += sway
      p.l += 0.03
      const bottom = layer.points
        ? (spanAcross(layer.points, 'column', p.x)?.max ?? -Infinity)
        : rect.y + rect.h
      if (p.y > bottom) parts.splice(i, 1)
    }
  },
  draw(c, layer, _rect, _env, { u, edge }) {
    for (const p of layer.parts) {
      fade(c, layer, edge, p.x, p.y)
      c.save()
      c.translate(p.x, p.y)
      c.rotate(Math.sin(p.l) * 1.2)
      c.fillStyle = 'rgba(120,150,70,.85)'
      c.beginPath()
      c.ellipse(0, 0, 6 * u, 3 * u, 0, 0, 7)
      c.fill()
      c.restore()
    }
  },
})
