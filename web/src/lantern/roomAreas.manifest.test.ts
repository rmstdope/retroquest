import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/** A box as the images manifest keeps it (fractions) or the studio does (pixels). */
interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** What these tests read of one picture in the images manifest. */
interface ManifestPicture {
  areas?: Record<string, Box & { mark?: { x: number; y: number } }>
}

/** An area as Content Studio places it: in pixels of `of`, or of the take when it names none. */
interface StudioArea extends Box {
  point?: { x: number; y: number }
  of?: { width: number; height: number }
}

/** What these tests read of one picture's areas in Content Studio's edits. */
interface StudioPicture {
  takeAreas?: Record<string, Record<string, StudioArea>>
}

/** What these tests read of one picture in Content Studio's lock. */
interface LockedPicture {
  take: number
  inputs: { width: number; height: number }
}

/** Reads a JSON file, its path relative to `web/`. */
function read<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

const MANIFEST = read<Record<string, ManifestPicture>>(
  'public/images/generated/manifest.json',
)
const EDITS = read<{ images: Record<string, StudioPicture> }>(
  '../content-studio/images/edits.json',
).images
const LOCK = read<Record<string, LockedPicture>>(
  '../content-studio/images/lock.json',
)

/**
 * The areas of the manifest that are not where the studio placed them on the
 * published take: the studio places them in pixels of the size each area names
 * (`of`), or of the take when it names none, and the manifest keeps them as
 * fractions of the picture, whatever size it is published at.
 * `compared` counts the areas that had a place in the studio to hold against.
 */
function misplaced(): { bad: string[]; compared: number } {
  const bad: string[] = []
  let compared = 0
  for (const [id, { areas = {} }] of Object.entries(MANIFEST)) {
    const lock = LOCK[id]
    const placed = lock && EDITS[id]?.takeAreas?.[String(lock.take)]
    if (!placed) continue
    for (const [name, area] of Object.entries(areas)) {
      const source = placed[name]
      if (!source) continue
      const { width, height } = source.of ?? lock.inputs
      compared += 1
      const pairs = [
        [area.x, source.x / width],
        [area.y, source.y / height],
        [area.width, source.width / width],
        [area.height, source.height / height],
      ]
      if (area.mark && source.point)
        pairs.push(
          [area.mark.x, source.point.x / width],
          [area.mark.y, source.point.y / height],
        )
      // The manifest rounds its fractions to six decimals.
      if (pairs.some(([got, want]) => Math.abs(got - want) > 1e-5))
        bad.push(`${id} ${name}`)
    }
  }
  return { bad, compared }
}

describe('the areas of the room pictures', () => {
  it('sit where the studio placed them on the picture', () => {
    const { bad, compared } = misplaced()
    expect(compared).toBeGreaterThan(0)
    expect(bad).toEqual([])
  })
})
