/** Bubbles: bubbles surfacing and popping on foul water. */
import { defineKind } from '../motionKind'
import { AMOUNT, SPEED } from '../motionSettings'
import {
  distanceToLine,
  insideShape,
  pointPosition,
  rnd,
} from '../motionGeometry'
import {
  BUBBLE_EDGE_CLEARANCE,
  BUBBLE_FILL,
  BUBBLE_HIGHLIGHT,
  BUBBLE_JITTER,
  BUBBLE_RADIUS_MAX,
  BUBBLE_RADIUS_MIN,
  BUBBLE_RIM,
  BUBBLE_SIT_MAX_MS,
  BUBBLE_SIT_MIN_MS,
  BUBBLE_STAGGER_MAX_MS,
  BUBBLE_STAGGER_MIN_MS,
  RING_REACH,
  bubbleGapMs,
  bubbleLook,
  bubbleRingColour,
  bubbleRunSize,
  bubbleSpotCount,
} from '../bubbles'
import type { Layer, Particle } from '../motionKind'

/** The motion tick, in milliseconds (60 frames a second). */
const TICK_MS = 1000 / 60

/** The live bubbles of each bubbles layer; the layer's own specks are the spots they rise at. */
const bubblesOfLayer = new WeakMap<Layer, Particle[]>()

/** The live bubbles of `layer`, made on first use. */
function bubblesOf(layer: Layer): Particle[] {
  let bubbles = bubblesOfLayer.get(layer)
  if (!bubbles) {
    bubbles = []
    bubblesOfLayer.set(layer, bubbles)
  }
  return bubbles
}

/** Bubbles' module: the layer's specks are the spots, `m` the time left to the next run there; the bubbles themselves are kept apart. */
export const bubbles = defineKind({
  type: 'bubbles',
  title: 'Bubbles',
  spot: true,
  edge: 'clipped',
  settings: [AMOUNT, SPEED],
  seed(layer, rect, env, { amount }) {
    bubblesOfLayer.set(layer, [])
    const shape = layer.spec.polygon?.map((p) =>
      pointPosition(p, { width: env.width, height: env.height }, env.picture),
    )
    if (!shape) return
    const clear = Math.min(
      BUBBLE_EDGE_CLEARANCE * env.k(),
      0.25 * Math.min(rect.w, rect.h),
    )
    for (let i = 0; i < bubbleSpotCount(amount); i++)
      for (let tries = 0; tries < 60; tries++) {
        const x = rect.x + rnd() * rect.w
        const y = rect.y + rnd() * rect.h
        if (!insideShape(shape, x, y) || distanceToLine(shape, x, y) < clear)
          continue
        layer.parts.push({
          x,
          y,
          vx: 0,
          vy: 0,
          r: 0,
          l: 0,
          m: rnd() * bubbleGapMs(amount, 1),
          ph: 0,
        })
        break
      }
  },
  tick(layer, _rect, env, _t, { amount, speed }) {
    const k = env.k()
    const live = bubblesOf(layer)
    const dt = TICK_MS * speed
    for (const spot of layer.parts) {
      spot.m -= dt
      if (spot.m > 0) continue
      spot.m = bubbleGapMs(amount, rnd())
      const size = bubbleRunSize(rnd())
      let delay = 0
      for (let i = 0; i < size; i++) {
        live.push({
          x: spot.x + (rnd() - 0.5) * 2 * BUBBLE_JITTER * k,
          y: spot.y + (rnd() - 0.5) * 2 * BUBBLE_JITTER * k,
          vx: delay,
          vy: 0,
          r:
            (BUBBLE_RADIUS_MIN +
              rnd() * (BUBBLE_RADIUS_MAX - BUBBLE_RADIUS_MIN)) *
            k,
          l: 0,
          m:
            BUBBLE_SIT_MIN_MS + rnd() * (BUBBLE_SIT_MAX_MS - BUBBLE_SIT_MIN_MS),
          ph: 0,
        })
        delay +=
          BUBBLE_STAGGER_MIN_MS +
          rnd() * (BUBBLE_STAGGER_MAX_MS - BUBBLE_STAGGER_MIN_MS)
      }
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i]
      if (b.vx > 0) b.vx -= dt
      else b.l += dt
      if (bubbleLook(b.l, b.m) === null) live.splice(i, 1)
    }
  },
  draw(c, layer, _rect, env) {
    const k = env.k()
    for (const b of bubblesOf(layer)) {
      if (b.vx > 0) continue
      const look = bubbleLook(b.l, b.m)
      if (!look) continue
      if (look.scale > 0) {
        const r = b.r * look.scale
        c.fillStyle = BUBBLE_FILL
        c.beginPath()
        c.arc(b.x, b.y, r, 0, 7)
        c.fill()
        c.strokeStyle = BUBBLE_RIM
        c.lineWidth = Math.max(0.8, k)
        c.stroke()
        c.fillStyle = BUBBLE_HIGHLIGHT
        c.beginPath()
        c.arc(b.x - r * 0.35, b.y - r * 0.35, Math.max(0.5, r * 0.22), 0, 7)
        c.fill()
      }
      if (look.ring > 0) {
        const rx = b.r * (1 + (RING_REACH - 1) * look.ring)
        c.strokeStyle = bubbleRingColour(look.ringAlpha)
        c.lineWidth = Math.max(0.8, k)
        c.beginPath()
        c.ellipse(b.x, b.y, rx, rx / 2, 0, 0, 7)
        c.stroke()
      }
    }
  },
})
