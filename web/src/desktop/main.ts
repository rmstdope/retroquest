/**
 * The desktop game's main process: one window showing the built web game, served
 * from the app's own origin. Built to `dist-desktop/main.js` by
 * `desktop.config.ts`; it expects the web build beside it, in `dist/`.
 */
import { join } from 'node:path'
import { app, BrowserWindow, nativeTheme, protocol, screen } from 'electron'
import { aboutPanel } from './aboutPanel'
import { APP_SCHEME, APP_URL, appFileResponse } from './appFiles'
import { APP_NAME, windowOptions } from './windowOptions'

/** Opens the game's window, shown once the game has painted. */
function openWindow(): void {
  const window = new BrowserWindow(
    windowOptions(
      screen.getPrimaryDisplay().workAreaSize,
      nativeTheme.shouldUseDarkColors,
    ),
  )
  // The window keeps the app's name, whatever the page calls itself.
  window.on('page-title-updated', (event) => event.preventDefault())
  window.once('ready-to-show', () => window.show())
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

// Two copies would share one save store, so a second start only brings the
// first window forward.
if (!app.requestSingleInstanceLock()) {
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
    const root = join(import.meta.dirname, '../dist')
    protocol.handle(APP_SCHEME, (request) => appFileResponse(root, request))
    // The packaged app's version is the game's; `npm run desktop` has no
    // manifest, so there it is Electron's.
    app.setAboutPanelOptions(aboutPanel(app.getVersion()))
    openWindow()
  })
}
