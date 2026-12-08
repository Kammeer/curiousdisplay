import koffi from 'koffi';
import type { BrowserWindow } from 'electron';

const user32 = process.platform === 'win32' ? koffi.load('user32.dll') : null;
const registerHotKey = user32?.func('int __stdcall RegisterHotKey(uintptr_t hwnd, int id, uint32_t modifiers, uint32_t key)');
const unregisterHotKey = user32?.func('int __stdcall UnregisterHotKey(uintptr_t hwnd, int id)');
const wmHotkey = 0x0312;
const hotkeyId = 1;
const modNoRepeat = 0x4000;
const modifierCodes: Record<string, number> = {
  alt: 1, ctrl: 2, control: 2, cmdorctrl: 2, commandorcontrol: 2, shift: 4, super: 8, meta: 8,
};
const keyCodes: Record<string, number> = {
  backspace: 0x08, tab: 0x09, return: 0x0d, enter: 0x0d, pause: 0x13, capslock: 0x14,
  escape: 0x1b, esc: 0x1b, space: 0x20, pageup: 0x21, pagedown: 0x22, end: 0x23,
  home: 0x24, left: 0x25, up: 0x26, right: 0x27, down: 0x28, printscreen: 0x2c,
  insert: 0x2d, delete: 0x2e, numlock: 0x90, scrolllock: 0x91,
  volumeup: 0xaf, volumedown: 0xae, volumemute: 0xad, medianexttrack: 0xb0,
  mediaprevioustrack: 0xb1, mediastop: 0xb2, mediaplaypause: 0xb3,
  nummult: 0x6a, numadd: 0x6b, numsub: 0x6d, numdec: 0x6e, numdiv: 0x6f,
  ';': 0xba, ':': 0xba, '=': 0xbb, plus: 0xbb, ',': 0xbc, '<': 0xbc,
  '-': 0xbd, '_': 0xbd, '.': 0xbe, '>': 0xbe, '/': 0xbf, '?': 0xbf,
  '`': 0xc0, '~': 0xc0, '[': 0xdb, '{': 0xdb, '\\': 0xdc, '|': 0xdc,
  ']': 0xdd, '}': 0xdd, "'": 0xde, '"': 0xde,
};

function virtualKey(key: string): number | undefined {
  if (/^[a-z0-9]$/.test(key)) return key.toUpperCase().charCodeAt(0);
  if (/^f(?:[1-9]|1\d|2[0-4])$/.test(key)) return 0x6f + Number(key.slice(1));
  if (/^num\d$/.test(key)) return 0x60 + Number(key.slice(3));
  return Object.hasOwn(keyCodes, key) ? keyCodes[key] : undefined;
}

export function createScanShortcut(window: BrowserWindow, activate: () => void) {
  const hwnd = koffi.decode(window.getNativeWindowHandle(), 'uintptr_t');
  let registered = false;
  window.hookWindowMessage(wmHotkey, (wParam) => {
    if (registered && wParam.readUInt32LE(0) === hotkeyId) activate();
  });
  return {
    register(accelerator: string): boolean {
      const keys = accelerator.toLowerCase().split('+');
      const key = virtualKey(keys.pop() ?? '');
      if (registered || key === undefined || keys.some((modifier) => !Object.hasOwn(modifierCodes, modifier))) return false;
      const modifiers = keys.reduce((flags, modifier) => flags | modifierCodes[modifier], modNoRepeat);
      registered = Boolean(registerHotKey?.(hwnd, hotkeyId, modifiers, key));
      return registered;
    },
    unregister(): void {
      if (registered) unregisterHotKey?.(hwnd, hotkeyId);
      registered = false;
    },
  };
}
