import { describe, expect, it, vi } from 'vitest'
import {
  AUTOSAVE_SLOT,
  NAMED_SLOT,
  QUICK_SLOT,
  saveFacts,
  saveKind,
  type SaveLoader,
  type SaveRef,
} from './saveKind'

const autosave: SaveRef = { slot: AUTOSAVE_SLOT }
const quick: SaveRef = { slot: QUICK_SLOT }
const third: SaveRef = { slot: 3 }
const named: SaveRef = { slot: NAMED_SLOT, name: 'before boss' }

function loader(): SaveLoader {
  return {
    loadAutosave: vi.fn(() => 'auto'),
    quickLoadGame: vi.fn(() => 'quick'),
    loadFromSlot: vi.fn((slot: number) => `slot ${slot}`),
    loadNamedGame: vi.fn((name: string) => `named ${name}`),
  }
}

describe('saveKind', () => {
  it('says which kind a card is', () => {
    expect([autosave, quick, third, named].map(saveKind)).toEqual([
      'autosave',
      'quick',
      'slot',
      'named',
    ])
  })

  it('has a badge for each kind, the autosave and quick save in the plain style', () => {
    const facts = [autosave, quick, third, named].map(saveFacts)
    expect(
      [autosave, quick, third, named].map((s) => saveFacts(s).badge(s)),
    ).toEqual(['A', 'Q', '3', '✎'])
    expect(facts.map((f) => f.plainBadge)).toEqual([true, true, false, false])
  })

  it('names each kind for its card and for the note after a load', () => {
    const all = [autosave, quick, third, named]
    expect(all.map((s) => saveFacts(s).name(s))).toEqual([
      'the autosave',
      'the quick save',
      'slot 3',
      'before boss',
    ])
    expect(all.map((s) => saveFacts(s).loadedNote(s))).toEqual([
      'Game loaded',
      'Game loaded',
      'Game loaded · Slot 3',
      'Game loaded · before boss',
    ])
  })

  it('loads each kind its own way', () => {
    const from = loader()
    expect(
      [autosave, quick, third, named].map((s) => saveFacts(s).load(from, s)),
    ).toEqual(['auto', 'quick', 'slot 3', 'named before boss'])
  })
})
