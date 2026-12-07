import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotkeyBridge, HotkeyState } from './hotkey.cjs';

const { contextBridge, ipcRenderer } = vi.hoisted(() => ({
  contextBridge: {
    exposeInMainWorld: vi.fn<(name: string, bridge: HotkeyBridge) => void>(),
  },
  ipcRenderer: {
    invoke: vi.fn<(channel: string) => Promise<HotkeyState>>(),
    on: vi.fn<(channel: string, handler: (event: object, state: HotkeyState) => void) => void>(),
    removeListener: vi.fn(),
  },
}));

vi.mock('electron', () => ({ contextBridge, ipcRenderer }));

describe('Electron hotkey bridge', () => {
  const overlay = { accelerator: 'Ctrl+Alt+Space', registered: true };
  let hotkey: HotkeyBridge;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    await import('./preload.cts');
    const [name, bridge] = contextBridge.exposeInMainWorld.mock.calls[0];
    expect(name).toBe('hotkey');
    hotkey = bridge;
  });

  it('returns the status from the main process', async () => {
    const state = { registered: true, count: 1, overlay, scanAccelerator: 'Ctrl+Alt+V' };
    ipcRenderer.invoke.mockResolvedValue(state);

    await expect(hotkey.getState()).resolves.toEqual(state);
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('hotkey:get-state');
  });

  it('forwards the state to the renderer and removes the matching IPC listener', () => {
    const listener = vi.fn();
    const unsubscribe = hotkey.onStateChange(listener);
    const [channel, handler] = ipcRenderer.on.mock.calls[0];
    const state = { registered: true, count: 2, overlay, scanAccelerator: 'Ctrl+Alt+V' };

    expect(channel).toBe('hotkey:state-changed');
    handler({}, state);
    expect(listener).toHaveBeenCalledExactlyOnceWith(state);

    unsubscribe();
    expect(ipcRenderer.removeListener).toHaveBeenCalledWith(channel, handler);
  });
});
