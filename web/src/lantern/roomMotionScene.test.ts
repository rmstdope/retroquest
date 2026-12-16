import { afterEach, describe, expect, it, vi } from 'vitest'
import { boxRect, createMotionScene, pointPosition } from './roomMotionScene'
import type { AreaBox, MotionKind } from './roomMotion'
import { seedRandom } from '@/testing/seededRandom'
import { BUBBLE_HIGHLIGHT } from './bubbles'

const PICTURE = { width: 1920, height: 1080 }
const BOX: AreaBox = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }

/** A scene of a canvas `w` × `h` over a 16:9 picture. */
function sceneOf(w: number, h: number) {
  const scene = createMotionScene()
  scene.resize(w, h, PICTURE)
  return scene
}

/** A canvas call nobody looks at. A plain function, since a `vi.fn()` for each of the thousands of calls a scene draws costs seconds. */
const noop = (): void => {}
/** A gradient that accepts its colour stops. */
const GRADIENT = { addColorStop: noop }

/** A 2D context that records nothing and accepts everything. */
function fakeContext(
  extra: Record<string, unknown> = {},
): CanvasRenderingContext2D {
  const target = {
    createRadialGradient: () => GRADIENT,
    ...extra,
  } as Record<string, unknown>
  return new Proxy(target, {
    get: (t, key: string) => t[key] ?? noop,
    set: () => true,
  }) as unknown as CanvasRenderingContext2D
}

describe('pointPosition', () => {
  it('maps a picture fraction onto a canvas that shows the whole picture', () => {
    expect(
      pointPosition({ x: 0.5, y: 0.25 }, { width: 960, height: 540 }, PICTURE),
    ).toEqual({ x: 480, y: 135 })
  })

  it('maps through the trim, and may land outside the canvas', () => {
    const at = pointPosition(
      { x: 0.9, y: 0.5 },
      { width: 300, height: 400 },
      PICTURE,
    )
    // Drawn 711.1 wide, 205.6 cut off at the left.
    expect(at.x).toBeCloseTo(-205.5556 + 0.9 * 711.1111, 3)
    expect(at.x).toBeGreaterThan(300)
    expect(at.y).toBe(200)
  })
})

describe('boxRect', () => {
  it('is the box in canvas pixels when the picture fits the canvas', () => {
    expect(boxRect(BOX, { width: 1280, height: 720 }, PICTURE)).toEqual({
      x: 320,
      y: 180,
      w: 640,
      h: 360,
    })
  })

  it('follows the trimmed fit on a tall canvas', () => {
    // 360 × 640: the picture is 1138 wide, 389 trimmed each side; the box starts 104 left of the canvas and is cut off at both its edges.
    const rect = boxRect(BOX, { width: 360, height: 640 }, PICTURE)
    expect(rect?.y).toBeCloseTo(160)
    expect(rect?.h).toBeCloseTo(320)
    expect(rect?.x).toBe(0)
    expect(rect?.w).toBeCloseTo(360)
  })

  it('is null when the box is trimmed off the picture entirely', () => {
    const left: AreaBox = { x: 0, y: 0, width: 0.1, height: 0.5 }
    expect(boxRect(left, { width: 360, height: 640 }, PICTURE)).toBeNull()
  })
})

describe('a scene', () => {
  afterEach(() => vi.restoreAllMocks())

  it('has nothing to run until it is given movement', () => {
    expect(sceneOf(1280, 720).isEmpty()).toBe(true)
  })

  it('makes a few specks, scaled to the size of the picture', () => {
    const large = sceneOf(1280, 720)
    large.setEffects([{ kind: 'dust' }], true)
    const small = sceneOf(360, 200)
    small.setEffects([{ kind: 'dust' }], true)
    expect(large.count('dust')).toBe(16)
    expect(small.count('dust')).toBeGreaterThanOrEqual(1)
    expect(small.count('dust')).toBeLessThan(large.count('dust') / 4)
  })

  it('lets at most a couple of leaves fall at a time', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind: 'leaves' }], true)
    let most = 0
    for (let i = 0; i < 3000; i++) {
      scene.step(16.7)
      most = Math.max(most, scene.count('leaves'))
    }
    expect(most).toBeGreaterThan(0)
    expect(most).toBeLessThanOrEqual(2)
  })

  it('is already under way when a room is entered', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind: 'water', box: BOX }], true)
    expect(scene.count('water')).toBeGreaterThan(0)
    const fresh = sceneOf(1280, 720)
    fresh.setEffects([{ kind: 'water', box: BOX }], false)
    expect(fresh.count('water')).toBe(0)
  })

  it('makes nothing of a spot that is trimmed off the picture', () => {
    const scene = sceneOf(360, 640)
    scene.setEffects(
      [{ kind: 'water', box: { x: 0, y: 0, width: 0.1, height: 0.5 } }],
      true,
    )
    for (let i = 0; i < 200; i++) scene.step(16.7)
    expect(scene.count('water')).toBe(0)
  })

  it('fades what no longer applies out over about a second, then is empty', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind: 'dust' }], true)
    scene.setEffects([], false)
    scene.step(500)
    expect(scene.isEmpty()).toBe(false)
    scene.step(600)
    expect(scene.isEmpty()).toBe(true)
  })

  it('calls back a layer that is wanted again instead of doubling it', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind: 'dust' }], true)
    scene.setEffects([], false)
    scene.setEffects([{ kind: 'dust' }], false)
    expect(scene.count('dust')).toBe(16)
  })

  it('draws every kind without a fault', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects(
      [
        { kind: 'dust' },
        { kind: 'leaves' },
        { kind: 'embers' },
        { kind: 'fireflies' },
        { kind: 'mist' },
        { kind: 'rain' },
        { kind: 'water', box: BOX },
        { kind: 'fire', box: BOX },
        { kind: 'smoke', box: BOX },
      ],
      true,
    )
    for (let i = 0; i < 400; i++) {
      scene.step(16.7)
      scene.draw(fakeContext())
    }
    expect(scene.isEmpty()).toBe(false)
  })

  it('lays a spot again where the picture now is when it is resized', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind: 'water', box: BOX }], true)
    scene.resize(360, 640, PICTURE)
    for (let i = 0; i < 200; i++) scene.step(16.7)
    expect(scene.count('water')).toBeGreaterThan(0)
  })

  it('is no more crowded with embers or leaves on a small picture than on a large one', () => {
    for (const kind of ['embers', 'leaves'] as const) {
      /** Specks live at a time for each full 1280 × 720 of picture, on the same rolls every run. */
      const density = (w: number, h: number): number => {
        seedRandom()
        const scene = sceneOf(w, h)
        scene.setEffects([{ kind }], true)
        const ticks = 20000
        let sum = 0
        for (let i = 0; i < ticks; i++) {
          scene.step(16.7)
          sum += scene.count(kind)
        }
        return sum / ticks / ((w * h) / (1280 * 720))
      }
      const small = density(390, 219)
      expect(small, kind).toBeGreaterThan(0)
      expect(small, kind).toBeLessThan(density(1280, 720) * 1.1)
    }
  })

  it('starts every mist blob inside the canvas, on a large one too', () => {
    const scene = sceneOf(2560, 1440)
    scene.setEffects([{ kind: 'mist' }], true)
    const arc = vi.fn()
    scene.draw(fakeContext({ arc }))
    expect(arc.mock.calls.length).toBeGreaterThan(6)
    for (const call of arc.mock.calls) expect(call[1]).toBeLessThanOrEqual(1440)
  })
})

describe('the settings of an effect', () => {
  /** The scene with one effect run for `ticks` ticks of 1/60 s, from empty. */
  function run(
    kind: MotionKind,
    settings: Record<string, number> | undefined,
    ticks: number,
    box?: AreaBox,
  ) {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind, settings, box }], false)
    for (let i = 0; i < ticks; i++) scene.step(1000 / 60)
    return scene
  }

  it('plays at the old amounts when no settings are given or all are at their defaults', () => {
    for (const kind of ['dust', 'fireflies', 'mist'] as const)
      expect(run(kind, { amount: 1, speed: 1 }, 5).count(kind)).toBe(
        run(kind, undefined, 5).count(kind),
      )
    expect(run('dust', undefined, 5).count('dust')).toBe(16)
  })

  it('has more specks for a bigger amount and none for amount 0', () => {
    expect(run('dust', { amount: 2 }, 5).count('dust')).toBe(32)
    expect(run('dust', { amount: 0 }, 5).count('dust')).toBe(0)
  })

  it('spawns embers, smoke and water more often for a bigger amount', () => {
    for (const kind of ['embers', 'smoke', 'water'] as const) {
      const few = run(kind, { amount: 0.5 }, 300, BOX).count(kind)
      const many = run(kind, { amount: 2 }, 300, BOX).count(kind)
      expect(many, kind).toBeGreaterThan(few)
      expect(run(kind, { amount: 0 }, 300, BOX).count(kind)).toBe(0)
    }
  })

  it('draws a spot inside its drawn shape only', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects(
      [
        {
          kind: 'fire',
          box: BOX,
          polygon: [
            { x: 0.25, y: 0.25 },
            { x: 0.75, y: 0.25 },
            { x: 0.5, y: 0.75 },
          ],
        },
      ],
      true,
    )
    const clip = vi.fn()
    scene.draw(fakeContext({ clip }))
    expect(clip).toHaveBeenCalled()
  })

  it('leaves smoke unclipped, as it always was, and clips the other spots to their shape', () => {
    const polygon = [
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.25 },
      { x: 0.5, y: 0.75 },
    ]
    for (const [kind, clips] of [
      ['smoke', false],
      ['fire', true],
    ] as const) {
      const scene = sceneOf(1280, 720)
      scene.setEffects([{ kind, box: BOX, polygon }], true)
      const clip = vi.fn()
      scene.draw(fakeContext({ clip }))
      expect(clip.mock.calls.length > 0, kind).toBe(clips)
    }
  })

  it('lays an effect anew when a setting changes', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects([{ kind: 'dust', settings: { amount: 1 } }], true)
    scene.setEffects([{ kind: 'dust', settings: { amount: 2 } }], true)
    expect(scene.count('dust')).toBe(32)
  })
})

