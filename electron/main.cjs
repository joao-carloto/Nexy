// Electron main process. Runs the existing Express server in-process (both
// native deps, sqlite3 and sharp, are N-API and load fine under Electron with
// no rebuild -- see the plan doc), then shows it in a BrowserWindow pointed at
// http://127.0.0.1:<port>/. Never file://: every client fetch is root-relative
// and admin auth depends on an HttpOnly SameSite=Strict cookie, both of which
// require a real http(s) origin.
const path = require('path');
const { app, BrowserWindow, Menu, shell, session, ipcMain, dialog } = require('electron');

const { startServer } = require('./server-lifecycle.cjs');
const { loadConfig, updateConfig, generateAdminPassword, generateTokenSecret } = require('./config.cjs');
const { runSeedIfNeeded, bundledPacks } = require('./seed.cjs');
const { validateApiKey } = require('./api-key-validation.cjs');
const { getLanAddress } = require('./lan-address.cjs');
const { buildAppMenu, normalizeMenuLocale, aboutDialogOptions, GUIDE_URLS } = require('./menu.cjs');

// The language Nexy's windows are shown in: the one last chosen (in the
// wizard, or with the page's language switch), else Windows' display language.
function uiLocaleFrom(config) {
  return normalizeMenuLocale(config.uiLocale || app.getLocale());
}

// The bundled content packs as the wizard and Settings show them (checked at
// runtime, not assumed: a development build may have none). uiLocale is the
// interface language that matches the pack's language ('pt-PT' -> 'pt').
async function describeBundledPacks() {
  const { LANGUAGES } = await import('../server/languages.mjs');
  return (await bundledPacks()).map((p) => ({
    packId: p.manifest.packId,
    language: p.manifest.language,
    languageName: LANGUAGES[p.manifest.language].name,
    uiLocale: LANGUAGES[p.manifest.language].uiLocale,
    title: p.manifest.title || {},
    version: p.manifest.version,
    posts: p.posts.length,
  }));
}

