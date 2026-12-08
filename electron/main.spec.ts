import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OcrLayout } from './curio-scan.cjs';

const electron = vi.hoisted(() => ({
  app: {
    requestSingleInstanceLock: vi.fn(() => true),
    whenReady: vi.fn(() => Promise.resolve()),
    getAppPath: vi.fn(() => 'app'),
    getPath: vi.fn<() => string>(),
    on: vi.fn(),
    quit: vi.fn(),
    exit: vi.fn(),
  },
  globalShortcut: {
    register: vi.fn<(accelerator: string, callback: () => void) => boolean>(),
    isRegistered: vi.fn<(accelerator: string) => boolean>(),
    unregister: vi.fn(),
    unregisterAll: vi.fn(),
  },
  dialog: { showErrorBox: vi.fn() },
  ipcMain: {
    handle: vi.fn<(channel: string, handler: (event: { senderFrame: object }, input?: unknown) => unknown) => void>(),
  },
  screen: {
    screenToDipRect: vi.fn((_window, rect) => rect),
  },
  createWindow: vi.fn(),
  settingsFrame: {},
  loadFile: vi.fn(() => Promise.resolve()),
  window: {
    getNativeWindowHandle: vi.fn(() => Buffer.alloc(8)),
    hide: vi.fn(),
    isFocused: vi.fn(() => true),
    isVisible: vi.fn(() => true),
    isDestroyed: vi.fn(() => false),
    on: vi.fn(),
    setBounds: vi.fn(),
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
  disableOverlayTransitions: vi.fn(),
  setOverlayTopmost: vi.fn(),
}));

vi.mock('./windows-game.cjs', () => game);

vi.mock('./scan-shortcut.cjs', () => ({
  createScanShortcut: (_window: unknown, activate: () => void) => {
    let active = '';
    return {
      register: (accelerator: string) => {
        if (electron.globalShortcut.isRegistered(accelerator) || !electron.globalShortcut.register(accelerator, activate)) return false;
        active = accelerator;
        return true;
      },
      unregister: () => {
        if (active) electron.globalShortcut.unregister(active);
        active = '';
      },
    };
  },
}));
const capture = vi.hoisted(() => vi.fn(() => Buffer.from('one frame')));
vi.mock('./screen-capture.cjs', () => ({ captureScreenRegion: capture }));
const recognize = vi.hoisted(() => vi.fn(async (): Promise<OcrLayout> => ({ width: 1920, height: 1080, words: [] })));
vi.mock('./curio-scan.cjs', async (importOriginal) => ({
  ...await importOriginal<typeof import('./curio-scan.cjs')>(),
  recognizeFrame: recognize,
}));
const startupNotice = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));
const scanNotice = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));

vi.mock('./startup-status.cjs', async (importOriginal) => ({
  ...await importOriginal<typeof import('./startup-status.cjs')>(),
  showStartupNotice: startupNotice,
  showGameNotice: scanNotice,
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
    webContents: typeof electron.webContents;
    loadFile = electron.loadFile;

    constructor(options: { title?: string }) {
      this.webContents = options.title
        ? { ...electron.webContents, mainFrame: electron.settingsFrame }
        : electron.webContents;
      electron.createWindow(options);
      Object.assign(this, electron.window);
    }
  },
}));

