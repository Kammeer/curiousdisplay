import { app, BrowserWindow, globalShortcut, ipcMain } from 'electron';
import { join } from 'node:path';
import type { HotkeyState } from './hotkey.cjs';

const accelerator = 'Ctrl+Alt+V';

async function openWindow(): Promise<void> {
  const window = new BrowserWindow({
    width: 520,
    height: 360,
    minWidth: 360,
    minHeight: 300,
    autoHideMenuBar: true,
    backgroundColor: '#151b24',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  const state: HotkeyState = { registered: false, count: 0 };
  ipcMain.handle('hotkey:get-state', (event) => {
    if (event.senderFrame !== window.webContents.mainFrame) {
      throw new Error('Hotkey state is only available to the app window.');
    }
    return state;
  });
  state.registered = globalShortcut.register(accelerator, () => {
    state.count += 1;
    window.webContents.send('hotkey:state-changed', state);
  });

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
