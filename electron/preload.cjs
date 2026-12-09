// Minimal preload script. The main window runs with contextIsolation + sandbox
// + nodeIntegration:false, so this is the ONLY bridge between the renderer (the
// same web app served to a normal browser) and Electron/Node. Keep it tiny and
// specific -- exposing anything broader (ipcRenderer directly, fs, etc.) would
// undermine the sandboxing for no benefit, since the app itself has no need for
// filesystem or IPC access from within the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nexy', {
  // Opens the Settings window from the main process. Used by the "Set this up"
  // button the client shows when GET /ai/status reports canConfigure: true (see
  // public/js/ai_availability.js) -- there is no in-page route for Settings,
  // since it's a separate BrowserWindow, not a page served by the Express app.
  openSettings: () => ipcRenderer.send('nexy:open-settings'),
  // Tells the main process which language the page is showing, so the menu
  // bar (Teacher / View / Help) can follow it. Called by public/js/i18n.js.
  setMenuLocale: (locale) => ipcRenderer.send('nexy:set-menu-locale', String(locale)),
  // The language Nexy was last shown in, kept in config.json. The page can't
  // keep it itself: localStorage belongs to the origin, and the server's port
  // (so the origin) changes on every launch. Called by public/js/i18n.js.
  getUiLocale: () => ipcRenderer.invoke('nexy:get-ui-locale'),
});
