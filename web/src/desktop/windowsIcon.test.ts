// @vitest-environment node
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { windowsIcon } from './windowsIcon'

const PICTURE = join(import.meta.dirname, '../../public/icons/favicon.png')

/** The pictures inside an `.ico`, as its directory lists them. */
function pictures(ico: Buffer): { size: number; png: Buffer }[] {
  return Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
    const entry = 6 + index * 16
    const start = ico.readUInt32LE(entry + 12)
    return {
      size: ico.readUInt8(entry) || 256,
      png: ico.subarray(start, start + ico.readUInt32LE(entry + 8)),
    }
  })
}

describe('windowsIcon', () => {
  it('holds a picture at every size Windows asks for', async () => {
    const ico = await windowsIcon(PICTURE)
    expect(ico.readUInt16LE(2)).toBe(1)
    const found = pictures(ico)
    expect(found.map((picture) => picture.size)).toEqual([16, 24, 32, 48, 256])
    for (const { size, png } of found) {
      const meta = await sharp(png).metadata()
      expect([meta.format, meta.width, meta.height]).toEqual([
        'png',
        size,
        size,
      ])
    }
  })

  it('cuts the dark border away, so the frame reaches the sides', async () => {
    const [largest] = pictures(await windowsIcon(PICTURE)).slice(-1)
    const { data, info } = await sharp(largest!.png)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const background = [22, 16, 24]
    const painted = (x: number, y: number): boolean =>
      background.reduce(
        (sum, value, c) =>
          sum +
          Math.abs(data[(y * info.width + x) * info.channels + c]! - value),
        0,
      ) > 40
    const column = (x: number): boolean =>
      Array.from({ length: info.height }, (_, y) => y).some((y) =>
        painted(x, y),
      )
    expect(column(1)).toBe(true)
    expect(column(info.width - 2)).toBe(true)
  })
})
