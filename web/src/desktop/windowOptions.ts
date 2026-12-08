/** How the desktop game's window opens. */
import type { BrowserWindowConstructorOptions } from 'electron'
// The file itself, not '@/engine': the main process needs none of the engine.
import { GAME_NAME } from '../engine/gameName'

/**
 * The name the window, the taskbar and the dock carry. It also names the folder
 * the saves are kept in.
 */
export const APP_NAME = GAME_NAME

/** The size the window asks for: roughly a laptop screen. */
const WIDTH = 1280
const HEIGHT = 800

/**
 * The options of the game's window on a screen with `workArea` to spare, in the
 * device's dark or light theme.
 */
export function windowOptions(
  workArea: { width: number; height: number },
  dark: boolean,
): BrowserWindowConstructorOptions {
  return {
    title: APP_NAME,
    width: Math.min(WIDTH, workArea.width),
    height: Math.min(HEIGHT, workArea.height),
    center: true,
    show: false,
    // The page colours of index.html's theme-color, so no other colour flashes.
    backgroundColor: dark ? '#10151a' : '#f5f0e6',
    webPreferences: { autoplayPolicy: 'document-user-activation-required' },
  }
}
