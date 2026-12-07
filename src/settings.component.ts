import { Component, computed, signal } from '@angular/core';
import type { HotkeyPreferences, HotkeySettings } from '../electron/hotkey.cjs';

@Component({
  selector: 'app-root',
  template: `
    <main class="settings">
      <header class="settings-header">
        <p>CuriousDisplay</p>
        <h1>Settings</h1>
      </header>
      @if (settings(); as current) {
        <form (submit)="save($event)" aria-labelledby="hotkeys-heading">
          <section class="settings-section">
            <h2 id="hotkeys-heading">Hotkeys</h2>
            <p id="shortcut-help">Type a combination such as Ctrl+Space or a function key such as F8.</p>
            <div class="setting-row">
              <div>
                <label for="overlay-shortcut">Open overlay</label>
                <p id="overlay-help">{{ current.overlayOverride ? 'Set by the launch override for this session.' : 'Toggle the overlay in Path of Exile.' }}</p>
              </div>
              <input id="overlay-shortcut" type="text" [value]="current.overlayOverride ?? draft().overlay"
                (input)="edit('overlay', $event)" [readonly]="!!current.overlayOverride" [disabled]="saving()"
                aria-describedby="overlay-help shortcut-help" maxlength="80" spellcheck="false" required>
            </div>
            <div class="setting-row">
              <div>
                <label for="scan-shortcut">Scan reward</label>
                <p id="scan-help">Activate a manual scan.</p>
              </div>
              <input id="scan-shortcut" type="text" [value]="draft().scan"
                (input)="edit('scan', $event)" [disabled]="saving()"
                aria-describedby="scan-help shortcut-help" maxlength="80" spellcheck="false" required>
            </div>
          </section>
          <div class="settings-actions">
            <button type="button" class="secondary-button" [disabled]="saving() || usesDefaults()"
              (click)="restoreDefaults()">Restore defaults</button>
            <button type="submit" [disabled]="saving() || !changed()">Save changes</button>
          </div>
          <p role="status" class="settings-status">{{ message() }}</p>
          @if (error()) {
            <p role="alert" class="error">{{ error() }}</p>
          }
        </form>
      } @else {
        <p role="status" [class.error]="error()">{{ error() || 'Loading settings…' }}</p>
      }
      <footer>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</footer>
    </main>
  `,
})
export class SettingsComponent {
  protected readonly settings = signal<HotkeySettings | null>(null);
  protected readonly draft = signal<HotkeyPreferences>({ overlay: '', scan: '' });
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly changed = computed(() => this.differsFrom(this.settings()?.saved));
  protected readonly usesDefaults = computed(() => !this.differsFrom(this.settings()?.defaults));

  constructor() {
    window.hotkey.getSettings().then((settings) => {
      this.draft.set(settings.saved);
      this.settings.set(settings);
    }).catch(() => this.error.set('Could not load settings. Reopen this window to try again.'));
  }

  protected edit(action: keyof HotkeyPreferences, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.draft.update((draft) => ({ ...draft, [action]: value }));
    this.clearFeedback();
  }

  protected restoreDefaults(): void {
    const settings = this.settings();
    if (!settings) return;
    const { defaults, overlayOverride, saved } = settings;
    this.draft.set({ ...defaults, overlay: overlayOverride ? saved.overlay : defaults.overlay });
    this.clearFeedback();
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.saving() || !this.changed()) return;

    this.clearFeedback();
    this.saving.set(true);
    try {
      const result = await window.hotkey.saveSettings(this.draft());
      if ('error' in result) {
        this.error.set(result.error);
        return;
      }
      this.settings.set(result.settings);
      this.draft.set(result.settings.saved);
      this.message.set('Hotkeys saved.');
    } catch {
      this.error.set('Could not save your hotkeys. Try again.');
    } finally {
      this.saving.set(false);
    }
  }

  private differsFrom(other: HotkeyPreferences | undefined): boolean {
    if (!other) return false;
    const { overlay, scan } = this.draft();
    return scan.trim() !== other.scan
      || (!this.settings()?.overlayOverride && overlay.trim() !== other.overlay);
  }

  private clearFeedback(): void {
    this.message.set('');
    this.error.set('');
  }
}
