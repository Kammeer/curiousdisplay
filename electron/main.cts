import { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, screen, Tray } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { HotkeyPreferences, HotkeySettings, HotkeyState, SaveHotkeysResult } from './hotkey.cjs';
import { defaultHotkeys, loadHotkeys, parseHotkeys, saveHotkeys } from './settings.cjs';
import { checkStartup, showStartupNotice, type StartupStatus } from './startup-status.cjs';
import type { WindowHandle } from './windows-game.cjs';

let tray: Tray | undefined;
const shutdown = new AbortController();

const webPreferences = {
  preload: join(__dirname, 'preload.cjs'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
};

function restrictNavigation(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
}

async function startApp(): Promise<void> {
  const gameWindows = await import('./windows-game.cjs');
  if (shutdown.signal.aborted) return;
  const { disableOverlayTransitions, focusGameWindow, getFocusedGameWindow, setOverlayTopmost } = gameWindows;
  const previewIconPath = app.isPackaged ? join(process.resourcesPath, 'preview-icon.ico') : undefined;
  const previewIcon = previewIconPath && existsSync(previewIconPath) ? previewIconPath : undefined;
  const window = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    minimizable: false,
    maximizable: false,
    webPreferences,
  });

  const rendererPath = join(__dirname, '../ui/browser/index.html');
  const overlayHandle = window.getNativeWindowHandle();
  disableOverlayTransitions(overlayHandle);
  let overlayTarget: WindowHandle | null = null;
  let overlayReady = false;
  let settingsWindow: BrowserWindow | undefined;

  function openSettings(): void {
    if (settingsWindow) {
      if (settingsWindow.isMinimized()) settingsWindow.restore();
      settingsWindow.focus();
      return;
    }

    const settings = new BrowserWindow({
      title: 'CuriousDisplay Settings',
      width: 660,
      height: 610,
      minWidth: 400,
      minHeight: 450,
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#111113',
      icon: previewIcon,
      webPreferences,
    });
    settingsWindow = settings;
    restrictNavigation(settings);
    settings.on('closed', () => { settingsWindow = undefined; });
    void settings.loadFile(rendererPath, { query: { view: 'settings' } }).then(() => {
      if (settings.isDestroyed()) return;
      settings.show();
      if (!settings.isVisible()) settings.show();
    }).catch((error: unknown) => {
      if (settings.isDestroyed() || shutdown.signal.aborted) return;
      console.error('Could not load settings:', error);
      settings.destroy();
      dialog.showErrorBox('CuriousDisplay Settings', 'Could not open settings.');
    });
  }

  function hideOverlay(returnFocus: boolean): void {
    if (overlayTarget === null) return;

    const target = overlayTarget;
    overlayTarget = null;
    // Windows lets the foreground app hand off focus. Do it before hiding the overlay.
    if (returnFocus && window.isFocused()) focusGameWindow(target);
    window.hide();
    setOverlayTopmost(overlayHandle, false);
  }

  function toggleOverlay(): void {
    if (!overlayReady || shutdown.signal.aborted) return;
    if (overlayTarget !== null) {
      hideOverlay(true);
      return;
    }

    const game = getFocusedGameWindow();
    if (!game) return;

    window.setBounds(screen.screenToDipRect(null, game.bounds));
    overlayTarget = game.handle;
    window.show();
    // A Windows launcher can supply a hidden state for the first ShowWindow call.
    if (!window.isVisible()) window.show();
    if (overlayTarget !== null) setOverlayTopmost(overlayHandle, true);
  }

  window.on('blur', () => hideOverlay(false));
  window.on('close', (event) => {
    if (shutdown.signal.aborted) return;
    event.preventDefault();
    hideOverlay(true);
  });
  restrictNavigation(window);
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape' && overlayTarget !== null) {
      event.preventDefault();
      hideOverlay(true);
    }
  });

  const settingsPath = join(app.getPath('userData'), 'settings.json');
  let saved = loadHotkeys(settingsPath);
  const overlayOverride = process.env.CURIOUSDISPLAY_OVERLAY_SHORTCUT?.trim() || undefined;
  const bindings = {
    scan: { accelerator: saved.scan, registered: false, activate: scan },
    overlay: { accelerator: overlayOverride ?? saved.overlay, registered: false, activate: toggleOverlay },
  };
  const actions = ['scan', 'overlay'] as const;
  let count = 0;

  function getState(): HotkeyState {
    return {
      registered: bindings.scan.registered,
      count,
      scanAccelerator: bindings.scan.accelerator,
      overlay: { accelerator: bindings.overlay.accelerator, registered: bindings.overlay.registered },
    };
  }

  function scan(): void {
    count += 1;
    window.webContents.send('hotkey:state-changed', getState());
  }

  function register(binding: typeof bindings.scan): boolean {
    try {
      return !globalShortcut.isRegistered(binding.accelerator)
        && globalShortcut.register(binding.accelerator, binding.activate);
    } catch {
      return false;
    }
  }

  ipcMain.handle('hotkey:get-state', (event) => {
    if (event.senderFrame !== window.webContents.mainFrame) {
      throw new Error('Hotkey state is only available to the app window.');
    }
    return getState();
  });

  function getSettings(): HotkeySettings {
    return { saved, defaults: defaultHotkeys, overlayOverride };
  }

  ipcMain.handle('hotkey:get-settings', (event) => {
    if (!settingsWindow || event.senderFrame !== settingsWindow.webContents.mainFrame) {
      throw new Error('Hotkey settings are only available to the settings window.');
    }
    return getSettings();
  });

  ipcMain.handle('hotkey:save-settings', (event, input: unknown): SaveHotkeysResult => {
    if (!settingsWindow || event.senderFrame !== settingsWindow.webContents.mainFrame) {
      throw new Error('Hotkey settings are only available to the settings window.');
    }
    const candidate = parseHotkeys(input);
    if (!candidate) return { error: 'Enter shortcuts such as Ctrl+Space or F8.' };

    const next: HotkeyPreferences = { ...candidate, overlay: overlayOverride ? saved.overlay : candidate.overlay };
    const active = { ...next, overlay: overlayOverride ?? next.overlay };
    const changed = actions.filter((action) => active[action] !== bindings[action].accelerator);
    const previous = changed.map((action) => ({ action, ...bindings[action] }));
    for (const binding of previous) {
      if (binding.registered) globalShortcut.unregister(binding.accelerator);
      bindings[binding.action].registered = false;
    }

    let error = '';
    for (const action of changed) {
      const binding = bindings[action];
      binding.accelerator = active[action];
      binding.registered = register(binding);
      if (!binding.registered) {
        error = `${action === 'scan' ? 'Scan' : 'Overlay'} shortcut ${binding.accelerator} is unavailable. Try a different combination.`;
        break;
      }
    }

    if (!error && changed.length > 0) {
      try {
        saveHotkeys(settingsPath, next);
        saved = next;
      } catch (cause) {
        console.error('Could not save settings:', cause);
        error = 'Could not save settings. Check that the app data folder is writable and try again.';
      }
    }

    if (error) {
      // Remove every new registration before restoring the old ones, including swaps.
      for (const action of changed) {
        const binding = bindings[action];
        if (binding.registered) globalShortcut.unregister(binding.accelerator);
      }
      for (const { action, ...old } of previous) {
        bindings[action] = { ...old, registered: old.registered && register(old) };
      }
      if (previous.some(({ action, registered }) => registered && !bindings[action].registered)) {
        error += ' A previous shortcut is now unavailable. Free that combination and restart CuriousDisplay.';
      }
    }

    if (changed.length > 0) {
      const { title, warning, messages } = currentStatus();
      if (noticeStatus) Object.assign(noticeStatus, { title, warning, messages });
      showTrayStatus(title, warning ? messages : []);
      window.webContents.send('hotkey:state-changed', getState());
    }
    return error ? { error } : { settings: getSettings() };
  });

  for (const action of actions) {
    bindings[action].registered = register(bindings[action]);
  }

  tray = new Tray(previewIcon ?? join(app.getAppPath(), 'assets', 'tray.ico'));
  tray.setToolTip('CuriousDisplay');
  let noticeStatus: StartupStatus | undefined;
  const checks = [
    { failure: 'Could not register the overlay shortcut.', run: () => bindings.overlay.registered },
    { failure: 'Could not register the scan shortcut.', run: () => bindings.scan.registered },
  ];

  function currentStatus(): StartupStatus {
    const messages = checks.filter((check) => !check.run()).map((check) => check.failure);
    return messages.length
      ? { title: 'Shortcut problems', warning: true, messages }
      : { title: 'Ready', warning: false, messages: [`Press ${bindings.overlay.accelerator} to open the overlay.`] };
  }

  function showTrayStatus(title: string, issues: string[] = []): void {
    const { accelerator, registered } = bindings.overlay;
    tray?.setContextMenu(Menu.buildFromTemplate([
      { label: title, enabled: false },
      ...issues.map((label) => ({ label, enabled: false })),
      { label: `Overlay shortcut${registered ? '' : ' unavailable'} (${accelerator})`, enabled: false },
      { label: 'Settings…', click: openSettings, enabled: overlayReady },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]));
  }
  showTrayStatus('Starting CuriousDisplay…');

  await window.loadFile(rendererPath);
  const status = await checkStartup(checks, bindings.overlay.accelerator);
  if (shutdown.signal.aborted) return;

  overlayReady = true;
  noticeStatus = status;
  showTrayStatus(status.title, status.warning ? status.messages : []);
  void showStartupNotice(gameWindows, status, shutdown.signal).catch((error: unknown) => {
    if (!shutdown.signal.aborted) console.error('Could not show the startup status in PoE:', error);
  });
}

async function reportFatalStartup(error: unknown): Promise<void> {
  if (shutdown.signal.aborted) return;
  console.error('Could not start CuriousDisplay:', error);
  globalShortcut.unregisterAll();
  const status: StartupStatus = {
    title: 'Could not start',
    messages: ['Restart CuriousDisplay. If the problem persists, try a fresh copy.'],
    warning: true,
  };
  const shown = await import('./windows-game.cjs').then((gameWindows) =>
    showStartupNotice(gameWindows, status, shutdown.signal, false),
  ).catch(() => false);

  if (shutdown.signal.aborted) return;
  if (!shown) dialog.showErrorBox(`CuriousDisplay · ${status.title}`, status.messages.join('\n'));
  tray?.destroy();
  app.exit(1);
}

if (app.requestSingleInstanceLock()) {
  void app.whenReady().then(startApp).catch(reportFatalStartup);
  app.on('before-quit', () => shutdown.abort());
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    tray?.destroy();
  });
} else {
  app.quit();
}
