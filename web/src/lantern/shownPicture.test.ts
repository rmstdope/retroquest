import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createShownPicture } from './shownPicture'
import type { ShownPicture } from './shownPicture'
import {
  fittedPicture,
  framedBox,
  framedPicture,
  shapeFrame,
} from './spotFrame'
import type { DrawingContext, Layer, SceneEnv } from './motionKind'
import { fakeSceneEnv, spotLayer } from '@/testing/fakeSceneEnv'

/** What was drawn, on the offscreen canvases and by the strips: each image drawn. */
let drawn: unknown[] = []

/** An offscreen canvas that records what is drawn onto it. */
class Recording {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return {
      drawImage: (image: unknown) => drawn.push(image),
      setTransform: () => {},
      getImageData: () => ({
        data: new Uint8ClampedArray(192 * 108 * 4).fill(9),
      }),
    }
  }
}

/** An image of `w` × `h` of its own pixels; 0 while it has not decoded. */
const image = (
  w: number,
  h: number,
): { naturalWidth: number; naturalHeight: number } => ({
  naturalWidth: w,
  naturalHeight: h,
})

/** The painting as a test holds it: its patches and its size can be changed. */
function painting() {
  const paint = image(3840, 2160)
  const on: CanvasImageSource[] = []
  const size = { width: 3840, height: 2160 }
  const shown = createShownPicture({
    image: paint as unknown as CanvasImageSource,
    get width() {
      return size.width
    },
    get height() {
      return size.height
    },
    patches: () => [...on],
  })
  return { paint, on, size, shown }
}

const SQUARE: [number, number][] = [
  [0.2, 0.2],
  [0.6, 0.2],
  [0.6, 0.6],
  [0.2, 0.6],
]

/**
 * Every kind of copy of the picture: what making it now draws (the images, in
 * order; nothing when the copy kept from before still stands), and how the
 * scene's size is changed for it.
 */
const COPIES: Record<
  string,
  (shown: ShownPicture, env: SceneEnv, layer: Layer) => unknown
> = {
  'fitted to the canvas': (_shown, env) => fittedPicture(env, 1),
  'turned into a shape’s frame': (_shown, env, layer) => {
    const frame = shapeFrame([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ])
    return framedPicture(layer, env, frame, framedBox(frame, 4), 1)
  },
  'cut into strips': (shown) => shown.strips(),
  'sampled for its colours': (shown) => shown.colours(),
}

describe('createShownPicture', () => {
  beforeEach(() => {
    drawn = []
    vi.stubGlobal('OffscreenCanvas', Recording)
  })
  afterEach(() => vi.unstubAllGlobals())

  describe.each(Object.entries(COPIES))('the copy %s', (name, copy) => {
    /** A painting, and a way to ask for the copy a frame later: what was drawn to make it. */
    function scene() {
      const p = painting()
      const layer = spotLayer('sway', SQUARE)
      let width = 1920
      const env: SceneEnv = {
        ...fakeSceneEnv(),
        get width() {
          return width
        },
        shown: p.shown,
      }
      const make = (): unknown[] => {
        drawn = []
        p.shown.refresh()
        copy(p.shown, env, layer)
        return drawn
      }
      return { ...p, make, resize: (w: number) => (width = w) }
    }

    it('lays a patch that is put on, and lifts one taken off', () => {
      const { paint, on, make } = scene()
      const patch = image(3840, 2160)
      // Strips of a bare painting come straight from it, with no copy.
      make()
      on.push(patch as unknown as CanvasImageSource)
      expect(make()).toEqual([paint, patch])
      expect(make()).toEqual([])
      on.length = 0
      expect(make()).toEqual(name === 'cut into strips' ? [] : [paint])
    })

    it('keeps no copy while a patch has not decoded, and makes it once it has', () => {
      const { paint, on, make } = scene()
      const patch = image(0, 0)
      on.push(patch as unknown as CanvasImageSource)
      expect(make()).toEqual([])
      patch.naturalWidth = 3840
      patch.naturalHeight = 2160
      expect(make()).toEqual([paint, patch])
    })

    it('is made anew when a size changes', () => {
      const { paint, on, size, make, resize } = scene()
      const patch = image(3840, 2160)
      on.push(patch as unknown as CanvasImageSource)
      make()
      size.width = 1920
      expect(make()).toEqual([paint, patch])
      resize(1280)
      // The strips and the colour sample do not depend on the canvas's size.
      const onCanvas = name === 'fitted to the canvas' || name.includes('frame')
      expect(make()).toEqual(onCanvas ? [paint, patch] : [])
    })
  })

  it('reads the patches from the page once until it is refreshed', () => {
    const patches = vi.fn((): CanvasImageSource[] => [])
    const shown = createShownPicture({
      image: {} as CanvasImageSource,
      width: 2,
      height: 2,
      patches,
    })
    shown.colours()
    shown.strips()
    shown.lay(fakeDrawing(vi.fn()), 0, 0, 2, 2)
    expect(patches).toHaveBeenCalledTimes(1)
    shown.refresh()
    shown.colours()
    expect(patches).toHaveBeenCalledTimes(2)
  })

  it('judges the colour sample once between refreshes, not once a speck', () => {
    let looks = 0
    const shown = createShownPicture({
      image: {
        get naturalWidth(): number {
          looks++
          return 100
        },
        naturalHeight: 100,
      } as unknown as CanvasImageSource,
      width: 100,
      height: 100,
    })
    const first = shown.colours()
    const once = looks
    expect(shown.colours()).toBe(first)
    expect(looks).toBe(once)
    shown.refresh()
    shown.colours()
    expect(looks).toBeGreaterThan(once)
  })

  it('lays the painting and then its patches, in order, over the box given', () => {
    const paint = {} as CanvasImageSource
    const door = {} as CanvasImageSource
    const lamp = {} as CanvasImageSource
    const drawImage = vi.fn()
    createShownPicture({
      image: paint,
      width: 2,
      height: 2,
      patches: () => [door, lamp],
    }).lay(fakeDrawing(drawImage), 1, 2, 3, 4)
    expect(drawImage.mock.calls).toEqual([
      [paint, 1, 2, 3, 4],
      [door, 1, 2, 3, 4],
      [lamp, 1, 2, 3, 4],
    ])
  })

  it('cuts each strip from the painting and its patches, at their own pixels, where no copy can be made', () => {
    vi.stubGlobal('OffscreenCanvas', undefined)
    const paint = image(100, 50) as unknown as CanvasImageSource
    const patch = image(200, 100) as unknown as CanvasImageSource
    const drawImage = vi.fn()
    createShownPicture({
      image: paint,
      width: 100,
      height: 50,
      patches: () => [patch],
    })
      .strips()
      .draw(
        fakeDrawing(drawImage),
        { sx: 10, sy: 5, sw: 20, sh: 2 },
        { dx: 1, dy: 2, dw: 3, dh: 4 },
      )
    expect(drawImage.mock.calls).toEqual([
      [paint, 10, 5, 20, 2, 1, 2, 3, 4],
      [patch, 20, 10, 40, 4, 1, 2, 3, 4],
    ])
  })
})

/** A drawing context that only draws images. */
function fakeDrawing(drawImage: unknown): DrawingContext {
  return { drawImage } as unknown as DrawingContext
}
