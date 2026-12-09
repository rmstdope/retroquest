/**
 * Runs before the page in the desktop game and gives it its `DesktopShell`.
 * Built to `dist-desktop/preload.cjs` by `desktop.config.ts`.
 */
import { contextBridge, ipcRenderer } from 'electron'
import { CHANNELS } from './channels'
import { desktopSystem, type DesktopShell } from './shell'

/** Listen on `channel`; returns what stops listening. */
function listen(channel: string, heard: (value: unknown) => void): () => void {
  const listener = (_event: unknown, value: unknown): void => heard(value)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const shell: DesktopShell = {
  system: desktopSystem(process.platform),
  isFullscreen: () => ipcRenderer.sendSync(CHANNELS.isFullscreen) === true,
  toggleFullscreen: () => ipcRenderer.send(CHANNELS.toggleFullscreen),
  onFullscreen: (heard) =>
    listen(CHANNELS.fullscreen, (on) => heard(on === true)),
  setAskBeforeClose: (ask) => ipcRenderer.send(CHANNELS.askBeforeClose, ask),
  onCloseRequest: (heard) => listen(CHANNELS.closeRequest, () => heard()),
  quit: () => ipcRenderer.send(CHANNELS.quit),
}

contextBridge.exposeInMainWorld('desktopShell', shell)
