import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotkeyBridge, HotkeyState } from '../electron/hotkey.cjs';
import { AppComponent } from './app.component';

describe('Hotkey status component', () => {
  const overlay = { accelerator: 'Ctrl+Space', registered: true };
  const scanAccelerator = 'Ctrl+Alt+V';
  const getState = vi.fn<HotkeyBridge['getState']>();
  const unsubscribe = vi.fn();
  const onStateChange = vi.fn<HotkeyBridge['onStateChange']>(() => unsubscribe);

  function navigate(fixture: ComponentFixture<AppComponent>, page: string): void {
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = Array.from(element.querySelectorAll('nav button')).find((item) => item.textContent?.trim() === page);
    if (!(button instanceof HTMLButtonElement)) throw new Error(`Missing navigation button for ${page}`);
    button.click();
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('hotkey', { getState, onStateChange } satisfies Pick<HotkeyBridge, 'getState' | 'onStateChange'>);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('starts on Last wing and navigates to the history and information pages', async () => {
    getState.mockResolvedValue({ registered: true, count: 0, overlay, scanAccelerator });
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toBe('Last wing');
    expect(element.textContent).toContain('No rewards recorded');
    navigate(fixture, 'Wing history');
    expect(element.querySelector('nav [aria-current="page"]')?.textContent).toBe('Wing history');
    expect(element.textContent).toContain('Total currency');
    expect(element.textContent).toContain('No wings recorded yet.');
    navigate(fixture, 'About');
    expect(element.querySelector('h1')?.textContent).toBe('About');
    navigate(fixture, 'Legal notice');
    expect(element.textContent).toContain('MIT License');
  });

  it('shows the pending state and then renders the registered shortcut and count', async () => {
    const initialState = Promise.withResolvers<HotkeyState>();
    getState.mockReturnValue(initialState.promise);
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;

    navigate(fixture, 'Shortcuts');
    expect(element.textContent).toContain('Checking hotkey registration');

    initialState.resolve({ registered: true, count: 2, overlay, scanAccelerator: 'F8' });
    await initialState.promise;
    await fixture.whenStable();

    expect(element.textContent).toContain('Ctrl+Space');
    expect(element.textContent).toContain('F8');
    expect(element.textContent).toContain('Press the overlay shortcut again or press Esc');
    expect(element.querySelector('.count')?.textContent).toContain('Activations 2');
  });

  it('shows that the shortcut is unavailable when registration fails', async () => {
    getState.mockResolvedValue({ registered: false, count: 0, overlay, scanAccelerator });
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;

    await fixture.whenStable();
    navigate(fixture, 'Shortcuts');

    expect(element.textContent).toContain('Could not register the scan shortcut');
    expect(element.querySelector('.count')).toBeNull();
  });

  it('shows an unavailable overlay shortcut separately from the active scan', async () => {
    getState.mockResolvedValue({ registered: true, count: 1, overlay: { accelerator: 'Ctrl+Alt+O', registered: false }, scanAccelerator });
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;

    await fixture.whenStable();
    navigate(fixture, 'Shortcuts');

    expect(element.textContent).toContain('Ctrl+Alt+O');
    expect(element.textContent).toContain('Could not register the overlay shortcut');
    expect(element.querySelector('.count')?.textContent).toContain('Activations 1');
  });

  it('shows an error when the initial status cannot be read', async () => {
    getState.mockRejectedValue(new Error('IPC request failed'));
    const fixture = TestBed.createComponent(AppComponent);

    await fixture.whenStable();
    navigate(fixture, 'Shortcuts');

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Could not read the hotkey status');
  });

  it('keeps the latest activation count when the initial response arrives late', async () => {
    const initialState = Promise.withResolvers<HotkeyState>();
    getState.mockReturnValue(initialState.promise);
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;
    const [notify] = onStateChange.mock.calls[0];

    navigate(fixture, 'Wing history');
    notify({ registered: true, count: 3, overlay, scanAccelerator });
    navigate(fixture, 'Shortcuts');
    await fixture.whenStable();
    expect(element.querySelector('.count')?.textContent).toContain('Activations 3');

    initialState.resolve({ registered: true, count: 0, overlay, scanAccelerator });
    await initialState.promise;
    await fixture.whenStable();
    expect(element.querySelector('.count')?.textContent).toContain('Activations 3');
  });

  it('unsubscribes from hotkey updates when the component is destroyed', async () => {
    getState.mockResolvedValue({ registered: true, count: 0, overlay, scanAccelerator });
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    fixture.destroy();

    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
