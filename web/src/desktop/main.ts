/**
 * The desktop game's main process: one window showing the built web game, served
 * from the app's own origin, with no browser around it. Built to `dist-desktop/main.js` by
 * `desktop.config.ts`; it expects the web build beside it, in `dist/`.
 */
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeTheme,
  protocol,
  screen,
  shell,
} from 'electron'
import { aboutPanel } from './aboutPanel'
import { CHANNELS } from './channels'
import { demoFolder, serveDemoFiles, serveSettingsCopy } from './demoFiles'
import { openStorePage } from './storePage'
import { serveProgress } from './serveProgress'
import {
  loadSteamworks,
  packagedSteamAppId,
  startSteam,
  steamClient,
} from './steam'
import { APP_SCHEME, APP_URL, appFileResponse } from './appFiles'
import { editingShortcut, isExternalLink, isOwnPage, macMenu } from './chrome'
import { saveFolder, serveSaveFiles } from './saveFiles'
import { controlWindow } from './windowControl'
import { readWindowState, writeWindowState } from './windowState'
import { APP_NAME, windowOptions } from './windowOptions'

/** Links leave for the player's own browser; the window stays the game's. */
function keepLinksOutside(window: BrowserWindow): void {
  const open = (url: string): void => {
    if (isExternalLink(url)) void shell.openExternal(url)
  }
  window.webContents.setWindowOpenHandler(({ url }) => {
    open(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event, url) => {
    // The game may reload itself (Retry after a failed load).
    if (isOwnPage(url)) return
    event.preventDefault()
    open(url)
  })
}

/** Opens the game's window as it was left, shown once the game has painted. */
function openWindow(): void {
  const stateFile = join(app.getPath('userData'), 'window.json')
  const left = readWindowState(stateFile)
  const window = new BrowserWindow(
    windowOptions(
      screen.getPrimaryDisplay().workAreaSize,
      nativeTheme.shouldUseDarkColors,
      left,
      join(import.meta.dirname, 'preload.cjs'),
    ),
  )
  controlWindow(window, ipcMain, {
    save: (state) => writeWindowState(stateFile, state),
    quit: () => app.quit(),
  })
  keepLinksOutside(window)
  if (process.platform === 'darwin') {
    window.webContents.on('before-input-event', (event, input) => {
      const action = editingShortcut(input)
      if (!action) return
      event.preventDefault()
      window.webContents[action]()
    })
  }
  // The window keeps the app's name, whatever the page calls itself.
  window.on('page-title-updated', (event) => event.preventDefault())
  window.once('ready-to-show', () => {
    window.show()
    if (left.maximized) window.maximize()
    if (left.fullscreen) window.setFullScreen(true)
  })
  void window.loadURL(APP_URL)
}

// The name decides the folder the saves are kept in, so it is set first.
app.setName(APP_NAME)

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
])

// The Steam copy opened outside Steam: Steam starts it again, so this one
// closes at once, before any window, saying nothing. Asked before the
// single-instance lock, so the copy Steam starts never finds it still held.
if (
  startSteam(
    packagedSteamAppId(join(app.getAppPath(), 'package.json')),
    loadSteamworks,
  ) === 'restart'
) {
  app.exit(0)
} else if (!app.requestSingleInstanceLock()) {
  // Two copies would share one save store, so a second start only brings the
  // first window forward.
  app.quit()
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  // Closing the window ends the game, on a Mac too.
  app.on('window-all-closed', () => app.quit())
  void app.whenReady().then(() => {
    // The saves live in a folder of their own, for Steam Cloud to carry.
    serveSaveFiles(ipcMain, saveFolder(app.getPath('appData')))
    // The player's progress earns the Steam achievements, in the Steam copy.
    // The demo earns none; it opens the full game's store page instead, and
    // keeps a copy of its settings for the full game, which reads them and
    // the demo's saves.
    const demo = demoFolder(app.getPath('appData'))
    if (__DEMO__) {
      serveSettingsCopy(ipcMain, demo)
      ipcMain.handle(CHANNELS.openStore, () =>
        openStorePage(__FULL_GAME_APP_ID__, {
          getApplicationNameForProtocol: (url) =>
            app.getApplicationNameForProtocol(url),
          openExternal: (url) => shell.openExternal(url),
        }),
      )
    } else {
      serveProgress(ipcMain, steamClient)
      serveDemoFiles(ipcMain, demo)
    }
    const root = join(import.meta.dirname, '../dist')
    protocol.handle(APP_SCHEME, (request) => appFileResponse(root, request))
    // The packaged app's version is the game's; `npm run desktop` has no
    // manifest, so there it is Electron's.
    app.setAboutPanelOptions(aboutPanel(app.getVersion()))
    Menu.setApplicationMenu(
      process.platform === 'darwin'
        ? Menu.buildFromTemplate(macMenu(APP_NAME))
        : null,
    )
    openWindow()
  })
}
