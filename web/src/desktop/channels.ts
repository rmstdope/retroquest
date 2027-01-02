/** The messages between the desktop game's main process and its page. */
export const CHANNELS = {
  askBeforeClose: 'ask-before-close',
  closeRequest: 'close-request',
  quit: 'quit',
  openStore: 'open-store',
  isFullscreen: 'is-fullscreen',
  toggleFullscreen: 'toggle-fullscreen',
  fullscreen: 'fullscreen',
  saveRead: 'save-read',
  saveWrite: 'save-write',
  saveRemove: 'save-remove',
  progress: 'progress',
  demoRead: 'demo-read',
  settingKeep: 'setting-keep',
  steamOverlay: 'steam-overlay',
} as const
