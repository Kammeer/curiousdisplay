import { beforeEach, describe, expect, it, vi } from 'vitest';

const electron = vi.hoisted(() => ({
  app: {
    requestSingleInstanceLock: vi.fn(() => true),
    whenReady: vi.fn(() => Promise.resolve()),
    on: vi.fn(),
    quit: vi.fn(),
    exit: vi.fn(),
  },
  globalShortcut: {
    register: vi.fn<(accelerator: string, callback: () => void) => boolean>(),
    unregisterAll: vi.fn(),
  },
  ipcMain: {
    handle: vi.fn<(channel: string, handler: (event: { senderFrame: object }) => unknown) => void>(),
  },
  webContents: {
    mainFrame: {},
    on: vi.fn(),
    setWindowOpenHandler: vi.fn(),
    send: vi.fn(),
  },
}));

vi.mock('electron', () => ({
  app: electron.app,
  globalShortcut: electron.globalShortcut,
  ipcMain: electron.ipcMain,
  BrowserWindow: class {
    webContents = electron.webContents;
    loadFile = vi.fn(() => Promise.resolve());
  },
}));

describe('Electron hotkey handling', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    electron.globalShortcut.register.mockReturnValue(true);
  });

  it('registers Ctrl+Alt+V and reports each activation through IPC', async () => {
    await import('./main.cts');

    const [accelerator, activate] = electron.globalShortcut.register.mock.calls[0];
    expect(accelerator).toBe('Ctrl+Alt+V');
    const [channel, getState] = electron.ipcMain.handle.mock.calls[0];
    const event = { senderFrame: electron.webContents.mainFrame };
    expect(channel).toBe('hotkey:get-state');
    expect(getState(event)).toEqual({ registered: true, count: 0 });

    activate();
    expect(electron.webContents.send).toHaveBeenLastCalledWith('hotkey:state-changed', { registered: true, count: 1 });

    activate();
    expect(electron.webContents.send).toHaveBeenLastCalledWith('hotkey:state-changed', { registered: true, count: 2 });
    expect(electron.webContents.send).toHaveBeenCalledTimes(2);
    expect(getState(event)).toEqual({ registered: true, count: 2 });
  });

  it('reports an unavailable shortcut when Electron cannot register it', async () => {
    electron.globalShortcut.register.mockReturnValue(false);

    await import('./main.cts');

    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toEqual({ registered: false, count: 0 });
  });

  it('rejects state requests from outside the app window main frame', async () => {
    await import('./main.cts');

    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(() => getState({ senderFrame: {} })).toThrow('Hotkey state is only available to the app window.');
  });
});
