import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { SAFE_AREA, safeAreaReport, type PlacedAreas } from './safeArea'

/** A manifest entry with one area of this box. */
function entry(
  x: number,
  y: number,
  width: number,
  height: number,
): PlacedAreas {
  return { room: { areas: { thing: { x, y, width, height } } } }
}

describe('the safe area of a room picture', () => {
  it('accepts an area up to its limits', () => {
    expect(safeAreaReport(entry(0.079, 0.12, 0.842, 0.76))).toEqual([])
  })

  it.each([
    ['left', entry(0.06, 0.4, 0.2, 0.2)],
    ['right', entry(0.8, 0.4, 0.14, 0.2)],
    ['top', entry(0.4, 0.11, 0.2, 0.2)],
    ['bottom', entry(0.4, 0.7, 0.2, 0.19)],
  ])('reports an area reaching into the %s margin', (_side, manifest) => {
    expect(safeAreaReport(manifest)).toEqual([
      { picture: 'room', area: 'thing', outside: 'partly' },
    ])
  })

  it('tells an area with nothing inside from one partly outside', () => {
    expect(safeAreaReport(entry(0.4, 0.9, 0.2, 0.1))).toEqual([
      { picture: 'room', area: 'thing', outside: 'wholly' },
    ])
  })

  // The narrowest crop (1.5:1 of 16:9) takes 7.8% a side (rq-44kt).
  it('keeps a side margin wider than the narrowest crop takes', () => {
    expect(SAFE_AREA.side).toBeGreaterThanOrEqual(0.079)
    expect(safeAreaReport(entry(0, 0.2, 0.0781, 0.4))).toEqual([
      { picture: 'room', area: 'thing', outside: 'wholly' },
    ])
  })

  it('takes a picture with no areas', () => {
    expect(safeAreaReport({ portrait: {} })).toEqual([])
  })

  // A report, never a failure (rq-p8md): the areas are placed in Content Studio.
  it('reports every placed area of the game’s rooms that reaches outside', () => {
    const manifest = JSON.parse(
      readFileSync('public/images/generated/manifest.json', 'utf8'),
    ) as PlacedAreas
    const placed = Object.values(manifest).flatMap((e) =>
      Object.keys(e.areas ?? {}),
    )
    const report = safeAreaReport(manifest)
    for (const act of [1, 2, 3, 4]) {
      expect(
        Object.keys(manifest).some(
          (id) => id.startsWith(`act${act}-`) && manifest[id].areas,
        ),
      ).toBe(true)
    }
    expect(report.length).toBeLessThanOrEqual(placed.length)
    // Every way out and story object shows at the narrowest window (rq-44kt).
    expect(report.filter(({ outside }) => outside === 'wholly')).toEqual([])
    process.stdout.write(
      [
        `Safe area: ${report.length} of ${placed.length} placed areas reach outside it.`,
        ...report.map(
          ({ picture, area, outside }) => `  ${outside} ${picture} ${area}`,
        ),
      ].join('\n') + '\n',
    )
  })
})
