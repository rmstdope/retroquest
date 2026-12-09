import { describe, expect, it } from 'vitest'
import desktopConfig from '../../desktop.config'

/** Resolves the desktop build config for one vite mode. */
function configFor(mode: string): {
  build: { emptyOutDir: boolean; outDir: string }
} {
  const make = desktopConfig as unknown as (env: { mode: string }) => {
    build: { emptyOutDir: boolean; outDir: string }
  }
  return make({ mode })
}

describe('desktop.config', () => {
  it.each(['production', 'preload'])(
    'never empties dist-desktop in %s mode, so the Windows and Mac packages survive each other',
    (mode) => {
      const { build } = configFor(mode)
      expect(build.outDir).toBe('dist-desktop')
      expect(build.emptyOutDir).toBe(false)
    },
  )
})
