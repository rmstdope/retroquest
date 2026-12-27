/**
 * The patches of a room's picture: the small changes the picture needs as the
 * story moves on (a thing taken, a character gone, a way opened), each with an
 * id, a title and the words for the edit. A patch about one thing links to that
 * thing's named area (`roomAreas.ts`), so the navigator need not mark the spot
 * twice. A change that alters the whole view is another picture, not a patch;
 * the Village Chapel's candle-lit, whose light covers almost the whole picture,
 * is the agreed exception, and the Hidden Glade's darkness-lifted is a second
 * such patch. The declared
 * lists live in `act<N>/roomPatches.ts`, and each patch's place in the stack is
 * said there once (`ImagePatch` in the engine): `on` the patch it is painted
 * on, `above` those it only lies over, `coversPicture` on a patch that repaints
 * most of the picture, and `alsoOn` for a change that can happen under or over
 * such a cover, and `apart` for two that are never on together.
 * `roomPatches.test.ts` fails for a patch not placed against a cover, and for
 * two patches whose areas overlap (as the images manifest places them) with
 * neither on or above the other nor declared apart: move an area onto another
 * in the studio and the failure names the room and the pair to place.
 * It fails too for an `above` whose upper patch the golden path never shows
 * without the lower one: that patch is painted `on` it, or says in
 * `aboveBecause` how other play shows it alone.
 * Declaration order means nothing. A patch not made
 * yet is not a defect. The base picture shows the room as the game starts: a
 * thing there at the start has a taken or gone patch, a thing or a way that
 * only turns up later an appears or open patch, unless the change needs no
 * patch of its own (the area's `unpatched` reason, or its `unseenLeaving` for
 * a leaving no player sees). A thing that changes state
 * (a candle lit, a well purified) has a patch of its own;
 * `roomStateChanges.test.ts` holds the golden-path changes against the
 * patches, or the reason one needs none. Sir Cedric, who follows the player
 * through a whole act, has none.
 */
import type { StackedPatch } from '@/engine'

/** A patch as Content Studio's list holds it: its id, title, words, area and `over` (the patch it is painted on). */
export type ListedPatch = Pick<
  StackedPatch,
  'id' | 'title' | 'text' | 'area'
> & { over?: string }

/** The Content Studio list form of `patch`. */
export function listedPatch(patch: StackedPatch): ListedPatch {
  return {
    id: patch.id,
    title: patch.title,
    text: patch.text,
    ...(patch.area !== undefined ? { area: patch.area } : {}),
    ...(patch.on !== undefined ? { over: patch.on } : {}),
  }
}
