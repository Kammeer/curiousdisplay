import { Component, DestroyRef, inject, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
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
      <section aria-label="Global hotkey" aria-live="polite">
        <div class="shortcut"><kbd>Ctrl</kbd> <span>+</span> <kbd>Alt</kbd> <span>+</span> <kbd>V</kbd></div>
        @if (state(); as hotkey) {
          @if (hotkey.registered) {
            <p>Global hotkey active. Try it while another window has focus.</p>
            <p class="count">Activations <strong>{{ hotkey.count }}</strong></p>
          } @else {
            <p class="error">Could not register the hotkey. Close any app using this shortcut and restart CuriousDisplay.</p>
          }
        } @else {
          <p>{{ error() || 'Checking hotkey registration…' }}</p>
        }
      </section>
      <footer>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</footer>
    </main>
  `,
})
class App {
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

bootstrapApplication(App).catch((error: unknown) => console.error(error));
