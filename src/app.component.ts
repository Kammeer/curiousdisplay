import { Component, DestroyRef, inject, signal } from '@angular/core';
import type { HotkeyBridge, HotkeyState } from '../electron/hotkey.cjs';

declare global {
  interface Window {
    hotkey: HotkeyBridge;
  }
}

const overlayPages = [
  { id: 'last-wing', label: 'Last wing' },
  { id: 'history', label: 'Wing history' },
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'about', label: 'About' },
  { id: 'legal', label: 'Legal notice' },
] as const;

@Component({
  selector: 'app-root',
  template: `
    <div class="overlay-panel" tabindex="0" aria-label="CuriousDisplay">
      <header class="overlay-header">
        <div class="overlay-brand"><span class="overlay-mark" aria-hidden="true"></span>CuriousDisplay</div>
        <span class="overlay-dismiss"><kbd>Esc</kbd> <span>Return to game</span></span>
      </header>
      <nav class="overlay-nav" aria-label="CuriousDisplay pages">
        @for (page of pages; track page.id) {
          <button type="button" [attr.aria-current]="activePage() === page ? 'page' : null"
            (click)="activePage.set(page)">{{ page.label }}</button>
        }
      </nav>
      <main class="overlay-content" aria-labelledby="overlay-page-title">
        <h1 id="overlay-page-title">{{ activePage().label }}</h1>
        @switch (activePage().id) {
          @case ('last-wing') {
            <section aria-labelledby="rewards-heading">
              <h2 id="rewards-heading">Rewards</h2>
              <div class="overlay-empty">
                <strong>No rewards recorded</strong>
                <p>Rewards from your most recent wing will appear here.</p>
              </div>
            </section>
          }
          @case ('history') {
            <section aria-labelledby="total-heading">
              <h2 id="total-heading">Total currency</h2>
              <p class="overlay-muted">No total available yet.</p>
            </section>
            <section aria-labelledby="wings-heading">
              <h2 id="wings-heading">Completed wings</h2>
              <p class="overlay-muted">No wings recorded yet.</p>
            </section>
          }
          @case ('shortcuts') {
            @if (state(); as hotkey) {
              <div class="overlay-shortcuts">
                <section aria-labelledby="overlay-heading">
                  <div class="shortcut"><h2 id="overlay-heading">Overlay</h2> <kbd>{{ hotkey.overlay.accelerator }}</kbd></div>
                  @if (hotkey.overlay.registered) {
                    <p>Press the overlay shortcut again or press Esc to return to the game.</p>
                  } @else {
                    <p class="error">Could not register the overlay shortcut. Choose another combination in Settings from the tray.</p>
                  }
                </section>
                <section aria-labelledby="scan-heading" aria-live="polite">
                  <div class="shortcut"><h2 id="scan-heading">Scan</h2> <kbd>{{ hotkey.scanAccelerator }}</kbd></div>
                  @if (hotkey.registered) {
                    <p class="count">Activations <strong>{{ hotkey.count }}</strong></p>
                  } @else {
                    <p class="error">Could not register the scan shortcut. Choose another combination in Settings from the tray.</p>
                  }
                </section>
              </div>
            } @else {
              <p role="status">{{ error() || 'Checking hotkey registration…' }}</p>
            }
          }
          @case ('about') {
            <section aria-labelledby="project-heading">
              <h2 id="project-heading">CuriousDisplay</h2>
              <p>CuriousDisplay is a Windows overlay for comparing Grand Heist rewards in Path of Exile 1.</p>
            </section>
          }
          @case ('legal') {
            <section aria-labelledby="license-heading">
              <h2 id="license-heading">Software license</h2>
              <p>Copyright © 2026 Kammer</p>
              <p class="overlay-muted">CuriousDisplay software and accompanying documentation are licensed under the MIT License.</p>
            </section>
          }
        }
      </main>
      <footer class="overlay-footer">This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</footer>
    </div>
  `,
})
export class AppComponent {
  protected readonly pages = overlayPages;
  protected readonly activePage = signal<(typeof overlayPages)[number]>(overlayPages[0]);
  protected readonly state = signal<HotkeyState | null>(null);
  protected readonly error = signal('');

  constructor() {
    const update = (incoming: HotkeyState) => {
      this.state.update((current) => !current || incoming.count >= current.count ? incoming : current);
    };

    inject(DestroyRef).onDestroy(window.hotkey.onStateChange(update));
    window.hotkey.getState().then(update).catch(() => {
      this.error.set('Could not read the hotkey status.');
    });
  }
}
