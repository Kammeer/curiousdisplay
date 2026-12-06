export interface HotkeyState {
  registered: boolean;
  count: number;
}

export interface HotkeyBridge {
  getState(): Promise<HotkeyState>;
  onStateChange(listener: (state: HotkeyState) => void): () => void;
}
