import { Component, DestroyRef, inject, signal } from '@angular/core';
import type { HotkeyBridge, HotkeyState } from '../electron/hotkey.cjs';

declare global {
  interface Window {
    hotkey: HotkeyBridge;
  }
}

@Component({
  selector: 'app-root',
  template: `
    <main>
      <h1>CuriousDisplay</h1>
      @if (state(); as hotkey) {
        <section aria-labelledby="overlay-heading">
          <div class="shortcut"><h2 id="overlay-heading">Overlay</h2> <kbd>{{ hotkey.overlay.accelerator }}</kbd></div>
          @if (hotkey.overlay.registered) {
            <p>Use the shortcut in Path of Exile to open the overlay. Press it again or press Esc to return to the game.</p>
          } @else {
            <p class="error">Could not register the overlay shortcut. Check the key combination or close the app using it, then restart CuriousDisplay.</p>
          }
        </section>
        <section aria-labelledby="scan-heading" aria-live="polite">
          <div class="shortcut"><h2 id="scan-heading">Scan</h2> <kbd>Ctrl+Alt+V</kbd></div>
          @if (hotkey.registered) {
            <p class="count">Activations <strong>{{ hotkey.count }}</strong></p>
          } @else {
            <p class="error">Could not register the scan shortcut. Close any app using it and restart CuriousDisplay.</p>
          }
        </section>
      } @else {
        <p role="status">{{ error() || 'Checking hotkey registration…' }}</p>
      }
      <footer>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</footer>
    </main>
  `,
})
export class AppComponent {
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
