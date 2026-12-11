/** The messages between the desktop game's main process and its page. */
export const CHANNELS = {
  askBeforeClose: 'ask-before-close',
  closeRequest: 'close-request',
  quit: 'quit',
  isFullscreen: 'is-fullscreen',
  toggleFullscreen: 'toggle-fullscreen',
  fullscreen: 'fullscreen',
  saveRead: 'save-read',
  saveWrite: 'save-write',
  saveRemove: 'save-remove',
  spellsKnown: 'spells-known',
  momentsFound: 'moments-found',
  actFinished: 'act-finished',
  saveLoaded: 'save-loaded',
  steamOverlay: 'steam-overlay',
} as const
