/**
 * The Windows icon of the game: the Tales of Twinmoor cover, cut by size, at every
 * size Windows asks for.
 */
import sharp from 'sharp'

/**
 * The two cuts of `desktop-icon/cover.jpg` (1024 × 1024): the whole cover, just
 * inside its dark outer edge so the bronze frame is the border, and the hooded
 * figure and child alone, with no lettering and no frame.
 */
export const COVER_LARGE = { left: 14, top: 14, width: 996, height: 996 }
export const COVER_SMALL = { left: 330, top: 500, width: 480, height: 480 }

/** The cut shown at `size` points: the small one below 128, else the large. */
export function coverCut(size: number): typeof COVER_LARGE {
  return size < 128 ? COVER_SMALL : COVER_LARGE
}

/** The sizes Windows shows an icon at. */
const SIZES = [16, 24, 32, 48, 256]

/** The bytes of an `.ico` file's header and of each of its directory entries. */
const HEADER = 6
const ENTRY = 16

/** The `.ico` file made from `picture`, each size stored as a PNG. */
export async function windowsIcon(picture: string): Promise<Buffer> {
  const pngs = await Promise.all(
    SIZES.map((size) =>
      sharp(picture)
        .extract(coverCut(size))
        .resize(size, size)
        .ensureAlpha()
        .png()
        .toBuffer(),
    ),
  )
  const directory = Buffer.alloc(HEADER + ENTRY * SIZES.length)
  directory.writeUInt16LE(1, 2) // an icon, not a cursor
  directory.writeUInt16LE(SIZES.length, 4)
  let offset = directory.length
  pngs.forEach((png, index) => {
    const entry = HEADER + ENTRY * index
    const size = SIZES[index]! % 256 // 256 is written as 0
    directory.writeUInt8(size, entry)
    directory.writeUInt8(size, entry + 1)
    directory.writeUInt16LE(1, entry + 4) // colour planes
    directory.writeUInt16LE(32, entry + 6) // bits per pixel
    directory.writeUInt32LE(png.length, entry + 8)
    directory.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([directory, ...pngs])
}
