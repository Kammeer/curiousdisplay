export type RewardType = 'Currency' | 'Unique' | 'Trinket' | 'Experimentelle Basis' | 'Verzauberte Ausrüstung' | 'Ausrüstung' | 'Sonstige';

export interface ModReferenceMatch {
  status: 'matched' | 'out-of-range';
  itemId: string;
  modId: string;
  text: string;
  rolls: readonly number[];
  ranges: readonly (readonly [number, number])[];
  source: string;
  revision: string;
}

export interface ScannedReward {
  title: string;
  base: string;
  type: RewardType;
  mods?: readonly string[];
  modMatches?: readonly (ModReferenceMatch | null)[];
  modsReviewed?: boolean;
}

export interface WingProgress {
  id: string;
  target: number;
  rewards: readonly ScannedReward[];
  completed: boolean;
  completedAt?: string;
}

export interface SavedWing extends WingProgress {
  completed: true;
  completedAt: string;
}

export interface ModReview {
  wingId: string;
  index: number;
  reviewed: boolean;
  mods: readonly string[];
}

export interface HotkeyState {
  registered: boolean;
  count: number;
  scanAccelerator: string;
  overlay: { accelerator: string; registered: boolean };
  wing?: WingProgress;
  wingSaveError?: boolean;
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
  finishWing(): Promise<void>;
  startWing(): Promise<void>;
  getWingHistory(): Promise<SavedWing[]>;
  reviewMods(review: ModReview): Promise<void>;
  retryWingSave(): Promise<void>;
}
