import koffi from 'koffi';

export type WindowHandle = number | bigint;

const user32 = process.platform === 'win32' ? koffi.load('user32.dll') : null;
const dwmapi = process.platform === 'win32' ? koffi.load('dwmapi.dll') : null;
const getForegroundWindow = user32?.func('uintptr_t __stdcall GetForegroundWindow()');
const getClassName = user32?.func('int __stdcall GetClassNameW(uintptr_t hwnd, _Out_ uint16_t *name, int capacity)');
const getWindowText = user32?.func('int __stdcall GetWindowTextW(uintptr_t hwnd, _Out_ uint16_t *text, int capacity)');
const windowRect = koffi.struct({ left: 'int32_t', top: 'int32_t', right: 'int32_t', bottom: 'int32_t' });
const getClientRect = user32?.func('__stdcall', 'GetClientRect', 'int', ['uintptr_t', koffi.out(koffi.pointer(windowRect))]);
const windowPoint = koffi.struct({ x: 'int32_t', y: 'int32_t' });
const clientToScreen = user32?.func('__stdcall', 'ClientToScreen', 'int', ['uintptr_t', koffi.inout(koffi.pointer(windowPoint))]);
const setForegroundWindow = user32?.func('int __stdcall SetForegroundWindow(uintptr_t hwnd)');
const setWindowPos = user32?.func('int __stdcall SetWindowPos(uintptr_t hwnd, intptr_t insertAfter, int x, int y, int width, int height, uint32_t flags)');
const setWindowAttribute = dwmapi?.func('int32_t __stdcall DwmSetWindowAttribute(uintptr_t hwnd, uint32_t attribute, const int32_t* value, uint32_t size)');

const dwmwaTransitionsForceDisabled = 3;
const hwndTopmost = -1;
const hwndNotTopmost = -2;
const swpNoSize = 0x0001;
const swpNoMove = 0x0002;
const swpNoActivate = 0x0010;

function isGameWindow(handle: WindowHandle): boolean {
  const capacity = 64;
  const text = Buffer.alloc(capacity * 2);
  const classLength = getClassName?.(handle, text, capacity) ?? 0;
  if (text.toString('utf16le', 0, classLength * 2) !== 'POEWindowClass') return false;

  const titleLength = getWindowText?.(handle, text, capacity) ?? 0;
  return text.toString('utf16le', 0, titleLength * 2) === 'Path of Exile';
}

export function getFocusedGameWindow() {
  const handle: WindowHandle | undefined = getForegroundWindow?.();
  if (!handle || !isGameWindow(handle)) return null;

  const rect = { left: 0, top: 0, right: 0, bottom: 0 };
  if (!getClientRect?.(handle, rect)) return null;

  const topLeft = { x: rect.left, y: rect.top };
  const bottomRight = { x: rect.right, y: rect.bottom };
  if (!clientToScreen?.(handle, topLeft) || !clientToScreen(handle, bottomRight)
      || getForegroundWindow?.() !== handle) return null;

  const width = bottomRight.x - topLeft.x;
  const height = bottomRight.y - topLeft.y;
  if (width <= 0 || height <= 0) return null;

  return {
    handle,
    bounds: { ...topLeft, width, height },
  };
}

export function focusGameWindow(handle: WindowHandle): void {
  if (isGameWindow(handle)) setForegroundWindow?.(handle);
}

export function disableOverlayTransitions(nativeHandle: Buffer): void {
  const handle = koffi.decode(nativeHandle, 'uintptr_t');
  const disabled = new Int32Array([1]);
  setWindowAttribute?.(handle, dwmwaTransitionsForceDisabled, disabled, disabled.byteLength);
}

export function setOverlayTopmost(nativeHandle: Buffer, topmost: boolean): void {
  const handle = koffi.decode(nativeHandle, 'uintptr_t');
  setWindowPos?.(handle, topmost ? hwndTopmost : hwndNotTopmost, 0, 0, 0, 0, swpNoSize | swpNoMove | swpNoActivate);
}
