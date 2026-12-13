/**
 * The sizes and files of the room pictures. The game measures a room's picture
 * in one coordinate space, `PICTURE_SPACE`, whatever size the file it shows
 * is: the studio's pictures are converted at build time (`roomPictures.config.ts`)
 * into a full copy and a half one, both WebP. This module imports nothing, so
 * the build and the packaging scripts can use it too.
 */

/** The size, in the game's own pixels, that named areas and motion effects are measured in. */
export const PICTURE_SPACE = { width: 1920, height: 1080 } as const

/** The folder of `images/generated` that holds the half-size copies of the room pictures. */
export const SMALL_FOLDER = '1920'

/** The widest the half-size copy of a room picture is. */
export const SMALL_FILE_WIDTH = PICTURE_SPACE.width
/** The widest the full copy of a room picture is. */
export const FULL_FILE_WIDTH = PICTURE_SPACE.width * 2

/**
 * Whether the generated file called `name` (no extension) is a room's picture,
 * a patch of one, or the title picture: the files that come in two WebP sizes.
 * Portraits and the pictures of things and spells do not.
 */
export function isRoomPictureName(name: string): boolean {
  return /^(act\d+-(?!portrait-)|title-screen(\.|$))/.test(name)
}
