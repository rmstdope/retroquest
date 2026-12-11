/**
 * Builds the desktop shell: the main process (`src/desktop/main.ts`) to
 * `dist-desktop/main.js` and, in `preload` mode, the page's preload script to
 * `dist-desktop/preload.cjs` (a sandboxed preload must be CommonJS). The game
 * itself is the ordinary web build in `dist/`.
 */
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => {
  const preload = mode === 'preload'
  return {
    publicDir: false,
    build: {
      ssr: preload ? 'src/desktop/preload.ts' : 'src/desktop/main.ts',
      outDir: 'dist-desktop',
      // Never emptied: `dist-desktop/windows` and `dist-desktop/mac` live here
      // too, and building one package must not delete the other. The two
      // builds overwrite `main.js` and `preload.cjs` themselves.
      emptyOutDir: false,
      target: 'node22',
      rolldownOptions: {
        external: ['electron', 'steamworks.js'],
        output: preload
          ? { format: 'cjs' as const, entryFileNames: 'preload.cjs' }
          : {},
      },
    },
  }
})