describe("the title picture's kinds", () => {
  const POLYGON = [
    { x: 0.25, y: 0.25 },
    { x: 0.75, y: 0.25 },
    { x: 0.5, y: 0.75 },
  ]
  const MARK = { x: 0.5, y: 0.3 }
  const SPOT = { box: { ...BOX, mark: MARK }, polygon: POLYGON }
  const KINDS = [
    'ripples',
    'heathaze',
    'glints',
    'clouds',
    'stars',
    'moonglow',
  ] as const

  /** A source picture for the ripples to redraw. */
  const SOURCE = { image: {} as CanvasImageSource, width: 1920, height: 1080 }

  /** A scene of the kinds in `kinds` with `settings`, run for `ticks`. */
  function run(
    kinds: readonly MotionKind[],
    settings: Record<string, number> | undefined,
    ticks: number,
  ) {
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects(
      kinds.map((kind) => ({ kind, settings, ...SPOT })),
      true,
    )
    for (let i = 0; i < ticks; i++) scene.step(1000 / 60)
    return scene
  }

  it('runs and draws every one, clipped to its drawn shape, without a fault', () => {
    const scene = run(KINDS, undefined, 400)
    const clip = vi.fn()
    for (let i = 0; i < 60; i++) {
      scene.step(16.7)
      scene.draw(fakeContext({ clip }))
    }
    expect(scene.isEmpty()).toBe(false)
    expect(clip).toHaveBeenCalled()
  })

  it('has specks for glints, stars and clouds, more for a bigger amount and none for amount 0', () => {
    for (const kind of ['glints', 'stars', 'clouds'] as const) {
      const normal = run([kind], undefined, 3).count(kind)
      expect(normal, kind).toBeGreaterThan(0)
      expect(run([kind], { amount: 2 }, 3).count(kind), kind).toBeGreaterThan(
        normal,
      )
      expect(run([kind], { amount: 0 }, 3).count(kind), kind).toBe(0)
    }
  })

  it('lets the water fall denser at amount 5 than at amount 3', () => {
    const at3 = run(['water'], { amount: 3 }, 20).count('water')
    const at5 = run(['water'], { amount: 5 }, 20).count('water')
    expect(at5).toBeGreaterThan(at3)
  })

  it('redraws the picture for the ripples only when it has the picture', () => {
    for (const [source, drawn] of [
      [SOURCE, true],
      [null, false],
    ] as const) {
      const scene = sceneOf(1280, 720)
      scene.setSource(source)
      scene.setEffects([{ kind: 'ripples', ...SPOT }], true)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      expect(drawImage.mock.calls.length > 0).toBe(drawn)
    }
  })

  it('draws the patches that are on over the picture in every strip of the ripples and the heat haze', () => {
    const patch = { name: 'patch' } as unknown as CanvasImageSource
    for (const kind of ['ripples', 'heathaze'] as const) {
      const scene = sceneOf(1280, 720)
      scene.setSource({ ...SOURCE, patches: () => [patch] })
      scene.setEffects([{ kind, ...SPOT }], true)
      scene.step(500)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      const strips = drawImage.mock.calls.filter((c) => c[0] === SOURCE.image)
      const patched = drawImage.mock.calls.filter((c) => c[0] === patch)
      expect(strips.length, kind).toBeGreaterThan(0)
      expect(patched.length, kind).toBe(strips.length)
      expect(patched[0].slice(1), kind).toEqual(strips[0].slice(1))
    }
  })

  it('cuts a patch at its own pixel size, not the size it is shown at, and reads the patches once a frame', () => {
    const patch = {
      width: 1050,
      height: 700,
      naturalWidth: 3840,
      naturalHeight: 2160,
    } as unknown as CanvasImageSource
    for (const kind of ['ripples', 'heathaze'] as const) {
      const scene = sceneOf(1280, 720)
      const patches = vi.fn(() => [patch])
      scene.setSource({ ...SOURCE, patches })
      scene.setEffects([{ kind, ...SPOT }], true)
      scene.step(500)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      const strip = drawImage.mock.calls.find((c) => c[0] === SOURCE.image)
      const cut = drawImage.mock.calls.find((c) => c[0] === patch)
      expect(cut?.[2], kind).toBeCloseTo((strip?.[2] as number) * 2, 5)
      expect(cut?.[4], kind).toBeCloseTo((strip?.[4] as number) * 2, 5)
      expect(patches, kind).toHaveBeenCalledTimes(1)
    }
  })

  it('draws the ripples under the glints, whatever order the manifest lists them in', () => {
    const scene = run(['glints', 'ripples'], undefined, 400)
    const calls: string[] = []
    const log = (name: string) => (): void => {
      calls.push(name)
    }
    scene.draw(
      fakeContext({
        drawImage: log('drawImage'),
        fillRect: log('fillRect'),
        stroke: log('stroke'),
      }),
    )
    const lastRipple = calls.lastIndexOf('drawImage')
    const firstGlint = calls.findIndex((c) => c !== 'drawImage')
    expect(lastRipple).toBeGreaterThanOrEqual(0)
    expect(firstGlint).toBeGreaterThan(lastRipple)
  })

  it('stills the ripples at amount 0', () => {
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects(
      [{ kind: 'ripples', settings: { amount: 0 }, ...SPOT }],
      true,
    )
    const drawImage = vi.fn()
    scene.draw(fakeContext({ drawImage }))
    expect(drawImage).not.toHaveBeenCalled()
  })

  it('redraws the picture for the heat haze only with the picture, a shape and an amount above 0', () => {
    for (const [source, amount, drawn] of [
      [SOURCE, 1, true],
      [null, 1, false],
      [SOURCE, 0, false],
    ] as const) {
      const scene = sceneOf(1280, 720)
      scene.setSource(source)
      scene.setEffects(
        [{ kind: 'heathaze', settings: { amount }, ...SPOT }],
        true,
      )
      for (let i = 0; i < 30; i++) scene.step(1000 / 60)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      expect(drawImage.mock.calls.length > 0, `${amount}`).toBe(drawn)
    }
  })

  it('pushes the haze sideways more near the bottom of its shape than near the top', () => {
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'heathaze', ...SPOT }], true)
    scene.step(500)
    const drawImage = vi.fn()
    scene.draw(fakeContext({ drawImage }))
    const rows = drawImage.mock.calls.map((c) => ({
      sx: c[1] as number,
      dx: c[5] as number,
      dy: c[6] as number,
    }))
    expect(rows.length).toBeGreaterThan(10)
    const ys = rows.map((r) => r.dy)
    const middle = (Math.min(...ys) + Math.max(...ys)) / 2
    const spread = (list: typeof rows): number =>
      Math.max(...list.map((r) => Math.abs(r.dx - (r.sx * 1280) / 1920)))
    expect(spread(rows.filter((r) => r.dy > middle))).toBeGreaterThan(
      spread(rows.filter((r) => r.dy <= middle)),
    )
  })

  describe('the haze at the edges of its shape', () => {
    /** Each strip drawn for a haze shape of `box` (picture fractions) on a canvas of `size`: where it lies and the most it was pushed over a few seconds. */
    function drawn(
      box: { x: number; y: number; width: number; height: number },
      size: [number, number],
    ): { push: number; x: number; y: number }[] {
      const polygon = [
        { x: box.x, y: box.y },
        { x: box.x + box.width, y: box.y },
        { x: box.x + box.width, y: box.y + box.height },
        { x: box.x, y: box.y + box.height },
      ]
      const scene = sceneOf(size[0], size[1])
      scene.setSource(SOURCE)
      scene.setEffects([{ kind: 'heathaze', box, polygon }], true)
      const cover = Math.max(size[0] / 1920, size[1] / 1080)
      const left = (size[0] - 1920 * cover) / 2
      let worst: { push: number; x: number; y: number }[] = []
      for (let t = 0; t < 40; t++) {
        scene.step(70)
        const calls: number[][] = []
        const drawImage = (...a: number[]): void => {
          calls.push(a)
        }
        scene.draw(fakeContext({ drawImage }))
        worst = calls.map((c, i) => ({
          push: Math.max(
            Math.abs(c[5] - (left + c[1] * cover)),
            worst[i]?.push ?? 0,
          ),
          x: c[5],
          y: c[6],
        }))
      }
      return worst
    }
    /** The most any of `list` was pushed. */
    const most = (list: { push: number }[]): number =>
      Math.max(0, ...list.map((r) => r.push))
    const MID = { x: 0.3, y: 0.2, width: 0.4, height: 0.7 }

    it('fades the sides of a shape in the middle of the picture, and keeps a side on the picture edge strong', () => {
      for (const size of [
        [1280, 720],
        [1280, 900],
      ] as [number, number][]) {
        const inside = drawn(MID, size)
        const left = Math.min(...inside.map((r) => r.x))
        expect(
          most(inside.filter((r) => r.x < left + 20)),
          `${size}`,
        ).toBeLessThan(0.3 * most(inside))
        const atEdge = drawn({ ...MID, x: 0 }, size)
        expect(most(atEdge.filter((r) => r.x < 20)), `${size}`).toBeGreaterThan(
          0.5 * most(atEdge),
        )
      }
    })

    it('fades the last rows of a shape in the middle of the picture, but not one that reaches the picture bottom', () => {
      const lastRows =
        (list: { y: number }[]) =>
        (r: { y: number }): boolean =>
          r.y > Math.max(...list.map((s) => s.y)) - 8
      const inside = drawn(MID, [1280, 720])
      expect(most(inside.filter(lastRows(inside)))).toBeLessThan(
        0.25 * most(inside),
      )
      const grounded = drawn({ ...MID, y: 0.3 }, [1280, 720])
      expect(most(grounded.filter(lastRows(grounded)))).toBeGreaterThan(
        0.5 * most(grounded),
      )
    })
  })

  it('cuts no column edges into the heat haze: each column meets the next without a jump', () => {
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'heathaze', ...SPOT }], true)
    let compared = 0
    let pushedApart = 0
    for (let t = 0; t < 20; t++) {
      scene.step(70)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      const columns = drawImage.mock.calls.map((c) => ({
        sx: c[1] as number,
        sw: c[3] as number,
        dx: c[5] as number,
        dy: c[6] as number,
        dw: c[7] as number,
      }))
      for (let i = 1; i < columns.length; i++) {
        const before = columns[i - 1]
        const next = columns[i]
        if (next.dy !== before.dy) continue
        // Where the column before puts the painting that the next one starts with.
        const met = before.dx + ((next.sx - before.sx) / before.sw) * before.dw
        expect(met).toBeCloseTo(next.dx, 6)
        expect(before.dx + before.dw).toBeGreaterThanOrEqual(next.dx)
        compared++
        if (Math.abs(next.dx - (next.sx * 1280) / 1920) > 1) pushedApart++
      }
    }
    expect(compared).toBeGreaterThan(100)
    expect(pushedApart).toBeGreaterThan(0)
  })

  it('leaves no step in the heat haze between one row and the next', () => {
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'heathaze', ...SPOT }], true)
    /** Where one column of one row lands on the canvas: its two sides at its top and at its bottom. */
    interface Strip {
      sx: number
      top: number
      topSides: number[]
      bottomSides: number[]
    }
    let worst = 0
    let compared = 0
    for (let t = 0; t < 20; t++) {
      scene.step(70)
      const strips: Strip[] = []
      // Follow the canvas's sideways shear, x' = x + shear·y + shift.
      let shear = 0
      let shift = 0
      const saved: [number, number][] = []
      scene.draw(
        fakeContext({
          save: () => saved.push([shear, shift]),
          restore: () => {
            ;[shear, shift] = saved.pop() ?? [0, 0]
          },
          transform: (
            a: number,
            b: number,
            c: number,
            d: number,
            e: number,
            f: number,
          ) => {
            expect([a, b, d, f]).toEqual([1, 0, 1, 0])
            shift += e
            shear += c
          },
          drawImage: (...call: number[]) => {
            const [, sx, , , , dx, dy, dw] = call
            const at = (y: number): number[] =>
              [dx, dx + dw].map((x) => x + shear * y + shift)
            // A row is 4 pixels high; what is drawn past that lies under the next.
            strips.push({
              sx,
              top: dy,
              topSides: at(dy),
              bottomSides: at(dy + 4),
            })
          },
        }),
      )
      for (const upper of strips) {
        const lower = strips.find(
          (s) => s.sx === upper.sx && Math.abs(s.top - upper.top - 4) < 1e-6,
        )
        if (!lower) continue
        upper.bottomSides.forEach((x, side) => {
          worst = Math.max(worst, Math.abs(x - lower.topSides[side]))
        })
        compared++
      }
    }
    expect(compared).toBeGreaterThan(100)
    // A column leans as one, so where its two sides differ about a pixel is
    // left over; straight rows jumped by more than four.
    expect(worst).toBeLessThan(1.5)
  })

  it('draws the heat haze under the glints, whatever order the manifest lists them in', () => {
    const scene = run(['glints', 'heathaze'], undefined, 400)
    const calls: string[] = []
    const log = (name: string) => (): void => {
      calls.push(name)
    }
    scene.draw(
      fakeContext({
        drawImage: log('drawImage'),
        fillRect: log('fillRect'),
        stroke: log('stroke'),
      }),
    )
    expect(calls.lastIndexOf('drawImage')).toBeLessThan(
      calls.findIndex((c) => c !== 'drawImage'),
    )
  })

  it("draws the moon's glow with the mark as its centre and shows nothing at amount 0", () => {
    for (const [amount, drawn] of [
      [1, true],
      [0, false],
    ] as const) {
      const scene = sceneOf(1280, 720)
      scene.setEffects(
        [{ kind: 'moonglow', settings: { amount }, ...SPOT }],
        true,
      )
      const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
      scene.draw(fakeContext({ createRadialGradient }))
      expect(createRadialGradient.mock.calls.length > 0).toBe(drawn)
      if (drawn) {
        const [x, y] = createRadialGradient.mock.calls[0] as unknown as number[]
        expect(x).toBeCloseTo(640)
        expect(y).toBeCloseTo(216)
      }
    }
  })

  it("fades the moon's glow to nothing inside the drawn shape at every amount", () => {
    for (const amount of [0.5, 1, 2, 3]) {
      const scene = sceneOf(1280, 720)
      scene.setEffects(
        [{ kind: 'moonglow', settings: { amount }, ...SPOT }],
        true,
      )
      const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
      scene.draw(fakeContext({ createRadialGradient }))
      const [x, y, , , , radius] = createRadialGradient.mock
        .calls[0] as unknown as number[]
      const edge = nearestEdge(x, y)
      expect(radius).toBeLessThan(edge)
    }
  })

  it("keeps the moon's glow growing with its amount where the shape allows", () => {
    const radiusAt = (amount: number, mark: { x: number; y: number }) => {
      const scene = sceneOf(1280, 720)
      scene.setEffects(
        [
          {
            kind: 'moonglow',
            settings: { amount },
            ...SPOT,
            box: { ...BOX, mark },
          },
        ],
        true,
      )
      const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
      scene.draw(fakeContext({ createRadialGradient }))
      return createRadialGradient.mock.calls[0] as unknown as number[]
    }
    const middle = { x: 0.5, y: 0.45 }
    expect(radiusAt(0.05, middle)[5]).toBeLessThan(radiusAt(0.1, middle)[5])
    expect(radiusAt(0.05, middle)[5]).toBeCloseTo(16)
  })

  it("never lets the moon's glow start beyond where it ends, next to an edge", () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects(
      [
        {
          kind: 'moonglow',
          settings: { amount: 3 },
          ...SPOT,
          box: { ...BOX, mark: { x: 0.5, y: 0.2501 } },
        },
      ],
      true,
    )
    const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
    scene.draw(fakeContext({ createRadialGradient }))
    const [, , inner, , , outer] = createRadialGradient.mock
      .calls[0] as unknown as number[]
    expect(outer).toBeGreaterThan(inner)
  })

  it("keeps the moon's glow inside the drawn shape at every amount when its mark lies outside it", () => {
    for (const amount of [0.5, 1, 2, 3]) {
      const scene = sceneOf(1280, 720)
      scene.setEffects(
        [
          {
            kind: 'moonglow',
            settings: { amount },
            ...SPOT,
            box: { ...BOX, mark: { x: 0.9, y: 0.3 } },
          },
        ],
        true,
      )
      const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
      scene.draw(fakeContext({ createRadialGradient }))
      const [x, y, , , , radius] = createRadialGradient.mock
        .calls[0] as unknown as number[]
      expect(insidePolygon(x, y)).toBe(true)
      expect(radius).toBeLessThan(nearestEdge(x, y))
    }
  })

  it("keeps the moon's glow inside its rectangle at every amount when its mark lies outside it", () => {
    for (const amount of [0.5, 1, 2, 3]) {
      const scene = sceneOf(1280, 720)
      scene.setEffects(
        [
          {
            kind: 'moonglow',
            settings: { amount },
            box: { ...BOX, mark: { x: 0.9, y: 0.3 } },
          },
        ],
        true,
      )
      const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
      scene.draw(fakeContext({ createRadialGradient }))
      const [x, y, , , , radius] = createRadialGradient.mock
        .calls[0] as unknown as number[]
      const rect = { x: 320, y: 180, w: 640, h: 360 }
      const edge = Math.min(
        x - rect.x,
        rect.x + rect.w - x,
        y - rect.y,
        rect.y + rect.h - y,
      )
      expect(edge).toBeGreaterThan(0)
      expect(radius).toBeLessThan(edge)
    }
  })

  it('draws no glow when both the mark and the middle of its rectangle lie outside a hollow shape', () => {
    const scene = sceneOf(1280, 720)
    scene.setEffects(
      [
        {
          kind: 'moonglow',
          settings: { amount: 2 },
          box: { ...BOX, mark: { x: 0.9, y: 0.3 } },
          polygon: [
            { x: 0.25, y: 0.25 },
            { x: 0.75, y: 0.25 },
            { x: 0.75, y: 0.35 },
            { x: 0.35, y: 0.35 },
            { x: 0.35, y: 0.75 },
            { x: 0.25, y: 0.75 },
          ],
        },
      ],
      true,
    )
    const createRadialGradient = vi.fn(() => ({ addColorStop: vi.fn() }))
    scene.draw(fakeContext({ createRadialGradient }))
    expect(createRadialGradient).not.toHaveBeenCalled()
  })

  /** Whether (x, y) lies inside the title polygon on a 1280 by 720 canvas. */
  function insidePolygon(x: number, y: number): boolean {
    const points = POLYGON.map((p) => ({ x: p.x * 1280, y: p.y * 720 }))
    let inside = false
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]
      if (
        a.y > y !== b.y > y &&
        x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)
      )
        inside = !inside
    })
    return inside
  }

  /** The distance from (x, y) to the nearest side of the title polygon on a 1280 by 720 canvas, cover-fitted like the scene's picture. */
  function nearestEdge(x: number, y: number): number {
    const points = POLYGON.map((p) => ({ x: p.x * 1280, y: p.y * 720 }))
    let best = Infinity
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const u = Math.max(
        0,
        Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)),
      )
      best = Math.min(best, Math.hypot(x - a.x - u * dx, y - a.y - u * dy))
    })
    return best
  }

  it('moves the clouds across the picture', () => {
    const scene = run(['clouds'], undefined, 1)
    const before = JSON.stringify(
      (() => {
        const fills: number[] = []
        scene.draw(
          fakeContext({
            createRadialGradient: (x: number) => {
              fills.push(x)
              return { addColorStop: vi.fn() }
            },
          }),
        )
        return fills
      })(),
    )
    for (let i = 0; i < 120; i++) scene.step(1000 / 60)
    const after = JSON.stringify(
      (() => {
        const fills: number[] = []
        scene.draw(
          fakeContext({
            createRadialGradient: (x: number) => {
              fills.push(x)
              return { addColorStop: vi.fn() }
            },
          }),
        )
        return fills
      })(),
    )
    expect(after).not.toBe(before)
  })
})

