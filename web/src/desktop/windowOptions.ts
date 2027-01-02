/** How the desktop game's window opens. */
import type { BrowserWindowConstructorOptions } from 'electron'
// The file itself, not '@/engine': the main process needs none of the engine.
import { isDemo } from '../demo'
import { DEMO_NAME, GAME_NAME } from '../engine/gameName'
import type { WindowState } from './windowState'

/**
 * The name the window, the taskbar and the dock carry. It also names the folder
 * the saves are kept in. The demo has its own, so its saves are apart too.
 */
export const APP_NAME = isDemo() ? DEMO_NAME : GAME_NAME

/** The size the window asks for until the player has left one: roughly a laptop screen. */
const WIDTH = 1280
const HEIGHT = 800

/**
 * The options of the game's window on a screen with `workArea` to spare, in the
 * device's dark or light theme, at the size it was left in, with the `preload`
 * script that gives the page its desktop shell. Full screen is set once the
 * window shows.
 */
export function windowOptions(
  workArea: { width: number; height: number },
  dark: boolean,
  left: WindowState,
  preload: string,
): BrowserWindowConstructorOptions {
  return {
    title: APP_NAME,
    width: Math.min(left.width ?? WIDTH, workArea.width),
    height: Math.min(left.height ?? HEIGHT, workArea.height),
    center: true,
    show: false,
    // The page colours of index.html's theme-color, so no other colour flashes.
    backgroundColor: dark ? '#10151a' : '#f5f0e6',
    webPreferences: {
      // The desktop game is not a browser: its music starts as the window opens.
      autoplayPolicy: 'no-user-gesture-required',
      preload,
    },
  }
}
