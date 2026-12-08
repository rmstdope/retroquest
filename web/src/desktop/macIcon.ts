/**
 * The Mac icon of the game: the Windows copy's picture, cut to the Mac's rounded
 * square with its usual margin and shadow, at every size macOS asks for.
 */
import sharp from 'sharp'
// With its extension: `node` runs this file as it is.
import { FRAME } from './windowsIcon.ts'

/** Apple's icon grid: the canvas, the rounded square on it and its corners. */
const CANVAS = 1024
const SQUARE = 824
const MARGIN = (CANVAS - SQUARE) / 2
const RADIUS = 185

/** The shadow under the square: how far it falls and how soft it is. */
const SHADOW_DROP = 12
const SHADOW_BLUR = 12

/** The sizes macOS shows an icon at, each also stored at double size. */
const SIZES = [16, 32, 128, 256, 512]

/** The rounded square as a picture `size` wide, `left` and `top` into it. */
function roundedSquare(
  size: number,
  left: number,
  top: number,
  opacity: number,
): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">` +
      `<rect x="${left}" y="${top}" width="${SQUARE}" height="${SQUARE}" ` +
      `rx="${RADIUS}" fill-opacity="${opacity}"/></svg>`,
  )
}

/** The icon at its largest, made from `picture`. */
async function master(picture: string): Promise<Buffer> {
  const art = await sharp(picture)
    .extract(FRAME)
    .resize(SQUARE, SQUARE)
    .ensureAlpha()
    .composite([{ input: roundedSquare(SQUARE, 0, 0, 1), blend: 'dest-in' }])
    .png()
    .toBuffer()
  const shadow = await sharp(
    roundedSquare(CANVAS, MARGIN, MARGIN + SHADOW_DROP, 0.35),
  )
    .blur(SHADOW_BLUR)
    .png()
    .toBuffer()
  return sharp(shadow)
    .composite([{ input: art, left: MARGIN, top: MARGIN }])
    .png()
    .toBuffer()
}

/** The files of the `.iconset` folder `iconutil` turns into an `.icns`. */
export async function macIconset(
  picture: string,
): Promise<{ file: string; png: Buffer }[]> {
  const icon = await master(picture)
  return Promise.all(
    SIZES.flatMap((size) =>
      [1, 2].map(async (scale) => ({
        file: `icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`,
        png: await sharp(icon)
          .resize(size * scale)
          .png()
          .toBuffer(),
      })),
    ),
  )
}
