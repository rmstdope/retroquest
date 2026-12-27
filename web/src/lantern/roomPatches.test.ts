/**
 * The patches of the room pictures: the declared lists against the areas, and
 * the golden path of every act met against them.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Act1 } from '@/act1/Act1'
import { Key } from '@/act1/items/Key'
import { Act2 } from '@/act2/Act2'
import { Act3 } from '@/act3/Act3'
import { Act4 } from '@/act4/Act4'
import {
  aboveProblems,
  Game,
  Item,
  overlapProblems,
  stackProblems,
  type Act,
} from '@/engine'
import { allImages, characterImages } from './imageLists'
import {
  declaredAreas,
  exitAreaId,
  thingAreaId,
  unpatchedAreas,
  unseenLeavingAreas,
} from './roomAreas'
import { roomTrackId } from './musicLists'
import { appliedPatchIds } from './roomPatchState'
import type { ImagePatch } from '@/engine'
import { ACT1_ROOM_PATCHES } from '@/act1/roomPatches'
import { ACT2_ROOM_PATCHES } from '@/act2/roomPatches'
import { ACT3_ROOM_PATCHES } from '@/act3/roomPatches'
import { ACT4_ROOM_PATCHES } from '@/act4/roomPatches'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const ACTS: Array<() => Act> = [
  () => new Act1(),
  () => new Act2(),
  () => new Act3(),
  () => new Act4(),
]

/** The declared tables of each act, to check their keys. */
const ACT_TABLES: Record<string, Record<string, unknown>> = {
  Act1: ACT1_ROOM_PATCHES,
  Act2: ACT2_ROOM_PATCHES,
  Act3: ACT3_ROOM_PATCHES,
  Act4: ACT4_ROOM_PATCHES,
}

/** An area's box, in fractions of the picture, as the images manifest keeps it. */
interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Where the navigator has placed each picture's areas, by image id then area id. */
const PLACED = JSON.parse(
  readFileSync('public/images/generated/manifest.json', 'utf8'),
) as Record<string, { areas?: Record<string, Box> }>

/** Whether the two boxes share any of the picture; an area not placed yet shares none. */
function boxesOverlap(a: Box | undefined, b: Box | undefined): boolean {
  if (!a || !b) return false
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  )
}

/** The picture variant room `key` shows now. */
function pictureOf(act: Act, game: Game, key: string): string {
  return act.rooms[key].pictureVariant(game.state)
}

/** The patches of every picture of room `key`. */
function patchesOfRoom(act: Act, key: string): readonly ImagePatch[] {
  return [
    ...act.roomPatches(key),
    ...act.rooms[key]
      .pictureVariants()
      .flatMap((variant) => act.roomPatches(key, variant)),
  ]
}

