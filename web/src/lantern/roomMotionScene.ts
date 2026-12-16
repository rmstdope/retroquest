/**
 * The simulation and drawing of the movement over a room's painting. It knows
 * nothing of the page: it is told the size of the canvas and of the picture
 * (so a box, which is a fraction of the picture, lands where the picture's
 * trimmed fit puts it), the movement that applies (`setEffects`), and then
 * stepped and drawn. Everything is gentle: a few slow specks, at most a couple
 * of leaves at a time, a quiet trickle. The amount follows the size of what is
 * seen, so a small picture is no more crowded than a large one. A floating
 * kind handed a drawn shape plays inside it: its specks are as dense as over
 * the whole picture by the area of the shape, stay in it, and fade out as they
 * near its line. A layer that stops applying fades out over about a second and
 * a new one fades in; a room entered fresh is run ahead first, so it is
 * already under way.
 *
 * The scene knows no kind by name. Each kind is a module (`kinds/<kind>.ts`)
 * that says how its layer is made, stepped and drawn, and the table of them
 * (`motionKinds.ts`) is what the scene loops over: it keeps the layers, their
 * fade, the clock and the canvas, and asks the layer's kind for the rest.
 */
import { PICTURE_SPACE } from './pictureFiles'
import { isSpotKind } from './roomMotion'
import type { MotionKind, MotionSpec } from './roomMotion'
import { settingValue } from './motionEffects'
import { MOTION_KINDS } from './motionKinds'
import type {
  DrawPass,
  Layer,
  MotionKindDef,
  PictureSize,
  PictureSource,
  Pt,
  Rect,
  SceneEnv,
} from './motionKind'
import {
  BASE_HEIGHT,
  BASE_WIDTH,
  boxRect,
  pointPosition,
} from './motionGeometry'
import { SAMPLE_HEIGHT, SAMPLE_WIDTH, shapePath } from './motionDrawing'
import { layerEdge } from './shapeEdge'
import { pictureReady } from './spotFrame'

export { boxRect, pointPosition }
export type { PictureSize, PictureSource, Rect }

/** A tick of the simulation, in milliseconds (60 frames a second). */
const TICK_MS = 1000 / 60
/** Ticks a fresh room is run ahead. */
const WARM_TICKS = 600
/** How long a layer takes to fade in or out. */
const FADE_MS = 1000

/** The passes of a frame, in the order they are drawn: what redraws the painting itself lies under every other layer. */
const PASSES: readonly DrawPass[] = ['flash', 'redraw', 'over']

/** Every kind, by its name in the manifest. */
const KIND_DEFS: ReadonlyMap<string, MotionKindDef> = new Map(
  MOTION_KINDS.map((kind): [string, MotionKindDef] => [kind.type, kind]),
)

/** The kind `kind` is, as the table has it. */
function kindDef(kind: MotionKind): MotionKindDef {
  const def = KIND_DEFS.get(kind)
  if (!def) throw new Error(`No kind of movement is named ${kind}.`)
  return def
}

/** What a scene is driven through. */
export interface MotionScene {
  /** The picture itself, for the effects that redraw it (pond ripples); null while it is not there. */
  setSource(source: PictureSource | null): void
  /** The canvas is `width` × `height` pixels, showing a picture of `picture` size trimmed to fill it. */
  resize(width: number, height: number, picture: PictureSize): void
  /** What applies now; with `instant`, a new layer is run ahead and starts at full strength. */
  setEffects(specs: readonly MotionSpec[], instant: boolean): void
  /** Move on `ms` milliseconds. */
  step(ms: number): void
  /** Draw what there is onto `ctx` (clearing it first). */
  draw(ctx: CanvasRenderingContext2D): void
  /** Whether nothing is left to run or fade. */
  isEmpty(): boolean
  /** How many specks of `kind` are live, over every layer of it. */
  count(kind: MotionKind): number
}

