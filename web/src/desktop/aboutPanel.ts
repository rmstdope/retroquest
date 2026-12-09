/** What the Mac's About window says. */
import type { AboutPanelOptionsOptions } from 'electron'
// The file itself, not '@/engine': the main process needs none of the engine.
import { GAME_NAME, GAME_SUBTITLE } from '../engine/gameName'
import { COPYRIGHT } from './gameCredits'

/**
 * The words of the About window for `version`, under the app's icon. macOS has
 * no line between the name and the version, so the subtitle is part of the name.
 */
export function aboutPanel(version: string): AboutPanelOptionsOptions {
  return {
    applicationName: `${GAME_NAME}\n${GAME_SUBTITLE}`,
    applicationVersion: version,
    // Empty: no build number in brackets after the version.
    version: '',
    copyright: COPYRIGHT,
  }
}
