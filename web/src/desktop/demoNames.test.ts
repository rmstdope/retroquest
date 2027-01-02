import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { aboutPanel } from './aboutPanel'
import { saveFolder } from './saveFiles'
import { windowOptions } from './windowOptions'

vi.mock('../demo', () => ({ isDemo: (): boolean => true }))

describe("the demo's names on the computer", () => {
  it('titles its window for the demo', () => {
    expect(
      windowOptions(
        { width: 1920, height: 1080 },
        true,
        { fullscreen: true, maximized: false },
        '/app/preload.cjs',
      ).title,
    ).toBe('Tales of Twinmoor Demo')
  })

  it('names the demo in About, over the full title', () => {
    expect(aboutPanel('1.0.0').applicationName).toBe(
      'Tales of Twinmoor Demo\nWardens of the Dawn',
    )
  })

  it("keeps its saves apart from the full game's", () => {
    expect(saveFolder('/data')).toBe(
      join('/data', 'Tales of Twinmoor Demo', 'saves'),
    )
  })
})
