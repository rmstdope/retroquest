import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectType } from '../motionEffects'
import { createMotionScene } from '../roomMotionScene'
import type { MotionSpec } from '../roomMotion'
import { SAMPLE_HEIGHT, SAMPLE_WIDTH } from '../motionDrawing'
import { seedRandom } from '@/testing/seededRandom'

/** The top half of the picture, as the fortress entrance draws it. */
const SKY = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 0.5 },
  { x: 0, y: 0.5 },
]

/** The clouds of `SKY` with `settings`. */
function spec(settings?: Record<string, number>): MotionSpec {
  return {
    kind: 'clouds',
    settings,
    box: { x: 0, y: 0, width: 1, height: 0.5 },
    polygon: SKY,
  }
}

/** Every call a context was given, with its arguments. */
type Call = [string, ...unknown[]]

/** A 2D context writing its calls into `calls`; the painting it hands back is a blue sky. */
function recorder(calls: Call[]): CanvasRenderingContext2D {
  const record =
    (name: string) =>
    (...args: unknown[]): unknown => {
      calls.push([name, ...args])
      if (name === 'createRadialGradient')
        return { addColorStop: record('addColorStop') }
      if (name === 'createImageData') {
        const [width, height] = args as number[]
        return {
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        }
      }
      if (name === 'getImageData') {
        const data = new Uint8ClampedArray(SAMPLE_WIDTH * SAMPLE_HEIGHT * 4)
        for (let i = 0; i < data.length; i += 4)
          data.set([100, 140, 220, 255], i)
        return { data }
      }
      return undefined
    }
  return new Proxy({} as Record<string, unknown>, {
    get: (_t, key: string) => record(key),
    set: (_t, key: string, value: unknown) => {
      calls.push([`${key}=`, value])
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

/** The calls of every offscreen canvas made, in order of making. */
let offscreens: { width: number; height: number; calls: Call[] }[] = []

/** An `OffscreenCanvas` that records. */
class FakeOffscreen {
  calls: Call[] = []
  constructor(
    public width: number,
    public height: number,
  ) {
    offscreens.push(this)
  }
  getContext(): CanvasRenderingContext2D {
    return recorder(this.calls)
  }
}

/** A scene 960 by 540 with the picture at hand. */
function sceneWith(settings?: Record<string, number>) {
  const scene = createMotionScene()
  scene.resize(960, 540, { width: 1920, height: 1080 })
  scene.setSource({
    image: {} as CanvasImageSource,
    width: 1920,
    height: 1080,
  })
  scene.setEffects([spec(settings)], true)
  return scene
}

/** One drawn frame: the calls on the frame's context. */
function frame(scene: ReturnType<typeof sceneWith>): Call[] {
  const calls: Call[] = []
  scene.draw(recorder(calls))
  return calls
}

/** The colour stops of the frame, wherever they were drawn. */
function stops(): string[] {
  return offscreens.flatMap((o) =>
    o.calls.flatMap((c) => (c[0] === 'addColorStop' ? [String(c[2])] : [])),
  )
}

/** Where every puff of a frame drawn straight onto its context is centred. */
function puffs(scene: ReturnType<typeof sceneWith>): number[] {
  return frame(scene).flatMap((c) =>
    c[0] === 'createRadialGradient' ? [c[1] as number] : [],
  )
}

beforeEach(() => {
  offscreens = []
  seedRandom(7)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the drifting clouds’ settings', () => {
  it('are Amount, Speed and Strength', () => {
    expect(effectType('clouds')?.settings.map((s) => s.title)).toEqual([
      'Amount',
      'Speed',
      'Strength',
    ])
  })
})

describe('how the clouds move', () => {
  it('gives each cloud its own speed within 30% of the effect’s', () => {
    const scene = sceneWith()
    const before = puffs(scene)
    scene.step(100)
    const moved = puffs(scene).map((x, i) => x - before[i])
    // 0.3 pixels of a 960 wide picture a tick, six ticks.
    for (const m of moved) {
      expect(m).toBeGreaterThanOrEqual(1.8 * 0.7)
      expect(m).toBeLessThanOrEqual(1.8 * 1.3)
    }
    expect(new Set(moved.map((m) => m.toFixed(3))).size).toBeGreaterThan(1)
  })

  it('holds them still at Speed 0', () => {
    const scene = sceneWith({ speed: 0 })
    const before = puffs(scene)
    scene.step(100)
    expect(puffs(scene)).toEqual(before)
  })

  it('brings a cloud round whole from the left once it has left on the right', () => {
    const scene = sceneWith({ speed: 5, amount: 0.1 })
    let last = puffs(scene)
    let wraps = 0
    for (let i = 0; i < 600; i++) {
      scene.step(100)
      const now = puffs(scene)
      const jumps = now.map((x, j) => x - last[j]).filter((m) => m < 0)
      if (jumps.length) {
        wraps++
        expect(jumps).toHaveLength(now.length)
        expect(Math.max(...now)).toBeLessThan(0)
      }
      last = now
    }
    expect(wraps).toBeGreaterThan(0)
  })
})

describe('without an offscreen canvas', () => {
  it('draws them straight onto the frame', () => {
    vi.stubGlobal('OffscreenCanvas', undefined)
    const calls = frame(sceneWith())
    expect(calls.some((c) => c[0] === 'createRadialGradient')).toBe(true)
    expect(calls.some((c) => c[0] === 'drawImage')).toBe(false)
  })
})

describe('how the clouds are drawn', () => {
  beforeEach(() => vi.stubGlobal('OffscreenCanvas', FakeOffscreen))

  it('lays them through a mask that fades to nothing at the edge inside the picture only', () => {
    const calls = frame(sceneWith())
    const masks = offscreens.flatMap((o) =>
      o.calls.flatMap((c) =>
        c[0] === 'putImageData' ? [c[1] as ImageData] : [],
      ),
    )
    expect(masks).toHaveLength(1)
    const { data, width, height } = masks[0]
    expect([width, height]).toEqual([960, 270])
    const alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3]
    expect(alpha(480, 269)).toBeLessThan(3)
    expect(alpha(480, 100)).toBe(255)
    expect(alpha(0, 0)).toBe(255)
    expect(alpha(959, 0)).toBe(255)
    expect(
      offscreens.some((o) =>
        o.calls.some(
          (c) =>
            c[0] === 'globalCompositeOperation=' && c[1] === 'destination-in',
        ),
      ),
    ).toBe(true)
    expect(calls.filter((c) => c[0] === 'drawImage')).toHaveLength(1)
  })

  it('makes the mask once, not on every frame', () => {
    const scene = sceneWith()
    frame(scene)
    scene.step(100)
    frame(scene)
    const made = offscreens.flatMap((o) =>
      o.calls.filter((c) => c[0] === 'putImageData'),
    )
    expect(made).toHaveLength(1)
  })

  it('tints them from the sky inside the shape', () => {
    frame(sceneWith())
    // The blue sky paled for the tops, darkened for the undersides.
    expect(stops().some((s) => s.startsWith('rgba(19'))).toBe(true)
    expect(stops().some((s) => s.startsWith('rgba(8'))).toBe(true)
  })

  it('draws them more solid at a higher Strength, and not at all at 0', () => {
    const strongest = (): number =>
      Math.max(...stops().map((s) => Number(s.split(',')[3].slice(0, -1))))
    frame(sceneWith())
    expect(strongest()).toBeCloseTo(0.9 * 0.7)
    offscreens = []
    frame(sceneWith({ strength: 4 }))
    expect(strongest()).toBe(1)
    const calls = frame(sceneWith({ strength: 0 }))
    expect(calls.filter((c) => c[0] === 'drawImage')).toHaveLength(0)
  })

  it('draws nothing at Amount 0', () => {
    const calls = frame(sceneWith({ amount: 0 }))
    expect(calls.filter((c) => c[0] === 'drawImage')).toHaveLength(0)
  })
})
