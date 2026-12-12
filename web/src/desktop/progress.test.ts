import { describe, expect, it } from 'vitest'
import { readProgress, type ShellProgress } from './progress'

describe('readProgress', () => {
  const sent: ShellProgress[] = [
    { kind: 'spellsKnown', spellIds: ['light'] },
    { kind: 'momentsFound', ids: ['bargain'] },
    { kind: 'actFinished', act: 1 },
    { kind: 'saveLoaded', spellIds: ['light'], finishedActs: 2 },
  ]

  it.each(sent)('reads a $kind message as it was sent', (progress) => {
    expect(readProgress(progress)).toEqual(progress)
  })

  it.each([
    undefined,
    null,
    'spellsKnown',
    {},
    { kind: 'no such kind' },
    { kind: 'toString' },
    { kind: 'spellsKnown', spellIds: 'light' },
    { kind: 'momentsFound', ids: [1] },
    { kind: 'actFinished', act: '1' },
    { kind: 'saveLoaded', spellIds: ['light'] },
    { kind: 'saveLoaded', spellIds: [1], finishedActs: 1 },
  ])('reads nothing from %j', (message) => {
    expect(readProgress(message)).toBeNull()
  })
})
