import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotkeyBridge, HotkeyState } from '../electron/hotkey.cjs';
import { AppComponent } from './app.component';

describe('Hotkey status component', () => {
  const overlay = { accelerator: 'Ctrl+Space', registered: true };
  const scanAccelerator = 'Ctrl+Alt+V';
  const getState = vi.fn<HotkeyBridge['getState']>();
  const unsubscribe = vi.fn();
  const getWingHistory = vi.fn<HotkeyBridge['getWingHistory']>();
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
    getWingHistory.mockResolvedValue([]);
    vi.stubGlobal('hotkey', { getState, onStateChange, getWingHistory });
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
    await fixture.whenStable();
    fixture.detectChanges();
    expect(element.textContent).toContain('Completed wings');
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

  it('selects the wing summary at completion and lets the user start the next wing', async () => {
    const startWing = vi.fn(async () => {});
    vi.stubGlobal('hotkey', { getState, onStateChange, startWing });
    const hotkey = { registered: true, count: 4, overlay, scanAccelerator };
    getState.mockResolvedValue(hotkey);
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    navigate(fixture, 'Shortcuts');

    const [notify] = onStateChange.mock.calls[0];
    const rewards = Array.from({ length: 5 }, () => ({ title: 'TAILORING ORB', base: '', type: 'Currency' as const }));
    notify({ ...hotkey, count: 5, wing: { id: 'wing', rewards, target: 5, completed: true } });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#overlay-page-title')?.textContent).toBe('Last wing');
    expect(element.querySelector('progress')?.value).toBe(5);
    expect(element.querySelectorAll('.wing-rewards li')).toHaveLength(5);
    element.querySelector<HTMLButtonElement>('.wing-action')?.click();
    expect(startWing).toHaveBeenCalledOnce();
  });

  it('selects and lists a newly scanned reward before the wing is complete', async () => {
    const hotkey = { registered: true, count: 0, overlay, scanAccelerator };
    getState.mockResolvedValue(hotkey);
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    navigate(fixture, 'Shortcuts');
    const [notify] = onStateChange.mock.calls[0];
    const reward = { title: 'REPLICA AMBU\'S CHARGE', base: 'CRUSADER CHAINMAIL', type: 'Unique' as const };
    const wing = { id: 'wing', rewards: [reward], target: 5, completed: false };
    notify({ ...hotkey, count: 1, wing });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#overlay-page-title')?.textContent).toBe('Last wing');
    expect(element.querySelector('.wing-item strong')?.textContent).toBe(reward.title);
    expect(element.querySelector('.wing-item-base')?.textContent).toBe(reward.base);
    expect(element.querySelector('.wing-item-type')?.textContent).toBe('Unique');
    expect(element.querySelector('progress')?.value).toBe(1);

    navigate(fixture, 'Shortcuts');
    notify({ ...hotkey, count: 2, wing });
    fixture.detectChanges();
    expect(element.querySelector('#overlay-page-title')?.textContent).toBe('Shortcuts');
  });

  it('shows local history and sends a confirmation for the visible mod lines', async () => {
    const reviewMods = vi.fn<HotkeyBridge['reviewMods']>(async () => {});
    vi.stubGlobal('hotkey', { getState, onStateChange, getWingHistory, reviewMods });
    getState.mockResolvedValue({ registered: true, count: 0, overlay, scanAccelerator });
    const mods = ['+72 TO MAXIMUM LIFE'];
    getWingHistory.mockResolvedValue([{
      id: 'stored-wing', completed: true, completedAt: '2026-12-08T11:00:00Z', target: 5,
      rewards: [{ title: 'REPLICA AMBU\'S CHARGE', base: 'CRUSADER CHAINMAIL', type: 'Unique', mods }],
    }]);
    const fixture = TestBed.createComponent(AppComponent);
    navigate(fixture, 'Wing history');
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('time')?.dateTime).toBe('2026-12-08T11:00:00Z');
    expect(element.querySelector('.wing-mods')?.textContent).toContain(mods[0]);
    expect(element.querySelector('.wing-mods summary')?.textContent).toContain('Review suggested');
    element.querySelector<HTMLInputElement>('.wing-mods input')?.click();
    await fixture.whenStable();
    expect(reviewMods).toHaveBeenCalledWith({ wingId: 'stored-wing', index: 0, reviewed: true, mods });
  });

  it('shows a reference-matched roll without asking for manual confirmation', async () => {
    const hotkey = { registered: true, count: 1, overlay, scanAccelerator };
    const reward = {
      title: 'REPLICA ABYSSUS', base: 'EZOMYTE BURGONET', type: 'Unique' as const,
      mods: ['47% INCREASED ELEMENTAL DAMACE TAKEN'],
      modMatches: [{
        status: 'matched' as const, itemId: 'replica-abyssus', modId: 'elemental-damage-taken',
        text: '47% increased Elemental Damage taken', rolls: [47], ranges: [[40, 50] as const],
        source: 'https://poedb.tw/us/Replica_Abyssus', revision: '2026-12-08',
      }],
    };
    getState.mockResolvedValue({ ...hotkey, wing: { id: 'one-wing', target: 5, completed: false, rewards: [reward] } });
    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.wing-mods')?.textContent).toContain('47% increased Elemental Damage taken');
    expect(element.querySelector('.mod-reference')?.textContent).toContain('40–50');
    expect(element.querySelector('.mod-raw')?.textContent).toContain(reward.mods[0]);
    expect(element.querySelector('.wing-mods input')).toBeNull();
  });
});
