import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import type { HotkeyBridge, HotkeyState, ModReferenceMatch, SavedWing, ScannedReward, WingProgress } from '../electron/hotkey.cjs';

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
  imports: [DatePipe, NgTemplateOutlet],
  template: `
    <div class="overlay-panel" tabindex="0" aria-label="CuriousDisplay">
      <header class="overlay-header">
        <div class="overlay-brand"><span class="overlay-mark" aria-hidden="true"></span>CuriousDisplay</div>
        <span class="overlay-dismiss"><kbd>Esc</kbd> <span>Return to game</span></span>
      </header>
      <nav class="overlay-nav" aria-label="CuriousDisplay pages">
        @for (page of pages; track page.id) {
          <button type="button" [attr.aria-current]="activePage() === page ? 'page' : null"
            (click)="navigate(page)">{{ page.label }}</button>
        }
      </nav>
      <main class="overlay-content" aria-labelledby="overlay-page-title">
        <h1 id="overlay-page-title">{{ activePage().label }}</h1>
        @switch (activePage().id) {
          @case ('last-wing') {
            <section aria-labelledby="rewards-heading">
              <h2 id="rewards-heading">Rewards</h2>
              @if (state()?.wing; as wing) {
                <p class="shortcut">
                  <strong>{{ wing.completed ? 'Wing complete' : 'Wing in progress' }}</strong>
                  <span>{{ wing.rewards.length }} / {{ wing.target }}</span>
                </p>
                <progress class="wing-progress" aria-label="Rewards recorded" [value]="wing.rewards.length" [max]="wing.target"></progress>
                <ng-container *ngTemplateOutlet="rewardList; context: { $implicit: wing }"></ng-container>
                @if (state()?.wingSaveError) {
                  <p role="status">Could not save this wing locally.</p>
                  <button type="button" class="wing-action" (click)="changeWing('retryWingSave')">Retry save</button>
                } @else if (wing.completed) {
                  <button type="button" class="wing-action" (click)="changeWing('startWing')">Start new wing</button>
                } @else {
                  <button type="button" class="wing-action" (click)="changeWing('finishWing')">Finish wing</button>
                }
                @if (wingError()) { <p role="status">{{ wingError() }}</p> }
              } @else {
                <div class="overlay-empty">
                  <strong>No rewards recorded</strong>
                  <p>Rewards from your most recent wing will appear here.</p>
                </div>
              }
            </section>
          }
          @case ('history') {
            <section aria-labelledby="wings-heading">
              <h2 id="wings-heading">Completed wings</h2>
              @if (historyError()) {
                <p role="status">{{ historyError() }}</p>
              } @else if (history(); as entries) {
                @for (entry of entries; track entry.id) {
                  <details class="history-wing">
                    <summary>
                      <time [attr.datetime]="entry.completedAt">{{ entry.completedAt | date:'medium' }}</time>
                      <span>{{ entry.rewards.length }} / {{ entry.target }} rewards</span>
                    </summary>
                    <ng-container *ngTemplateOutlet="rewardList; context: { $implicit: entry }"></ng-container>
                  </details>
                } @empty {
                  <p class="overlay-muted">No wings recorded yet.</p>
                }
              } @else {
                <p role="status">Loading wing history…</p>
              }
              @if (wingError()) { <p role="status">{{ wingError() }}</p> }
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
    <ng-template #rewardList let-wing>
      <ul class="wing-rewards">
        @for (reward of wing.rewards; track $index; let index = $index) {
          <li>
            <div class="wing-item">
              <strong>{{ reward.title }}</strong>
              @if (reward.base && reward.base !== reward.title) {
                <span class="wing-item-base">{{ reward.base }}</span>
              }
            </div>
            <span class="wing-item-type">{{ reward.type }}</span>
            @if (reward.mods?.length) {
              <details class="wing-mods">
                <summary>Scanned mods <span>{{ reward.modsReviewed ? 'Confirmed by you' : allModsMatched(reward) ? 'Scanned lines match reference' : 'Review suggested' }}</span></summary>
                <ul>
                  @for (line of reward.mods; track $index) {
                    @let match = reward.modMatches?.[$index];
                    <li>
                      {{ match?.status === 'matched' ? match?.text : line }}
                      @if (match) {
                        <small class="mod-reference" [class.mod-review-needed]="match.status === 'out-of-range'"
                          [attr.title]="match.source + ' · ' + match.revision">
                          {{ match.status === 'matched' ? 'Reference match' : 'Outside reference range' }}
                          @if (match.ranges.length) { · {{ rollRanges(match) }} }
                        </small>
                        @if (match.status === 'matched' && match.text.toUpperCase() !== line.toUpperCase()) {
                          <small class="mod-raw">OCR: {{ line }}</small>
                        }
                      }
                    </li>
                  }
                </ul>
                @if (!allModsMatched(reward) || reward.modsReviewed) {
                  <label><input #check type="checkbox" [checked]="reward.modsReviewed === true"
                    (change)="review(wing, index, check)"> Mods and rolls are correct</label>
                }
              </details>
            } @else if (reward.type !== 'Currency') {
              <span class="wing-mods-empty">No mods captured</span>
            }
          </li>
        }
      </ul>
    </ng-template>
  `,
})
export class AppComponent {
  protected readonly pages = overlayPages;
  protected readonly activePage = signal<(typeof overlayPages)[number]>(overlayPages[0]);
  protected readonly state = signal<HotkeyState | null>(null);
  protected readonly error = signal('');
  protected readonly wingError = signal('');
  protected readonly history = signal<SavedWing[] | null>(null);
  protected readonly historyError = signal('');

