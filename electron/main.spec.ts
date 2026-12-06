import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
  screen: {
    getCursorScreenPoint: vi.fn(() => ({ x: -700, y: 440 })),
    getDisplayNearestPoint: vi.fn(() => ({ workArea: { x: -1920, y: 40, width: 1920, height: 1040 } })),
  },
  window: {
    getBounds: vi.fn(() => ({ width: 520, height: 420 })),
    hide: vi.fn(),
    isAlwaysOnTop: vi.fn(),
    isDestroyed: vi.fn(() => false),
    isMaximized: vi.fn(() => false),
    isMinimized: vi.fn(() => false),
    isVisible: vi.fn(() => true),
    restore: vi.fn(),
    setAlwaysOnTop: vi.fn(),
    setPosition: vi.fn(),
    show: vi.fn(),
    unmaximize: vi.fn(),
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
  screen: electron.screen,
  BrowserWindow: class {
    webContents = electron.webContents;
    loadFile = vi.fn(() => Promise.resolve());

    constructor() {
      Object.assign(this, electron.window);
    }
  },
}));

describe('Electron hotkey handling', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('CURIOUSDISPLAY_OVERLAY_SHORTCUT', undefined);
    electron.globalShortcut.register.mockReturnValue(true);
    electron.window.isAlwaysOnTop.mockReturnValue(false);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('registers Ctrl+Alt+V and reports each activation through IPC', async () => {
    await import('./main.cts');

    const [accelerator, activate] = electron.globalShortcut.register.mock.calls[0];
    expect(accelerator).toBe('Ctrl+Alt+V');
    const [channel, getState] = electron.ipcMain.handle.mock.calls[0];
    const event = { senderFrame: electron.webContents.mainFrame };
    expect(channel).toBe('hotkey:get-state');
    expect(getState(event)).toMatchObject({ registered: true, count: 0 });

    activate();
    expect(electron.webContents.send).toHaveBeenLastCalledWith('hotkey:state-changed', expect.objectContaining({ count: 1 }));

    activate();
    expect(electron.webContents.send).toHaveBeenLastCalledWith('hotkey:state-changed', expect.objectContaining({ count: 2 }));
    expect(electron.webContents.send).toHaveBeenCalledTimes(2);
    expect(getState(event)).toMatchObject({ registered: true, count: 2 });
  });

  it('reports an unavailable shortcut when Electron cannot register it', async () => {
    electron.globalShortcut.register.mockReturnValueOnce(false);

    await import('./main.cts');

    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toMatchObject({
      registered: false,
      count: 0,
      overlay: { registered: true },
    });
  });

  it('uses Ctrl+Alt+Space to show an already visible desktop window as an overlay and then hide it', async () => {
    await import('./main.cts');

    const [accelerator, toggle] = electron.globalShortcut.register.mock.calls[1];
    expect(accelerator).toBe('Ctrl+Alt+Space');
    toggle();

    expect(electron.screen.getDisplayNearestPoint).toHaveBeenCalledWith({ x: -700, y: 440 });
    expect(electron.window.setPosition).toHaveBeenCalledWith(-1220, 350);
    expect(electron.window.setAlwaysOnTop).toHaveBeenLastCalledWith(true);
    expect(electron.window.show).toHaveBeenCalledOnce();
    expect(electron.window.hide).not.toHaveBeenCalled();

    electron.window.isAlwaysOnTop.mockReturnValue(true);
    toggle();

    expect(electron.window.hide).toHaveBeenCalledOnce();
    expect(electron.window.setAlwaysOnTop).toHaveBeenLastCalledWith(false);
    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toMatchObject({ count: 0 });
    expect(electron.webContents.send).not.toHaveBeenCalled();
  });

  it('hides the overlay when Escape is pressed', async () => {
    await import('./main.cts');
    electron.window.isAlwaysOnTop.mockReturnValue(true);
    const [, handleInput] = electron.webContents.on.mock.calls.find(([channel]) => channel === 'before-input-event')!;
    const event = { preventDefault: vi.fn() };

    handleInput(event, { key: 'Escape', type: 'keyDown' });

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(electron.window.hide).toHaveBeenCalledOnce();
    expect(electron.window.setAlwaysOnTop).toHaveBeenLastCalledWith(false);
  });

  it.each([false, true])('reports a blocked or invalid overlay binding while preserving the scan (throws = %s)', async (throwsOnRegistration) => {
    vi.stubEnv('CURIOUSDISPLAY_OVERLAY_SHORTCUT', '  Ctrl+Alt+O  ');
    electron.globalShortcut.register.mockReturnValueOnce(true).mockImplementationOnce(() => {
      if (throwsOnRegistration) throw new Error('Invalid accelerator');
      return false;
    });

    await import('./main.cts');

    expect(electron.globalShortcut.register).toHaveBeenLastCalledWith('Ctrl+Alt+O', expect.any(Function));
    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toEqual({
      registered: true,
      count: 0,
      overlay: { accelerator: 'Ctrl+Alt+O', registered: false },
    });
  });

  it('rejects state requests from outside the app window main frame', async () => {
    await import('./main.cts');

    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(() => getState({ senderFrame: {} })).toThrow('Hotkey state is only available to the app window.');
  });
});
