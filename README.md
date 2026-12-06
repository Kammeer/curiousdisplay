# CuriousDisplay

CuriousDisplay is a planned Windows desktop overlay for Path of Exile 1 players who farm Grand Heists. It helps you compare the rewards in a wing before choosing a Curio Display.

## Planned workflow

1. Hover the first reward and press the scan hotkey to start the wing session and capture its tooltip.
2. Press the same hotkey once for each remaining reward. The overlay confirms each match and shows your progress or asks you to retry.
3. After five confirmed rewards, the overlay automatically shows a ranked summary with estimated prices and short explanations for noteworthy items.

CuriousDisplay will use poe.ninja for league-specific market estimates where available. A hand-maintained Heist rule list will evaluate combinations of base type and enchantment. For example, a Twilight Regalia with a defence-related enchant can receive a higher rating than a less desirable base with the same enchant. The overlay will label the source and uncertainty of each estimate. Items can receive a qualitative rating even when market data is unavailable.

## Status

The Windows prototype uses Electron, TypeScript and Angular. It starts in the system tray and opens as an overlay in Path of Exile 1. The overlay uses a [dark palette with a gold accent](src/styles.css) and counts scan hotkey activations. Screenshot capture and OCR are planned for the next milestone.

## Build the Windows executable

On Windows, install Node.js 24 LTS with npm and run these commands from the repository root.

```powershell
npm ci
npm run build:exe
```

Open `out/CuriousDisplay.exe` to run the portable x64 build. The executable bundles Electron and runs without Node.js installed. This local build is unsigned. [Electron Builder portable target](https://www.electron.build/v26/docs/nsis/#portable)

## Run from source

Install Node.js 24 LTS with npm, then run from the repository root:

```sh
npm ci
npm start
```

## Use CuriousDisplay

1. Look for CuriousDisplay's gold diamond in the Windows system tray. Right-click it for the overlay shortcut status or to **Quit**.
2. In Path of Exile 1, use **Windowed Fullscreen** or **Windowed** mode. The first time the game has focus after CuriousDisplay starts, a brief message shows whether it's ready or a startup check found a problem. The tray menu keeps the result available. If startup fails before the tray app can run and PoE is out of focus, Windows shows an error dialog.
3. With the game focused, press **Ctrl+Alt+Space** to open CuriousDisplay on the game's display. Press it again or press **Esc** to hide the overlay and return focus to the game. Switching to another window also hides the overlay.
4. Use **Ctrl+Alt+V** to increment the scan counter. The overlay shows the registration status of both shortcuts.

If the overlay shortcut is taken, use PowerShell to set an alternate shortcut for the current session before launching the app:

```powershell
$env:CURIOUSDISPLAY_OVERLAY_SHORTCUT = 'Ctrl+Alt+O'
npm start
```

Run `& .\out\CuriousDisplay.exe` in place of `npm start` to use the override with the portable build.

## Tests and CI

- `npm test` runs both Vitest suites once. Use `npm run test:renderer` for the Angular component tests or `npm run test:electron` for the Electron main process and preload tests.
- `npm run typecheck` checks Angular templates and TypeScript for the app and tests. `npm run build` compiles the desktop app.
- The [CI workflow](.github/workflows/ci.yml) installs locked dependencies, type-checks, tests and builds on Windows with Node.js 24. It runs on pull requests targeting `main` and on pushes to `main`.

The automated tests use a simulated DOM and Electron API mocks. For the in-game check, run both apps in Windowed Fullscreen and confirm that **Ctrl+Alt+Space** opens CuriousDisplay and **Ctrl+Space**, if assigned in Awakened PoE Trade, opens that app's overlay. Check that closing CuriousDisplay returns focus to the game.

The [development notes](codex/README.md) describe the first milestone and open decisions. The [changelog](CHANGELOG.md) tracks project changes.

## Third-party notice

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

CuriousDisplay runs as a standalone desktop application. The planned scan feature will take one screenshot per manual scan keypress for local recognition. The player controls movement and reward selection. [Grinding Gear Games third-party policy](https://www.pathofexile.com/developer/docs#policy)

Market data is planned through the [documented poe.ninja economy API](https://poe.ninja/docs/api), subject to its [terms](https://poe.ninja/terms/).

## License

CuriousDisplay's software and accompanying project documentation are licensed under the [MIT License](LICENSE).
