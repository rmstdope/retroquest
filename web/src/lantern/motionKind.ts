/**
 * What a kind of movement is, to the scene that plays it: the types a kind's
 * module is written against. A kind is one module (`kinds/<kind>.ts`) that
 * says, once, its name, whether it lives on a drawn spot, the settings the
 * studio tunes and how its layer is made, stepped and drawn (`MotionKindDef`),
 * and one line in `motionKinds.ts`. The scene (`roomMotionScene.ts`) loops
 * over that table; the manifest reader and the studio's list of effect types
 * (`motionEffects.ts`) are derived from it.
 */
import type { MotionSpec } from './roomMotion'
import type { EdgeFade } from './shapeEdge'

/** One setting an effect type takes: a slider in the studio. */
export interface EffectSetting {
  /** The key of the setting in the manifest. */
  id: string
  /** What the studio calls the slider. */
  title: string
  min: number
  max: number
  step: number
  /** The value the game plays when the manifest has none. */
  default: number
}

/** A rectangle in canvas pixels. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** The size of the picture the boxes are fractions of. */
export interface PictureSize {
  width: number
  height: number
}

/** A point on the canvas, in pixels. */
export interface Pt {
  x: number
  y: number
}

/** One speck, drop, leaf, ember or puff. */
export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  l: number
  m: number
  ph: number
}

/** One kind of movement running over its rectangle. */
export interface Layer {
  key: string
  spec: MotionSpec
  rect: Rect | null
  /** The corners of a floating kind's drawn shape in canvas pixels; null when it plays over its default placement or is not a floating kind. */
  points: Pt[] | null
  alpha: number
  target: 0 | 1
  parts: Particle[]
  ticks: number
  /** Whether it was run ahead when it started, and so is again when it is laid anew. */
  warm: boolean
}

/** The picture a scene may redraw (the ripples do): the image and its own pixel size. */
export interface PictureSource {
  image: CanvasImageSource
  width: number
  height: number
  /** The patches laid over the painting now, in order, for the effects that redraw what is shown (lightning); absent means none. */
  patches?: () => CanvasImageSource[]
}

/** A 2D context of a canvas or an offscreen canvas. */
export type DrawingContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** What a kind may read of the scene it runs in. */
export interface SceneEnv {
  /** The canvas's width and height, in pixels. */
  readonly width: number
  readonly height: number
  /** The size of the picture the canvas shows, trimmed to fill it. */
  readonly picture: PictureSize
  /** The picture itself, for the kinds that redraw it; null while it is not there. */
  readonly source: PictureSource | null
  /**
   * The picture with the patches that are on flattened into it, for a kind that
   * redraws it strip by strip: a strip drawn from the picture and then from
   * each patch costs several times as much as one drawn from a single image.
   * With no offscreen canvas it is the picture as `source` has it, its
   * `patches` still to be laid. It reads the patches once, so a kind that asks
   * for it need not ask `source` for them.
   */
  flatSource(): PictureSource | null
  /** The scene's clock, in milliseconds. */
  readonly clock: number
  /** Every layer of the scene, in the order they were laid. */
  readonly layers: readonly Layer[]
  /** Sizes and speeds shrink a little with the canvas, never below 60% nor above the drawing's. */
  unit(): number
  /** Canvas pixels to a picture pixel when the picture is shown trimmed to fill the canvas. */
  cover(): number
  /** The size of a picture detail drawn for a 1920 pixel wide picture, on this canvas. */
  k(): number
  /** The value of setting `id` of the layer's kind, as the layer's settings give it. */
  setting(layer: Layer, id: string): number
  /** A small copy of the picture as shown (patches laid) as RGBA; null where it cannot be read. */
  pictureColours(): Uint8ClampedArray | null
  /** A cleared offscreen 2D context of `w` × `h` pixels, kept between frames; null where the browser has none. */
  scratchContext(w: number, h: number): OffscreenCanvasRenderingContext2D | null
}

