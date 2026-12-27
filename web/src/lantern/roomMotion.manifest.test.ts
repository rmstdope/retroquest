import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Act1 } from '@/act1/Act1'
import { Act2 } from '@/act2/Act2'
import { EFFECT_TYPES } from './motionEffects'
import { madeAreaBoxes, madeEffects } from './roomMotion'
import { roomTrackId } from './musicLists'
import type { Act } from '@/engine'

/** The images manifest the studio exported, as the game fetches it. */
const MANIFEST: Record<string, Record<string, unknown>> = JSON.parse(
  readFileSync('public/images/generated/manifest.json', 'utf8'),
)

/**
 * What is wrong with the effect settings `manifest` lists: a setting its
 * effect type does not take, or one outside the range the studio's slider
 * allows. Empty when every setting is one the renderer can play.
 */
function badSettings(
  manifest: Record<string, Record<string, unknown>>,
): string[] {
  const bad: string[] = []
  for (const id of Object.keys(manifest))
    for (const e of madeEffects(manifest, id)) {
      const known = EFFECT_TYPES.find((t) => t.type === e.kind)?.settings ?? []
      for (const [key, value] of Object.entries(e.settings ?? {})) {
        const setting = known.find((s) => s.id === key)
        if (!setting) bad.push(`${id} ${e.kind}: ${key} is not a setting`)
        else if (value < setting.min || value > setting.max)
          bad.push(
            `${id} ${e.kind}: ${key} ${value} is outside ${setting.min}..${setting.max}`,
          )
      }
    }
  return bad
}

describe('the movement the images manifest carries', () => {
  it('holds only settings its effect types take, each within its range', () => {
    expect(badSettings(MANIFEST)).toEqual([])
  })

  it('would be caught holding an unknown or out-of-range setting', () => {
    const broken = {
      'a-room': {
        effects: [
          { kind: 'dust', settings: { amount: 99, speed: 1 } },
          { kind: 'mist', settings: { glow: 1 } },
        ],
      },
    }
    expect(badSettings(broken)).toEqual([
      expect.stringMatching(/^a-room dust: amount 99 is outside /),
      'a-room mist: glow is not a setting',
    ])
  })

  it('holds only effect types the renderer has', () => {
    const types = EFFECT_TYPES.map((t) => t.type)
    for (const [id, image] of Object.entries(MANIFEST)) {
      const listed = (image.effects ?? []) as Array<Record<string, unknown>>
      const made = madeEffects(MANIFEST, id)
      expect(made, id).toHaveLength(listed.length)
      for (const e of made) expect(types, id).toContain(e.kind)
    }
  })

  it('ties an effect only to a patch the room declares', () => {
    const acts: Act[] = [new Act1(), new Act2()]
    for (const act of acts)
      for (const key of Object.keys(act.rooms)) {
        const id = roomTrackId(act.name, key)
        const patches = act.roomPatches(key).map((p) => p.id)
        for (const e of madeEffects(MANIFEST, id))
          for (const patch of [e.whilePatch, e.unlessPatch])
            if (patch) expect(patches, id).toContain(patch)
      }
  })

  // An area the game cannot read is a way out or a thing gone from the picture (rq-emwi).
  it('has every placed area read by the game', () => {
    const lost = Object.entries(MANIFEST).flatMap(([id, image]) => {
      const read = madeAreaBoxes(MANIFEST, id)
      return Object.keys((image.areas ?? {}) as object)
        .filter((area) => !(area in read))
        .map((area) => `${id} ${area}`)
    })
    expect(lost).toEqual([])
  })

  it('no longer lists the spots as named areas', () => {
    for (const [id, image] of Object.entries(MANIFEST))
      for (const area of Object.keys((image.areas ?? {}) as object))
        expect(area.startsWith('motion-'), `${id} ${area}`).toBe(false)
  })
})
