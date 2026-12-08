/**
 * The Windows icon of the game: the picture it already has, trimmed to its gold
 * frame, at every size Windows asks for.
 */
import sharp from 'sharp'

/**
 * The smallest square of `public/icons/favicon.png` holding its whole frame.
 * It belongs to that exact picture: a new picture needs a new square.
 */
export const FRAME = { left: 156, top: 133, width: 747, height: 747 }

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
        .extract(FRAME)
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
