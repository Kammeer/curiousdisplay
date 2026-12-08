import { BrowserWindow, screen } from 'electron';
import { setTimeout as delay } from 'node:timers/promises';

type GameWindows = Pick<typeof import('./windows-game.cjs'), 'getFocusedGameWindow' | 'setOverlayTopmost'>;
type FocusedGame = NonNullable<ReturnType<GameWindows['getFocusedGameWindow']>>;

export interface StartupStatus {
  title: string;
  messages: string[];
  warning: boolean;
  hint?: string;
  progress?: { value: number; max: number; completed: boolean };
  resultsShortcut?: string;
}

interface StartupCheck {
  failure: string;
  run: () => boolean | Promise<boolean>;
}

export async function checkStartup(checks: readonly StartupCheck[], overlayShortcut: string): Promise<StartupStatus> {
  const results = await Promise.all(checks.map(async ({ failure, run }) => {
    try {
      return await run() ? null : failure;
    } catch (error) {
      console.error(failure, error);
      return failure;
    }
  }));
  const issues = results.filter((result) => result !== null);
  return issues.length > 0
    ? { title: 'Startup problems', messages: issues, warning: true }
    : { title: 'Ready', messages: [`Press ${overlayShortcut} to open the overlay.`], warning: false };
}

export async function showStartupNotice(
  gameWindows: GameWindows,
  status: StartupStatus,
  signal: AbortSignal,
  waitForGame = true,
): Promise<boolean> {
  async function waitForFocusedGame() {
    let game = gameWindows.getFocusedGameWindow();
    while (!game && waitForGame) {
      await delay(350, undefined, { signal });
      game = gameWindows.getFocusedGameWindow();
    }
    return game;
  }

  return showGameNotice(gameWindows, status, signal, waitForFocusedGame);
}

export async function showGameNotice(
  gameWindows: GameWindows,
  status: StartupStatus,
  signal: AbortSignal,
  getTarget: () => FocusedGame | null | Promise<FocusedGame | null>,
  scan = false,
): Promise<boolean> {
  if (signal.aborted || !await getTarget() || signal.aborted) return false;
  const notice = new BrowserWindow({
    title: scan ? 'CuriousDisplay scan' : 'CuriousDisplay startup',
    width: 380,
    height: 110,
    useContentSize: true,
    show: false,
    frame: false,
    focusable: false,
    skipTaskbar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, javascript: false },
  });

  const closeNotice = () => { if (!notice.isDestroyed()) notice.destroy(); };
  signal.addEventListener('abort', closeNotice, { once: true });
  try {
    notice.setIgnoreMouseEvents(true);
    notice.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    notice.webContents.on('will-navigate', (event) => event.preventDefault());
    await notice.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(noticeHtml(status, scan))}`);
    if (signal.aborted) return false;
    // Measure the rendered text in an isolated world while page scripts stay disabled.
    const height: number = await notice.webContents.executeJavaScriptInIsolatedWorld(1001, [{
      code: 'Math.ceil(document.body.getBoundingClientRect().height)',
    }]);
    if (signal.aborted) return false;

    // The game can lose focus or move while the notice is loading.
    const game = await getTarget();
    if (!game || signal.aborted) return false;

    const bounds = screen.screenToDipRect(null, game.bounds);
    const { workArea } = screen.getDisplayMatching(bounds);
    const [width] = notice.getContentSize();
    const x = bounds.x + Math.max(0, bounds.width - width - 24);
    const y = bounds.y + 24;
    notice.setContentBounds({
      x: Math.max(workArea.x, Math.min(x, workArea.x + workArea.width - width)),
      y: Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - height)),
      width,
      height,
    });
    notice.showInactive();
    if (!notice.isVisible()) notice.showInactive();
    if (!notice.isVisible()) return false;
    gameWindows.setOverlayTopmost(notice.getNativeWindowHandle(), true);

    const lifetime = scan ? (status.progress?.completed ? 4600 : 3600) : (status.warning ? 8000 : 5000);
    const expires = performance.now() + lifetime;
    while (performance.now() < expires && gameWindows.getFocusedGameWindow()?.handle === game.handle) {
      await delay(200, undefined, { signal });
    }
    return true;
  } finally {
    signal.removeEventListener('abort', closeNotice);
    closeNotice();
  }
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function noticeHtml(status: StartupStatus, scan: boolean): string {
  const progress = status.progress;
  const details = scan && status.messages.length
    ? `<ul aria-label="Rewards">${status.messages.map((message) => `<li>${escapeHtml(message)}</li>`).join('')}</ul>`
    : status.messages.map((message) => `<p>${escapeHtml(message)}</p>`).join('');
  return `<!doctype html>
    <html lang="${scan ? 'de' : 'en'}"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>CuriousDisplay ${scan ? 'scan' : 'startup'}</title>
    <style>
      body { margin: 0; padding: 12px 16px; border-left: 4px solid ${status.warning ? '#f29285' : '#f2b84b'};
        background: #1c1c20; color: #f1efed; font: 14px/1.35 'Segoe UI', sans-serif; }
      h1 { font-size: 15px; margin: 0 0 6px; }
      p { margin: 3px 0 0; color: #c9c5c0; overflow-wrap: anywhere; }
      ul { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-wrap: wrap; gap: 5px; }
      li { padding: 1px 6px; background: #303036; border-radius: 4px; }
      label { display: flex; justify-content: space-between; gap: 8px; margin-top: 8px; }
      progress { width: 100%; height: 8px; display: block; margin-top: 4px; accent-color: #f2b84b; }
      .hint { margin-top: 8px; color: #efcf97; }
      .results { margin-top: 9px; display: flex; justify-content: space-between; gap: 8px; }
      .results kbd { font: inherit; color: #f2b84b; overflow-wrap: anywhere; }
    </style>
    <body><h1>${scan ? '' : 'CuriousDisplay · '}${escapeHtml(status.title)}</h1>
    ${details}
    ${progress ? `<label for="wing-progress">Wing-Fortschritt <strong>${progress.value} / ${progress.max}</strong></label>
      <progress id="wing-progress" value="${progress.value}" max="${progress.max}"></progress>` : ''}
    ${status.hint ? `<p class="hint">${escapeHtml(status.hint)}</p>` : ''}
    ${status.resultsShortcut ? `<p class="results">Ergebnisse in „Last wing“ <kbd>${escapeHtml(status.resultsShortcut)}</kbd></p>` : ''}
    </body></html>`;
}
