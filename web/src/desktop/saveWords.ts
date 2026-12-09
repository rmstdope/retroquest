/** What the game says about where saves are kept: a browser, or this computer. */
import { desktopShell } from './shell'

/** The lines about saving that name the place saves are kept. */
export interface SaveWords {
  /** The foot of the Save game and Load game windows. */
  footnote: string
  /** The Save game window, when saving fails. */
  saveFailed: string
  /** The title page's Load game window, when saves can't be read. */
  readFailed: string
  /** The story, when the save command fails. */
  commandFailed: string
}

/** The lines for where this game runs. */
export function saveWords(): SaveWords {
  const desktop = desktopShell() !== undefined
  const storage = desktop ? "this computer's storage" : "this browser's storage"
  return {
    footnote: desktop
      ? 'Saves are kept on this computer.'
      : 'Saves are kept in this browser only.',
    saveFailed: `Your game could not be saved: ${storage} is full or blocked.`,
    readFailed: `Your saves could not be read: ${storage} is blocked.`,
    commandFailed: `The game could not be saved: ${storage} is full or blocked.`,
  }
}
