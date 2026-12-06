import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotkeyBridge, HotkeyState } from '../electron/hotkey.cjs';
import { AppComponent } from './app.component';

describe('Hotkey status component', () => {
  const overlay = { accelerator: 'Ctrl+Alt+Space', registered: true };
  const getState = vi.fn<HotkeyBridge['getState']>();
  const unsubscribe = vi.fn();
  const onStateChange = vi.fn<HotkeyBridge['onStateChange']>(() => unsubscribe);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('hotkey', { getState, onStateChange } satisfies HotkeyBridge);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('shows the pending state and then renders the registered shortcut and count', async () => {
    const initialState = Promise.withResolvers<HotkeyState>();
    getState.mockReturnValue(initialState.promise);
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;

    fixture.detectChanges();
    expect(element.textContent).toContain('Checking hotkey registration');

    initialState.resolve({ registered: true, count: 2, overlay });
    await initialState.promise;
    await fixture.whenStable();

    expect(element.textContent).toContain('Ctrl+Alt+Space');
    expect(element.textContent).toContain('Use the shortcut in Path of Exile');
    expect(element.querySelector('.count')?.textContent).toContain('Activations 2');
  });

  it('shows that the shortcut is unavailable when registration fails', async () => {
    getState.mockResolvedValue({ registered: false, count: 0, overlay });
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;

    await fixture.whenStable();

    expect(element.textContent).toContain('Could not register the scan shortcut');
    expect(element.querySelector('.count')).toBeNull();
  });

  it('shows an unavailable overlay shortcut separately from the active scan', async () => {
    getState.mockResolvedValue({ registered: true, count: 1, overlay: { accelerator: 'Ctrl+Alt+O', registered: false } });
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;

    await fixture.whenStable();

    expect(element.textContent).toContain('Ctrl+Alt+O');
    expect(element.textContent).toContain('Could not register the overlay shortcut');
    expect(element.querySelector('.count')?.textContent).toContain('Activations 1');
  });

  it('shows an error when the initial status cannot be read', async () => {
    getState.mockRejectedValue(new Error('IPC request failed'));
    const fixture = TestBed.createComponent(AppComponent);

    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Could not read the hotkey status');
  });

  it('keeps the latest activation count when the initial response arrives late', async () => {
    const initialState = Promise.withResolvers<HotkeyState>();
    getState.mockReturnValue(initialState.promise);
    const fixture = TestBed.createComponent(AppComponent);
    const element = fixture.nativeElement as HTMLElement;
    const [notify] = onStateChange.mock.calls[0];

    notify({ registered: true, count: 3, overlay });
    await fixture.whenStable();
    expect(element.querySelector('.count')?.textContent).toContain('Activations 3');

    initialState.resolve({ registered: true, count: 0, overlay });
    await initialState.promise;
    await fixture.whenStable();
    expect(element.querySelector('.count')?.textContent).toContain('Activations 3');
  });

  it('unsubscribes from hotkey updates when the component is destroyed', async () => {
    getState.mockResolvedValue({ registered: true, count: 0, overlay });
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();

    fixture.destroy();

    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
