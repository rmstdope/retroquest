/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

/** The game's version (package version and commit), set at build time by `vite.config.ts`. */
declare const __APP_VERSION__: string

/** True in the demo build (`--mode demo`), set by the Vite configs. */
declare const __DEMO__: boolean

/** The full game's Steam App ID in the demo's desktop shell, or null; set by `desktop.config.ts`. */
declare const __FULL_GAME_APP_ID__: number | null
