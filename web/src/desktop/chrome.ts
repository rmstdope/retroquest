/**
 * What stands in for the browser around the desktop game: the short Mac menu
 * bar, links that leave the game, and the editing keys a text field needs.
 * Windows has no menu bar at all.
 */
import type { Input, MenuItemConstructorOptions } from 'electron'
import { APP_URL } from './appFiles'

/** The Mac's menu bar: the game's menu and the Window menu, and nothing else. */
export function macMenu(name: string): MenuItemConstructorOptions[] {
  return [
    {
      label: name,
      submenu: [
        { label: `About ${name}`, role: 'about' },
        { label: `Hide ${name}`, role: 'hide', accelerator: 'Command+H' },
        {
          label: 'Hide Others',
          role: 'hideOthers',
          accelerator: 'Alt+Command+H',
        },
        { label: `Quit ${name}`, role: 'quit', accelerator: 'Command+Q' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { label: 'Minimise', role: 'minimize', accelerator: 'Command+M' },
        {
          label: 'Full screen',
          role: 'togglefullscreen',
          accelerator: 'Control+Command+F',
        },
      ],
    },
  ]
}

/**
 * Stops macOS adding its own Full screen item (the 🌐F one) to the Window
 * menu, which already has the game's. Call before the menu is set.
 */
export function withoutSystemFullScreenItem(preferences: {
  setUserDefault(key: string, type: 'boolean', value: boolean): void
}): void {
  preferences.setUserDefault('NSFullScreenMenuItemEverywhere', 'boolean', false)
}

/** Whether `url` is a page for the player's own browser. */
export function isExternalLink(url: string): boolean {
  return /^https?:\/\//i.test(url)
}

/** Whether `url` is the game itself, which the window may load again. */
export function isOwnPage(url: string): boolean {
  return url.startsWith(APP_URL)
}

/** What an editing key asks of a text field. */
export type EditingAction =
  'copy' | 'paste' | 'cut' | 'selectAll' | 'undo' | 'redo'

const EDITING_KEYS: Record<string, EditingAction> = {
  c: 'copy',
  v: 'paste',
  x: 'cut',
  a: 'selectAll',
  z: 'undo',
}

/**
 * The editing a key press asks for on a Mac, where these keys otherwise come
 * from an Edit menu the game does not have; null for any other press.
 */
export function editingShortcut(
  input: Pick<Input, 'type' | 'key' | 'meta' | 'control' | 'alt' | 'shift'>,
): EditingAction | null {
  if (input.type !== 'keyDown' || !input.meta || input.control || input.alt)
    return null
  const key = input.key.toLowerCase()
  if (input.shift) return key === 'z' ? 'redo' : null
  return EDITING_KEYS[key] ?? null
}
