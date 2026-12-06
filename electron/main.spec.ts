import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const electron = vi.hoisted(() => ({
  app: {
    requestSingleInstanceLock: vi.fn(() => true),
    whenReady: vi.fn(() => Promise.resolve()),
    getAppPath: vi.fn(() => 'app'),
    on: vi.fn(),
    quit: vi.fn(),
    exit: vi.fn(),
  },
  globalShortcut: {
    register: vi.fn<(accelerator: string, callback: () => void) => boolean>(),
    unregisterAll: vi.fn(),
  },
  dialog: { showErrorBox: vi.fn() },
  ipcMain: {
    handle: vi.fn<(channel: string, handler: (event: { senderFrame: object }) => unknown) => void>(),
  },
  screen: {
    screenToDipRect: vi.fn((_window, rect) => rect),
    getDisplayMatching: vi.fn(() => ({ workArea: { x: -1920, y: 40, width: 1920, height: 1040 } })),
  },
  createWindow: vi.fn(),
  loadFile: vi.fn(() => Promise.resolve()),
  window: {
    getBounds: vi.fn(() => ({ width: 520, height: 420 })),
    getNativeWindowHandle: vi.fn(() => Buffer.alloc(8)),
    hide: vi.fn(),
    isFocused: vi.fn(() => true),
    isVisible: vi.fn(() => true),
    on: vi.fn(),
    setPosition: vi.fn(),
    show: vi.fn(),
  },
  tray: { setToolTip: vi.fn(), setContextMenu: vi.fn(), destroy: vi.fn() },
  webContents: {
    mainFrame: {},
    on: vi.fn(),
    setWindowOpenHandler: vi.fn(),
    send: vi.fn(),
  },
}));

const game = vi.hoisted(() => ({
  getFocusedGameWindow: vi.fn<() => { handle: number; bounds: { x: number; y: number; width: number; height: number } } | null>(),
  focusGameWindow: vi.fn(),
  setOverlayTopmost: vi.fn(),
}));

vi.mock('./windows-game.cjs', () => game);

const startupNotice = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));

vi.mock('./startup-status.cjs', async (importOriginal) => ({
  ...await importOriginal<typeof import('./startup-status.cjs')>(),
  showStartupNotice: startupNotice,
}));

vi.mock('electron', () => ({
  app: electron.app,
  dialog: electron.dialog,
  globalShortcut: electron.globalShortcut,
  ipcMain: electron.ipcMain,
  screen: electron.screen,
  Menu: { buildFromTemplate: (template: unknown) => template },
  Tray: class {
    constructor() {
      Object.assign(this, electron.tray);
    }
  },
  BrowserWindow: class {
    webContents = electron.webContents;
    loadFile = electron.loadFile;

    constructor(options: unknown) {
      electron.createWindow(options);
      Object.assign(this, electron.window);
    }
  },
}));

