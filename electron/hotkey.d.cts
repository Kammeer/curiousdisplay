export interface HotkeyState {
  registered: boolean;
  count: number;
  overlay: { accelerator: string; registered: boolean };
}

export interface HotkeyBridge {
  getState(): Promise<HotkeyState>;
  onStateChange(listener: (state: HotkeyState) => void): () => void;
}