// Prevents two copies of Nexy (and two Express servers) fighting over the same
// data directory and port if a teacher double-clicks the shortcut twice.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  let mainWindow = null;
  let settingsWindow = null;
  let setupWindow = null;
  let runningServer = null;
  // True from the moment the wizard's choices are saved until the main window
  // exists. The wizard's "Open Nexy" button can close the last window while the
  // database is still being built; that must not count as quitting.
  let startingUp = false;
  // Set by createSetupWindow() while it's showing; called by the
  // nexy:complete-setup handler once the teacher's choices are saved, so
  // seeding/starting the server can happen in the background while the
  // wizard is still showing its "done" screen -- there's no reason to make
  // the teacher wait for that work before they even get to read it.
  let onSetupConfigSaved = null;
  // Language the menu bar is currently built in ('en' | 'pt'); null until the
  // main window first builds it.
  let menuLocale = null;

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // First-run wizard, shown BEFORE the server starts (unlike Settings, which
  // opens from the running app's menu). Returns two separate signals:
  //   - configSaved: the teacher's choices have been written, so seeding/
  //     starting the server can proceed in the background.
  //   - windowClosed: the wizard window has actually closed (via "Open Nexy"
  //     or the teacher closing it manually) -- this is what gates showing the
  //     main window, so it can't appear before the teacher is done reading
  //     the wizard's final screen.
  function createSetupWindow() {
    let resolveConfigSaved;
    let resolveWindowClosed;
    const configSaved = new Promise((resolve) => {
      resolveConfigSaved = resolve;
    });
    const windowClosed = new Promise((resolve) => {
      resolveWindowClosed = resolve;
    });

    setupWindow = new BrowserWindow({
      width: 720,
      height: 620,
      autoHideMenuBar: true,
      resizable: false,
      icon: path.join(__dirname, 'icons', 'nexy.ico'),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload: path.join(__dirname, 'wizard', 'setup-preload.cjs'),
        devTools: !app.isPackaged,
      },
    });
    setupWindow.setMenuBarVisibility(false);
    setupWindow.loadFile(path.join(__dirname, 'wizard', 'setup.html'));

    let configSettled = false;
    // Set so the nexy:complete-setup handler below can signal completion
    // without relying on ipcMain's own EventEmitter internals.
    onSetupConfigSaved = () => {
      if (configSettled) return;
      configSettled = true;
      resolveConfigSaved();
    };

    // Fires for both "Open Nexy" (window.close() in setup.js) and the
    // teacher closing the wizard manually before finishing. Also resolves
    // configSaved as a fallback, so the launch sequence never hangs if the
    // config write never happened.
    setupWindow.on('closed', () => {
      setupWindow = null;
      onSetupConfigSaved = null;
      if (!configSettled) {
        configSettled = true;
        resolveConfigSaved();
      }
      resolveWindowClosed();
    });

    return { configSaved, windowClosed };
  }

  // Settings talks to the app exclusively through the nexySetup IPC bridge
  // (wizard-preload.cjs), never by fetching the Express server directly, so it
  // needs no knowledge of which port the server ended up on.
  function createSettingsWindow() {
    if (settingsWindow) {
      settingsWindow.focus();
      return;
    }
    settingsWindow = new BrowserWindow({
      width: 640,
      height: 720,
      parent: mainWindow || undefined,
      autoHideMenuBar: true,
      icon: path.join(__dirname, 'icons', 'nexy.ico'),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload: path.join(__dirname, 'wizard-preload.cjs'),
        devTools: !app.isPackaged,
      },
    });
    settingsWindow.setMenuBarVisibility(false);
    settingsWindow.loadFile(path.join(__dirname, 'wizard', 'settings.html'));
    settingsWindow.on('closed', () => {
      settingsWindow = null;
    });
  }

  // Rebuilds and installs the menu bar in the given language (see menu.cjs).
  // Starts from the Windows display language; the page then reports its own
  // language through 'nexy:set-menu-locale' and the menu follows it.
  function applyMenu(locale) {
    menuLocale = normalizeMenuLocale(locale);
    Menu.setApplicationMenu(
      buildAppMenu({
        locale: menuLocale,
        openSettings: () => createSettingsWindow(),
        openExternal: (url) => shell.openExternal(url),
        openAbout: (aboutLocale) => showAboutDialog(aboutLocale),
      })
    );
  }

  // Help > About Nexy: name, version and licence, with a button to the website.
  async function showAboutDialog(locale) {
    const options = aboutDialogOptions(locale, app.getVersion());
    const { response } = mainWindow
      ? await dialog.showMessageBox(mainWindow, options)
      : await dialog.showMessageBox(options);
    if (response === 0) shell.openExternal(GUIDE_URLS[normalizeMenuLocale(locale)]);
  }

  async function createMainWindow(baseUrl) {
    const userDataDir = app.getPath('userData');
    const config = loadConfig(userDataDir);

    mainWindow = new BrowserWindow({
      width: (config.windowBounds && config.windowBounds.width) || 1280,
      height: (config.windowBounds && config.windowBounds.height) || 860,
      minWidth: 900,
      minHeight: 600,
      show: false,
      // Deliberately visible (not autoHideMenuBar) -- Teacher > Settings... is the
      // ONLY way a teacher reaches the API key, admin password, and classroom
      // mode toggle. Hiding the menu bar behind "press Alt" (Electron's
      // default with autoHideMenuBar) makes those unreachable for anyone who
      // doesn't already know that shortcut exists, which defeats the point of
      // building this for non-technical teachers in the first place.
      icon: path.join(__dirname, 'icons', 'nexy.ico'),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        preload: path.join(__dirname, 'preload.cjs'),
        devTools: !app.isPackaged,
      },
    });

    applyMenu(menuLocale || uiLocaleFrom(config));

    if (config.zoomLevel) {
      mainWindow.webContents.setZoomLevel(config.zoomLevel);
    }

    // Never let the app open a second Electron window for external/target=_blank
    // links (e.g. the 9 reference links in help_popup_content.html) -- send them
    // to the teacher's real browser instead.
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: 'deny' };
    });

    // Defense in depth: block any in-window navigation away from our own
    // server origin (e.g. a stray absolute link), so the embedded window can
    // never turn into a general-purpose browser.
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith(baseUrl)) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });

    // Esc leaves full screen. On Windows the menu bar is hidden in full screen,
    // so without this the only way out is F11, which most teachers won't know.
    // Only intercepted while in full screen, so the page's own Esc handling
    // (closing popups, etc.) keeps working normally otherwise.
    mainWindow.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape' && mainWindow.isFullScreen()) {
        event.preventDefault();
        mainWindow.setFullScreen(false);
      }
    });

    mainWindow.on('close', () => {
      const bounds = mainWindow.getBounds();
      const zoomLevel = mainWindow.webContents.getZoomLevel();
      updateConfig(userDataDir, { windowBounds: bounds, zoomLevel });
    });

    mainWindow.on('closed', () => {
      mainWindow = null;
    });

    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
    });

    await mainWindow.loadURL(baseUrl);
  }

  app.whenReady().then(async () => {
    // No classroom needs a camera/mic/geolocation prompt popping up over a
    // lesson about not trusting things you're shown on a screen. clipboard-write
    // is the one exception: Settings' "Copy" buttons (API key, admin password,
    // classroom join URL) call navigator.clipboard.writeText(), which requires
    // this permission -- denying it made every Copy button silently fail
    // (the click handler doesn't await/catch the rejected promise, so the
    // button still showed "Copied!" while the clipboard kept its old,
    // unrelated content, e.g. the join URL after copying it once).
    // Electron 43.8 requests writeText() as 'clipboard-sanitized-write';
    // older versions used 'clipboard-write'. Allow both.
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) =>
      callback(permission === 'clipboard-write' || permission === 'clipboard-sanitized-write')
    );

    const userDataDir = app.getPath('userData');
    let config = loadConfig(userDataDir);

    if (!config.adminPassword) {
      config = updateConfig(userDataDir, { adminPassword: generateAdminPassword() });
    }
    if (!config.adminTokenSecret) {
      config = updateConfig(userDataDir, { adminTokenSecret: generateTokenSecret() });
    }

    // First launch (or a previous launch where the teacher closed the wizard
    // without finishing): show it and wait, since its choices (locale, key)
    // must be known before seeding/starting the server. Every later launch
    // skips straight past this, including one where the teacher chose "skip
    // key setup" -- that's still setupCompleted:true, just with no key.
    let waitForSetupWindowClosed = null;
    if (!config.setupCompleted) {
      const setup = createSetupWindow();
      await setup.configSaved;
      waitForSetupWindowClosed = setup.windowClosed;
      config = loadConfig(userDataDir);
    }

    startingUp = true;
    try {
      await runSeedIfNeeded({ userDataDir, config, updateConfig });

      const host = config.classroomMode ? '0.0.0.0' : '127.0.0.1';
      const result = await startServer({
        userDataDir,
        host,
        env: {
          OPENAI_API_KEY: config.openaiApiKey,
          ADMIN_PASSWORD: config.adminPassword,
          ADMIN_TOKEN_SECRET: config.adminTokenSecret,
        },
      });
      runningServer = result;

      // Don't show the main window until the teacher has actually closed the
      // wizard (via "Open Nexy" or the window's own close button) -- otherwise
      // it appears behind the wizard's "done" screen regardless of whether that
      // button was ever clicked.
      if (waitForSetupWindowClosed) {
        await waitForSetupWindowClosed;
      }

      // Loopback for the window regardless of classroom mode's HOST=0.0.0.0 --
      // the embedded window always talks to the server via its own machine's
      // loopback interface, never over the LAN.
      await createMainWindow(`http://127.0.0.1:${result.port}`);
    } catch (err) {
      // A failed startup must not leave Nexy running with no window.
      if (BrowserWindow.getAllWindows().length === 0) app.quit();
      throw err;
    } finally {
      startingUp = false;
    }
  });

  app.on('window-all-closed', () => {
    // The wizard was closed after saving its choices: the main window opens as
    // soon as the server is ready. (Closing it before finishing still quits.)
    if (startingUp) return;
    if (runningServer) {
      runningServer.server.close();
      runningServer.db.close();
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  // --- IPC handlers used by the Settings/wizard window (see wizard-preload.cjs) ---

  ipcMain.handle('nexy:get-config', () => {
    const userDataDir = app.getPath('userData');
    const config = loadConfig(userDataDir);
    // Never send the raw key to the renderer for display -- Settings shows a
    // masked placeholder and only ever writes a new value, never reads the old
    // one back out. hasApiKey is enough for the UI to know whether a key is set.
    const { openaiApiKey, ...rest } = config;
    return { ...rest, hasApiKey: Boolean(openaiApiKey) };
  });

  ipcMain.handle('nexy:save-config', (_event, patch) => {
    const userDataDir = app.getPath('userData');
    const next = updateConfig(userDataDir, patch);

    // The OpenAI key is read per-call by server/openai_client.mjs's getOpenAI(),
    // so updating process.env here is enough to unlock AI features immediately
    // -- no server restart needed. ADMIN_PASSWORD/PORT are captured at server
    // import time (see server/app.mjs), so changes to those only take effect on
    // next launch; Settings must tell the teacher a restart is needed for those.
    if (Object.prototype.hasOwnProperty.call(patch, 'openaiApiKey')) {
      if (patch.openaiApiKey) {
        process.env.OPENAI_API_KEY = patch.openaiApiKey;
      } else {
        delete process.env.OPENAI_API_KEY;
      }
    }

    const { openaiApiKey, ...rest } = next;
    return { ...rest, hasApiKey: Boolean(openaiApiKey) };
  });

  ipcMain.handle('nexy:validate-api-key', (_event, apiKey) => validateApiKey(apiKey));

  // Used by Settings to display/copy the address students should type in when
  // classroom mode is on. The toggle itself requires a restart to take effect
  // (HOST is read at server import time, like PORT/ADMIN_PASSWORD -- see
  // server/app.mjs), so this reports the CURRENT running server's port, which
  // is only meaningful once classroom mode is already active.
  ipcMain.handle('nexy:get-join-info', () => {
    if (!runningServer) return { address: null, port: null };
    return { address: getLanAddress(), port: runningServer.port };
  });

  // The teacher's visible content languages (see server/languages.mjs). The
  // setting lives in the database, not in config.json, because in classroom
  // mode the students' browsers only talk to the server. The server runs in
  // this process, so this uses its own connection and module instance: the
  // change applies at once, with no restart and no admin session needed.
  async function contentLanguagesModule() {
    if (!runningServer) throw new Error('Nexy is still starting.');
    return import('../server/languages.mjs');
  }

  ipcMain.handle('nexy:get-content-languages', async () => {
    const languages = await contentLanguagesModule();
    return languages.describeContentLanguages(runningServer.db);
  });

  ipcMain.handle('nexy:save-content-languages', async (_event, enabled) => {
    const languages = await contentLanguagesModule();
    await languages.saveContentLanguages(runningServer.db, enabled);
    return languages.describeContentLanguages(runningServer.db);
  });

  // Sample content packs, for Settings (see server/packs.mjs). Adding or
  // removing uses its own database connection, alongside the running server's
  // (WAL mode and busy_timeout let them share the file), and takes effect at
  // once: students see the change when they reload the page.
  function dataPaths() {
    const dataDir = path.join(app.getPath('userData'), 'data');
    return { dbPath: path.join(dataDir, 'nexyDB.sqlite'), uploads: path.join(dataDir, 'uploads') };
  }

  async function describePacksForSettings() {
    if (!runningServer) throw new Error('Nexy is still starting.');
    const packs = await import('../server/packs.mjs');
    const { dbPath } = dataPaths();
    const installed = new Set((await packs.getInstalledPacks(dbPath)).map((p) => p.packId));
    const counts = await packs.countPackPosts(dbPath);
    return (await describeBundledPacks()).map((p) => ({
      ...p,
      installed: installed.has(p.packId),
      postsInstalled: counts[p.packId] || 0,
    }));
  }

  function findBundledPack(packId, packs) {
    const pack = packs.find((p) => p.manifest.packId === packId);
    if (!pack) throw new Error(`Unknown content pack: ${packId}`);
    return pack;
  }

  ipcMain.handle('nexy:get-packs', () => describePacksForSettings());

  // Adds a pack (with any of its posts the teacher deleted before), and makes
  // its language visible, since a teacher adding Portuguese posts expects to
  // see them.
  ipcMain.handle('nexy:add-pack', async (_event, packId) => {
    if (!runningServer) throw new Error('Nexy is still starting.');
    const packs = await import('../server/packs.mjs');
    const languages = await import('../server/languages.mjs');
    const pack = findBundledPack(packId, await bundledPacks());
    const { dbPath, uploads } = dataPaths();
    const result = await packs.importPack(dbPath, pack.dir, uploads, { restoreRemoved: true });
    const enabled = languages.getContentLanguages();
    if (!enabled.includes(result.language)) {
      await languages.saveContentLanguages(runningServer.db, [...enabled, result.language]);
    }
    return { result, packs: await describePacksForSettings() };
  });

  ipcMain.handle('nexy:remove-pack', async (_event, packId) => {
    if (!runningServer) throw new Error('Nexy is still starting.');
    const packs = await import('../server/packs.mjs');
    const all = await bundledPacks();
    const pack = findBundledPack(packId, all);
    const { dbPath, uploads } = dataPaths();
    const others = all.filter((p) => p !== pack).map((p) => p.dir);
    const result = await packs.removePack(dbPath, pack.dir, uploads, others);
    return { result, packs: await describePacksForSettings() };
  });

  ipcMain.on('nexy:open-external', (_event, url) => {
    shell.openExternal(url);
  });

  ipcMain.on('nexy:relaunch', () => {
    app.relaunch();
    app.quit();
  });

  ipcMain.on('nexy:close-settings', () => {
    if (settingsWindow) settingsWindow.close();
  });

  // Sent by the main window's page (public/js/i18n.js, via preload.cjs) on load
  // and whenever its language switch changes, so the menu bar matches the page.
  // Only the main window's page may change it, and only to a supported locale.
  ipcMain.on('nexy:set-menu-locale', (event, locale) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return;
    const next = normalizeMenuLocale(locale);
    if (next !== menuLocale) applyMenu(next);
    // Remember it for the next launch, and for Settings to open in.
    const userDataDir = app.getPath('userData');
    if (loadConfig(userDataDir).uiLocale !== next) updateConfig(userDataDir, { uiLocale: next });
  });

  // Read-only, so any of Nexy's windows may ask (main window, wizard, Settings).
  ipcMain.handle('nexy:get-ui-locale', () => uiLocaleFrom(loadConfig(app.getPath('userData'))));

  ipcMain.on('nexy:open-settings', () => {
    if (runningServer) {
      createSettingsWindow();
    }
  });

  // --- IPC handlers used only by the first-run wizard (see wizard/setup-preload.cjs) ---

  ipcMain.handle('nexy:get-bundled-packs', () => describeBundledPacks());

  // Persists the wizard's choices and unblocks createSetupWindow()'s
  // configSaved promise, letting app.whenReady()'s launch sequence proceed to
  // seeding/starting the server WHILE the wizard is still showing its "done"
  // screen. Deliberately does NOT close setupWindow or show the main window
  // here -- the main window only appears once the wizard's windowClosed
  // signal fires, i.e. once the teacher actually clicks "Open Nexy" (or
  // closes the wizard some other way), not the instant the config is saved.
  ipcMain.handle('nexy:complete-setup', (_event, patch) => {
    const userDataDir = app.getPath('userData');
    const next = updateConfig(userDataDir, patch);
    if (Object.prototype.hasOwnProperty.call(patch, 'openaiApiKey') && patch.openaiApiKey) {
      process.env.OPENAI_API_KEY = patch.openaiApiKey;
    }
    if (onSetupConfigSaved) onSetupConfigSaved();
    const { openaiApiKey, ...rest } = next;
    return { ...rest, hasApiKey: Boolean(openaiApiKey) };
  });
}
