import { app, BrowserWindow, globalShortcut, ipcMain, screen } from 'electron';
import { join } from 'node:path';
import type { HotkeyState } from './hotkey.cjs';

const scanAccelerator = 'Ctrl+Alt+V';
const defaultOverlayAccelerator = 'Ctrl+Alt+Space';

function hideOverlay(window: BrowserWindow): void {
  window.hide();
  window.setAlwaysOnTop(false);
}

function toggleOverlay(window: BrowserWindow): void {
  if (window.isDestroyed()) return;

  if (window.isAlwaysOnTop() && window.isVisible() && !window.isMinimized()) {
    hideOverlay(window);
    return;
  }

  if (window.isMinimized()) window.restore();
  if (window.isMaximized()) window.unmaximize();

  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const { width, height } = window.getBounds();
  window.setPosition(
    workArea.x + Math.max(0, Math.round((workArea.width - width) / 2)),
    workArea.y + Math.max(0, Math.round((workArea.height - height) / 2)),
  );
  window.setAlwaysOnTop(true);
  window.show();
}

async function openWindow(): Promise<void> {
  const window = new BrowserWindow({
    width: 520,
    height: 420,
    minWidth: 360,
    minHeight: 300,
    autoHideMenuBar: true,
    backgroundColor: '#111113', // Match --color-background in src/styles.css before the renderer paints.
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape' && window.isAlwaysOnTop()) {
      event.preventDefault();
      hideOverlay(window);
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
    state.overlay.registered = globalShortcut.register(overlayAccelerator, () => toggleOverlay(window));
  } catch {
    // Electron throws when the configured accelerator has invalid syntax.
    state.overlay.registered = false;
  }

  await window.loadFile(join(__dirname, '../ui/browser/index.html'));
}

if (app.requestSingleInstanceLock()) {
  app.whenReady().then(openWindow).catch((error: unknown) => {
    console.error('Could not start CuriousDisplay:', error);
    app.exit(1);
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => globalShortcut.unregisterAll());
} else {
  app.quit();
}
