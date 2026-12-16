/**
 * The picture as the player sees it: the painting with the patches that are on
 * laid over it, for the movements that redraw it or read its colours. Only
 * this module lays the patches and judges whether a copy of the picture can be
 * made yet or is out of date; the painting itself cannot be reached through it.
 * Copies at other sizes (`spotFrame.ts`) are made with `lay` and kept with
 * `keep`.
 */
import type { DrawingContext, PictureSource } from './motionKind'

/** The size of the small copy of the picture the colours are read from. */
export const SAMPLE_WIDTH = 192
export const SAMPLE_HEIGHT = 108

/** Where a copy is kept between frames: whoever wants one kept holds one of these, empty at first. */
export interface Kept<T> {
  key?: string
  made?: T
}

/** The strips of the picture as shown, for a kind that redraws it strip by strip. */
export interface PictureStrips {
  /** The painting's own pixel size, which `sx`, `sy`, `sw` and `sh` are in. */
  readonly width: number
  readonly height: number
  /** Draw the strip `strip` of the picture onto `c`, where `to` says on the canvas. */
  draw(
    c: DrawingContext,
    strip: { sx: number; sy: number; sw: number; sh: number },
    to: { dx: number; dy: number; dw: number; dh: number },
  ): void
}

/** The painting with the patches that are on, however a movement wants it. */
export interface ShownPicture {
  /** Draw the painting and then its patches, in order, over the box given. */
  lay(c: DrawingContext, x: number, y: number, w: number, h: number): void
  /**
   * The copy `kept` holds, made anew with `make` when the painting, its
   * patches, its own size or `size` (what else the copy depends on) differ
   * from what it was made of. Null, and nothing kept, while an image has not
   * decoded, since it would be left blank; also when `make` answers undefined.
   */
  keep<T>(kept: Kept<T>, size: string, make: () => T | undefined): T | null
  /**
   * The picture for drawing in strips. With patches on it is one copy of the
   * painting and them, in the painting's own pixels: a strip drawn from the
   * painting and then from each patch costs several times as much. Where no
   * copy can be made, each strip is drawn from the painting and every patch.
   */
  strips(): PictureStrips
  /** A small copy of the picture as RGBA; null where it cannot be read. */
  colours(): Uint8ClampedArray | null
  /** Look again at which patches are on. They are read once until this is called: once a frame, not once a strip. */
  refresh(): void
}

const imageIds = new WeakMap<object, number>()
let nextImageId = 1

/** A number for the image `image`, the same each time it is asked for. */
function imageId(image: CanvasImageSource): number {
  let id = imageIds.get(image)
  if (id === undefined) {
    id = nextImageId++
    imageIds.set(image, id)
  }
  return id
}

/** An image's own pixel size: an image element's natural size (its `width` is how big it is shown), else its `width` and `height`; 0 when unknown. */
function pixelSize(image: CanvasImageSource): { w: number; h: number } {
  if ('naturalWidth' in image)
    return { w: Number(image.naturalWidth), h: Number(image.naturalHeight) }
  const sized = image as { width?: unknown; height?: unknown }
  return { w: Number(sized.width) || 0, h: Number(sized.height) || 0 }
}

/** Make the picture as shown of `source`, the painting and the patches it says are on. */
export function createShownPicture(source: PictureSource): ShownPicture {
  let read: CanvasImageSource[] | null = null
  const flat: Kept<OffscreenCanvas> = {}
  const sample: Kept<Uint8ClampedArray | null> = {}
  /** The colours as answered since the last refresh: they are asked for once a speck a frame. */
  let answered: Uint8ClampedArray | null | undefined

  /** The patches that are on, as last read. */
  function patches(): CanvasImageSource[] {
    return (read ??= source.patches?.() ?? [])
  }

  /** The painting and its patches, in the order they are laid. */
  function images(): CanvasImageSource[] {
    return [source.image, ...patches()]
  }

  /** `ShownPicture.lay`. */
  function lay(
    c: DrawingContext,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    for (const image of images()) c.drawImage(image, x, y, w, h)
  }

  /** `ShownPicture.keep`. */
  function keep<T>(
    kept: Kept<T>,
    size: string,
    make: () => T | undefined,
  ): T | null {
    const laid = images()
    if (laid.some((i) => 'naturalWidth' in i && !(Number(i.naturalWidth) > 0)))
      return null
    const key = `${laid.map(imageId).join('+')}@${source.width}x${source.height}@${size}`
    if (kept.key === key && kept.made !== undefined) return kept.made
    const made = make()
    if (made === undefined) return null
    kept.key = key
    kept.made = made
    return made
  }

  /** One copy of the painting and its patches in the painting's own pixels; null where none can be made. */
  function flattened(): OffscreenCanvas | null {
    if (typeof OffscreenCanvas === 'undefined') return null
    return keep(flat, '', () => {
      const canvas = new OffscreenCanvas(source.width, source.height)
      const c = canvas.getContext('2d')
      if (!c) return undefined
      lay(c, 0, 0, canvas.width, canvas.height)
      return canvas
    })
  }

  /** The colour sample, made anew when the picture has changed. */
  function sampled(): Uint8ClampedArray | null {
    if (typeof OffscreenCanvas === 'undefined') return null
    return keep(sample, '', () => {
      try {
        const sampler = new OffscreenCanvas(SAMPLE_WIDTH, SAMPLE_HEIGHT)
        const c = sampler.getContext('2d')
        if (!c) return undefined
        lay(c, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
        const { data } = c.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT)
        // A clear middle means the painting was not there to draw: ask again.
        const middle = (SAMPLE_HEIGHT / 2) * SAMPLE_WIDTH + SAMPLE_WIDTH / 2
        return data[middle * 4 + 3] === 0 ? undefined : data
      } catch {
        return null
      }
    })
  }

  return {
    lay,
    keep,
    strips() {
      const { width, height } = source
      const copy = patches().length > 0 ? flattened() : null
      const image = copy ?? source.image
      const over = copy ? [] : patches()
      return {
        width,
        height,
        draw(c, { sx, sy, sw, sh }, { dx, dy, dw, dh }) {
          c.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh)
          // A patch is cut at the same share of itself as the strip is of the
          // painting; one of unknown size is taken to be the painting's.
          for (const patch of over) {
            const size = pixelSize(patch)
            const fx = (size.w || width) / width
            const fy = (size.h || height) / height
            c.drawImage(
              patch,
              sx * fx,
              sy * fy,
              sw * fx,
              sh * fy,
              dx,
              dy,
              dw,
              dh,
            )
          }
        },
      }
    },
    colours() {
      if (answered === undefined) answered = sampled()
      return answered
    },
    refresh() {
      read = null
      answered = undefined
    },
  }
}