/** Make a scene. */
export function createMotionScene(): MotionScene {
  let width = BASE_WIDTH
  let height = BASE_HEIGHT
  let picture: PictureSize = { width: 16, height: 9 }
  let layers: Layer[] = []
  let source: PictureSource | null = null
  let scratch: OffscreenCanvas | null = null
  /** A small copy of the painting and its patches as RGBA, for the beams' colours; null when it cannot be read, undefined when not yet made. */
  let colours: Uint8ClampedArray | null | undefined
  /** The painting with its patches laid into one canvas, and what it was made of; null until a redraw needs it. */
  let flat: {
    picture: PictureSource
    patches: CanvasImageSource[]
  } | null = null
  let clock = 0
  let carry = 0

  /** Canvas pixels to a picture pixel when the picture is shown trimmed to fill the canvas. */
  function cover(): number {
    return Math.max(width / picture.width, height / picture.height)
  }

  /** What the kinds may read of this scene. */
  const env: SceneEnv = {
    get width() {
      return width
    },
    get height() {
      return height
    },
    get picture() {
      return picture
    },
    get source() {
      return source
    },
    /** One copy of the painting and its patches, made anew only when the patches that are on change. */
    flatSource(): PictureSource | null {
      const patches = source?.patches?.() ?? []
      if (!source || patches.length === 0) {
        flat = null
        return source
      }
      const { image, width: w, height: h } = source
      const made = flat?.patches
      if (
        flat &&
        flat.picture.width === w &&
        flat.picture.height === h &&
        made?.length === patches.length &&
        patches.every((patch, i) => patch === made[i])
      )
        return flat.picture
      // The patches as they were just read, for a picture that cannot be copied.
      const loose = { image, width: w, height: h, patches: () => patches }
      // An image not decoded yet would be left blank in a copy that is kept.
      if (typeof OffscreenCanvas === 'undefined' || !pictureReady(loose))
        return loose
      const canvas = new OffscreenCanvas(w, h)
      const c = canvas.getContext('2d')
      if (!c) return loose
      c.drawImage(image, 0, 0, w, h)
      for (const patch of patches) c.drawImage(patch, 0, 0, w, h)
      flat = { picture: { image: canvas, width: w, height: h }, patches }
      return flat.picture
    },
    get clock() {
      return clock
    },
    get layers() {
      return layers
    },
    unit(): number {
      return Math.min(1, Math.max(0.6, width / BASE_WIDTH))
    },
    cover,
    k(): number {
      return (cover() * picture.width) / PICTURE_SPACE.width
    },
    setting(layer: Layer, id: string): number {
      return settingValue(layer.spec.kind, layer.spec.settings, id)
    },
    /** The small copy of the picture as shown (patches laid); null where it cannot be read, and not kept while the picture is not decoded yet. */
    pictureColours(): Uint8ClampedArray | null {
      if (colours !== undefined) return colours
      if (!source || typeof OffscreenCanvas === 'undefined') return null
      try {
        const sampler = new OffscreenCanvas(SAMPLE_WIDTH, SAMPLE_HEIGHT)
        const c = sampler.getContext('2d')
        if (!c) return null
        c.drawImage(source.image, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
        for (const patch of source.patches?.() ?? [])
          c.drawImage(patch, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
        const { data } = c.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
        const middle = (SAMPLE_HEIGHT / 2) * SAMPLE_WIDTH + SAMPLE_WIDTH / 2
        if (data[middle * 4 + 3] === 0) return null
        colours = data
        return data
      } catch {
        colours = null
        return null
      }
    },
    scratchContext(
      w: number,
      h: number,
    ): OffscreenCanvasRenderingContext2D | null {
      if (typeof OffscreenCanvas === 'undefined') return null
      if (!scratch || scratch.width !== w || scratch.height !== h)
        scratch = new OffscreenCanvas(w, h)
      return scratch.getContext('2d')
    },
  }

  /** The corners of the shape a floating kind plays in, on the canvas; null for any other layer. */
  function pointsOf(spec: MotionSpec): Pt[] | null {
    if (!spec.polygon || isSpotKind(spec.kind)) return null
    return spec.polygon.map((p) => pointPosition(p, { width, height }, picture))
  }

  /** The rectangle a spec plays over: the canvas, or its box where that is in view. */
  function rectOf(spec: MotionSpec): Rect | null {
    if (!spec.box) return { x: 0, y: 0, w: width, h: height }
    return boxRect(spec.box, { width, height }, picture)
  }

  /** What tells one layer from another: its kind, box, mark, drawn shape and settings, so a shape that moves is laid anew. */
  function keyOf(spec: MotionSpec): string {
    const b = spec.box
    const at = b ? `@${b.x},${b.y},${b.width},${b.height}` : ''
    const mark = b?.mark ? `^${b.mark.x},${b.mark.y}` : ''
    const shape = spec.polygon
      ? `~${spec.polygon.map((p) => `${p.x},${p.y}`).join(';')}`
      : ''
    const set = spec.settings ? `#${JSON.stringify(spec.settings)}` : ''
    return `${spec.kind}${at}${mark}${shape}${set}`
  }

  /** What a layer of its kind runs with: the unit, and its amount and speed. */
  function runOf(layer: Layer): { u: number; amount: number; speed: number } {
    return {
      u: env.unit(),
      amount: env.setting(layer, 'amount'),
      speed: env.setting(layer, 'speed'),
    }
  }

  /** Seed the specks a layer's kind starts with. */
  function seed(layer: Layer): void {
    layer.parts = []
    const rect = layer.rect
    if (!rect) return
    kindDef(layer.spec.kind).seed?.(layer, rect, env, runOf(layer))
  }

  function makeLayer(spec: MotionSpec, instant: boolean): Layer {
    const layer: Layer = {
      key: keyOf(spec),
      spec,
      rect: rectOf(spec),
      points: pointsOf(spec),
      alpha: instant ? 1 : 0,
      target: 1,
      parts: [],
      ticks: 0,
      warm: instant,
    }
    lay(layer)
    return layer
  }

  /** Seed a layer, and run it ahead if it is meant to be under way. */
  function lay(layer: Layer): void {
    layer.ticks = 0
    seed(layer)
    if (layer.warm)
      for (let i = 0; i < WARM_TICKS; i++) tick(layer, i * TICK_MS)
  }

  /** Advance one layer by one tick at time `t`; its kind spawns what comes and goes and moves what is live. */
  function tick(layer: Layer, t: number): void {
    const rect = layer.rect
    layer.ticks++
    if (!rect) return
    kindDef(layer.spec.kind).tick?.(layer, rect, env, t, runOf(layer))
  }

  function drawLayer(c: CanvasRenderingContext2D, layer: Layer): void {
    const rect = layer.rect
    if (!rect) return
    const def = kindDef(layer.spec.kind)
    c.save()
    c.globalAlpha = layer.alpha
    const cut =
      def.edge !== 'spills' &&
      !(typeof def.edge === 'object' && def.edge.clip === false)
    if (layer.spec.polygon && cut) {
      shapePath(c, layer, rect, env)
      c.clip()
    }
    def.draw(c, layer, rect, env, {
      ...runOf(layer),
      edge: layerEdge(def, layer, rect, env),
    })
    c.restore()
  }

  return {
    setSource(next) {
      source = next
      colours = undefined
      flat = null
    },
    resize(w, h, pic) {
      if (
        w === width &&
        h === height &&
        pic.width === picture.width &&
        pic.height === picture.height
      )
        return
      width = w
      height = h
      picture = pic
      for (const layer of layers) {
        layer.rect = rectOf(layer.spec)
        layer.points = pointsOf(layer.spec)
        lay(layer)
      }
    },
    setEffects(specs, instant) {
      // A patch may have been laid or lifted, so the beams read the picture anew.
      colours = undefined
      const wanted = new Map(specs.map((s) => [keyOf(s), s]))
      for (const layer of layers) {
        layer.target = wanted.has(layer.key) ? 1 : 0
        wanted.delete(layer.key)
      }
      // A layer that is leaving and wanted again is called back, not doubled.
      if (instant) layers = layers.filter((l) => l.target === 1)
      for (const spec of wanted.values()) layers.push(makeLayer(spec, instant))
    },
    step(ms) {
      clock += ms
      carry += ms
      const ticks = Math.min(6, Math.floor(carry / TICK_MS))
      carry = ticks === 6 ? 0 : carry - ticks * TICK_MS
      for (const layer of layers)
        for (let i = 0; i < ticks; i++) tick(layer, clock)
      for (const layer of layers) {
        const move = ms / FADE_MS
        layer.alpha =
          layer.target === 1
            ? Math.min(1, layer.alpha + move)
            : Math.max(0, layer.alpha - move)
      }
      layers = layers.filter((l) => l.target === 1 || l.alpha > 0)
    },
    draw(ctx) {
      ctx.clearRect(0, 0, width, height)
      // What redraws the painting itself lies under every other layer, whatever
      // order the manifest lists them in, else it would paint over the glints,
      // mist and specks drawn before it; the flash comes first, so it never
      // hides the ripples' water.
      const shown = layers.filter((l) => l.alpha > 0)
      for (const pass of PASSES)
        for (const layer of shown)
          if ((kindDef(layer.spec.kind).pass ?? 'over') === pass)
            drawLayer(ctx, layer)
    },
    isEmpty() {
      return layers.length === 0
    },
    count(kind) {
      return layers
        .filter((l) => l.spec.kind === kind)
        .reduce((sum, l) => sum + l.parts.length, 0)
    },
  }
}
