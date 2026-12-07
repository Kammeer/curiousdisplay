export interface HotkeyState {
  registered: boolean;
  count: number;
  scanAccelerator: string;
  overlay: { accelerator: string; registered: boolean };
}

export interface HotkeyPreferences {
  overlay: string;
  scan: string;
}

export interface HotkeySettings {
  saved: HotkeyPreferences;
  defaults: HotkeyPreferences;
  overlayOverride?: string;
}

export type SaveHotkeysResult =
  | { settings: HotkeySettings }
  | { error: string };

export interface HotkeyBridge {
  getState(): Promise<HotkeyState>;
  onStateChange(listener: (state: HotkeyState) => void): () => void;
  getSettings(): Promise<HotkeySettings>;
  saveSettings(hotkeys: HotkeyPreferences): Promise<SaveHotkeysResult>;
}