  protected allModsMatched(reward: ScannedReward): boolean {
    return !!reward.mods?.length && reward.modMatches?.length === reward.mods.length
      && reward.modMatches.every((match) => match?.status === 'matched');
  }

  protected rollRanges(match: ModReferenceMatch): string {
    return match.ranges.map(([min, max]) => min === max ? String(min) : `${min}–${max}`).join(' / ');
  }

  protected changeWing(action: 'finishWing' | 'startWing' | 'retryWingSave'): void {
    this.wingError.set('');
    void window.hotkey[action]().catch(() => this.wingError.set('Could not update the wing. Try again.'));
  }

  protected navigate(page: (typeof overlayPages)[number]): void {
    this.activePage.set(page);
    this.wingError.set('');
    if (page.id === 'history') this.refreshHistory();
  }

  private refreshHistory(): void {
    this.historyError.set('');
    void window.hotkey.getWingHistory().then((history) => this.history.set(history)).catch(() => {
      this.historyError.set('Could not read the local wing history.');
    });
  }

  protected review(wing: WingProgress, index: number, input: HTMLInputElement): void {
    const reward = wing.rewards[index];
    if (!reward?.mods?.length) return;
    this.wingError.set('');
    input.disabled = true;
    void window.hotkey.reviewMods({ wingId: wing.id, index, mods: reward.mods, reviewed: input.checked })
      .then(() => { if (this.activePage().id === 'history') this.refreshHistory(); })
      .catch(() => {
        input.checked = reward.modsReviewed === true;
        this.wingError.set('Could not save the mod review. Review the current scan and try again.');
      }).finally(() => { input.disabled = false; });
  }

  constructor() {
    const update = (incoming: HotkeyState) => {
      const previous = this.state();
      if (previous && incoming.count < previous.count) return;
      if (incoming.wing && (
        incoming.wing.rewards.length > (previous?.wing?.rewards.length ?? 0)
        || (incoming.wing.completed && !previous?.wing?.completed)
      )) this.activePage.set(overlayPages[0]);
      this.state.set(incoming);
    };

    inject(DestroyRef).onDestroy(window.hotkey.onStateChange(update));
    window.hotkey.getState().then(update).catch(() => {
      this.error.set('Could not read the hotkey status.');
    });
  }
}
