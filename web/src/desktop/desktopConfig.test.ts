import { describe, expect, it } from 'vitest'
import desktopConfig from '../../desktop.config'

/** Resolves the desktop build config for one vite mode. */
function configFor(mode: string): {
  build: {
    emptyOutDir: boolean
    outDir: string
    rolldownOptions: { external: string[] }
  }
} {
  const make = desktopConfig as unknown as (env: { mode: string }) => {
    build: {
      emptyOutDir: boolean
      outDir: string
      rolldownOptions: { external: string[] }
    }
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

  it.each(['production', 'preload'])(
    "leaves Steam's library out of the bundle in %s mode: only the Steam copy carries it",
    (mode) => {
      expect(configFor(mode).build.rolldownOptions.external).toContain(
        'steamworks.js',
      )
    },
  )
})
