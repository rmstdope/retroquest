/**
 * Where a room's picture is served from: the image Content Studio made for the
 * room, named by the same id as the room's entry in the act's image list.
 */
import { desktopShell } from '@/desktop/shell'
import { roomTrackId } from './musicLists'
import { ELIOR_PORTRAIT_ID, TITLE_IMAGE_ID, portraitId } from './imageLists'
import { SMALL_FILE_WIDTH, SMALL_FOLDER } from './pictureFiles'

/** Whether the half-size copies are used; null until the first picture is asked for. */
let small: boolean | null = null

/**
 * Whether this screen is small enough for the half-size pictures: at most
 * `SMALL_FILE_WIDTH` device pixels wide. The desktop game ships the full
 * pictures only, and a screen that says nothing gets them too.
 */
function screenIsSmall(): boolean {
  if (typeof window === 'undefined' || desktopShell()) return false
  const pixels = (window.screen?.width ?? 0) * (window.devicePixelRatio || 1)
  return pixels > 0 && pixels <= SMALL_FILE_WIDTH
}

/** Forget which size of picture this screen takes (tests). */
export function forgetPictureSize(): void {
  small = null
}

/**
 * The URL of the room picture or patch file called `name`, at the size this
 * screen takes. Decided once for the page, so that a picture keeps one address:
 * the game compares and remembers pictures by it.
 */
function roomFileUrl(name: string): string {
  small ??= screenIsSmall()
  return `${import.meta.env.BASE_URL}images/generated/${small ? `${SMALL_FOLDER}/` : ''}${name}.webp`
}

/**
 * The URL of the picture of a room, or '' while no room is known. `variant`
 * names another picture the room has (`Room.pictureVariant`), whose id adds
 * `-<variant>`; '' is the room's one picture. The file may not exist yet
 * (pictures are made by hand after the room is listed); the stage then shows
 * its paper backdrop, or the room's own picture where a variant is not made.
 */
export function roomPictureUrl(
  actName: string,
  roomKey: string,
  variant = '',
): string {
  if (!actName || !roomKey) return ''
  const id = roomTrackId(actName, roomKey)
  return roomFileUrl(variant ? `${id}-${variant}` : id)
}

/** A room picture's address, at either size: what comes before its file name, and the name. */
const FULL_OR_SMALL = new RegExp(
  `(/images/generated/)(?:${SMALL_FOLDER}/)?([^/]+\\.webp)$`,
)

/**
 * The URL of the small copy of a room picture (or a variant's or a patch's):
 * `images/generated/[1920/]<name>.webp` becomes
 * `images/generated/thumbs/<name>.webp`, the file the build writes
 * (`thumbnails.config.ts`). Any other URL comes back as it is. The copy may
 * not exist (the dev server has none); callers fall back to the picture itself.
 */
export function pictureThumbUrl(url: string): string {
  return url.replace(FULL_OR_SMALL, '$1thumbs/$2')
}

/** Whether the file at a URL is a picture that loads. */
type PictureProbe = (url: string) => Promise<boolean>

/** The browser's check: the file loads as an image. */
const loadsAsImage: PictureProbe = (url) =>
  new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve(false)
    const image = new Image()
    image.onload = () => resolve(true)
    image.onerror = () => resolve(false)
    image.src = url
  })

let probe: PictureProbe = loadsAsImage
const answers: Record<string, Promise<boolean>> = {}

/** Replace the picture check (tests); null restores the browser's and forgets the answers. */
export function setPictureProbe(replacement: PictureProbe | null): void {
  probe = replacement ?? loadsAsImage
  for (const url of Object.keys(answers)) delete answers[url]
}

/**
 * Whether the picture at `url` exists and loads, asked once per file. A room's
 * other picture is shown only once this says yes, so a picture not made yet
 * never blanks the stage. A "no" is kept for the page's lifetime: pictures
 * are painted outside the game, and a reload asks again.
 */
export function pictureExists(url: string): Promise<boolean> {
  answers[url] ??= probe(url)
  return answers[url]
}

/**
 * The URL of a character's portrait: the image Content Studio made for the
 * character class `classKey` of the act, named as the act's image list names
 * it (one file for a character who appears in several acts). The file may
 * not exist yet; the speech then shows an initial card.
 */
export function portraitUrl(actName: string, classKey: string): string {
  if (!actName || !classKey) return ''
  return `${import.meta.env.BASE_URL}images/generated/${portraitId(actName, classKey)}.png`
}

/**
 * The URL of Elior's portrait, one file for every act. The file may not exist
 * yet; his lines then show the initial card.
 */
export function eliorPortraitUrl(): string {
  return `${import.meta.env.BASE_URL}images/generated/${ELIOR_PORTRAIT_ID}.png`
}

/**
 * The URL of the title screen's picture. The file may not exist yet; the title
 * then shows the opening dream's picture.
 */
export function titlePictureUrl(): string {
  return roomFileUrl(TITLE_IMAGE_ID)
}

/**
 * The URL of a patch of a room's picture: the transparent picture Content
 * Studio makes for it, named `<image id>.<patch id>` beside the room's
 * picture (or of its other picture, `variant`). The file may not exist (a patch is made by hand when the story
 * calls for it); `madePatches` says which the images manifest lists.
 */
export function roomPatchUrl(
  actName: string,
  roomKey: string,
  patchId: string,
  variant = '',
): string {
  if (!actName || !roomKey) return ''
  const id = roomTrackId(actName, roomKey)
  return roomFileUrl(`${variant ? `${id}-${variant}` : id}.${patchId}`)
}

/**
 * The ids of the patches the images manifest lists under image `imageId`.
 * Tolerant of anything: a manifest that is not an object, an image with no
 * `patches` key (a game that has none made) or an entry that is not an
 * object all give none.
 */
export function madePatches(manifest: unknown, imageId: string): string[] {
  if (typeof manifest !== 'object' || manifest === null) return []
  const image: unknown = (manifest as Record<string, unknown>)[imageId]
  if (typeof image !== 'object' || image === null) return []
  const patches: unknown = (image as Record<string, unknown>).patches
  if (typeof patches !== 'object' || patches === null) return []
  return Object.keys(patches)
}
