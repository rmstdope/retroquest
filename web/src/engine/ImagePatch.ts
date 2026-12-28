/**
 * A room picture's patches and the stack they make. Each act declares them for
 * its own rooms (`Act.declaredPatches`), each patch's place said once: what it
 * is painted on (`on`), what else it lies above (`above`) and, for one that
 * changes under either picture, the covering patch it is painted on too
 * (`alsoOn`). `stackPatches` turns that into what `Act.roomPatches` answers,
 * for the lantern (`lantern/roomPatchState.ts`) and Content Studio's list
 * alike, `stackProblems` says what of it is not placed against a cover, and
 * `overlapProblems` which overlapping patches have no order, and
 * `aboveProblems` which lie `above` a patch they should be painted on.
 */
import type { Character } from './Character'
import type { GameState } from './GameState'
import type { Item } from './Item'

/** What a patch rule reads: the room's things by area id, and the game state. */
export interface PatchContext {
  /** The room's items and characters, by their area id. */
  things: ReadonlyMap<string, Item | Character>
  /** The game state, whose own rooms a loaded game keeps. */
  state: GameState
}

/**
 * When a patch applies: `'present'` while the thing (or way) of its `area` is
 * in the room, `'absent'` while it is not, or a rule of its own, read from the
 * thing's state or a story flag.
 */
export type PatchWhen = 'present' | 'absent' | ((c: PatchContext) => boolean)

/** One patch of a room image, in Content Studio's list format. */
export interface ImagePatch {
  /** Stable slug, unique within the image: `<thing>-<change>`. */
  id: string
  /** Shown in the studio: the change as a short fact ("Bread taken"). */
  title: string
  /** The words for the edit, as the image's own `text` is called. */
  text: string
  /** The id of the named area of the same image this patch is about; absent for a patch about no one thing. */
  area?: string
  /**
   * The id of another area of the same image where the thing of `area` stands
   * while this patch applies (a king who walks to his throne): its name and
   * ring go there, since a picture has one box per area.
   */
  movesTo?: string
  /** When the patch applies; every patch says, so none exists without its rule. */
  when: PatchWhen
  /**
   * The id of another patch of the same image that this one is painted on:
   * Content Studio paints it on that patch's result (the list's `over`) and
   * the game lays it above. Absent for a patch painted straight on the image.
   */
  on?: string
  /**
   * The ids of patches of the same image this one lies above in the game
   * without being painted on them: one that also shows without them, or, for a
   * patch that covers the picture, those it hides.
   */
  above?: readonly string[]
  /**
   * For an `above` id this patch is never seen without on the golden path: how
   * it shows without it in other play (see `aboveProblems`). By that id.
   */
  aboveBecause?: Readonly<Record<string, string>>
  /**
   * The id of a covering patch this change can happen under as well: the
   * same words are painted on the image and again on that patch (a twin,
   * derived by `stackPatches`). Only this patch gets a twin: one painted on
   * it gets none, and nothing flags that.
   */
  alsoOn?: string
  /**
   * The ids of patches of the same image that this one overlaps and whose
   * order does not matter, as the two are never on together. Said on either
   * patch of the pair (see `overlapProblems`).
   */
  apart?: readonly string[]
  /**
   * Whether the patch repaints most of the picture. Every other patch of the
   * image must then be placed against it: painted on it, under it (its own
   * `on` or `above`) or `alsoOn` it.
   */
  coversPicture?: boolean
}

/** A patch with its place in the picture's stack worked out. */
export interface StackedPatch extends Omit<ImagePatch, 'alsoOn'> {
  /**
   * Where the patch lies when several apply: a higher layer over a lower.
   * Equal layers lie in order of id, so two that overlap say which is on top
   * (`overlapProblems`).
   */
  layer: number
  /** A twin's cover: the twin applies only while this patch does too. */
  alsoNeeds?: StackedPatch
}

/** The ids each patch lies directly above, by patch id; ids no patch has are left out. */
function directlyBelow(
  declared: readonly ImagePatch[],
): ReadonlyMap<string, readonly string[]> {
  const ids = new Set(declared.map((patch) => patch.id))
  const below = new Map<string, string[]>(
    declared.map((patch) => [
      patch.id,
      [patch.on, ...(patch.above ?? [])].filter(
        (id): id is string => id !== undefined && ids.has(id),
      ),
    ]),
  )
  // A cover also lies above the patches it has a twin of.
  for (const patch of declared)
    if (patch.alsoOn !== undefined) below.get(patch.alsoOn)?.push(patch.id)
  return below
}

/** The ids reachable from `id` going down `below`, `id` itself only if it lies on itself. */
function allBelow(
  id: string,
  below: ReadonlyMap<string, readonly string[]>,
): ReadonlySet<string> {
  const found = new Set<string>()
  const next = [...(below.get(id) ?? [])]
  for (let at = next.pop(); at !== undefined; at = next.pop()) {
    if (found.has(at)) continue
    found.add(at)
    next.push(...(below.get(at) ?? []))
  }
  return found
}

/**
 * The declared patches of a picture, each with its layer (one more than the
 * highest of what it lies above, else 0), in the order declared, then the
 * twins of those that are `alsoOn` a cover (`<cover>-<id>`, so the id still
 * ends in the change).
 */
