// @vitest-environment node
import { join } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { COVER_LARGE, COVER_SMALL, windowsIcon } from './windowsIcon'

const PICTURE = join(import.meta.dirname, '../../desktop-icon/cover.jpg')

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

  it('cuts the whole cover for 256 and the figure and child below', async () => {
    const found = pictures(await windowsIcon(PICTURE))
    for (const { size, png } of found) {
      const cut = size === 256 ? COVER_LARGE : COVER_SMALL
      const expected = await sharp(PICTURE)
        .extract(cut)
        .resize(size, size)
        .ensureAlpha()
        .png()
        .toBuffer()
      const [a, b] = await Promise.all(
        [png, expected].map((p) => sharp(p).raw().toBuffer()),
      )
      expect(a!.equals(b!)).toBe(true)
    }
  })
})