describe('a spot drawn as several shapes', () => {
  /** Two triangles that split one box between them. */
  const UPPER = [
    { x: 0.25, y: 0.25 },
    { x: 0.75, y: 0.25 },
    { x: 0.25, y: 0.75 },
  ]
  const LOWER = [
    { x: 0.75, y: 0.25 },
    { x: 0.75, y: 0.75 },
    { x: 0.25, y: 0.75 },
  ]

  it('plays each shape as its own layer, even when they share a box', () => {
    const one = sceneOf(960, 540)
    one.setEffects([{ kind: 'smoke', box: BOX, polygon: UPPER }], true)
    const two = sceneOf(960, 540)
    two.setEffects(
      [
        { kind: 'smoke', box: BOX, polygon: UPPER },
        { kind: 'smoke', box: BOX, polygon: LOWER },
      ],
      true,
    )
    expect(two.count('smoke')).toBe(2 * one.count('smoke'))
  })

  it('lays a shape anew when its corners move inside the same box', () => {
    const scene = sceneOf(960, 540)
    scene.setEffects([{ kind: 'fire', box: BOX, polygon: UPPER }], true)
    scene.setEffects([{ kind: 'fire', box: BOX, polygon: LOWER }], true)
    const corners: string[] = []
    const record =
      (name: string) =>
      (x: number, y: number): void => {
        corners.push(`${name} ${x},${y}`)
      }
    scene.draw(
      fakeContext({ moveTo: record('moveTo'), lineTo: record('lineTo') }),
    )
    // LOWER's corner at (0.75, 0.75) of the picture, which UPPER does not have.
    expect(corners).toContain('lineTo 720,405')
  })
})

