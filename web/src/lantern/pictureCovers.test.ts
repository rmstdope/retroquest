import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { coversUp, OVER_PICTURE, ringPlacement } from './pictureCovers'

const COMPONENTS = resolve(__dirname, '../components')

/** The first class of every tag in the components that says it lies over the picture. */
function declaredOverPicture(): string[] {
  const files = readdirSync(COMPONENTS, { recursive: true, encoding: 'utf8' })
  return files
    .filter((file) => file.endsWith('.vue'))
    .flatMap((file) => {
      const source = readFileSync(resolve(COMPONENTS, file), 'utf8')
      // Quoted values are taken whole: a `>` in a `v-if` does not end the tag.
      const tags = (
        source.match(/<[a-zA-Z](?:"[^"]*"|'[^']*'|[^<>"'])*>/g) ?? []
      ).filter((tag) => tag.includes('data-lq-obstacle='))
      // A declaration the tags miss would leave its element unchecked.
      expect(tags.length, file).toBe(
        source.split('data-lq-obstacle=').length - 1,
      )
      return tags.map((tag) => {
        const cls = /\sclass="([^" ]+)/.exec(tag)
        return cls?.[1] ?? `${file}: ${tag}`
      })
    })
}

describe('what lies over the picture (rq-qq00)', () => {
  it('states for every element over the picture whether a ring keeps clear of it', () => {
    const declared = [...new Set(declaredOverPicture())].sort()
    expect(Object.keys(OVER_PICTURE).sort()).toEqual(declared)
  })

  it('keeps a ring clear of the typing box, the phone plate and the open bag', () => {
    expect(coversUp({ typingBox: true, phonePlate: true, bag: true })).toBe(
      '.lq-belt-bar, .lq-phone-plate, .lq-stage-box',
    )
  })

  it('leaves out a cover that is not up, as a bag put away', () => {
    expect(coversUp({ typingBox: true, phonePlate: false, bag: false })).toBe(
      '.lq-stage-box',
    )
    expect(coversUp({ typingBox: false, phonePlate: false, bag: false })).toBe(
      '',
    )
  })
})

describe('ringPlacement', () => {
  const stage = { left: 10, top: 20, width: 900, height: 600 }

  it('draws the ring in the whole stage where nothing covers it', () => {
    expect(ringPlacement(stage, { x: 110, y: 120 }, [])).toEqual({
      at: { x: 100, y: 100 },
      bounds: { w: 900, h: 600 },
      layer: { left: 0, top: 0, width: 900, height: 600 },
    })
  })

  it('draws it in what a cover at the head and one at the foot leave', () => {
    const plate = { left: 10, top: 20, width: 900, height: 50 }
    const bag = { left: 10, top: 520, width: 400, height: 100 }
    expect(ringPlacement(stage, { x: 110, y: 120 }, [plate, bag])).toEqual({
      at: { x: 100, y: 50 },
      bounds: { w: 900, h: 450 },
      layer: { left: 0, top: 50, width: 900, height: 450 },
    })
  })
})
