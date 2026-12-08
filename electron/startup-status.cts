import { BrowserWindow, screen } from 'electron';
import { setTimeout as delay } from 'node:timers/promises';

type GameWindows = Pick<typeof import('./windows-game.cjs'), 'getFocusedGameWindow' | 'setOverlayTopmost'>;

export interface StartupStatus {
  title: string;
  messages: string[];
  warning: boolean;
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

  if (signal.aborted || !await waitForFocusedGame() || signal.aborted) return false;

  const notice = new BrowserWindow({
    title: 'CuriousDisplay startup',
    width: 380,
    height: 110,
    useContentSize: true,
    show: false,
    frame: false,
    focusable: false,
    skipTaskbar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, javascript: false },
  });

  try {
    notice.setIgnoreMouseEvents(true);
    notice.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    notice.webContents.on('will-navigate', (event) => event.preventDefault());
    await notice.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(noticeHtml(status))}`);
    // Measure the rendered text in an isolated world while page scripts stay disabled.
    const height: number = await notice.webContents.executeJavaScriptInIsolatedWorld(1001, [{
      code: 'Math.ceil(document.body.getBoundingClientRect().height)',
    }]);
    if (signal.aborted) return false;

    // The game can lose focus or move while the notice is loading.
    const game = await waitForFocusedGame();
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

    const expires = performance.now() + (status.warning ? 8000 : 5000);
    while (performance.now() < expires && gameWindows.getFocusedGameWindow()?.handle === game.handle) {
      await delay(200, undefined, { signal });
    }
    return true;
  } finally {
    if (!notice.isDestroyed()) notice.destroy();
  }
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function noticeHtml(status: StartupStatus): string {
  return `<!doctype html>
    <html lang="en"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
    <title>CuriousDisplay startup</title>
    <style>
      body { margin: 0; padding: 12px 16px; border-left: 4px solid ${status.warning ? '#f29285' : '#f2b84b'};
        background: #1c1c20; color: #f1efed; font: 14px/1.35 'Segoe UI', sans-serif; }
      h1 { font-size: 15px; margin: 0 0 6px; }
      p { margin: 3px 0 0; color: #c9c5c0; overflow-wrap: anywhere; }
    </style>
    <body><h1>CuriousDisplay · ${escapeHtml(status.title)}</h1>
    ${status.messages.map((message) => `<p>${escapeHtml(message)}</p>`).join('')}
    </body></html>`;
}