describe('a floating kind drawn inside a shape', () => {
  afterEach(() => vi.restoreAllMocks())

  type Corner = { x: number; y: number }
  /** A rectangle of the picture, as the four corners a drawn shape has. */
  function rectangle(x0: number, y0: number, x1: number, y1: number): Corner[] {
    return [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ]
  }
  /** The box around some corners, as a spot spec carries it. */
  function boxOf(points: Corner[]): AreaBox {
    const xs = points.map((p) => p.x)
    const ys = points.map((p) => p.y)
    const x = Math.min(...xs)
    const y = Math.min(...ys)
    return {
      x,
      y,
      width: Math.max(...xs) - x,
      height: Math.max(...ys) - y,
    }
  }
  /** What a floating kind drawn in `polygon` plays. */
  function drawnIn(
    kind: MotionKind,
    polygon: Corner[],
    settings?: Record<string, number>,
  ) {
    return {
      kind,
      box: boxOf(polygon),
      polygon,
      ...(settings ? { settings } : {}),
    }
  }
  /** The right-hand strip of the title screen, a quarter of the picture. */
  const QUARTER = rectangle(0.5, 0, 1, 0.5)
  /** The canvas and the picture are both 16:9, so a picture fraction is this many canvas pixels. */
  const W = 1280
  const H = 720

  /** Where, in canvas pixels, a speck of `kind` is drawn, and at what alpha, over some seconds. */
  function watch(
    scene: ReturnType<typeof sceneOf>,
    kind: MotionKind,
    seconds: number,
  ): { x: number; y: number; alpha: number }[] {
    const seen: { x: number; y: number; alpha: number }[] = []
    let alpha = 1
    const at = (x: number, y: number): void => {
      seen.push({ x, y, alpha })
    }
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, key: string) => {
        if (key === 'arc') return (x: number, y: number) => at(x, y)
        if (key === 'translate')
          return (x: number, y: number) => {
            if (kind === 'leaves') at(x, y)
          }
        if (key === 'fillRect')
          return (x: number, y: number, w: number, h: number) => {
            if (kind === 'fireflies') at(x + w / 2, y + h / 2)
          }
        if (key === 'createRadialGradient') return () => GRADIENT
        return t[key] ?? noop
      },
      set: (t, key: string, value: unknown) => {
        if (key === 'globalAlpha') alpha = Number(value)
        t[key] = value
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    for (let i = 0; i < seconds * 20; i++) {
      scene.step(50)
      scene.draw(ctx)
    }
    return seen
  }

  it('holds the density it has over the whole picture, by the size of the shape', () => {
    const whole = sceneOf(W, H)
    whole.setEffects([{ kind: 'dust' }], true)
    const quarter = sceneOf(W, H)
    quarter.setEffects([drawnIn('dust', QUARTER)], true)
    expect(whole.count('dust')).toBe(16)
    expect(quarter.count('dust')).toBe(4)
    const strip = sceneOf(W, H)
    strip.setEffects([drawnIn('fireflies', QUARTER, { amount: 3 })], true)
    expect(strip.count('fireflies')).toBe(7)
  })

  it('counts the area a shape encloses, not the box around it', () => {
    const triangle = [
      { x: 0.5, y: 0 },
      { x: 1, y: 0 },
      { x: 0.5, y: 0.5 },
    ]
    const scene = sceneOf(W, H)
    scene.setEffects([drawnIn('dust', triangle)], true)
    expect(scene.count('dust')).toBe(2)
  })

  it('keeps a speck in a small shape, and none at amount 0', () => {
    const small = rectangle(0.5, 0.5, 0.52, 0.52)
    for (const kind of ['dust', 'fireflies', 'mist'] as const) {
      const scene = sceneOf(W, H)
      scene.setEffects([drawnIn(kind, small)], true)
      expect(scene.count(kind)).toBeGreaterThanOrEqual(1)
      const none = sceneOf(W, H)
      none.setEffects([drawnIn(kind, QUARTER, { amount: 0 })], true)
      expect(none.count(kind)).toBe(0)
    }
  })

  it('shares the amount between several shapes by their size', () => {
    const one = sceneOf(W, H)
    one.setEffects([drawnIn('dust', rectangle(0, 0, 1, 0.5))], true)
    const two = sceneOf(W, H)
    two.setEffects(
      [
        drawnIn('dust', rectangle(0, 0, 0.5, 0.5)),
        drawnIn('dust', rectangle(0.5, 0, 1, 0.5)),
      ],
      true,
    )
    expect(two.count('dust')).toBe(one.count('dust'))
  })

  it('keeps every speck inside the shape for as long as it plays', () => {
    const shape = rectangle(0.55, 0.2, 0.95, 0.8)
    const x0 = 0.55 * W
    const x1 = 0.95 * W
    const y0 = 0.2 * H
    const y1 = 0.8 * H
    for (const kind of [
      'dust',
      'fireflies',
      'mist',
      'leaves',
      'embers',
    ] as const) {
      const scene = sceneOf(W, H)
      scene.setEffects([drawnIn(kind, shape, { amount: 3 })], true)
      const seen = watch(scene, kind, 30)
      expect(seen.length, kind).toBeGreaterThan(0)
      for (const p of seen) {
        expect(p.x, kind).toBeGreaterThanOrEqual(x0 - 1)
        expect(p.x, kind).toBeLessThanOrEqual(x1 + 1)
        expect(p.y, kind).toBeGreaterThanOrEqual(y0 - 1)
        expect(p.y, kind).toBeLessThanOrEqual(y1 + 1)
      }
    }
  })

  it('lets leaves come loose along the top of the shape and be gone by its bottom', () => {
    // A leaf comes loose on the first of every five draws, so one does in a short time.
    let draws = 0
    vi.spyOn(Math, 'random').mockImplementation(() =>
      draws++ % 5 === 0 ? 0.00001 : 0.2 + ((draws * 0.37) % 0.6),
    )
    const scene = sceneOf(W, H)
    scene.setEffects(
      [
        drawnIn('leaves', rectangle(0.55, 0.2, 0.95, 0.5), {
          amount: 3,
          speed: 3,
        }),
      ],
      true,
    )
    const seen = watch(scene, 'leaves', 120)
    const top = 0.2 * H
    expect(Math.min(...seen.map((p) => p.y))).toBeLessThan(top + 10)
    expect(Math.max(...seen.map((p) => p.y))).toBeLessThanOrEqual(0.5 * H + 1)
  })

  it('lets embers rise from the bottom of the shape and burn out before its top', () => {
    const scene = sceneOf(W, H)
    scene.setEffects(
      [
        drawnIn('embers', rectangle(0.55, 0.2, 0.95, 0.35), {
          amount: 3,
          speed: 3,
        }),
      ],
      true,
    )
    const seen = watch(scene, 'embers', 60)
    expect(Math.max(...seen.map((p) => p.y))).toBeGreaterThan(0.3 * H)
    expect(Math.min(...seen.map((p) => p.y))).toBeGreaterThanOrEqual(0.2 * H)
  })

  it('holds still inside its shape at speed 0', () => {
    const shape = rectangle(0.55, 0.2, 0.95, 0.8)
    for (const kind of ['dust', 'fireflies', 'mist'] as const) {
      const scene = sceneOf(W, H)
      scene.setEffects([drawnIn(kind, shape, { speed: 0 })], true)
      const first = watch(scene, kind, 1).slice(-scene.count(kind))
      const later = watch(scene, kind, 5).slice(-scene.count(kind))
      expect(
        later.map((p) => [p.x, p.y]),
        kind,
      ).toEqual(first.map((p) => [p.x, p.y]))
    }
  })

  it('fades a speck out as it nears the line, and is whole well inside', () => {
    const shape = rectangle(0.55, 0.2, 0.95, 0.8)
    const scene = sceneOf(W, H)
    scene.setEffects([drawnIn('dust', shape, { amount: 3 })], true)
    const seen = watch(scene, 'dust', 30)
    const edge = (p: { x: number; y: number }): number =>
      Math.min(p.x - 0.55 * W, 0.95 * W - p.x, p.y - 0.2 * H, 0.8 * H - p.y)
    const sorted = [...seen].sort((a, b) => edge(a) - edge(b))
    for (let i = 1; i < sorted.length; i++)
      expect(sorted[i].alpha).toBeGreaterThanOrEqual(sorted[i - 1].alpha - 1e-9)
    expect(sorted[0].alpha).toBeLessThan(0.5)
    expect(sorted[sorted.length - 1].alpha).toBe(1)
  })

  it('spreads mist across the whole shape, and thins it before the line, most at the bottom', () => {
    const shape = rectangle(0, 0, 1, 2 / 3)
    const scene = sceneOf(W, H)
    scene.setEffects([drawnIn('mist', shape, { amount: 3 })], true)
    const seen = watch(scene, 'mist', 20)
    const bottom = (2 / 3) * H
    expect(Math.min(...seen.map((p) => p.y))).toBeLessThan(0.3 * bottom)
    for (const p of seen) {
      // A puff reaching the line is gone, so the line never cuts one.
      if (p.y > bottom - 20) expect(p.alpha).toBeLessThan(0.1)
    }
  })

  it('paints no mist across the straight top of its shape', () => {
    // The title picture's mist: the foot of the picture, under a level line.
    const scene = sceneOf(W, H)
    scene.setEffects(
      [drawnIn('mist', rectangle(0, 0.57, 1, 1), { amount: 5, speed: 4 })],
      true,
    )
    // Follow the canvas's vertical transform, to see where a puff lands.
    let scale = 1
    let shift = 0
    let alpha = 1
    const saved: [number, number][] = []
    const painted: { top: number; bottom: number }[] = []
    const ctx = fakeContext({
      save: () => saved.push([scale, shift]),
      restore: () => {
        ;[scale, shift] = saved.pop() ?? [1, 0]
      },
      translate: (_x: number, y: number) => (shift += scale * y),
      scale: (_x: number, y: number) => (scale *= y),
      arc: (_x: number, y: number, r: number) => {
        const middle = scale * y + shift
        if (alpha > 0)
          painted.push({
            top: middle - scale * r,
            bottom: middle + scale * r,
          })
      },
    })
    const spy = new Proxy(ctx, {
      set: (_t, key: string, value: unknown) => {
        if (key === 'globalAlpha') alpha = Number(value)
        return true
      },
    })
    scene.draw(spy)
    expect(painted.length).toBeGreaterThan(0)
    expect(Math.min(...painted.map((p) => p.top))).toBeGreaterThanOrEqual(
      0.57 * H,
    )
    expect(Math.max(...painted.map((p) => p.bottom))).toBeLessThanOrEqual(H)
  })

  it('brings a leaf or an ember now and then to a small shape, as it does to a small picture', () => {
    const small = rectangle(0.5, 0.5, 0.6, 0.6)
    for (const kind of ['leaves', 'embers'] as const) {
      const scene = sceneOf(W, H)
      scene.setEffects([drawnIn(kind, small)], true)
      expect(watch(scene, kind, 240).length, kind).toBeGreaterThan(0)
    }
  })
})

