import { test, expect } from './fixtures'

/**
 * What a kind draws with a soft edge shows in Chromium (rq-qjq4). The
 * lightning's flare inside its shape, and the glow pulse, are drawn on an
 * offscreen canvas and then cut to a soft-edged mask of their shape under
 * `destination-in`; when that was a blurred shadow, Chromium wiped the whole
 * canvas and neither showed in the desktop app. Both are drawn here in the
 * browser, on a plain red picture, and the canvas inside the shape is counted
 * where it is brighter than the picture itself.
 */
test('the lightning’s flare shows inside its shape and fades past its line', async ({
  page,
}): Promise<void> => {
  await page.goto('/')
  const flare = await page.evaluate(async () => {
    const drawing = await import('/src/lantern/motionDrawing.ts')
    const edges = await import('/src/lantern/shapeEdge.ts')
    const { createShownPicture } = await import('/src/lantern/shownPicture.ts')
    const { lightning } = await import('/src/lantern/kinds/lightning.ts')
    const width = 400
    const height = 200
    const picture = new OffscreenCanvas(width, height)
    const p = picture.getContext('2d')!
    p.fillStyle = '#c00'
    p.fillRect(0, 0, width, height)
    let scratch: OffscreenCanvas | null = null
    const env = {
      width,
      height,
      picture: { width, height },
      shown: createShownPicture({ image: picture, width, height }),
      clock: 0,
      layers: [],
      unit: () => 1,
      cover: () => 1,
      k: () => 1,
      setting: () => 1,
      pictureColours: () => null,
      scratchContext: (w: number, h: number) => {
        if (!scratch || scratch.width !== w) scratch = new OffscreenCanvas(w, h)
        return scratch.getContext('2d')
      },
    }
    const layer = {
      key: 'lightning',
      spec: {
        kind: 'lightning',
        polygon: [
          { x: 0.25, y: 0.25 },
          { x: 0.75, y: 0.25 },
          { x: 0.75, y: 0.75 },
          { x: 0.25, y: 0.75 },
        ],
      },
      rect: { x: 100, y: 50, w: 200, h: 100 },
      points: null,
      alpha: 1,
      target: 1,
      parts: [],
      ticks: 0,
      warm: false,
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d')!
    drawing.flareInside(
      c,
      layer as never,
      layer.rect,
      env as never,
      0.5,
      edges
        .layerEdge(lightning, layer as never, layer.rect, env as never)
        .mask(),
    )
    const data = c.getImageData(100, 50, 200, 100).data
    let red = 0
    // The picture's red is 204; the flare lifts it.
    for (let i = 0; i < data.length; i += 4) if (data[i] > 235) red++
    // The flare's strength across the left line of the shape, at x = 100.
    const lift = (x: number): number => c.getImageData(x, 100, 1, 1).data[3]
    return {
      share: red / (200 * 100),
      far: lift(70),
      outside: lift(90),
      line: lift(100),
      inside: lift(130),
    }
  })
  expect(flare.share).toBeGreaterThan(0.6)
  expect(flare.far).toBe(0)
  expect(flare.outside).toBeGreaterThan(0)
  expect(flare.line).toBeGreaterThan(flare.outside)
  expect(flare.inside).toBeGreaterThan(flare.line)
})

test('the glow pulse shows over its shape', async ({ page }): Promise<void> => {
  await page.goto('/')
  const share = await page.evaluate(async () => {
    const { createMotionScene } = await import('/src/lantern/motionRenderer.ts')
    const width = 400
    const height = 200
    const picture = new OffscreenCanvas(width, height)
    const p = picture.getContext('2d')!
    p.fillStyle = '#e44'
    p.fillRect(0, 0, width, height)
    const scene = createMotionScene()
    scene.setSource({ image: picture, width, height })
    scene.resize(width, height, { width, height })
    scene.setEffects(
      [
        {
          kind: 'pulse',
          settings: { amount: 1 },
          spot: [
            [
              [0.25, 0.25],
              [0.75, 0.25],
              [0.75, 0.75],
              [0.25, 0.75],
            ],
          ],
        },
      ],
      true,
    )
    scene.step(100)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d')!
    scene.draw(c)
    const data = c.getImageData(100, 50, 200, 100).data
    let drawn = 0
    // The picture's red is 238; the glow lifts it.
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3] > 200 && data[i] > 245) drawn++
    return drawn / (200 * 100)
  })
  expect(share).toBeGreaterThan(0.6)
})
