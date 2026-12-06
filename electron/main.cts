import { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, screen, Tray } from 'electron';
import { join } from 'node:path';
import type { HotkeyState } from './hotkey.cjs';
import { checkStartup, showStartupNotice, type StartupStatus } from './startup-status.cjs';
import type { WindowHandle } from './windows-game.cjs';

const scanAccelerator = 'Ctrl+Alt+V';
const defaultOverlayAccelerator = 'Ctrl+Alt+Space';

let tray: Tray | undefined;
const shutdown = new AbortController();

async function startApp(): Promise<void> {
  const gameWindows = await import('./windows-game.cjs');
  if (shutdown.signal.aborted) return;
  const { focusGameWindow, getFocusedGameWindow, setOverlayTopmost } = gameWindows;
  const window = new BrowserWindow({
    width: 520,
    height: 420,
    minWidth: 360,
    minHeight: 300,
    show: false,
    skipTaskbar: true,
    minimizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    backgroundColor: '#111113', // Match --color-background in src/styles.css before the renderer paints.
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const overlayHandle = window.getNativeWindowHandle();
  let overlayTarget: WindowHandle | null = null;
  let overlayReady = false;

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

    const { workArea } = screen.getDisplayMatching(screen.screenToDipRect(null, game.bounds));
    const { width, height } = window.getBounds();
    window.setPosition(
      workArea.x + Math.max(0, Math.round((workArea.width - width) / 2)),
      workArea.y + Math.max(0, Math.round((workArea.height - height) / 2)),
    );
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
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape' && overlayTarget !== null) {
      event.preventDefault();
      hideOverlay(true);
    }
  });

  const overlayAccelerator = process.env.CURIOUSDISPLAY_OVERLAY_SHORTCUT?.trim() || defaultOverlayAccelerator;
  const state: HotkeyState = {
    registered: false,
    count: 0,
    overlay: { accelerator: overlayAccelerator, registered: false },
  };
  ipcMain.handle('hotkey:get-state', (event) => {
    if (event.senderFrame !== window.webContents.mainFrame) {
      throw new Error('Hotkey state is only available to the app window.');
    }
    return state;
  });
  state.registered = globalShortcut.register(scanAccelerator, () => {
    state.count += 1;
    window.webContents.send('hotkey:state-changed', state);
  });
  try {
    state.overlay.registered = globalShortcut.register(overlayAccelerator, toggleOverlay);
  } catch {
    // Electron throws when the configured accelerator has invalid syntax.
    state.overlay.registered = false;
  }

  tray = new Tray(join(app.getAppPath(), 'assets', 'tray.ico'));
  tray.setToolTip('CuriousDisplay');
  const overlayMenuItem = {
    label: state.overlay.registered ? `Overlay shortcut (${overlayAccelerator})` : `Overlay shortcut unavailable (${overlayAccelerator})`,
    enabled: false,
  };
  function showTrayStatus(title: string, issues: string[] = []): void {
    tray?.setContextMenu(Menu.buildFromTemplate([
      { label: title, enabled: false },
      ...issues.map((label) => ({ label, enabled: false })),
      overlayMenuItem,
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]));
  }
  showTrayStatus('Starting CuriousDisplay…');

  await window.loadFile(join(__dirname, '../ui/browser/index.html'));
  const status = await checkStartup([
    { failure: 'Could not register the overlay shortcut.', run: () => state.overlay.registered },
    { failure: 'Could not register the scan shortcut.', run: () => state.registered },
  ], overlayAccelerator);
  if (shutdown.signal.aborted) return;

  overlayReady = true;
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