describe('Electron hotkey handling', () => {
  const gameWindow = { handle: 123, bounds: { x: -1920, y: 0, width: 1920, height: 1080 } };

  async function launch() {
    await import('./main.cts');
    await vi.waitFor(() => expect(startupNotice).toHaveBeenCalledOnce());
  }

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('CURIOUSDISPLAY_OVERLAY_SHORTCUT', undefined);
    electron.globalShortcut.register.mockReturnValue(true);
    electron.window.isFocused.mockReturnValue(true);
    game.getFocusedGameWindow.mockReturnValue(gameWindow);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('registers Ctrl+Alt+V and reports each activation through IPC', async () => {
    await launch();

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

    await launch();

    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toMatchObject({
      registered: false,
      count: 0,
      overlay: { registered: true },
    });
    expect(startupNotice).toHaveBeenCalledWith(expect.anything(), {
      title: 'Startup problems', warning: true, messages: ['Could not register the scan shortcut.'],
    }, expect.any(AbortSignal));
    expect(electron.tray.setContextMenu).toHaveBeenLastCalledWith(expect.arrayContaining([
      { label: 'Startup problems', enabled: false },
      { label: 'Could not register the scan shortcut.', enabled: false },
    ]));
  });

  it('starts in the tray with a hidden window and quits from the tray menu', async () => {
    await launch();

    expect(electron.createWindow).toHaveBeenCalledWith(expect.objectContaining({ show: false, skipTaskbar: true }));
    expect(electron.window.show).not.toHaveBeenCalled();
    expect(electron.tray.setToolTip).toHaveBeenCalledWith('CuriousDisplay');
    expect(startupNotice).toHaveBeenCalledWith(expect.anything(), {
      title: 'Ready', warning: false, messages: ['Press Ctrl+Alt+Space to open the overlay.'],
    }, expect.any(AbortSignal));
    const [menu] = electron.tray.setContextMenu.mock.calls[0];
    menu.find((item: { label?: string }) => item.label === 'Quit').click();
    expect(electron.app.quit).toHaveBeenCalledOnce();

    const [, beforeQuit] = electron.app.on.mock.calls.find(([channel]) => channel === 'before-quit')!;
    const [, handleClose] = electron.window.on.mock.calls.find(([channel]) => channel === 'close')!;
    const event = { preventDefault: vi.fn() };
    beforeQuit();
    handleClose(event);
    expect(event.preventDefault).not.toHaveBeenCalled();

    const [, willQuit] = electron.app.on.mock.calls.find(([channel]) => channel === 'will-quit')!;
    willQuit();
    expect(electron.tray.destroy).toHaveBeenCalledOnce();
    expect(electron.globalShortcut.unregisterAll).toHaveBeenCalledOnce();
  });

  it('keeps the overlay hidden when Path of Exile 1 is in the background', async () => {
    game.getFocusedGameWindow.mockReturnValue(null);
    await launch();
    const [, toggle] = electron.globalShortcut.register.mock.calls[1];
    toggle();

    expect(electron.window.show).not.toHaveBeenCalled();
    expect(game.focusGameWindow).not.toHaveBeenCalled();
  });

  it('toggles the overlay on the game display with Ctrl+Alt+Space and returns focus', async () => {
    await launch();

    const [accelerator, toggle] = electron.globalShortcut.register.mock.calls[1];
    expect(accelerator).toBe('Ctrl+Alt+Space');
    toggle();

    expect(electron.screen.screenToDipRect).toHaveBeenCalledWith(null, gameWindow.bounds);
    expect(electron.screen.getDisplayMatching).toHaveBeenCalledWith(gameWindow.bounds);
    expect(electron.window.setPosition).toHaveBeenCalledWith(-1220, 350);
    expect(game.setOverlayTopmost).toHaveBeenLastCalledWith(electron.window.getNativeWindowHandle.mock.results[0].value, true);
    expect(electron.window.show).toHaveBeenCalledOnce();
    expect(electron.window.hide).not.toHaveBeenCalled();

    toggle();

    expect(electron.window.hide).toHaveBeenCalledOnce();
    expect(game.setOverlayTopmost).toHaveBeenLastCalledWith(electron.window.getNativeWindowHandle.mock.results[0].value, false);
    expect(game.focusGameWindow).toHaveBeenCalledExactlyOnceWith(gameWindow.handle);
    expect(game.focusGameWindow).toHaveBeenCalledBefore(electron.window.hide);
    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toMatchObject({ count: 0 });
    expect(electron.webContents.send).not.toHaveBeenCalled();
  });

  it('hides the overlay when Escape is pressed', async () => {
    await launch();
    const [, toggle] = electron.globalShortcut.register.mock.calls[1];
    toggle();
    const [, handleInput] = electron.webContents.on.mock.calls.find(([channel]) => channel === 'before-input-event')!;
    const event = { preventDefault: vi.fn() };

    handleInput(event, { key: 'Escape', type: 'keyDown' });

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(electron.window.hide).toHaveBeenCalledOnce();
    expect(game.setOverlayTopmost).toHaveBeenLastCalledWith(electron.window.getNativeWindowHandle.mock.results[0].value, false);
    expect(game.focusGameWindow).toHaveBeenCalledWith(gameWindow.handle);
  });

  it('shows the overlay on the first press when Windows launches Electron hidden', async () => {
    electron.window.isVisible.mockReturnValueOnce(false);
    await launch();
    const [, toggle] = electron.globalShortcut.register.mock.calls[1];

    toggle();

    expect(electron.window.show).toHaveBeenCalledTimes(2);
  });

  it('hides on blur and leaves focus with the window the user switched to', async () => {
    await launch();
    const [, toggle] = electron.globalShortcut.register.mock.calls[1];
    const [, blur] = electron.window.on.mock.calls.find(([channel]) => channel === 'blur')!;

    toggle();
    blur();

    expect(electron.window.hide).toHaveBeenCalledOnce();
    expect(game.setOverlayTopmost).toHaveBeenLastCalledWith(electron.window.getNativeWindowHandle.mock.results[0].value, false);
    expect(game.focusGameWindow).not.toHaveBeenCalled();
  });

  it('keeps the tray running when the overlay close button is pressed', async () => {
    await launch();
    const [, toggle] = electron.globalShortcut.register.mock.calls[1];
    const [, handleClose] = electron.window.on.mock.calls.find(([channel]) => channel === 'close')!;
    const event = { preventDefault: vi.fn() };

    toggle();
    handleClose(event);

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(electron.window.hide).toHaveBeenCalledOnce();
    expect(game.focusGameWindow).toHaveBeenCalledWith(gameWindow.handle);
    expect(electron.app.quit).not.toHaveBeenCalled();
  });

  it.each([false, true])('reports a blocked or invalid overlay binding while preserving the scan (throws = %s)', async (throwsOnRegistration) => {
    vi.stubEnv('CURIOUSDISPLAY_OVERLAY_SHORTCUT', '  Ctrl+Alt+O  ');
    electron.globalShortcut.register.mockReturnValueOnce(true).mockImplementationOnce(() => {
      if (throwsOnRegistration) throw new Error('Invalid accelerator');
      return false;
    });

    await launch();

    expect(electron.globalShortcut.register).toHaveBeenLastCalledWith('Ctrl+Alt+O', expect.any(Function));
    expect(electron.tray.setContextMenu).toHaveBeenCalledWith(expect.arrayContaining([
      { label: 'Overlay shortcut unavailable (Ctrl+Alt+O)', enabled: false },
    ]));
    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(getState({ senderFrame: electron.webContents.mainFrame })).toEqual({
      registered: true,
      count: 0,
      overlay: { accelerator: 'Ctrl+Alt+O', registered: false },
    });
  });

  it('rejects state requests from outside the app window main frame', async () => {
    await launch();

    const [, getState] = electron.ipcMain.handle.mock.calls[0];
    expect(() => getState({ senderFrame: {} })).toThrow('Hotkey state is only available to the app window.');
  });

  it('displays a fatal startup error outside the game and releases the shortcuts', async () => {
    electron.loadFile.mockRejectedValueOnce(new Error('Missing overlay page'));
    startupNotice.mockResolvedValueOnce(false);
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await launch();
      await vi.waitFor(() => expect(electron.app.exit).toHaveBeenCalledWith(1));
      expect(startupNotice).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ title: 'Could not start' }), expect.any(AbortSignal), false);
      expect(electron.dialog.showErrorBox).toHaveBeenCalledWith(expect.stringContaining('Could not start'), expect.any(String));
      expect(electron.globalShortcut.unregisterAll).toHaveBeenCalledOnce();
    } finally {
      report.mockRestore();
    }
  });
});