describe('room image patches', () => {
  it('carry the declared patches of the room, a portrait none', () => {
    const act = new Act1()
    const images = allImages(act)
    // The shed has its own patches on each picture: none on the outside.
    expect(
      images.find((i) => i.id === 'act1-abandoned-shed')?.patches,
    ).toBeUndefined()
    const inside = images.find((i) => i.id === 'act1-abandoned-shed-inside')
    expect(inside?.patches?.map((p) => p.id)).toEqual(
      expect.arrayContaining(['fishing-rod-appears', 'patches-gone']),
    )
    const insideAreas = declaredAreas('Act1', 'AbandonedShed', 'inside').map(
      (a) => a.id,
    )
    for (const patch of inside?.patches ?? [])
      expect(insideAreas).toContain(patch.area)
    for (const image of characterImages(act))
      expect(image.patches, image.id).toBeUndefined()
  })

  it("leave Elior's cottage unchanged when its ways open, and show the journal with the lantern's light", () => {
    const ids = new Act1().roomPatches('EliorsCottage').map((p) => p.id)
    expect(ids).not.toContain('exit-south-open')
    expect(ids).not.toContain('exit-east-open')
    expect(ids).not.toContain('eliors-journal-appears')
    expect(ids).toContain('lantern-lit')
    expect([...unpatchedAreas('Act1', 'EliorsCottage')].sort()).toEqual([
      'eliors-journal',
      'exit-east',
      'exit-south',
    ])
  })

  it.each(ACTS.map((make) => [make().name, make] as const))(
    'of %s have no patch for an area that needs none, which is an area of its room',
    (_name, make) => {
      const act = make()
      for (const room of Object.keys(act.rooms)) {
        const areas = declaredAreas(act.name, room).map((a) => a.id)
        const patched = act.roomPatches(room).map((p) => p.area)
        for (const area of unpatchedAreas(act.name, room)) {
          expect(areas, `${act.name} ${room} ${area}`).toContain(area)
          expect(patched, `${act.name} ${room} ${area}`).not.toContain(area)
        }
      }
    },
  )

  it("lay the chapel's locket over its candle's light, which covers almost the whole picture", () => {
    const ids = new Act1().roomPatches('VillageChapel').map((p) => p.id)
    expect(ids.indexOf('candle-lit')).toBeLessThan(
      ids.indexOf('locket-appears'),
    )
  })

  it.each(ACTS.map((make) => [make().name, make] as const))(
    'of %s have every patch placed against those that cover the picture',
    (_name, make) => {
      const act = make()
      const problems = Object.entries(act.rooms).flatMap(([key, room]) =>
        ['', ...room.pictureVariants()].flatMap((variant) =>
          stackProblems(act.declaredPatches(key, variant)).map(
            (problem) => `${key} ${variant}: ${problem}`,
          ),
        ),
      )
      expect(problems).toEqual([])
    },
  )

  it.each(ACTS.map((make) => [make().name, make] as const))(
    'of %s leave no overlapping pair to be ordered by its ids',
    (_name, make) => {
      const act = make()
      let compared = 0
      const problems = Object.entries(act.rooms).flatMap(([key, room]) =>
        ['', ...room.pictureVariants()].flatMap((variant) => {
          const image = roomTrackId(act.name, key)
          const id = variant ? `${image}-${variant}` : image
          const areas = PLACED[id]?.areas ?? {}
          return overlapProblems(act.declaredPatches(key, variant), (a, b) => {
            const overlap = boxesOverlap(
              areas[a.area ?? ''],
              areas[b.area ?? ''],
            )
            if (overlap) compared += 1
            return overlap
          }).map(
            (problem) =>
              `${act.name} ${key}${variant && ` (${variant})`}: ${problem}`,
          )
        }),
      )
      expect(problems).toEqual([])
      // The manifest was read and matched: an empty comparison proves nothing.
      expect(compared).toBeGreaterThan(0)
    },
  )

  it("declare the glade's taken pebble once, though it is painted on the dark picture and the lit one", () => {
    const about = (patches: readonly ImagePatch[]): string[] =>
      patches.filter((p) => p.area === 'shiny-pebble').map((p) => p.id)
    const act = new Act1()
    expect(about(act.declaredPatches('HiddenGlade'))).toEqual([
      'shiny-pebble-taken',
    ])
    expect(about(act.roomPatches('HiddenGlade'))).toEqual([
      'shiny-pebble-taken',
      'darkness-lifted-shiny-pebble-taken',
    ])
  })

  it('leave out the patches of a room that has none', () => {
    const images = allImages(new Act1())
    const dream = images.find((i) => i.id === 'act1-the-dream')
    expect(dream?.patches).toBeUndefined()
  })

  it.each(ACTS.map((make) => [make().name, make] as const))(
    'of %s are slugs with unique ids, words, and an area of the same image',
    (_name, make) => {
      const act = make()
      let total = 0
      for (const room of Object.keys(act.rooms)) {
        const patches = act.roomPatches(room)
        total += patches.length
        const ids = patches.map((p) => p.id)
        expect(new Set(ids).size, `${act.name} ${room} ids`).toBe(ids.length)
        const areas = new Set(declaredAreas(act.name, room).map((a) => a.id))
        for (const patch of patches) {
          expect(patch.id).toMatch(SLUG)
          expect(patch.title.length).toBeGreaterThan(0)
          expect(patch.text.length).toBeGreaterThan(0)
          if (patch.area !== undefined)
            expect(areas, `${room} ${patch.id}`).toContain(patch.area)
        }
      }
      expect(total).toBeGreaterThan(0)
    },
  )

  it.each(ACTS.map((make) => [make().name, make] as const))(
    'of %s sit under rooms of the act, and take away only what the base picture shows',
    (_name, make) => {
      const act = make()
      const game = new Game([act])
      for (const key of Object.keys(ACT_TABLES[act.name] ?? {}))
        expect(Object.keys(act.rooms), key).toContain(key)
      for (const [key, room] of Object.entries(act.rooms)) {
        const atStart = new Set([
          ...[...room.items, ...room.characters].map((t) =>
            thingAreaId(act, t),
          ),
          ...Object.keys(room.getExits(game.state)).map(exitAreaId),
        ])
        const patches = act.roomPatches(key)
        for (const patch of patches) {
          if (patch.area === undefined) continue
          const adds = /-(appears|open)$/.test(patch.id)
          const addedLater = patches.some(
            (p) => p.area === patch.area && /-appears$/.test(p.id),
          )
          expect(
            adds
              ? !atStart.has(patch.area)
              : atStart.has(patch.area) || addedLater,
            `${act.name} ${key} ${patch.id}`,
          ).toBe(true)
        }
      }
    },
  )
})

