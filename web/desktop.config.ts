/**
 * Builds the desktop shell: the main process (`src/desktop/main.ts`) to
 * `dist-desktop/main.js` and, in `preload` mode, the page's preload script to
 * `dist-desktop/preload.cjs` (a sandboxed preload must be CommonJS). The game
 * itself is the ordinary web build in `dist/`.
 *
 * In `demo` mode the main process is the demo's. It then opens the full
 * game's store page, whose App ID `FULL_GAME_STEAM_APP_ID` gives.
 */
import { defineConfig } from 'vite'
import { steamAppIdOf } from './src/desktop/steam.ts'

export default defineConfig(({ mode }) => {
  const preload = mode === 'preload'
  return {
    define: {
      __DEMO__: JSON.stringify(mode === 'demo'),
      __FULL_GAME_APP_ID__: JSON.stringify(
        steamAppIdOf(
          process.env.FULL_GAME_STEAM_APP_ID,
          'FULL_GAME_STEAM_APP_ID',
        ),
      ),
    },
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
