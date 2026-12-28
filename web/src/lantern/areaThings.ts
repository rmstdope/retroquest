/**
 * What is in a room right now that a named area of its picture can mark: each
 * person, thing, piece of scenery and way out, with the id of its area (see
 * `roomAreas.ts`), the name the picture shows for it and its kind (which
 * decides its colour). Read from the game every time, so a loaded game
 * answers as the played one did; nothing is saved.
 */
import type { Act, Character, GameState, Item } from '@/engine'
import { displayName } from './displayName'
import { exitArrow } from './exitArrow'
import { appliedPatchIds } from './roomPatchState'
import { declaredAreas, exitAreaId, thingAreaId } from './roomAreas'

/** One thing in the room that its picture may mark. */
export interface AreaThing {
  /** The id of the thing's area in the room's picture. */
  areaId: string
  /** The name the picture shows: as the room's corner names it, a piece of scenery by its area's title, a way out by its arrow and the place it leads to. */
  label: string
  /** The engine's name for the thing, as the Actions row puts it in a command. */
  name: string
  /** Decides the colour: people blue, things that can be picked up green, ways out amber, scenery plain. */
  kind: 'character' | 'item' | 'scenery' | 'exit'
  /** For a way out, the direction that goes there (what pressing it types after `go`). */
  direction?: string
  /** For a way out, the name of the place it leads to, without the arrow (what a screen reader hears after "Go <direction> to"). */
  place?: string
}

/** The area id of a thing, or null for one its act does not register (it has no area to mark). */
function areaIdOrNull(act: Act, thing: Item | Character): string | null {
  try {
    return thingAreaId(act, thing)
  } catch {
    return null
  }
}

/**
 * Where the applied patches of the picture have moved things to (see
 * `ImagePatch.movesTo`): the new area id by the id the thing has of itself.
 */
function movedAreas(
  act: Act,
  roomKey: string,
  state: GameState,
  variant: string,
): ReadonlyMap<string, string> {
  const moving = act
    .roomPatches(roomKey, variant)
    .filter((patch) => patch.movesTo !== undefined)
  const moved = new Map<string, string>()
  // Most rooms move nothing, and need no look at what applies.
  if (moving.length === 0) return moved
  const applied = new Set(appliedPatchIds(act, roomKey, state, variant))
  for (const patch of moving)
    if (patch.area && patch.movesTo && applied.has(patch.id))
      moved.set(patch.area, patch.movesTo)
  return moved
}

/**
 * The things and ways out in room `roomKey` now, for the picture of the room
 * (with a `variant`, that other picture's titles); none for a room the state
 * does not hold. Each area is listed once: several of the same thing (three
 * vent stones) share one area of the picture, and the last stands for them,
 * as it does for the picture's patches (`appliedPatchIds`). A thing the
 * picture has moved is listed under the area it was moved to.
 */
export function areaThingsOf(
  act: Act,
  roomKey: string,
  state: GameState,
  variant = '',
): AreaThing[] {
  const room = state.allRooms[roomKey]
  if (!room) return []
  const titles = new Map(
    declaredAreas(act.name, roomKey, variant).map((area) => [
      area.id,
      area.title,
    ]),
  )
  const moved = movedAreas(act, roomKey, state, variant)
  const things: AreaThing[] = []
  for (const character of room.characters) {
    const areaId = areaIdOrNull(act, character)
    if (areaId === null) continue
    things.push({
      areaId: moved.get(areaId) ?? areaId,
      name: character.name,
      label: displayName(character.name),
      kind: 'character',
    })
  }
  for (const item of room.items) {
    const areaId = areaIdOrNull(act, item)
    if (areaId === null) continue
    const scenery = areaId.startsWith('scenery-')
    things.push({
      areaId,
      name: item.name,
      label: scenery
        ? (titles.get(areaId) ?? displayName(item.name))
        : displayName(item.name),
      kind: scenery ? 'scenery' : 'item',
    })
  }
  for (const [direction, key] of Object.entries(room.getExits(state))) {
    const place =
      room.exitLabel(state, direction) ?? state.allRooms[key]?.name ?? key
    things.push({
      areaId: exitAreaId(direction),
      name: direction,
      label: `${exitArrow(direction)} ${place}`,
      kind: 'exit',
      direction,
      place,
    })
  }
  // A Map keeps each area's first position in the list and its last thing.
  return [...new Map(things.map((thing) => [thing.areaId, thing])).values()]
}
