import koffi from 'koffi';
import type { Rectangle } from 'electron';

const user32 = process.platform === 'win32' ? koffi.load('user32.dll') : null;
const gdi32 = process.platform === 'win32' ? koffi.load('gdi32.dll') : null;
const getDC = user32?.func('uintptr_t __stdcall GetDC(uintptr_t hwnd)');
const releaseDC = user32?.func('int __stdcall ReleaseDC(uintptr_t hwnd, uintptr_t dc)');
const createDC = gdi32?.func('uintptr_t __stdcall CreateCompatibleDC(uintptr_t dc)');
const deleteDC = gdi32?.func('int __stdcall DeleteDC(uintptr_t dc)');
const createBitmap = gdi32?.func('uintptr_t __stdcall CreateCompatibleBitmap(uintptr_t dc, int width, int height)');
const deleteObject = gdi32?.func('int __stdcall DeleteObject(uintptr_t object)');
const selectObject = gdi32?.func('uintptr_t __stdcall SelectObject(uintptr_t dc, uintptr_t object)');
const bitBlt = gdi32?.func('int __stdcall BitBlt(uintptr_t to, int x, int y, int width, int height, uintptr_t from, int sx, int sy, uint32_t operation)');
const getDIBits = gdi32?.func('int __stdcall GetDIBits(uintptr_t dc, uintptr_t bitmap, uint32_t start, uint32_t lines, _Out_ uint8_t* pixels, _Inout_ uint8_t* info, uint32_t usage)');

export function captureScreenRegion({ x, y, width, height }: Rectangle): Buffer {
  const pixelBytes = width * height * 4;
  if (width <= 0 || height <= 0 || pixelBytes > 160 * 1024 * 1024) throw new Error('Unsupported scan size');

  const screen = getDC?.(0);
  if (!screen) throw new Error('Could not access the Windows display');
  const target = createDC!(screen);
  const bitmap = target && createBitmap!(screen, width, height);
  try {
    if (!target || !bitmap) throw new Error('Could not allocate the scan bitmap');
    const previous = selectObject!(target, bitmap);
    if (!previous) throw new Error('Could not select the scan bitmap');
    try {
      // SRCCOPY | CAPTUREBLT copies this visible region once, including layered windows.
      if (!bitBlt!(target, 0, 0, width, height, screen, x, y, 0x40cc0020)) {
        throw new Error('Could not capture the game area');
      }
    } finally {
      selectObject!(target, previous);
    }

    const fileHeaderSize = 14;
    const infoSize = 40;
    const offset = fileHeaderSize + infoSize;
    const image = Buffer.alloc(offset + pixelBytes);
    image.write('BM');
    image.writeUInt32LE(image.length, 2);
    image.writeUInt32LE(offset, 10);
    const info = image.subarray(fileHeaderSize, offset);
    info.writeUInt32LE(infoSize, 0);
    info.writeInt32LE(width, 4);
    info.writeInt32LE(-height, 8);
    info.writeUInt16LE(1, 12);
    info.writeUInt16LE(32, 14);
    if (getDIBits!(screen, bitmap, 0, height, image.subarray(offset), info, 0) !== height) {
      throw new Error('Could not read the scan bitmap');
    }
    return image;
  } finally {
    if (bitmap) deleteObject!(bitmap);
    if (target) deleteDC!(target);
    releaseDC!(0, screen);
  }
}
