// @vitest-environment node
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { macIconset } from './macIcon'

const PICTURE = join(import.meta.dirname, '../../public/icons/favicon.png')

/** The alpha of the pixel at `x`, `y` of a picture. */
async function alphaAt(png: Buffer, x: number, y: number): Promise<number> {
  const { data, info } = await sharp(png)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return data[(y * info.width + x) * info.channels + 3]!
}

describe('macIconset', () => {
  it('holds every size macOS asks for, each also at double size', async () => {
    const found = await macIconset(PICTURE)
    const sizes = await Promise.all(
      found.map(async ({ file, png }) => {
        const { width, height } = await sharp(png).metadata()
        return [file, width, height]
      }),
    )
    expect(sizes).toEqual(
      [16, 32, 128, 256, 512].flatMap((size) => [
        [`icon_${size}x${size}.png`, size, size],
        [`icon_${size}x${size}@2x.png`, size * 2, size * 2],
      ]),
    )
  })

  it('is a rounded square inside a margin, with a shadow below', async () => {
    const largest = (await macIconset(PICTURE)).at(-1)!.png
    // The margin and the square's rounded-off corner are clear.
    expect(await alphaAt(largest, 20, 512)).toBe(0)
    expect(await alphaAt(largest, 108, 108)).toBeLessThan(20)
    // The picture itself fills the square.
    expect(await alphaAt(largest, 104, 512)).toBe(255)
    expect(await alphaAt(largest, 512, 104)).toBe(255)
    // The shadow shows under the square, and only faintly.
    const shadow = await alphaAt(largest, 512, 932)
    expect(shadow).toBeGreaterThan(0)
    expect(shadow).toBeLessThan(255)
  })
})
