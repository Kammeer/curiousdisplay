import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { HotkeyPreferences } from './hotkey.cjs';

export const defaultHotkeys: HotkeyPreferences = {
  overlay: 'Ctrl+Space',
  scan: 'Ctrl+Alt+V',
};

function readAccelerator(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 80) return;
  const keys = value.split('+').map((key) => key.trim());
  const key = keys.pop();
  if (!key || keys.some((modifier) => !/^(ctrl|control|alt|shift|super|meta|cmdorctrl|commandorcontrol)$/i.test(modifier))) return;
  if (keys.length === 0 && !/^F([1-9]|1\d|2[0-4])$/i.test(key)) return;
  if (/^(ctrl|control|alt|shift|super|meta|cmdorctrl|commandorcontrol)$/i.test(key)) return;
  return [...keys, key].join('+');
}

export function parseHotkeys(value: unknown): HotkeyPreferences | undefined {
  if (!value || typeof value !== 'object' || !('overlay' in value) || !('scan' in value)) return;
  const overlay = readAccelerator(value.overlay);
  const scan = readAccelerator(value.scan);
  if (overlay && scan) return { overlay, scan };
}

export function loadHotkeys(path: string): HotkeyPreferences {
  try {
    const saved: { hotkeys?: unknown } | null = JSON.parse(readFileSync(path, 'utf8'));
    return parseHotkeys(saved?.hotkeys) ?? defaultHotkeys;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.error('Could not read settings:', error);
    return defaultHotkeys;
  }
}

export function saveHotkeys(path: string, hotkeys: HotkeyPreferences): void {
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, JSON.stringify({ hotkeys }, null, 2) + '\n', 'utf8');
  renameSync(temporary, path);
}
