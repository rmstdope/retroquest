// @vitest-environment node
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { macIconset, macMaster } from './macIcon'
import { COVER_LARGE, COVER_SMALL } from './windowsIcon'

const PICTURE = join(import.meta.dirname, '../../desktop-icon/cover.jpg')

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

  it('uses the small cut up to 32 points and the whole cover from 128', async () => {
    const found = await macIconset(PICTURE)
    const pixels = async (png: Buffer): Promise<Buffer> =>
      sharp(png).ensureAlpha().raw().toBuffer()
    const pick = (file: string): Buffer =>
      found.find((f) => f.file === file)!.png
    const small = await macMaster(PICTURE, COVER_SMALL)
    const large = await macMaster(PICTURE, COVER_LARGE)
    for (const [file, master, size] of [
      ['icon_16x16.png', small, 16],
      ['icon_32x32@2x.png', small, 64],
      ['icon_128x128.png', large, 128],
      ['icon_512x512@2x.png', large, 1024],
    ] as const) {
      const expected = await sharp(master).resize(size).png().toBuffer()
      expect((await pixels(pick(file))).equals(await pixels(expected))).toBe(
        true,
      )
    }
  })
})
