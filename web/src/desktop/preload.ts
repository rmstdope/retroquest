/**
 * Runs before the page in the desktop game and gives it its `DesktopShell`.
 * Built to `dist-desktop/preload.cjs` by `desktop.config.ts`.
 */
import { contextBridge, ipcRenderer } from 'electron'
import type { AppStorage } from '../storage/appStorage'
import { CHANNELS } from './channels'
import type { SaveReply } from './saveFiles'
import { desktopSystem, type DesktopShell } from './shell'

/** Listen on `channel`; returns what stops listening. */
function listen(channel: string, heard: (value: unknown) => void): () => void {
  const listener = (_event: unknown, value: unknown): void => heard(value)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

/** Ask the main process about a save; its answer, or a throw when it failed. */
function askSaves(channel: string, ...args: string[]): string | null {
  const reply = ipcRenderer.sendSync(channel, ...args) as SaveReply
  if (!reply.ok) throw new Error(reply.error)
  return reply.value ?? null
}

/** The save files, as the page's storage. */
const saves: AppStorage = {
  getItem: (key) => askSaves(CHANNELS.saveRead, key),
  setItem: (key, value) => {
    askSaves(CHANNELS.saveWrite, key, value)
  },
  removeItem: (key) => {
    askSaves(CHANNELS.saveRemove, key)
  },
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
  openStore: async () =>
    (await ipcRenderer.invoke(CHANNELS.openStore)) === true,
  onSteamOverlay: (heard) =>
    listen(CHANNELS.steamOverlay, (open) => heard(open === true)),
  saves,
  demoProgress: { getItem: (key) => askSaves(CHANNELS.demoRead, key) },
  keepSetting: (key, value) => {
    askSaves(CHANNELS.settingKeep, key, value)
  },
  note: (progress) => ipcRenderer.send(CHANNELS.progress, progress),
}

contextBridge.exposeInMainWorld('desktopShell', shell)
