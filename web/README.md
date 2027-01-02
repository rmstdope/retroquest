# Tales of Twinmoor Web Frontend

Browser-based frontend for Tales of Twinmoor: Wardens of the Dawn: the game engine and the acts are TypeScript and run in the page.

## Tech Stack

| Tool | Purpose |
|---|---|
| [Vue 3](https://vuejs.org/) | UI framework (Composition API, `<script setup>`) |
| [Vite](https://vite.dev/) | Build tool and dev server |
| [TypeScript](https://www.typescriptlang.org/) | Type safety |
| [Pinia](https://pinia.vuejs.org/) | State management |
| Plain CSS | Styling: scoped styles per component, Lantern tokens in `src/lantern/lantern.css` |
| [Vitest](https://vitest.dev/) | Unit tests |
| [Playwright](https://playwright.dev/) | End-to-end tests |
| [ESLint](https://eslint.org/) + [Prettier](https://prettier.io/) | Linting and formatting |

## Prerequisites

- Node.js 26 LTS or later
- npm 10 or later

## Getting Started

```bash
# Install dependencies
npm install

# Start the dev server (opens browser automatically)
npm run dev
```

The game loads at `http://localhost:5173` and starts at once.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server with hot reload |
| `npm run desktop` | Build and start the game in its own desktop window (Electron, nothing installed or packaged; the first run downloads Electron). How the window was left (full screen or its size) is kept in the `Tales of Twinmoor` folder of the system's application data, and the saves in its `saves` folder, which Steam Cloud syncs ([docs/steam-cloud.md](../docs/steam-cloud.md)) |
| `npm run desktop:windows` | Package the game for Windows (64-bit, unsigned) into `dist-desktop/windows/Tales of Twinmoor/`, the folder to upload to Steam as a depot (with `STEAM_APP_ID=<App ID>` set, so it connects to Steam). Works from a Mac; the first run downloads Electron for Windows |
| `npm run desktop:mac` | Package the game for the Mac (Apple chip and Intel in one app, not signed with Apple) into `dist-desktop/mac/Tales of Twinmoor/`, the folder to upload to Steam as a depot (with `STEAM_APP_ID=<App ID>` set, so it connects to Steam). Only works on a Mac; the first run downloads Electron for both chips |
| `npm run demo` | Build and start the demo: Act I only, under the name Tales of Twinmoor Demo. The build leaves the later acts' code, pictures and sound out ([demo.config.ts](demo.config.ts)) |
| `npm run demo:windows`, `npm run demo:mac` | Package the demo as the two commands above package the game. A Steam copy also needs `FULL_GAME_STEAM_APP_ID=<the full game's App ID>`, the store page its last page opens |
| `npm run demo:upload` | Package the demo for the Mac and Windows and upload both to the demo's Steam app, live on a beta branch. Only works on a Mac; needs `STEAM_ACCOUNT`, `steamcmd` and the filled-in [steam/demo.json](../steam/demo.json) ([docs/steam-demo.md](../docs/steam-demo.md)) |
| `npm run build` | Type-check and build for production (output: `dist/`) |
| `npm run preview` | Preview the production build locally |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright E2E tests (builds the production bundle and serves it on `E2E_PORT`+1, and starts its own dev server on `E2E_PORT`, default 5173, for the specs that use the dev-only `debug` command; fails if either port is taken; set `E2E_PORT` to run alongside `npm run dev`) |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |

Every CI run of `main` builds both desktop copies: the run's page offers
`Tales-of-Twinmoor-<version>-Windows.zip` and `Tales-of-Twinmoor-<version>-Mac.zip`
beside the deployment manifest for 90 days. `<version>` is `version` in `package.json`.
If either cannot be built the run is red and has no deployment manifest.

CI runs the E2E tests in the Playwright container image
(`mcr.microsoft.com/playwright:v<version>-noble`), which already holds the browser, so no
job installs one. The `<version>` in `.github/workflows/ci.yml` must be the `@playwright/test`
version in `package-lock.json`: when you bump the package, change both image tags there too.
`npm run test` fails until they match.

## Project Structure

```
web/
├── src/
│   ├── engine/          # The game engine (Game, GameState, Room, Item, …, saves)
│   ├── act1/ … act4/    # The acts: rooms, items, characters, quests, spells, tests
│   ├── components/      # Vue components (the Lantern UI in lantern/)
│   ├── lantern/         # Lantern tokens and styles (lantern.css), parsers and helpers
│   ├── composables/     # Reusable logic (useBridge, useMusic, useCommandCompletion)
│   ├── stores/          # Pinia store (useGameStore)
│   ├── testing/         # Shared helpers for the act tests
│   └── utils/           # Shared utilities (theme)
├── public/              # Audio tracks, icons and the web manifest
├── e2e/                 # Playwright E2E tests
├── index.html           # Entry point
├── vite.config.ts
└── playwright.config.ts
```

## How It Works

The game engine (`src/engine/`) and the acts (`src/act1/` …) are plain TypeScript classes. `useBridge.ts` creates a `Game` with the acts and a `GameController` (the read model for the UI); commands typed in the UI go through the controller to the command parser, and the engine's markup answers are rendered as HTML. Saves are JSON made by the engine's serializer and kept in the browser's storage (a quick save, eight slots and named saves). See `docs/typescript-engine-plan.md` and `docs/typescript-porting-guide.md` for how the engine and acts were ported from Python.