describe('rain', () => {
  afterEach(() => vi.restoreAllMocks())

  const W = 1280
  const H = 720
  /** One frame of rain as drawn: each streak from its head to its tail, and each splash ring's centre and width. */
  interface RainFrame {
    streaks: { x: number; y: number; tx: number; ty: number }[]
    splashes: { x: number; y: number; r: number }[]
    clipped: boolean
  }

  /** A context that records the rain it is drawn. */
  function recorder(frame: RainFrame): CanvasRenderingContext2D {
    let head: { x: number; y: number } | null = null
    return fakeContext({
      moveTo: (x: number, y: number) => {
        head = { x, y }
      },
      lineTo: (tx: number, ty: number) => {
        if (head) frame.streaks.push({ ...head, tx, ty })
        head = null
      },
      ellipse: (x: number, y: number, r: number) =>
        frame.splashes.push({ x, y, r }),
      clip: () => {
        frame.clipped = true
        frame.streaks.length = 0
      },
    })
  }

  /** The frames of `spec` drawn after each of `ticks` ticks of 1/60 s, from a scene under way. */
  function frames(
    spec: Parameters<ReturnType<typeof sceneOf>['setEffects']>[0][number],
    ticks: number,
  ): RainFrame[] {
    const scene = sceneOf(W, H)
    scene.setEffects([spec], true)
    const seen: RainFrame[] = []
    for (let i = 0; i < ticks; i++) {
      scene.step(1000 / 60)
      const frame: RainFrame = { streaks: [], splashes: [], clipped: false }
      scene.draw(recorder(frame))
      seen.push(frame)
    }
    return seen
  }

  /** How far each streak moved between two frames, leaving out those sent back to the top. */
  function moves(a: RainFrame, b: RainFrame): { dx: number; dy: number }[] {
    return a.streaks
      .map((s, i) => ({ dx: b.streaks[i].x - s.x, dy: b.streaks[i].y - s.y }))
      .filter((m) => m.dy >= 0)
  }

  it('has streaks, more for a bigger amount and none at amount 0', () => {
    const count = (amount: number): number => {
      const scene = sceneOf(W, H)
      scene.setEffects([{ kind: 'rain', settings: { amount } }], true)
      return scene.count('rain')
    }
    expect(count(1)).toBeGreaterThan(100)
    expect(count(2)).toBeGreaterThan(count(1))
    expect(count(0)).toBe(0)
    seedRandom()
    expect(frames({ kind: 'rain', settings: { amount: 0 } }, 60)).toEqual(
      Array.from({ length: 60 }, () => ({
        streaks: [],
        splashes: [],
        clipped: false,
      })),
    )
  })

  it('falls from the top right to the bottom left, each streak drawn along its fall', () => {
    seedRandom()
    const [a, b] = frames({ kind: 'rain' }, 2)
    const moved = moves(a, b)
    expect(moved.length).toBeGreaterThan(100)
    for (const m of moved) {
      expect(m.dy).toBeGreaterThan(10)
      expect(m.dx).toBeLessThan(0)
      expect(-m.dx / m.dy).toBeCloseTo(0.22, 5)
    }
    for (const s of a.streaks) {
      // The tail trails up and to the right of the head.
      expect(s.ty).toBeLessThan(s.y)
      expect((s.tx - s.x) / (s.y - s.ty)).toBeCloseTo(0.22, 5)
    }
  })

  it('falls faster for a bigger speed, and hangs still at speed 0', () => {
    const fall = (speed: number): number => {
      seedRandom()
      const [a, b] = frames({ kind: 'rain', settings: { speed } }, 2)
      const moved = moves(a, b)
      return moved.reduce((sum, m) => sum + m.dy, 0) / moved.length
    }
    const ratio = fall(2) / fall(1)
    expect(ratio).toBeGreaterThan(1.9)
    expect(ratio).toBeLessThan(2.1)
    expect(fall(0)).toBe(0)
  })

  it('splashes in the lower third of the picture, each ring gone in about a third of a second', () => {
    seedRandom()
    const seen = frames({ kind: 'rain' }, 120).slice(60)
    const rings = seen.flatMap((f) => f.splashes)
    expect(rings.length).toBeGreaterThan(0)
    for (const r of rings) {
      expect(r.y).toBeGreaterThanOrEqual((2 / 3) * H)
      expect(r.y).toBeLessThanOrEqual(H)
      expect(r.x).toBeGreaterThanOrEqual(0)
      expect(r.x).toBeLessThanOrEqual(W)
      expect(r.r).toBeLessThanOrEqual(6)
    }
    // About 70 a second, each live for 20 ticks: some 23 on the picture at once.
    const live =
      seen.reduce((sum, f) => sum + f.splashes.length, 0) / seen.length
    expect(live).toBeGreaterThan(12)
    expect(live).toBeLessThan(36)
  })

  it('does not splash while it hangs still at speed 0', () => {
    seedRandom()
    const seen = frames({ kind: 'rain', settings: { speed: 0 } }, 60)
    expect(seen.flatMap((f) => f.splashes)).toEqual([])
  })

  it('splashes more for a bigger amount and not at all at amount 0', () => {
    const rings = (amount: number): number => {
      seedRandom()
      return frames({ kind: 'rain', settings: { amount } }, 120).reduce(
        (sum, f) => sum + f.splashes.length,
        0,
      )
    }
    expect(rings(2)).toBeGreaterThan(rings(1))
    expect(rings(0)).toBe(0)
  })

  it('in a drawn shape, falls only inside it and splashes only in the lower third of it', () => {
    seedRandom()
    // A triangle: wide at the top, a point at the bottom.
    const polygon = [
      { x: 0.1, y: 0.1 },
      { x: 0.7, y: 0.1 },
      { x: 0.4, y: 0.7 },
    ]
    const box = { x: 0.1, y: 0.1, width: 0.6, height: 0.6 }
    const seen = frames({ kind: 'rain', box, polygon }, 120)
    expect(seen.every((f) => f.clipped)).toBe(true)
    expect(seen.some((f) => f.streaks.length > 0)).toBe(true)
    const rings = seen.flatMap((f) => f.splashes)
    expect(rings.length).toBeGreaterThan(0)
    for (const r of rings) {
      const fx = r.x / W
      const fy = r.y / H
      expect(fy).toBeGreaterThanOrEqual(0.5)
      expect(fy).toBeLessThanOrEqual(0.7)
      // Inside the triangle: between its two slanting sides at that height.
      const half = (0.3 * (0.7 - fy)) / 0.6
      expect(Math.abs(fx - 0.4)).toBeLessThanOrEqual(half + 1e-9)
    }
  })

  it('clips a shaped layer to the corners of its drawn shape', () => {
    const polygon = [
      { x: 0.1, y: 0.1 },
      { x: 0.7, y: 0.1 },
      { x: 0.4, y: 0.7 },
    ]
    const scene = sceneOf(W, H)
    scene.setEffects(
      [
        {
          kind: 'rain',
          box: { x: 0.1, y: 0.1, width: 0.6, height: 0.6 },
          polygon,
        },
      ],
      true,
    )
    const path: number[][] = []
    let clipPath: number[][] | null = null
    scene.draw(
      fakeContext({
        beginPath: () => (path.length = 0),
        moveTo: (x: number, y: number) => path.push([x, y]),
        lineTo: (x: number, y: number) => path.push([x, y]),
        clip: () => (clipPath ??= [...path]),
      }),
    )
    expect(clipPath).toEqual(polygon.map((p) => [p.x * W, p.y * H]))
  })

  it('keeps a streak showing while its tail is still inside the shape', () => {
    seedRandom()
    // Rain is held in its shape by the clip, not by where its streaks are, so
    // a streak whose head has just left the shape still shows the rest of it.
    const polygon = [
      { x: 0.2, y: 0.2 },
      { x: 0.8, y: 0.2 },
      { x: 0.8, y: 0.6 },
      { x: 0.2, y: 0.6 },
    ]
    const scene = sceneOf(W, H)
    scene.setEffects(
      [
        {
          kind: 'rain',
          box: { x: 0.2, y: 0.2, width: 0.6, height: 0.4 },
          polygon,
        },
      ],
      true,
    )
    const shown: { y: number; alpha: number }[] = []
    let alpha = 1
    let head: number | null = null
    let clipped = false
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, key: string) => {
        if (key === 'clip') return () => (clipped = true)
        if (key === 'beginPath') return () => (head = null)
        if (key === 'moveTo') return (_x: number, y: number) => (head = y)
        if (key === 'stroke')
          return () => {
            if (clipped && head !== null) shown.push({ y: head, alpha })
          }
        if (key === 'createRadialGradient') return () => GRADIENT
        return t[key] ?? noop
      },
      set: (t, key: string, value: unknown) => {
        if (key === 'globalAlpha') alpha = Number(value)
        t[key] = value
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    for (let i = 0; i < 60; i++) {
      scene.step(1000 / 60)
      clipped = false
      scene.draw(ctx)
    }
    expect(
      shown.some((s) => s.y > 0.6 * H + 2 && s.y < 0.6 * H + 10 && s.alpha > 0),
    ).toBe(true)
  })

  it('splashes in a shape fewer than over the whole picture, by its size', () => {
    const rings = (spec: Parameters<typeof frames>[0]): number => {
      seedRandom()
      return frames(spec, 240).reduce((sum, f) => sum + f.splashes.length, 0)
    }
    const quarter = {
      kind: 'rain' as const,
      box: { x: 0.5, y: 0, width: 0.5, height: 0.5 },
      polygon: [
        { x: 0.5, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 0.5 },
        { x: 0.5, y: 0.5 },
      ],
    }
    const whole = rings({ kind: 'rain' })
    expect(rings(quarter)).toBeGreaterThan(whole / 8)
    expect(rings(quarter)).toBeLessThan(whole / 2)
  })
})

describe('lightning', () => {
  const SPOT = {
    box: BOX,
    polygon: [
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.25 },
      { x: 0.5, y: 0.75 },
    ],
  }
  const SOURCE = { image: {} as CanvasImageSource, width: 1920, height: 1080 }

  afterEach(() => vi.restoreAllMocks())

  /** The milliseconds, in 10 ms steps, in `total` at which the scene draws a flash, as the starts of each run. */
  function flashStarts(
    settings: Record<string, number> | undefined,
    total: number,
    source: typeof SOURCE | null = SOURCE,
  ): number[] {
    seedRandom(11)
    const scene = sceneOf(1280, 720)
    scene.setSource(source)
    scene.setEffects([{ kind: 'lightning', settings, ...SPOT }], true)
    const starts: number[] = []
    let on = false
    for (let ms = 0; ms < total; ms += 10) {
      scene.step(10)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      const now = drawImage.mock.calls.length > 0
      // A flash already under way when the room opens has no strike to time.
      if (now && !on && ms > 0) starts.push(ms)
      on = now
    }
    return starts
  }

  it('flashes unevenly, every two to six seconds at amount 1', () => {
    const starts = flashStarts(undefined, 120_000)
    expect(starts.length).toBeGreaterThan(15)
    const gaps = starts.slice(1).map((s, i) => s - starts[i])
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1900)
    expect(Math.max(...gaps)).toBeLessThanOrEqual(6300)
    expect(new Set(gaps.map((g) => Math.round(g / 100))).size).toBeGreaterThan(
      5,
    )
  })

  it('flashes more often at a higher amount, never twice within a second', () => {
    const starts = flashStarts({ amount: 4 }, 60_000)
    expect(starts.length).toBeGreaterThan(flashStarts({}, 60_000).length)
    const gaps = starts.slice(1).map((s, i) => s - starts[i])
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(990)
  })

  it('does not flash at amount 0, nor without the picture to light', () => {
    expect(flashStarts({ amount: 0 }, 30_000)).toEqual([])
    expect(flashStarts(undefined, 30_000, null)).toEqual([])
  })

  it('draws nothing between flashes', () => {
    seedRandom(3)
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'lightning', ...SPOT }], true)
    scene.step(10)
    let quiet = 0
    for (let ms = 0; ms < 20_000; ms += 10) {
      scene.step(10)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      if (drawImage.mock.calls.length === 0) quiet++
    }
    expect(quiet).toBeGreaterThan(1000)
  })

  /** One painting drawn onto the canvas: with what alpha and composite, and whether a clip was set first. */
  interface Drawn {
    alpha: number
    composite: string
    clipped: boolean
    image: unknown
  }

  /** How strongly a frame's paintings add to the canvas: the greatest alpha among the added ones. */
  const score = (drawn: Drawn[]): number =>
    Math.max(
      0,
      ...drawn.filter((d) => d.composite === 'lighter').map((d) => d.alpha),
    )

  /** The paintings drawn on the frame of the first flash's strike (strength is about 1 at `glow`), or null if none flashes. */
  function strikeFrame(
    glow: number,
    patches?: () => CanvasImageSource[],
  ): Drawn[] {
    seedRandom(5)
    const scene = sceneOf(1280, 720)
    scene.setSource({ ...SOURCE, patches })
    scene.setEffects([{ kind: 'lightning', settings: { glow }, ...SPOT }], true)
    let best: Drawn[] = []
    for (let ms = 0; ms < 20_000; ms++) {
      scene.step(1)
      const drawn: Drawn[] = []
      const state = { globalAlpha: 1, globalCompositeOperation: 'source-over' }
      let clipped = false
      const ctx = new Proxy(
        {
          drawImage: (image: unknown) =>
            drawn.push({
              alpha: state.globalAlpha,
              composite: state.globalCompositeOperation,
              clipped,
              image,
            }),
          clip: () => (clipped = true),
          createRadialGradient: () => GRADIENT,
        } as Record<string, unknown>,
        {
          get: (t, k: string) =>
            k in state ? state[k as keyof typeof state] : (t[k] ?? noop),
          set: (_t, k: string, v: unknown) => {
            if (k in state) (state as Record<string, unknown>)[k] = v
            return true
          },
        },
      )
      scene.draw(ctx as unknown as CanvasRenderingContext2D)
      if (score(drawn) > score(best)) best = drawn
      if (ms > 4000 && best.length > 0) break
    }
    return best
  }

  it('repaints the painting brighter, a little over all of it and a lot inside its shape', () => {
    const drawn = strikeFrame(1)
    expect(drawn.length).toBeGreaterThan(2)
    // First the painting as it is, opaque, so the overlay holds what lies beneath it.
    expect(drawn[0]).toMatchObject({
      alpha: 1,
      composite: 'source-over',
      clipped: false,
    })
    const outside = drawn.filter((d) => d.composite === 'lighter' && !d.clipped)
    const inside = drawn.filter((d) => d.composite === 'lighter' && d.clipped)
    expect(outside.length).toBeGreaterThan(0)
    expect(inside.length).toBeGreaterThan(0)
    // Inside is far brighter than outside, and no flat colour is laid on it.
    expect(Math.max(...outside.map((d) => d.alpha))).toBeLessThan(
      Math.max(...inside.map((d) => d.alpha)) / 4,
    )
    expect(drawn.every((d) => d.image === SOURCE.image)).toBe(true)
  })

  it('flares more at a higher Glow', () => {
    const peak = (glow: number): number =>
      Math.max(
        ...strikeFrame(glow)
          .filter((d) => d.clipped && d.composite === 'lighter')
          .map((d) => d.alpha),
      )
    expect(peak(0.5)).toBeLessThan(peak(1))
  })

  it('keeps the flare to a soft-edged mask of its shape on an offscreen canvas where there is one, at the canvas resolution', () => {
    const made: { w: number; h: number }[] = []
    const modes: unknown[] = []
    const masks: ImageData[] = []
    class FakeOffscreen {
      constructor(
        public width: number,
        public height: number,
      ) {
        made.push({ w: width, h: height })
      }
      getContext(): unknown {
        const calls = {
          canvas: this,
          createImageData: (width: number, height: number) => ({
            width,
            height,
            data: new Uint8ClampedArray(width * height * 4),
          }),
          putImageData: (image: ImageData) => masks.push(image),
        } as Record<string, unknown>
        return new Proxy(calls, {
          get: (t, k: string) => t[k] ?? noop,
          set: (_t, k: string, v: unknown) => {
            if (k === 'globalCompositeOperation') modes.push(v)
            return true
          },
        })
      }
    }
    vi.stubGlobal('OffscreenCanvas', FakeOffscreen)
    try {
      seedRandom(5)
      const scene = sceneOf(1280, 720)
      scene.setSource(SOURCE)
      scene.setEffects([{ kind: 'lightning', ...SPOT }], true)
      const target = {
        canvas: { width: 2560, height: 1440 },
        drawImage: vi.fn(),
        clip: vi.fn(),
      }
      const frame = new Proxy(target as Record<string, unknown>, {
        get: (t, k: string) => t[k] ?? noop,
        set: () => true,
      }) as unknown as CanvasRenderingContext2D
      // The mask is made at the first frame, so the flash does not wait for it.
      scene.draw(frame)
      expect(masks).toHaveLength(1)
      expect(modes).not.toContain('destination-in')
      for (
        let ms = 0;
        ms < 20_000 && !modes.includes('destination-in');
        ms += 5
      ) {
        scene.step(5)
        scene.draw(frame)
      }
      expect(made).toContainEqual({ w: 2560, h: 1440 })
      expect(modes).toContain('destination-in')
      // Part of the mask is neither nothing nor whole: the soft edge.
      const alphas = new Set(masks[0].data.filter((_v, i) => i % 4 === 3))
      expect([...alphas].some((a) => a > 0 && a < 255)).toBe(true)
      expect(target.clip).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('repaints the patches laid over the painting too, so a flash never wipes them out', () => {
    const patch = {} as CanvasImageSource
    const drawn = strikeFrame(1, () => [patch])
    expect(drawn.filter((d) => d.image === patch).length).toBeGreaterThan(2)
  })

  it('is still while the picture is empty of effects (less motion)', () => {
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'lightning', ...SPOT }], true)
    scene.setEffects([], true)
    for (let i = 0; i < 600; i++) scene.step(16)
    const drawImage = vi.fn()
    scene.draw(fakeContext({ drawImage }))
    expect(drawImage).not.toHaveBeenCalled()
    expect(scene.isEmpty()).toBe(true)
  })
})

