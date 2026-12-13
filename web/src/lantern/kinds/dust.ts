/** Dust: slow specks drifting over the picture, or inside a drawn shape. */
import { defineKind } from '../motionKind'
import { SPECK_EDGE } from '../shapeEdge'
import { AMOUNT, SPEED, WHOLE_PICTURE } from '../motionSettings'
import { floatCount, rnd } from '../motionGeometry'
import { areaOf, comeBackIn, fade, placeIn } from '../motionDrawing'

/** Dust's module: specks that drift up and to the right and twinkle. */
export const dust = defineKind({
  type: 'dust',
  title: 'Dust',
  spot: false,
  edge: SPECK_EDGE,
  settings: [AMOUNT, SPEED],
  defaultSpot: WHOLE_PICTURE,
  seed(layer, rect, _env, { u, amount, speed }) {
    for (let i = 0; i < floatCount(16, areaOf(layer), amount); i++) {
      const at = placeIn(layer, rect)
      if (!at) break
      layer.parts.push({
        x: at.x,
        y: at.y,
        vx: (0.04 + rnd() * 0.15) * u * speed,
        vy: (-0.03 - rnd() * 0.08) * u * speed,
        r: (0.8 + rnd() * 1.8) * u,
        l: 0,
        m: 0,
        ph: rnd() * 6,
      })
    }
  },
  tick(layer, rect, _env, t, { u, speed }) {
    for (const p of layer.parts) {
      p.x += p.vx + Math.sin(t / 1500 + p.ph) * 0.1 * u * speed
      p.y += p.vy
      if (layer.points) {
        comeBackIn(layer, rect, p)
        continue
      }
      if (p.x > rect.x + rect.w + 10) p.x = rect.x - 10
      if (p.y < rect.y - 10) p.y = rect.y + rect.h + 10
    }
  },
  draw(c, layer, _rect, env, { edge }) {
    const t = env.clock
    for (const p of layer.parts) {
      fade(c, layer, edge, p.x, p.y)
      const tw = Math.max(0, 0.5 + 0.25 * Math.sin(t / 600 + p.ph))
      c.fillStyle = `rgba(255,246,214,${tw})`
      c.strokeStyle = `rgba(120,90,40,${tw * 0.35})`
      c.lineWidth = 0.6
      c.beginPath()
      c.arc(p.x, p.y, p.r + 0.6, 0, 7)
      c.fill()
      c.stroke()
    }
  },
})
