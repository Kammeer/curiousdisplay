import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { HotkeyBridge, HotkeyState } from './hotkey.cjs';

const hotkey: HotkeyBridge = {
  getState: () => ipcRenderer.invoke('hotkey:get-state'),
  onStateChange(listener) {
    const handler = (_event: IpcRendererEvent, state: HotkeyState) => listener(state);
    ipcRenderer.on('hotkey:state-changed', handler);
    return () => ipcRenderer.removeListener('hotkey:state-changed', handler);
  },
};

contextBridge.exposeInMainWorld('hotkey', hotkey);