describe("a room's other pictures", () => {
  it('have a taken patch for every thing that can be carried and is in the room once the picture shows', () => {
    const act = new Act1()
    const game = new Game([act])
    game.state.currentRoom = game.state.allRooms.AbandonedShed
    game.state.addItemToInventory(new Key())
    game.commandParser.parse('use key with door')
    const shed = game.state.allRooms.AbandonedShed
    expect(shed.pictureVariant(game.state)).toBe('inside')
    const missing: string[] = []
    for (const item of shed.items) {
      if (!(item instanceof Item) || !item.canBeCarried) continue
      const id = thingAreaId(act, item)
      if (
        !act.roomPatches('AbandonedShed', 'inside').some((p) => p.area === id)
      )
        missing.push(id)
    }
    expect(missing).toEqual([])
  })
})

describe.each(ACTS.map((make) => [make().name, make] as const))(
  '%s golden path',
  (_name, make) => {
    it('has a patch, linked to its area, for every thing that leaves, arrives in or is changed in a room', () => {
      const act = make()
      const game = new Game([act])
      const snapshot = (): Map<string, Set<string>> => {
        const seen = new Map<string, Set<string>>()
        for (const [key, room] of Object.entries(act.rooms)) {
          const ids = new Set<string>()
          for (const t of [...room.items, ...room.characters])
            ids.add(thingAreaId(act, t))
          for (const d of Object.keys(room.getExits(game.state)))
            ids.add(exitAreaId(d))
          seen.set(key, ids)
        }
        return seen
      }
      const missing: string[] = []
      const pictures = new Map<string, string>()
      for (const key of Object.keys(act.rooms))
        pictures.set(key, pictureOf(act, game, key))
      let before = snapshot()
      for (const command of act.goldenPath) {
        game.commandParser.parse(command)
        game.state.settleQuests()
        const after = snapshot()
        for (const [room, ids] of after) {
          for (const id of ids) {
            if (
              before.get(room)?.has(id) ||
              id.startsWith('sir-cedric') ||
              id.startsWith('scenery-')
            )
              continue
            const linked =
              patchesOfRoom(act, room).some((p) => p.area === id) ||
              unpatchedAreas(act.name, room).includes(id)
            // A thing that arrives with the room's other picture is in that picture.
            const withPicture =
              pictureOf(act, game, room) !== pictures.get(room) &&
              declaredAreas(act.name, room, pictureOf(act, game, room)).some(
                (a) => a.id === id,
              )
            if (!linked && !withPicture)
              missing.push(`${act.name} ${room} after "${command}": ${id}`)
          }
        }
        for (const [room, ids] of before) {
          for (const id of ids) {
            if (after.get(room)?.has(id)) continue
            if (id.startsWith('sir-cedric')) continue
            const linked =
              patchesOfRoom(act, room).some((p) => p.area === id) ||
              unseenLeavingAreas(act.name, room).includes(id)
            if (!linked)
              missing.push(`${act.name} ${room} after "${command}": ${id}`)
          }
        }
        before = after
        for (const key of Object.keys(act.rooms))
          pictures.set(key, pictureOf(act, game, key))
      }
      expect([...new Set(missing)]).toEqual([])
    })

    it('lays a patch `above` only one it also shows without, or says why', () => {
      const act = make()
      const game = new Game([act])
      // Each `<room> <picture> <upper> <lower>` seen with the upper on and the lower off.
      const without = new Set<string>()
      const observe = (): void => {
        for (const key of Object.keys(act.rooms)) {
          const variant = pictureOf(act, game, key)
          const on = appliedPatchIds(act, key, game.state, variant)
          for (const patch of act.declaredPatches(key, variant))
            for (const lower of patch.above ?? [])
              if (on.includes(patch.id) && !on.includes(lower))
                without.add(`${key} ${variant} ${patch.id} ${lower}`)
        }
      }
      observe()
      for (const command of act.goldenPath) {
        game.commandParser.parse(command)
        game.state.settleQuests()
        observe()
      }
      const problems = Object.entries(act.rooms).flatMap(([key, room]) =>
        ['', ...room.pictureVariants()].flatMap((variant) =>
          aboveProblems(act.declaredPatches(key, variant), (upper, lower) =>
            without.has(`${key} ${variant} ${upper} ${lower}`),
          ).map((problem) => `${act.name} ${key}: ${problem}`),
        ),
      )
      expect(problems).toEqual([])
    })

    it('has a taken patch for every item of a room that can be carried', () => {
      const act = make()
      const missing: string[] = []
      for (const [key, room] of Object.entries(act.rooms)) {
        for (const item of room.items) {
          if (!(item instanceof Item) || !item.canBeCarried) continue
          const id = thingAreaId(act, item)
          if (!act.roomPatches(key).some((p) => p.area === id))
            missing.push(`${act.name} ${key}: ${id}`)
        }
      }
      expect(missing).toEqual([])
    })
  },
)