/** What a layer runs with at its tick or frame: the unit, and its kind's amount and speed. */
export interface KindRun {
  u: number
  amount: number
  speed: number
}

/** A kind that fades to nothing before the line of its drawn shape, or past it where its edge is soft. */
export interface FadedEdge {
  /** How a layer of it fades in the shape `points` (canvas pixels) over `rect`. */
  fade(points: readonly Pt[], rect: Rect, env: SceneEnv): EdgeFade
  /** False for a kind that is not cut by the line as well; absent means it is. */
  clip?: false
}

/**
 * How a kind meets the line of its drawn shape: `clipped`, cut by it;
 * `spills`, not held to it; `stops-short`, cut by it though its light has
 * already ended by its own reach (`glowRadius`); or faded towards it.
 */
export type KindEdge = 'clipped' | 'spills' | 'stops-short' | FadedEdge

/** Where a layer's shape is cut into a picture of what shows of it. */
export interface ShapeMask {
  /** What shows, as the alpha of each of its pixels. */
  canvas: OffscreenCanvas
  /** Where it lies on the scene, in scene pixels. */
  x: number
  y: number
  w: number
  h: number
  /** Mask pixels to a scene pixel. */
  scale: number
}

/** A layer's shape and what its kind shows of it, as its table entry has it. */
export interface LayerEdge {
  /** The corners of the drawn shape in canvas pixels, else of the layer's rectangle. */
  outline: readonly Pt[]
  /** How much of the movement shows at (`x`, `y`), from 0 to 1. */
  shows(x: number, y: number): number
  /** What shows over the whole shape, made once a layer and size; null for a kind that does not fade, or with no offscreen canvas. */
  mask(): ShapeMask | null
}

/** What a layer is drawn with: its run, and the edge of its shape. */
export interface DrawRun extends KindRun {
  edge: LayerEdge
}

/** Where in a frame a kind is drawn: what redraws the painting lies under the rest, the lightning's flash first of all. */
export type DrawPass = 'flash' | 'redraw' | 'over'

/**
 * One kind of movement: everything the game and the studio need to know of
 * it, in one place. `T` is its name in the manifest and `S` whether it lives
 * on a drawn spot, both kept as literals so the kinds' types follow from the table.
 */
export interface MotionKindDef<
  T extends string = string,
  S extends boolean = boolean,
> {
  /** The key of the kind in the manifest. */
  type: T
  /** What the studio calls it. */
  title: string
  /** Whether it needs a spot drawn on the picture rather than floating over the picture; a floating one may still be given shapes to play in. */
  spot: S
  /** The settings it takes. */
  settings: EffectSetting[]
  /** Where a floating kind plays when no shape is drawn for it, as shapes of `[x, y]` corners in picture fractions; absent for a kind that needs a drawn spot. */
  defaultSpot?: [number, number][][]
  /** How a layer of it meets the line of its drawn shape. */
  edge: KindEdge
  /** When in a frame it is drawn; default `over`, on top of the painting and the passes before. */
  pass?: DrawPass
  /** Make the specks a layer starts with (the layer's `parts` are empty and its rectangle is in view). */
  seed?(layer: Layer, rect: Rect, env: SceneEnv, run: KindRun): void
  /** Advance the layer by one tick at time `t`; spawn what comes and goes, move what is live. */
  tick?(layer: Layer, rect: Rect, env: SceneEnv, t: number, run: KindRun): void
  /** Draw the layer onto `c`, which is saved, set to the layer's alpha and, unless its `edge` says otherwise, clipped to its shape. */
  draw(
    c: CanvasRenderingContext2D,
    layer: Layer,
    rect: Rect,
    env: SceneEnv,
    run: DrawRun,
  ): void
}

/** Declare a kind, keeping its name and whether it lives on a spot as literals. */
export function defineKind<T extends string, S extends boolean>(
  def: MotionKindDef<T, S>,
): MotionKindDef<T, S> {
  return def
}
