/**
 * Builds the desktop shell's main process (`src/desktop/main.ts`) to
 * `dist-desktop/main.js`. The game itself is the ordinary web build in `dist/`.
 */
import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'src/desktop/main.ts',
    outDir: 'dist-desktop',
    target: 'node22',
    rolldownOptions: { external: ['electron'] },
  },
})