export function stackPatches(
  declared: readonly ImagePatch[],
): readonly StackedPatch[] {
  const below = directlyBelow(declared)
  const layers = new Map<string, number>()
  const layerOf = (id: string): number => {
    const known = layers.get(id)
    if (known !== undefined) return known
    // Held at 0 while worked out, so a loop (see `stackProblems`) ends.
    layers.set(id, 0)
    const layer = Math.max(-1, ...(below.get(id) ?? []).map(layerOf)) + 1
    layers.set(id, layer)
    return layer
  }
  const stacked = declared.map(
    ({ alsoOn: _alsoOn, ...patch }): StackedPatch => ({
      ...patch,
      layer: layerOf(patch.id),
    }),
  )
  const byId = new Map(stacked.map((patch) => [patch.id, patch]))
  const twins = declared.flatMap((patch): StackedPatch[] => {
    const cover = byId.get(patch.alsoOn ?? '')
    const own = byId.get(patch.id)
    if (!cover || !own) return []
    return [
      {
        ...own,
        id: `${cover.id}-${own.id}`,
        title: `${own.title}, on ${cover.title}`,
        on: cover.id,
        above: [],
        layer: cover.layer + 1,
        alsoNeeds: cover,
      },
    ]
  })
  return [...stacked, ...twins]
}

/**
 * What is wrong with a picture's declared stack, one sentence each, none when
 * all is placed: an id that is no patch, patches lying on each other, a twin
 * asked for on a patch that covers nothing, and a patch that is not placed
 * against one that covers the picture.
 */
export function stackProblems(declared: readonly ImagePatch[]): string[] {
  const byId = new Map(declared.map((patch) => [patch.id, patch]))
  const below = directlyBelow(declared)
  const problems: string[] = []
  for (const patch of declared) {
    for (const id of [
      patch.on,
      ...(patch.above ?? []),
      patch.alsoOn,
      ...(patch.apart ?? []),
    ])
      if (id !== undefined && !byId.has(id))
        problems.push(`${patch.id} names ${id}, which is no patch here`)
    const cover = byId.get(patch.alsoOn ?? '')
    if (cover && !cover.coversPicture)
      problems.push(
        `${patch.id} is also on ${cover.id}, which does not cover the picture`,
      )
    if (allBelow(patch.id, below).has(patch.id))
      problems.push(`${patch.id} lies above itself`)
  }
  /** The ids of what `patch` is painted on, all the way down. */
  const paintedOn = (patch: ImagePatch): ReadonlySet<string> => {
    const found = new Set<string>()
    for (
      let at = patch.on;
      at !== undefined && !found.has(at);
      at = byId.get(at)?.on
    )
      found.add(at)
    return found
  }
  for (const cover of declared.filter((patch) => patch.coversPicture)) {
    const under = allBelow(cover.id, below)
    for (const patch of declared) {
      if (patch === cover || under.has(patch.id)) continue
      if (paintedOn(patch).has(cover.id)) continue
      problems.push(
        `${patch.id} is not placed against ${cover.id}, which covers the picture`,
      )
    }
  }
  return problems
}

/**
 * The pairs of a picture's patches, twins included, that `overlaps` says share
 * a part of the picture while neither is placed on or above the other, nor
 * declared `apart`: one sentence each. Such a pair would be laid in order of
 * id, which can hide one under the other. The engine does not know where an
 * area lies, so `overlaps` is the caller's.
 */
export function overlapProblems(
  declared: readonly ImagePatch[],
  overlaps: (a: ImagePatch, b: ImagePatch) => boolean,
): string[] {
  const stacked = stackPatches(declared)
  const below = new Map(directlyBelow(declared))
  // A twin lies on its cover, and so above all that the cover lies above.
  for (const twin of stacked)
    if (twin.alsoNeeds) below.set(twin.id, [twin.alsoNeeds.id])
  const under = new Map(
    stacked.map((patch) => [patch.id, allBelow(patch.id, below)]),
  )
  /** Whether `a` says, itself or through others, that it lies above `b`, or says their order does not matter. */
  const settled = (a: StackedPatch, b: StackedPatch): boolean =>
    under.get(a.id)?.has(b.id) === true || a.apart?.includes(b.id) === true
  return stacked.flatMap((a, at) =>
    stacked
      .slice(at + 1)
      .filter((b) => overlaps(a, b) && !settled(a, b) && !settled(b, a))
      .map(
        (b) =>
          `${a.id} and ${b.id} overlap, and neither is placed on or above the other`,
      ),
  )
}

/**
 * The `above` lines of a picture that should be `on`: a patch painted on the
 * base and only laid over another it never shows without cuts what that one
 * changed. `showsWithout` is the caller's, as the engine does not know how the
 * story is played; a line it cannot show needs its reason in `aboveBecause`,
 * and a reason no line needs is named too. One sentence each.
 */
export function aboveProblems(
  declared: readonly ImagePatch[],
  showsWithout: (upper: string, lower: string) => boolean,
): string[] {
  return declared.flatMap((patch) => {
    const above = patch.above ?? []
    const reasons = patch.aboveBecause ?? {}
    const unexplained = above
      .filter((id) => !reasons[id] && !showsWithout(patch.id, id))
      .map(
        (id) =>
          `${patch.id} is above ${id} but never seen without it: paint it ` +
          `on ${id} (\`on\`), or say in \`aboveBecause\` how it shows without it`,
      )
    const unneeded = Object.keys(reasons).flatMap((id) => {
      if (!above.includes(id))
        return [`${patch.id} gives a reason for ${id}, which it is not above`]
      return showsWithout(patch.id, id)
        ? [`${patch.id} gives a reason for ${id}, which it is seen without`]
        : []
    })
    return [...unexplained, ...unneeded]
  })
}
