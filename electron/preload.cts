import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { HotkeyBridge, HotkeyState } from './hotkey.cjs';

const hotkey: HotkeyBridge = {
  getState: () => ipcRenderer.invoke('hotkey:get-state'),
  getSettings: () => ipcRenderer.invoke('hotkey:get-settings'),
  saveSettings: (hotkeys) => ipcRenderer.invoke('hotkey:save-settings', hotkeys),
  finishWing: () => ipcRenderer.invoke('wing:finish'),
  startWing: () => ipcRenderer.invoke('wing:start'),
  getWingHistory: () => ipcRenderer.invoke('wing:history'),
  retryWingSave: () => ipcRenderer.invoke('wing:retry-save'),
  reviewMods: (review) => ipcRenderer.invoke('wing:review-mods', review),
  onStateChange(listener) {
    const handler = (_event: IpcRendererEvent, state: HotkeyState) => listener(state);
    ipcRenderer.on('hotkey:state-changed', handler);
    return () => ipcRenderer.removeListener('hotkey:state-changed', handler);
  },
};

contextBridge.exposeInMainWorld('hotkey', hotkey);
