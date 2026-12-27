/**
 * The order Act III's room patches lie in, where one painted without another
 * would cut a person or a thing in pieces, or bring back something taken.
 */
import { describe, expect, it } from 'vitest'
import type { StackedPatch } from '@/engine'
import { Act3 } from './Act3'

/** The patch `id` of room `room`, as the game stacks it. */
function patch(room: string, id: string): StackedPatch {
  const found = new Act3().roomPatches(room).find((p) => p.id === id)
  if (!found) throw new Error(`${room} has no patch ${id}`)
  return found
}

describe('Act III room patches', () => {
  it("paint the causeway's key on Mira's picture, so she shows whole", () => {
    expect(patch('TidalCauseway', 'rusted-locker-key-appears').on).toBe(
      'mira-appears',
    )
  })

  it.each([
    'reinforced-braces-appears',
    'support-straps-appears',
    'wedge-blocks-appears',
  ])("paint the tool cache's %s on the opened crate's picture", (id) => {
    expect(patch('ToolCache', id).on).toBe('supply-crate-opened')
  })

  it("paint the tool cache's opened crate on the closed one", () => {
    expect(patch('ToolCache', 'supply-crate-opened').on).toBe(
      'supply-crate-appears',
    )
  })

  it("lay the tool cache's wedges over the braces, so no wedge is cut", () => {
    expect(patch('ToolCache', 'wedge-blocks-appears').layer).toBeGreaterThan(
      patch('ToolCache', 'reinforced-braces-appears').layer,
    )
  })

  it("lay the vestibule's taken charm over the gone phantoms, without painting it on them", () => {
    const taken = patch('StillnessVestibule', 'quiet-charm-taken')
    const gone = patch('StillnessVestibule', 'wandering-phantoms-gone')
    expect(taken.layer).toBeGreaterThan(gone.layer)
    expect(taken.on).toBeUndefined()
  })

  it("ask for no 'Mira gone' patch in her hut, which is never seen without her", () => {
    const ids = new Act3().roomPatches('MirasHut').map((p) => p.id)
    expect(ids).not.toContain('mira-gone')
  })
})
