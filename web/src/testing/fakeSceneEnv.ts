/**
 * A scene for testing one kind of movement on its own: a 1920 × 1080 canvas
 * showing a 1920 × 1080 picture, with no picture to redraw or sample and no
 * offscreen canvases, and a layer for a drawn spot on it.
 */
import type { Layer, SceneEnv } from '@/lantern/motionKind'
import type { MotionKind } from '@/lantern/roomMotion'
import { settingValue } from '@/lantern/motionEffects'

/** A scene of 1920 × 1080 at time `clock`, with nothing to redraw or sample. */
export function fakeSceneEnv(clock = 0): SceneEnv {
  return {
    width: 1920,
    height: 1080,
    picture: { width: 1920, height: 1080 },
    source: null,
    clock,
    layers: [],
    unit: () => 1,
    cover: () => 1,
    k: () => 1,
    setting: (layer: Layer, id: string): number =>
      settingValue(layer.spec.kind, layer.spec.settings, id),
    pictureColours: () => null,
    scratchContext: () => null,
    maskContext: () => null,
  }
}

/** A layer of `kind` on the shape with corners `polygon` (picture fractions), its rectangle the shape's bounds. */
export function spotLayer(
  kind: MotionKind,
  polygon: [number, number][],
  settings?: Record<string, number>,
): Layer {
  const xs = polygon.map((p) => p[0])
  const ys = polygon.map((p) => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  const width = Math.max(...xs) - x
  const height = Math.max(...ys) - y
  return {
    key: kind,
    spec: {
      kind,
      settings,
      box: { x, y, width, height },
      polygon: polygon.map(([px, py]) => ({ x: px, y: py })),
    },
    rect: { x: x * 1920, y: y * 1080, w: width * 1920, h: height * 1080 },
    points: null,
    alpha: 1,
    target: 1,
    parts: [],
    ticks: 0,
    warm: false,
  }
}