describe('light shafts', () => {
  /** A beam from a narrow top edge to a wide bottom, over the middle of the picture. */
  const BEAM = {
    box: { x: 0.3, y: 0.2, width: 0.4, height: 0.6 },
    polygon: [
      { x: 0.4, y: 0.2 },
      { x: 0.6, y: 0.2 },
      { x: 0.7, y: 0.8 },
      { x: 0.3, y: 0.8 },
    ],
  }
  const SOURCE = { image: {} as CanvasImageSource, width: 1920, height: 1080 }
  const SAMPLE_W = 192
  const SAMPLE_H = 108

  afterEach(() => vi.unstubAllGlobals())

  /** One row of the beam as drawn: where it is, how strongly it is drawn and the gradient across it. */
  interface Row {
    x: number
    y: number
    w: number
    h: number
    alpha: number
    stops: { at: number; colour: string }[]
  }

  /** Paint with an offscreen canvas that "sees" a picture whose left half is `left` and right half `right` (rgb), or none at all. */
  function stubPicture(
    left: [number, number, number] | null,
    right: [number, number, number] | null = left,
  ): void {
    if (!left || !right) {
      vi.stubGlobal('OffscreenCanvas', undefined)
      return
    }
    const [leftColour, rightColour] = [left, right]
    class FakeOffscreen {
      constructor(
        public width: number,
        public height: number,
      ) {}
      getContext(): unknown {
        return {
          drawImage: noop,
          getImageData: () => {
            const data = new Uint8ClampedArray(SAMPLE_W * SAMPLE_H * 4)
            for (let y = 0; y < SAMPLE_H; y++)
              for (let x = 0; x < SAMPLE_W; x++) {
                const [r, g, b] = x < SAMPLE_W / 2 ? leftColour : rightColour
                data.set([r, g, b, 255], (y * SAMPLE_W + x) * 4)
              }
            return { data }
          },
        }
      }
    }
    vi.stubGlobal('OffscreenCanvas', FakeOffscreen)
  }

  /** The rows one frame draws, top to bottom. */
  function rows(scene: ReturnType<typeof sceneOf>): Row[] {
    const out: Row[] = []
    let stops: { at: number; colour: string }[] = []
    let alpha = 1
    const target = {
      createLinearGradient: () => {
        stops = []
        return {
          addColorStop: (at: number, colour: string) =>
            stops.push({ at, colour }),
        }
      },
      fillRect: (x: number, y: number, w: number, h: number) =>
        out.push({ x, y, w, h, alpha, stops }),
    } as Record<string, unknown>
    const ctx = new Proxy(target, {
      get: (t, key: string) => t[key] ?? noop,
      set: (_t, key: string, value: number) => {
        if (key === 'globalAlpha') alpha = value
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    scene.draw(ctx)
    return out
  }

  /** The numbers of an `rgba(r,g,b,a)` string. */
  function rgba(colour: string): number[] {
    return colour
      .replace(/rgba\(|\)/g, '')
      .split(',')
      .map(Number)
  }

  /** A scene with a beam already laid, at full strength. */
  function beamScene(
    settings?: Record<string, number>,
    spot: typeof BEAM = BEAM,
  ) {
    seedRandom(2)
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'lightshafts', settings, ...spot }], true)
    return scene
  }

  it('draws nothing at amount 0, and nothing for a beam that is not placed', () => {
    stubPicture([200, 30, 30])
    expect(rows(beamScene({ amount: 0 }))).toEqual([])
    const scene = sceneOf(1280, 720)
    scene.setEffects([], true)
    expect(rows(scene)).toEqual([])
  })

  it('lays a beam from the shape top edge to its bottom edge, rows touching without overlap', () => {
    stubPicture([200, 30, 30])
    const scene = beamScene()
    scene.step(16)
    const drawn = rows(scene)
    expect(drawn.length).toBeGreaterThan(20)
    // Picture 1280 × 720: the shape runs from y 144 to 576.
    expect(drawn[0].y).toBeCloseTo(144, 0)
    const last = drawn[drawn.length - 1]
    expect(last.y + last.h).toBeCloseTo(576, 0)
    for (let i = 1; i < drawn.length; i++)
      expect(drawn[i].y).toBeCloseTo(drawn[i - 1].y + drawn[i - 1].h, 5)
  })

  it('follows the slant of the shape: each row spans the shape at that height', () => {
    stubPicture([200, 30, 30])
    const scene = beamScene()
    scene.step(16)
    const drawn = rows(scene)
    for (const r of drawn) {
      const t = (r.y + r.h / 2 - 144) / 432
      expect(r.x).toBeCloseTo(512 - 128 * t, 0)
      expect(r.x + r.w).toBeCloseTo(768 + 128 * t, 0)
    }
  })

  it('is brightest at the top and clear at the bottom', () => {
    stubPicture([200, 30, 30])
    const scene = beamScene()
    scene.step(16)
    const drawn = rows(scene)
    expect(drawn[0].alpha).toBeGreaterThan(drawn[10].alpha)
    expect(drawn[drawn.length - 1].alpha).toBeLessThan(drawn[0].alpha / 10)
    expect(drawn[0].alpha).toBeGreaterThan(0)
  })

  it('takes the colour of the picture under each part of its top edge, lifted towards light', () => {
    stubPicture([200, 30, 30], [30, 30, 200])
    const scene = beamScene()
    scene.step(16)
    const { stops } = rows(scene)[0]
    const left = stops.filter((s) => s.at > 0.15 && s.at < 0.4)
    const right = stops.filter((s) => s.at > 0.6 && s.at < 0.85)
    expect(left.length).toBeGreaterThan(2)
    expect(right.length).toBeGreaterThan(2)
    for (const s of left) {
      const [r, , b] = rgba(s.colour)
      expect(r).toBeGreaterThan(b + 60)
      expect(r).toBeGreaterThan(200)
    }
    for (const s of right) {
      const [r, , b] = rgba(s.colour)
      expect(b).toBeGreaterThan(r + 60)
      expect(b).toBeGreaterThan(200)
    }
  })

  it('keeps each pane colour down the whole slanted beam', () => {
    stubPicture([200, 30, 30], [30, 30, 200])
    const scene = beamScene()
    scene.step(16)
    const drawn = rows(scene)
    const bottom = drawn[drawn.length - 2].stops
    const at = (stops: Row['stops'], f: number) =>
      rgba(stops.find((s) => s.at >= f)!.colour)
    expect(at(bottom, 0.25)[0]).toBeGreaterThan(at(bottom, 0.25)[2])
    expect(at(bottom, 0.75)[2]).toBeGreaterThan(at(bottom, 0.75)[0])
  })

  it('reads the colours along a top edge that is not level, across its whole width', () => {
    stubPicture([200, 30, 30], [30, 30, 200])
    const tilted = {
      box: { x: 0.3, y: 0.2, width: 0.4, height: 0.6 },
      polygon: [
        { x: 0.4, y: 0.2 },
        { x: 0.7, y: 0.25 },
        { x: 0.7, y: 0.8 },
        { x: 0.3, y: 0.8 },
      ],
    }
    const scene = beamScene(undefined, tilted)
    scene.step(16)
    const { stops } = rows(scene)[0]
    const [r, , b] = rgba(stops.find((s) => s.at >= 0.9)!.colour)
    expect(b).toBeGreaterThan(r + 60)
    const [r2, , b2] = rgba(stops.find((s) => s.at >= 0.1)!.colour)
    expect(r2).toBeGreaterThan(b2 + 60)
  })

  it('is the colour of plain light where the picture cannot be read', () => {
    stubPicture(null)
    const scene = beamScene()
    scene.step(16)
    const { stops } = rows(scene)[0]
    const [r, g, b] = rgba(stops[Math.floor(stops.length / 2)].colour)
    expect(r).toBeGreaterThan(g)
    expect(g).toBeGreaterThan(b)
  })

  it('is soft at its sides: clear at both ends of every row, strongest inside', () => {
    stubPicture([200, 200, 200])
    const scene = beamScene()
    scene.step(16)
    for (const r of rows(scene)) {
      const alphas = r.stops.map((s) => rgba(s.colour)[3])
      expect(alphas[0]).toBe(0)
      expect(alphas[alphas.length - 1]).toBe(0)
      expect(Math.max(...alphas)).toBeGreaterThan(0.5)
    }
  })

  /** The brightest row alpha of the scene at each of `times` (ms). */
  function brightness(scene: ReturnType<typeof sceneOf>, times: number[]) {
    const out: number[] = []
    let now = 0
    for (const t of times) {
      scene.step(t - now)
      now = t
      out.push(rows(scene)[0].alpha)
    }
    return out
  }

  it('breathes: brighter and dimmer, once every six seconds', () => {
    stubPicture([200, 200, 200])
    const times = Array.from({ length: 61 }, (_, i) => 1000 + i * 100)
    const seen = brightness(beamScene(), times)
    expect(Math.max(...seen)).toBeGreaterThan(Math.min(...seen) * 1.5)
    const best = seen.indexOf(Math.max(...seen))
    // A breath later it is as bright again.
    const later = brightness(beamScene(), [1000 + best * 100 + 6000])
    expect(later[0]).toBeCloseTo(seen[best], 1)
  })

  it('breathes faster at a higher Speed', () => {
    stubPicture([200, 200, 200])
    const slow = brightness(beamScene(), [2000])
    const fast = brightness(beamScene({ speed: 2 }), [1000])
    expect(fast[0]).toBeCloseTo(slow[0], 3)
  })

  it('gets brighter at a higher Amount', () => {
    stubPicture([200, 200, 200])
    const one = brightness(beamScene(), [1500])[0]
    const two = brightness(beamScene({ amount: 1.5 }), [1500])[0]
    expect(two).toBeGreaterThan(one)
  })

  it('breathes two beams on one picture out of step', () => {
    stubPicture([200, 200, 200])
    seedRandom(8)
    const scene = sceneOf(1280, 720)
    const other = {
      box: { x: 0.0, y: 0.2, width: 0.2, height: 0.6 },
      polygon: [
        { x: 0.05, y: 0.2 },
        { x: 0.15, y: 0.2 },
        { x: 0.2, y: 0.8 },
        { x: 0.0, y: 0.8 },
      ],
    }
    scene.setSource(SOURCE)
    scene.setEffects(
      [
        { kind: 'lightshafts', ...BEAM },
        { kind: 'lightshafts', ...other },
      ],
      true,
    )
    scene.step(1500)
    const drawn = rows(scene)
    const first = Math.max(
      ...drawn.filter((r) => r.x > 300).map((r) => r.alpha),
    )
    const second = Math.max(
      ...drawn.filter((r) => r.x + r.w < 300).map((r) => r.alpha),
    )
    expect(first).not.toBeCloseTo(second, 2)
  })

  it('peaks two beams at least 1.5 s apart, whatever the random seed', () => {
    stubPicture([200, 200, 200])
    const other = {
      box: { x: 0.0, y: 0.2, width: 0.2, height: 0.6 },
      polygon: [
        { x: 0.05, y: 0.2 },
        { x: 0.15, y: 0.2 },
        { x: 0.2, y: 0.8 },
        { x: 0.0, y: 0.8 },
      ],
    }
    for (let seed = 1; seed <= 6; seed++) {
      seedRandom(seed)
      const scene = sceneOf(1280, 720)
      scene.setSource(SOURCE)
      scene.setEffects(
        [
          { kind: 'lightshafts', ...BEAM },
          { kind: 'lightshafts', ...other },
        ],
        true,
      )
      const best = [
        { at: 0, alpha: -1 },
        { at: 0, alpha: -1 },
      ]
      for (let ms = 0; ms < 6000; ms += 100) {
        scene.step(100)
        const drawn = rows(scene)
        const levels = [
          drawn.filter((r) => r.x > 300),
          drawn.filter((r) => r.x + r.w < 300),
        ].map((own) => Math.max(...own.map((r) => r.alpha)))
        levels.forEach((alpha, i) => {
          if (alpha > best[i].alpha) best[i] = { at: ms, alpha }
        })
      }
      const gap = Math.abs(best[0].at - best[1].at)
      expect(Math.min(gap, 6000 - gap)).toBeGreaterThanOrEqual(1500)
    }
  })

  it('has fainter streaks that drift sideways across the beam', () => {
    stubPicture([200, 200, 200])
    /** Where, across the top row, the beam is brightest, a streak being on it. */
    const peakAt = (ms: number): number => {
      const scene = beamScene()
      scene.step(ms)
      const { stops } = rows(scene)[0]
      return stops.reduce((a, b) =>
        rgba(a.colour)[3] >= rgba(b.colour)[3] ? a : b,
      ).at
    }
    const at = [3000, 3600, 4200, 4800].map(peakAt)
    expect(new Set(at).size).toBeGreaterThan(1)
  })

  it("shows a streak as a brighter band across the beam's middle, not only at its edges", () => {
    stubPicture([200, 200, 200])
    for (const ms of [1000, 3000, 5000, 7000, 9000]) {
      const scene = beamScene()
      scene.step(ms)
      const middle = rows(scene)[0]
        .stops.filter((s) => s.at >= 0.25 && s.at <= 0.75)
        .map((s) => rgba(s.colour)[3])
      expect(Math.max(...middle) - Math.min(...middle)).toBeGreaterThan(0.1)
      expect(Math.max(...middle)).toBeLessThanOrEqual(1)
    }
  })

  it('is half opaque at the top of its breath at amount 1, between its streaks', () => {
    stubPicture([200, 200, 200])
    let brightest = 0
    for (let ms = 0; ms < 6000; ms += 100) {
      const scene = beamScene()
      scene.step(ms)
      const [top] = rows(scene)
      const base = Math.min(
        ...top.stops
          .filter((s) => s.at >= 0.25 && s.at <= 0.75)
          .map((s) => rgba(s.colour)[3]),
      )
      brightest = Math.max(brightest, top.alpha * base)
    }
    expect(brightest).toBeGreaterThan(0.45)
    expect(brightest).toBeLessThanOrEqual(0.5)
  })

  it('reads the picture once a frame, even while it is not decoded yet', () => {
    const made: number[] = []
    class Blank {
      constructor() {
        made.push(1)
      }
      getContext(): unknown {
        return {
          drawImage: noop,
          getImageData: () => ({
            data: new Uint8ClampedArray(SAMPLE_W * SAMPLE_H * 4),
          }),
        }
      }
    }
    vi.stubGlobal('OffscreenCanvas', Blank)
    const scene = beamScene()
    scene.step(16)
    made.length = 0
    expect(rows(scene).length).toBeGreaterThan(10)
    expect(made.length).toBe(1)
  })

  it('stops with its patch and with less motion: nothing is drawn once it is gone', () => {
    stubPicture([200, 30, 30])
    const scene = beamScene()
    scene.step(16)
    scene.setEffects([], false)
    for (let i = 0; i < 90; i++) scene.step(16)
    expect(rows(scene)).toEqual([])
    expect(scene.isEmpty()).toBe(true)
  })
})

