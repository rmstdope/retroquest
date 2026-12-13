/**
 * Flowing water: the water inside a drawn shape wobbles sideways in ripples
 * that travel downstream, and faint short crests (a pale line over a darker
 * trough) are carried along with it. The first side drawn is upstream, so a
 * stream with bends is drawn in pieces that each start at their upper end.
 */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import { floatCount, insideShape, polygonArea, rnd } from '../motionGeometry'
import { framedBox, framedPicture, shapeFrame, spotPoints } from '../spotFrame'
import { placeIn } from '../motionDrawing'

/** How far the water wobbles at amount 1, for a 1920 pixel wide picture. */
const WOBBLE = 2.8
/** The wavelength of the ripples, for a 1920 pixel wide picture. */
const RIPPLE_LENGTH = 34
/** The width of the strips the water is redrawn in, across the flow, and their length. */
const STRIP = 2
const SEGMENT = 14

/** Flowing water's module: redraws the water in its shape, so it lies under every other layer but the lightning's flash; its crests are specks carried downstream. */
export const current = defineKind({
  type: 'current',
  title: 'Flowing water',
  spot: true,
  edge: {
    fade: (points, _rect, env) => {
      const f = shapeFrame(points)
      const across = Math.min(f.depth, f.to - f.from)
      return { to: Math.min(22 * env.unit(), 0.3 * across) }
    },
  },
  settings: [AMOUNT, SPEED],
  pass: 'redraw',
  tick(layer, rect, env, _t, { u, amount, speed }) {
    const points = spotPoints(layer, env)
    if (points.length < 3) return
    const f = shapeFrame(points)
    const parts = layer.parts
    const want = amount > 0 ? floatCount(110, polygonArea(points), amount) : 0
    const placing = { ...layer, points }
    while (parts.length < want) {
      const at = placeIn(placing, rect)
      if (!at) break
      // vx, vy: its flow; r: its length; l: its life (0 to 1); m: how fast that passes.
      const pace = (0.8 + 0.4 * Math.sin(rnd() * 6)) * 1.3
      parts.push({
        x: at.x,
        y: at.y,
        vx: f.into.x * pace,
        vy: f.into.y * pace,
        r: (10 + rnd() * 18) * env.k(),
        l: 0,
        m: 0.008 + rnd() * 0.01,
        ph: rnd() * 6,
      })
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]
      p.x += p.vx * u * speed
      p.y += p.vy * u * speed
      p.l += p.m * speed
      if (p.l >= 1 || !insideShape(points, p.x, p.y)) parts.splice(i, 1)
    }
  },
  draw(c, layer, _rect, env, { amount, speed, edge }) {
    if (amount <= 0) return
    const points = spotPoints(layer, env)
    if (points.length < 3) return
    const f = shapeFrame(points)
    const k = env.k()
    const pixels = c.canvas ? c.canvas.width / env.width : 1
    const box = framedBox(f, 9 * k + 2)
    const copy = framedPicture(layer, env, f, box, pixels)
    const time = env.clock * speed
    if (copy) {
      const length = RIPPLE_LENGTH * k
      c.save()
      c.transform(
        f.into.x,
        f.into.y,
        f.along.x,
        f.along.y,
        f.anchor.x,
        f.anchor.y,
      )
      for (let x = 0; x < box.w; x += STRIP) {
        const v = x + box.x
        for (let y = 0; y < box.h; y += SEGMENT) {
          const u = y + box.y + SEGMENT / 2
          const fade = edge.shows(
            f.anchor.x + v * f.into.x + u * f.along.x,
            f.anchor.y + v * f.into.y + u * f.along.y,
          )
          if (fade <= 0) continue
          const wave =
            Math.sin(2 * Math.PI * (v / length - time / 900) + u / (40 * k)) +
            0.5 *
              Math.sin(
                2 * Math.PI * (v / (length * 0.45) - time / 520) - u / (23 * k),
              )
          c.drawImage(
            copy,
            x * pixels,
            y * pixels,
            STRIP * pixels,
            SEGMENT * pixels,
            v,
            y + box.y + WOBBLE * k * amount * wave * fade,
            STRIP + 0.5,
            SEGMENT + 0.5,
          )
        }
      }
      c.restore()
    }
    // The crests: a pale line across the flow over a darker trough just below it.
    c.lineCap = 'round'
    const bend = 3 * k
    const below = 2.6 * k
    for (const p of layer.parts) {
      const a =
        Math.sin(Math.PI * p.l) * Math.min(1, amount) * edge.shows(p.x, p.y)
      if (a <= 0.02) continue
      const ex = f.along.x * p.r * 0.5
      const ey = f.along.y * p.r * 0.5
      const dx = f.into.x * below
      const dy = f.into.y * below
      c.strokeStyle = `rgba(30,60,80,${0.22 * a})`
      c.lineWidth = 1.6 * k + 0.4
      c.beginPath()
      c.moveTo(p.x - ex + dx, p.y - ey + dy)
      c.quadraticCurveTo(
        p.x + dx - f.into.x * bend,
        p.y + dy - f.into.y * bend,
        p.x + ex + dx,
        p.y + ey + dy,
      )
      c.stroke()
      c.strokeStyle = `rgba(255,255,255,${0.6 * a})`
      c.lineWidth = 1.7 * k + 0.4
      c.beginPath()
      c.moveTo(p.x - ex, p.y - ey)
      c.quadraticCurveTo(
        p.x - f.into.x * bend,
        p.y - f.into.y * bend,
        p.x + ex,
        p.y + ey,
      )
      c.stroke()
    }
  },
})
