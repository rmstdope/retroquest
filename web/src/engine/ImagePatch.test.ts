/** A picture's stack of patches: the layers and twins it gives, and what makes it wrong. */
import { describe, expect, it } from 'vitest'
import {
  aboveProblems,
  overlapProblems,
  stackPatches,
  stackProblems,
  type ImagePatch,
} from './ImagePatch'

/** A patch `id` with `rest` of its declaration. */
function patch(id: string, rest: Partial<ImagePatch> = {}): ImagePatch {
  return {
    id,
    title: `Title ${id}`,
    text: `Words ${id}`,
    when: 'present',
    ...rest,
  }
}

/** The layer of each patch of `declared`, by id. */
function layers(declared: ImagePatch[]): Record<string, number> {
  return Object.fromEntries(stackPatches(declared).map((p) => [p.id, p.layer]))
}

describe('stackPatches', () => {
  it('lays a patch above what it is painted on and above what it says it lies above', () => {
    expect(
      layers([
        patch('leaves', { on: 'tree', above: ['way'] }),
        patch('way', { on: 'tree' }),
        patch('tree'),
      ]),
    ).toEqual({ tree: 0, way: 1, leaves: 2 })
  })

  it('derives a twin of a patch that changes under either picture, painted on the cover', () => {
    const stacked = stackPatches([
      patch('pebble-taken', { area: 'pebble', alsoOn: 'lit', when: 'absent' }),
      patch('lit', { coversPicture: true }),
    ])
    expect(stacked.map((p) => [p.id, p.layer])).toEqual([
      ['pebble-taken', 0],
      ['lit', 1],
      ['lit-pebble-taken', 2],
    ])
    const twin = stacked[2]
    expect(twin).toMatchObject({
      title: 'Title pebble-taken, on Title lit',
      text: 'Words pebble-taken',
      area: 'pebble',
      on: 'lit',
      when: 'absent',
    })
    expect(twin.alsoNeeds).toBe(stacked[1])
    expect(stacked[0].alsoNeeds).toBeUndefined()
  })

  it('ends even where patches lie on each other', () => {
    expect(() =>
      stackPatches([patch('a', { on: 'b' }), patch('b', { on: 'a' })]),
    ).not.toThrow()
  })
})

describe('stackProblems', () => {
  it('has none for a stack whose every patch is placed against its cover', () => {
    expect(
      stackProblems([
        patch('flower'),
        patch('deer'),
        patch('lit', { coversPicture: true, on: 'deer', above: ['flower'] }),
        patch('pebble', { alsoOn: 'lit' }),
        patch('bird', { on: 'lit' }),
        patch('nest', { on: 'bird' }),
      ]),
    ).toEqual([])
  })

  it('names a patch that is not placed against a cover', () => {
    expect(
      stackProblems([patch('locket'), patch('lit', { coversPicture: true })]),
    ).toEqual(['locket is not placed against lit, which covers the picture'])
  })

  it('does not take lying above a cover, without being painted on it, for a place', () => {
    expect(
      stackProblems([
        patch('locket', { above: ['lit'] }),
        patch('lit', { coversPicture: true }),
      ]),
    ).toEqual(['locket is not placed against lit, which covers the picture'])
  })

  it('wants two covers placed against each other', () => {
    expect(
      stackProblems([
        patch('dawn', { coversPicture: true }),
        patch('dusk', { coversPicture: true }),
      ]),
    ).toHaveLength(2)
    expect(
      stackProblems([
        patch('dawn', { coversPicture: true }),
        patch('dusk', { coversPicture: true, on: 'dawn' }),
      ]),
    ).toEqual([])
  })

  it.each([
    ['on', patch('a', { on: 'gone' })],
    ['above', patch('a', { above: ['gone'] })],
    ['alsoOn', patch('a', { alsoOn: 'gone' })],
    ['apart', patch('a', { apart: ['gone'] })],
  ])('names a patch whose %s is no patch of the picture', (_field, a) => {
    expect(stackProblems([a])).toEqual(['a names gone, which is no patch here'])
  })

  it('names a twin asked for on a patch that covers nothing', () => {
    expect(stackProblems([patch('a', { alsoOn: 'b' }), patch('b')])).toEqual([
      'a is also on b, which does not cover the picture',
    ])
  })

  it('names patches that lie on each other', () => {
    const problems = stackProblems([
      patch('a', { on: 'b' }),
      patch('b', { above: ['a'] }),
    ])
    expect(problems).toContain('a lies above itself')
  })
})

describe('overlapProblems', () => {
  /** Every pair overlaps. */
  const all = (): boolean => true

  it('names two overlapping patches that neither is placed on or above the other', () => {
    expect(overlapProblems([patch('a'), patch('b')], all)).toEqual([
      'a and b overlap, and neither is placed on or above the other',
    ])
  })

  it('leaves patches that do not overlap', () => {
    expect(overlapProblems([patch('a'), patch('b')], () => false)).toEqual([])
  })

  it.each([
    ['painted on', patch('b', { on: 'a' })],
    ['above', patch('b', { above: ['a'] })],
    ['declared apart from', patch('b', { apart: ['a'] })],
  ])('accepts a patch %s the other', (_how, b) => {
    expect(overlapProblems([patch('a'), b], all)).toEqual([])
    expect(overlapProblems([b, patch('a')], all)).toEqual([])
  })

  it('accepts a place said through a third patch', () => {
    const declared = [
      patch('a'),
      patch('b', { above: ['a'] }),
      patch('c', { on: 'b' }),
    ]
    expect(overlapProblems(declared, all)).toEqual([])
  })

  it('asks a twin, which lies on its cover, to be placed against what else is painted on it', () => {
    const problems = overlapProblems(
      [
        patch('pebble', { alsoOn: 'lit' }),
        patch('lit', { coversPicture: true }),
        patch('moss', { on: 'lit', above: ['pebble'] }),
      ],
      all,
    )
    expect(problems).toEqual([
      'moss and lit-pebble overlap, and neither is placed on or above the other',
    ])
  })
})

describe('aboveProblems', () => {
  /** The upper patch is never seen without the lower one. */
  const never = (): boolean => false
  /** The upper patch is seen without the lower one. */
  const seen = (): boolean => true

  it('names a patch above one it never shows without', () => {
    const declared = [patch('a'), patch('b', { above: ['a'] })]
    expect(aboveProblems(declared, never)).toEqual([
      'b is above a but never seen without it: paint it on a (`on`), or say in `aboveBecause` how it shows without it',
    ])
  })

  it('accepts a patch seen without the one it lies above', () => {
    const declared = [patch('a'), patch('b', { above: ['a'] })]
    expect(aboveProblems(declared, seen)).toEqual([])
  })

  it('accepts a patch that says how it shows without the other', () => {
    const b = patch('b', {
      above: ['a'],
      aboveBecause: { a: 'b can come first' },
    })
    expect(aboveProblems([patch('a'), b], never)).toEqual([])
  })

  it('names a reason that is no longer needed, or is about no line', () => {
    const b = patch('b', {
      above: ['a'],
      aboveBecause: { a: 'b can come first', c: 'no such line' },
    })
    expect(aboveProblems([patch('a'), b], seen)).toEqual([
      'b gives a reason for a, which it is seen without',
      'b gives a reason for c, which it is not above',
    ])
  })
})