describe('bubbles', () => {
  /** A pond over the middle of the picture, 960 × 540 of a 1920 × 1080 picture. */
  const POND = {
    box: { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
    polygon: [
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.25 },
      { x: 0.75, y: 0.75 },
      { x: 0.25, y: 0.75 },
    ],
  }
  const SOURCE = { image: {} as CanvasImageSource, width: 1920, height: 1080 }

  /** What one frame draws: the bubbles (arcs) and the rings (ellipses), as circles and ellipses of the canvas. */
  interface Drawn {
    arcs: { x: number; y: number; r: number }[]
    highlights: { x: number; y: number; r: number }[]
    rings: { x: number; y: number; rx: number; ry: number }[]
    fills: string[]
    strokes: string[]
  }

  function frame(scene: ReturnType<typeof sceneOf>): Drawn {
    const out: Drawn = {
      arcs: [],
      highlights: [],
      rings: [],
      fills: [],
      strokes: [],
    }
    let fill = ''
    let stroke = ''
    const target = {
      arc: (x: number, y: number, r: number) =>
        (fill === BUBBLE_HIGHLIGHT ? out.highlights : out.arcs).push({
          x,
          y,
          r,
        }),
      ellipse: (x: number, y: number, rx: number, ry: number) =>
        out.rings.push({ x, y, rx, ry }),
      fill: () => out.fills.push(fill),
      stroke: () => out.strokes.push(stroke),
      createRadialGradient: () => GRADIENT,
    } as Record<string, unknown>
    const ctx = new Proxy(target, {
      get: (t, key: string) => t[key] ?? noop,
      set: (_t, key: string, value: string) => {
        if (key === 'fillStyle') fill = value
        if (key === 'strokeStyle') stroke = value
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    scene.draw(ctx)
    return out
  }

  function pondScene(settings?: Record<string, number>, spot = POND) {
    seedRandom(5)
    const scene = sceneOf(1280, 720)
    scene.setSource(SOURCE)
    scene.setEffects([{ kind: 'bubbles', settings, ...spot }], true)
    return scene
  }

  /** The most bubbles and rings a frame holds, over `seconds` of play, and where each was seen. */
  function watch(scene: ReturnType<typeof sceneOf>, seconds: number) {
    const seen: Drawn[] = []
    for (let i = 0; i < seconds * 60; i++) {
      scene.step(1000 / 60)
      seen.push(frame(scene))
    }
    return seen
  }

  it('draws nothing at amount 0, with no shape drawn, or when it is not placed', () => {
    expect(watch(pondScene({ amount: 0 }), 10).flatMap((f) => f.arcs)).toEqual(
      [],
    )
    const bare = sceneOf(1280, 720)
    bare.setEffects([{ kind: 'bubbles', box: POND.box }], true)
    expect(watch(bare, 10).flatMap((f) => f.arcs)).toEqual([])
    const none = sceneOf(1280, 720)
    none.setEffects([], true)
    expect(frame(none).arcs).toEqual([])
  })

  it('brings bubbles up inside the shape, clear of its edge, in small runs', () => {
    const seen = watch(pondScene(), 30)
    // The pond runs from x 320 to 960 and y 180 to 540 on this canvas.
    const all = seen.flatMap((f) => f.arcs)
    expect(all.length).toBeGreaterThan(50)
    for (const a of all) {
      expect(a.x).toBeGreaterThan(320 + 10)
      expect(a.x).toBeLessThan(960 - 10)
      expect(a.y).toBeGreaterThan(180 + 10)
      expect(a.y).toBeLessThan(540 - 10)
    }
    // Rarely more than a few bubbles on the water at once.
    const most = Math.max(...seen.map((f) => f.arcs.length))
    expect(most).toBeLessThanOrEqual(16)
    expect(most).toBeGreaterThanOrEqual(2)
  })

  it('draws a bubble about 2 to 4 pixels of a 960 wide picture, in pale green', () => {
    const seen = watch(pondScene(), 20)
    const radii = seen.flatMap((f) => f.arcs.map((a) => a.r))
    // 1280 wide canvas: a 960 pixel picture's pixel is 1.33 canvas pixels.
    expect(Math.max(...radii)).toBeLessThanOrEqual(4 * (1280 / 960) * 1.1)
    expect(Math.max(...radii)).toBeGreaterThan(2 * (1280 / 960) * 0.9)
    const colours = new Set(seen.flatMap((f) => [...f.fills, ...f.strokes]))
    for (const colour of colours) {
      const [r, g, b] = colour
        .replace(/rgba\(|\)/g, '')
        .split(',')
        .map(Number)
      expect(g).toBeGreaterThan(r)
      expect(g).toBeGreaterThan(b)
    }
  })

  it('pops into a flattened ring: twice as wide as it is tall, up to five times the bubble', () => {
    const seen = watch(pondScene(), 20)
    const rings = seen.flatMap((f) => f.rings)
    expect(rings.length).toBeGreaterThan(10)
    for (const r of rings) expect(r.rx).toBeCloseTo(2 * r.ry, 5)
    const widest = Math.max(...rings.map((r) => r.rx))
    expect(widest).toBeGreaterThan(3 * (1280 / 960))
    expect(widest).toBeLessThanOrEqual(5 * 4 * (1280 / 960) * 1.1)
  })

  it('brings up more with more amount', () => {
    const count = (s: Record<string, number>) =>
      watch(pondScene(s), 30).reduce((n, f) => n + f.arcs.length, 0)
    expect(count({ amount: 3 })).toBeGreaterThan(count({ amount: 1 }) * 1.5)
  })

  it('has a bubble surface, sit and pop in half the time at speed 2', () => {
    /** The frames from the first bubble seen to the first ring after it, from the one spot of a small amount, with no run-ahead. */
    const frames = (speed: number): number => {
      seedRandom(5)
      const scene = sceneOf(1280, 720)
      scene.setSource(SOURCE)
      scene.setEffects(
        [{ kind: 'bubbles', settings: { amount: 0.2, speed }, ...POND }],
        false,
      )
      const seen = watch(scene, 90)
      const first = seen.findIndex((f) => f.arcs.length > 0)
      const ring = seen.findIndex((f, i) => i > first && f.rings.length > 0)
      expect(first).toBeGreaterThanOrEqual(0)
      return ring - first
    }
    const ratio = frames(1) / frames(2)
    expect(ratio).toBeGreaterThan(1.7)
    expect(ratio).toBeLessThan(2.3)
  })

  it('is held to its shape, and plays together with pond ripples', () => {
    const scene = pondScene()
    scene.setEffects(
      [
        { kind: 'ripples', ...POND },
        { kind: 'bubbles', ...POND },
      ],
      true,
    )
    const clip = vi.fn()
    const drawImage = vi.fn()
    for (let i = 0; i < 600; i++) scene.step(16)
    scene.draw(fakeContext({ clip, drawImage }))
    expect(clip).toHaveBeenCalled()
    expect(drawImage).toHaveBeenCalled()
  })

  it('stops with its patch: nothing is drawn once it has faded out', () => {
    const scene = pondScene()
    watch(scene, 5)
    scene.setEffects([], false)
    for (let i = 0; i < 90; i++) scene.step(16)
    expect(frame(scene).arcs).toEqual([])
    expect(frame(scene).rings).toEqual([])
    expect(scene.isEmpty()).toBe(true)
  })
})

describe('lamp glow', () => {
  /** A canvas 1280 × 720, where the picture's 1920 pixels are drawn 2/3 as wide. */
  const SIZE: [number, number] = [1280, 720]
  const MIDDLE = { x: 0.5, y: 0.5 }

  /** What drawing a scene with one lamp glow asked of the canvas. */
  interface Drawn {
    gradients: number[][]
    stops: [number, string][][]
    composite: string[]
  }

  /** Draws a lamp glow of `settings` after `ms` milliseconds and records its gradients. */
  function draw(
    extra: Partial<{
      settings: Record<string, number>
      mark: { x: number; y: number }
      polygon: { x: number; y: number }[]
    }> = {},
    ms = 0,
  ): Drawn {
    const scene = sceneOf(...SIZE)
    scene.setEffects(
      [
        {
          kind: 'lampglow',
          settings: extra.settings,
          box: { ...BOX, mark: extra.mark ?? MIDDLE },
          polygon: extra.polygon,
        },
      ],
      true,
    )
    if (ms > 0) scene.step(ms)
    const out: Drawn = { gradients: [], stops: [], composite: [] }
    const createRadialGradient = (...args: number[]) => {
      out.gradients.push(args)
      const stops: [number, string][] = []
      out.stops.push(stops)
      return {
        addColorStop: (at: number, colour: string) => stops.push([at, colour]),
      }
    }
    const ctx = fakeContext({ createRadialGradient })
    scene.draw(
      new Proxy(ctx, {
        set: (t, key: string, value) => {
          if (key === 'globalCompositeOperation') out.composite.push(value)
          return true
        },
      }),
    )
    return out
  }

  /** The opacity of a gradient's first stop. */
  const peak = (d: Drawn): number =>
    Number(/,([\d.e-]+)\)$/.exec(d.stops[0][0][1])?.[1])

  it('lights a pool at the mark, 80 pixels out on a 960 pixel picture, brightest at the flame', () => {
    const d = draw()
    const [x, y, inner, , , radius] = d.gradients[0]
    expect(x).toBeCloseTo(640)
    expect(y).toBeCloseTo(360)
    expect(inner).toBe(0)
    // 80 px on 960 is 106.7 px on 1280.
    expect(radius).toBeCloseTo(106.67, 1)
    expect(d.composite).toContain('lighter')
    expect(d.stops[0][0][1]).toMatch(/^rgba\(255,214,140,/)
    expect(d.stops[0][0][0]).toBe(0)
    expect(d.stops[0].at(-1)).toEqual([1, 'rgba(255,214,140,0)'])
  })

  it('reaches further with its amount, but fades out before the nearest edge of the shape', () => {
    expect(draw({ settings: { amount: 1.2 } }).gradients[0][5]).toBeGreaterThan(
      draw().gradients[0][5],
    )
    for (const amount of [1, 3, 5]) {
      const radius = draw({ settings: { amount } }).gradients[0][5]
      expect(radius).toBeLessThan(180)
    }
  })

  it('shines from the middle of the shape when the mark lies outside it', () => {
    const [x, y] = draw({ mark: { x: 0.9, y: 0.3 } }).gradients[0]
    expect(x).toBeCloseTo(640)
    expect(y).toBeCloseTo(360)
  })

  it('plays nothing when the mark and the middle are both outside the shape', () => {
    const hollow = [
      { x: 0.25, y: 0.25 },
      { x: 0.75, y: 0.25 },
      { x: 0.75, y: 0.35 },
      { x: 0.35, y: 0.35 },
      { x: 0.35, y: 0.75 },
      { x: 0.25, y: 0.75 },
    ]
    expect(
      draw({ mark: { x: 0.9, y: 0.3 }, polygon: hollow }).gradients,
    ).toHaveLength(0)
  })

  it('shows no light at amount 0 or glow 0', () => {
    expect(draw({ settings: { amount: 0 } }).gradients).toHaveLength(0)
    expect(draw({ settings: { glow: 0 } }).gradients).toHaveLength(0)
  })

  it('is brighter with more glow and wavers over time, but not at speed 0', () => {
    expect(peak(draw({ settings: { glow: 2 } }))).toBeGreaterThan(peak(draw()))
    const levels = [0, 300, 700, 1100, 1700].map((ms) => peak(draw({}, ms)))
    expect(new Set(levels).size).toBeGreaterThan(2)
    const still = [0, 300, 700, 1100, 1700].map((ms) =>
      peak(draw({ settings: { speed: 0 } }, ms)),
    )
    expect(new Set(still).size).toBe(1)
  })

  it('keeps the pool the same size while it wavers', () => {
    const radii = [0, 500, 1000].map((ms) => draw({}, ms).gradients[0][5])
    expect(new Set(radii).size).toBe(1)
  })
})

describe('the painting redrawn with patches on', () => {
  const POLYGON = [
    { x: 0.2, y: 0.4 },
    { x: 0.8, y: 0.4 },
    { x: 0.8, y: 0.85 },
    { x: 0.2, y: 0.85 },
  ]
  const SPOT = {
    box: { x: 0.2, y: 0.4, width: 0.6, height: 0.45 },
    polygon: POLYGON,
  }
  const PAINTING = {} as CanvasImageSource
  const PATCH = { name: 'patch' } as unknown as CanvasImageSource
  const OTHER = { name: 'other patch' } as unknown as CanvasImageSource

  /** Every draw onto every offscreen canvas, as the canvas and the arguments. */
  let flattened: unknown[][] = []

  /** An offscreen canvas that records what is drawn onto it. */
  class Recording {
    constructor(
      readonly width: number,
      readonly height: number,
    ) {}
    getContext(): unknown {
      return {
        drawImage: (...args: unknown[]) => flattened.push([this, ...args]),
      }
    }
  }

  afterEach(() => vi.unstubAllGlobals())

  /** A haze or ripple scene over a painting with the patches `on` holds, and a way to draw one frame of it. */
  function patched(kind: 'heathaze' | 'ripples', on: CanvasImageSource[]) {
    flattened = []
    vi.stubGlobal('OffscreenCanvas', Recording)
    const scene = sceneOf(1280, 720)
    scene.setSource({
      image: PAINTING,
      width: 3840,
      height: 2160,
      patches: () => [...on],
    })
    scene.setEffects([{ kind, ...SPOT }], true)
    return (): unknown[][] => {
      scene.step(70)
      const drawImage = vi.fn()
      scene.draw(fakeContext({ drawImage }))
      return drawImage.mock.calls
    }
  }

  it.each(['heathaze', 'ripples'] as const)(
    'draws every strip of the %s once, from one copy of the painting and its patches',
    (kind) => {
      const bare = patched(kind, [])().length
      const frame = patched(kind, [PATCH, OTHER])
      const strips = frame()
      frame()
      expect(strips.length).toBe(bare)
      const copy = flattened[0]?.[0]
      expect(strips.every((call) => call[0] === copy)).toBe(true)
      // The copy is made once, not once a frame: painting, then patches in order.
      expect(flattened.map((call) => call.slice(1))).toEqual([
        [PAINTING, 0, 0, 3840, 2160],
        [PATCH, 0, 0, 3840, 2160],
        [OTHER, 0, 0, 3840, 2160],
      ])
    },
  )

  it('makes the copy anew when a patch is laid or lifted, and draws the painting itself with none', () => {
    const on = [PATCH]
    const frame = patched('heathaze', on)
    const first = frame()[0]?.[0]
    on.push(OTHER)
    frame()
    expect(flattened.slice(2).map((call) => call[1])).toEqual([
      PAINTING,
      PATCH,
      OTHER,
    ])
    on.length = 0
    const bare = frame()
    expect(first).not.toBe(PAINTING)
    expect(bare.every((call) => call[0] === PAINTING)).toBe(true)
  })

  it('keeps no copy while a patch has not decoded, so none is left blank in it', () => {
    const late = { naturalWidth: 0, naturalHeight: 0 }
    const patch = late as unknown as CanvasImageSource
    const frame = patched('heathaze', [patch])
    const loose = frame()
    expect(flattened).toEqual([])
    expect(loose.some((call) => call[0] === patch)).toBe(true)
    late.naturalWidth = 3840
    late.naturalHeight = 2160
    expect(frame().every((call) => call[0] !== patch)).toBe(true)
    expect(flattened.map((call) => call[1])).toEqual([PAINTING, patch])
  })
})