describe('Electron hotkey handling', () => {
  const gameWindow = { handle: 123, bounds: { x: -1920, y: 0, width: 1920, height: 1080 } };
  let userData: string;

  async function launch() {
    await import('./main.cts');
    await vi.waitFor(() => expect(startupNotice).toHaveBeenCalledOnce());
  }

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv('CURIOUSDISPLAY_OVERLAY_SHORTCUT', undefined);
    userData = mkdtempSync(join(tmpdir(), 'curiousdisplay-spec-'));
    electron.app.getPath.mockReturnValue(userData);
    electron.globalShortcut.register.mockReturnValue(true);
    electron.globalShortcut.isRegistered.mockReturnValue(false);
    electron.window.isFocused.mockReturnValue(true);
    game.getFocusedGameWindow.mockReturnValue(gameWindow);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(userData, { recursive: true, force: true });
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

  it('captures only with game focus and reads one frame through the scan shortcut', async () => {
    await launch();
    const [, activate] = electron.globalShortcut.register.mock.calls[0];
    game.getFocusedGameWindow.mockReturnValue(null);
    activate();
    expect(capture).not.toHaveBeenCalled();

    game.getFocusedGameWindow.mockReturnValue(gameWindow);
    activate();
    await vi.waitFor(() => expect(scanNotice).toHaveBeenCalledOnce());
    expect(capture).toHaveBeenCalledExactlyOnceWith(gameWindow.bounds);
    expect(recognize).toHaveBeenCalledExactlyOnceWith(Buffer.from('one frame'), expect.stringContaining('test-tooltip-ocr.ps1'), expect.any(AbortSignal));
    expect(scanNotice).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'Kein Item erfasst' }),
      expect.any(AbortSignal),
      expect.any(Function),
      true,
    );
  });

  it('sends an accepted reward to the live wing list and shows the registered overlay shortcut', async () => {
    recognize.mockResolvedValueOnce({
      width: 1920,
      height: 1080,
      words: [
        { text: 'CURIO', x: 100, y: 80, width: 50, height: 16 },
        { text: 'DISPLAY', x: 156, y: 80, width: 62, height: 16 },
        { text: 'TEMPERING', x: 91, y: 122, width: 105, height: 17 },
        { text: 'ORB', x: 203, y: 122, width: 30, height: 17 },
      ],
    });
    await launch();
    const [, activate] = electron.globalShortcut.register.mock.calls[0];
    activate();
    await vi.waitFor(() => expect(scanNotice).toHaveBeenCalledOnce());
    expect(electron.webContents.send).toHaveBeenLastCalledWith('hotkey:state-changed', expect.objectContaining({
      wing: expect.objectContaining({ rewards: [{ title: 'TEMPERING ORB', base: '', type: 'Currency' }], target: 5, completed: false }),
    }));
    expect(scanNotice).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'Ein neues Item erfasst', resultsShortcut: 'Ctrl+Space' }),
      expect.any(AbortSignal),
      expect.any(Function),
      true,
    );
    const finish = electron.ipcMain.handle.mock.calls.find(([channel]) => channel === 'wing:finish')![1];
    finish({ senderFrame: electron.webContents.mainFrame });
    const historyPath = join(userData, 'wing-history.json');
    const history = JSON.parse(readFileSync(historyPath, 'utf8'));
    expect(history.wings).toEqual([expect.objectContaining({ completed: true, rewards: [
      { title: 'TEMPERING ORB', base: '', type: 'Currency' },
    ] })]);
    finish({ senderFrame: electron.webContents.mainFrame });
    expect(JSON.parse(readFileSync(historyPath, 'utf8'))).toEqual(history);
  });

  it('saves an automatically completed wing exactly once and serves it in history', async () => {
    const words = [[100, 80], [500, 80], [900, 80], [100, 460], [500, 460]].flatMap(([x, y]) => [
      { text: 'CURIO', x, y, width: 50, height: 16 },
      { text: 'DISPLAY', x: x + 56, y, width: 62, height: 16 },
      { text: 'TEMPERING', x: x - 9, y: y + 42, width: 105, height: 17 },
      { text: 'ORB', x: x + 103, y: y + 42, width: 30, height: 17 },
    ]);
    recognize.mockResolvedValueOnce({ width: 1920, height: 1080, words });
    await launch();
    const [, activate] = electron.globalShortcut.register.mock.calls[0];
    activate();
    await vi.waitFor(() => expect(scanNotice).toHaveBeenCalledOnce());
    const history = electron.ipcMain.handle.mock.calls.find(([channel]) => channel === 'wing:history')![1];
    const event = { senderFrame: electron.webContents.mainFrame };
    const saved = history(event);
    expect(saved).toEqual([expect.objectContaining({ completed: true, rewards: Array.from({ length: 5 }, () =>
      ({ title: 'TEMPERING ORB', base: '', type: 'Currency' })) })]);
    activate();
    expect(history(event)).toEqual(saved);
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

    expect(electron.createWindow).toHaveBeenCalledWith(expect.objectContaining({
      show: false, skipTaskbar: true, frame: false, transparent: true, resizable: false,
    }));
    expect(electron.window.show).not.toHaveBeenCalled();
    expect(electron.tray.setToolTip).toHaveBeenCalledWith('CuriousDisplay');
    expect(startupNotice).toHaveBeenCalledWith(expect.anything(), {
      title: 'Ready', warning: false, messages: ['Press Ctrl+Space to open the overlay.'],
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

  it('toggles the overlay over the game client area with Ctrl+Space and returns focus', async () => {
    await launch();

    const dipBounds = { x: -1536, y: 40, width: 960, height: 640 };
    electron.screen.screenToDipRect.mockReturnValueOnce(dipBounds);
    const [accelerator, toggle] = electron.globalShortcut.register.mock.calls[1];
    expect(accelerator).toBe('Ctrl+Space');
    toggle();

    expect(electron.screen.screenToDipRect).toHaveBeenCalledWith(null, gameWindow.bounds);
    expect(electron.window.setBounds).toHaveBeenCalledExactlyOnceWith(dipBounds);
    expect(game.disableOverlayTransitions).toHaveBeenCalledExactlyOnceWith(electron.window.getNativeWindowHandle.mock.results[0].value);
    expect(game.disableOverlayTransitions).toHaveBeenCalledBefore(electron.window.show);
    expect(electron.window.setBounds).toHaveBeenCalledBefore(electron.window.show);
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

  it('keeps the tray running when Windows requests that the overlay close', async () => {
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
      scanAccelerator: 'Ctrl+Alt+V',
      overlay: { accelerator: 'Ctrl+Alt+O', registered: false },
    });
  });

  function openSettings() {
    const [menu] = electron.tray.setContextMenu.mock.lastCall!;
    menu.find((item: { label?: string }) => item.label === 'Settings…').click();
    return {
      sender: { senderFrame: electron.settingsFrame },
      get: electron.ipcMain.handle.mock.calls.find(([channel]) => channel === 'hotkey:get-settings')![1],
      save: electron.ipcMain.handle.mock.calls.find(([channel]) => channel === 'hotkey:save-settings')![1],
    };
  }

  it('opens Settings from the tray, applies saved shortcuts immediately and loads them after restart', async () => {
    await launch();
    const { sender, get, save } = openSettings();
    expect(electron.loadFile).toHaveBeenLastCalledWith(expect.any(String), { query: { view: 'settings' } });
    expect(() => save({ senderFrame: electron.webContents.mainFrame }, {})).toThrow('settings window');
    expect(get(sender)).toMatchObject({ saved: { overlay: 'Ctrl+Space', scan: 'Ctrl+Alt+V' } });

    const hotkeys = { overlay: 'Ctrl+Alt+O', scan: 'F8' };
    expect(save(sender, hotkeys)).toMatchObject({ settings: { saved: hotkeys } });
    expect(electron.globalShortcut.unregister.mock.calls).toEqual([['Ctrl+Alt+V'], ['Ctrl+Space']]);
    expect(electron.webContents.send).toHaveBeenLastCalledWith('hotkey:state-changed', expect.objectContaining({
      scanAccelerator: 'F8', overlay: { accelerator: 'Ctrl+Alt+O', registered: true },
    }));
    expect(JSON.parse(readFileSync(join(userData, 'settings.json'), 'utf8'))).toEqual({ hotkeys });

    vi.resetModules();
    vi.clearAllMocks();
    await launch();
    expect(electron.globalShortcut.register.mock.calls.map(([accelerator]) => accelerator)).toEqual(['F8', 'Ctrl+Alt+O']);
  });

  it('restores both previous registrations when the second shortcut conflicts', async () => {
    await launch();
    const { sender, get, save } = openSettings();
    electron.globalShortcut.isRegistered.mockImplementation((accelerator) => accelerator === 'Control+F8');
    expect(save(sender, { overlay: 'Control+F8', scan: 'Ctrl+F8' })).toMatchObject({ error: expect.stringContaining('Overlay shortcut') });
    expect(electron.globalShortcut.unregister.mock.calls).toEqual([['Ctrl+Alt+V'], ['Ctrl+Space'], ['Ctrl+F8']]);
    expect(electron.globalShortcut.register.mock.calls.slice(-2).map(([accelerator]) => accelerator)).toEqual(['Ctrl+Alt+V', 'Ctrl+Space']);
    expect(get(sender)).toMatchObject({ saved: { overlay: 'Ctrl+Space', scan: 'Ctrl+Alt+V' } });
  });

  it('keeps the launch override active while allowing the scan setting to change', async () => {
    vi.stubEnv('CURIOUSDISPLAY_OVERLAY_SHORTCUT', 'Ctrl+Alt+O');
    writeFileSync(join(userData, 'settings.json'), JSON.stringify({ hotkeys: { overlay: 'F9', scan: 'F10' } }));
    await launch();
    const { sender, get, save } = openSettings();
    expect(get(sender)).toMatchObject({ overlayOverride: 'Ctrl+Alt+O', saved: { overlay: 'F9', scan: 'F10' } });
    expect(save(sender, { overlay: 'F12', scan: 'F8' })).toMatchObject({ settings: { saved: { overlay: 'F9', scan: 'F8' } } });
    expect(electron.globalShortcut.unregister.mock.calls).toEqual([['F10']]);
  });

  it('restores active shortcuts if the settings file cannot be replaced', async () => {
    await launch();
    const { sender, get, save } = openSettings();
    mkdirSync(join(userData, 'settings.json'));
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(save(sender, { overlay: 'F9', scan: 'F8' })).toMatchObject({ error: expect.stringContaining('Could not save settings') });
      expect(electron.globalShortcut.unregister.mock.calls.slice(-2)).toEqual([['F8'], ['F9']]);
      expect(electron.globalShortcut.register.mock.calls.slice(-2).map(([accelerator]) => accelerator)).toEqual(['Ctrl+Alt+V', 'Ctrl+Space']);
      expect(get(sender)).toMatchObject({ saved: { overlay: 'Ctrl+Space', scan: 'Ctrl+Alt+V' } });
    } finally {
      report.mockRestore();
    }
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
