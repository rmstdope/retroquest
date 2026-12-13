import { describe, expect, it } from 'vitest'
import { MOTION_KINDS } from './motionKinds'
import { createMotionScene } from './roomMotionScene'
import { effectType } from './motionEffects'
import { isSpotKind, madeEffect } from './roomMotion'

/** A scene on a 320 × 180 canvas whose drawing is recorded by a stub 2D context. */
function drawWith(kind: string): void {
  const scene = createMotionScene()
  scene.setSource({
    image: {} as CanvasImageSource,
    width: 320,
    height: 180,
  })
  scene.resize(320, 180, { width: 320, height: 180 })
  const spot = [
    [
      [0.1, 0.1],
      [0.9, 0.1],
      [0.9, 0.9],
      [0.1, 0.9],
    ],
  ]
  const effect = madeEffect({ kind, spot })
  if (!effect?.spot) throw new Error(`${kind} was not made`)
  scene.setEffects(
    effect.spot.map((polygon) => ({
      kind: effect.kind,
      box: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
      polygon,
    })),
    true,
  )
  scene.step(500)
  const noop = (): void => undefined
  const gradient = { addColorStop: noop }
  const ctx = new Proxy(
    {},
    {
      get: (_target, name) =>
        name === 'canvas'
          ? { width: 320 }
          : name.toString().startsWith('create')
            ? () => gradient
            : noop,
      set: () => true,
    },
  ) as unknown as CanvasRenderingContext2D
  scene.draw(ctx)
}

describe('the table of kinds', () => {
  it('names each kind once', () => {
    const names = MOTION_KINDS.map((kind) => kind.type)
    expect(new Set(names).size).toBe(names.length)
  })

  it('makes the manifest reader and the studio list follow the table', () => {
    for (const kind of MOTION_KINDS) {
      expect(effectType(kind.type)?.spot).toBe(kind.spot)
      expect(isSpotKind(kind.type)).toBe(kind.spot)
      expect(madeEffect({ kind: kind.type })?.kind).toBe(kind.type)
    }
  })

  it('says of every kind how it meets the line of its drawn shape', () => {
    const meeting = (edge: (typeof MOTION_KINDS)[number]['edge']): string => {
      if (typeof edge === 'string') return edge
      return edge.clip === false ? 'faded, not clipped' : 'faded'
    }
    const kinds: Record<string, string[]> = {}
    for (const kind of MOTION_KINDS)
      (kinds[meeting(kind.edge)] ??= []).push(kind.type)
    for (const names of Object.values(kinds)) names.sort()
    expect(kinds).toEqual({
      clipped: [
        'bubbles',
        'drips',
        'fire',
        'glints',
        'heathaze',
        'lightshafts',
        'ripples',
        'stars',
        'water',
      ],
      faded: [
        'birds',
        'clouds',
        'current',
        'dust',
        'embers',
        'fireflies',
        'leaves',
        'mist',
        'pulse',
        'rain',
        'shadows',
        'sparkles',
        'sway',
        'waver',
      ],
      'faded, not clipped': ['lightning'],
      spills: ['smoke'],
      'stops-short': ['lampglow', 'moonglow'],
    })
  })

  it.each(MOTION_KINDS.map((kind) => kind.type))(
    'seeds, steps and draws %s in a scene without a switch of its own',
    (kind) => {
      expect(() => drawWith(kind)).not.toThrow()
    },
  )
})
