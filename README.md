# CuriousDisplay

CuriousDisplay is a planned Windows desktop overlay for Path of Exile 1 players who farm Grand Heists. It helps you compare the rewards in a wing before choosing a Curio Display.

## Planned workflow

1. Hover the first reward and press the scan hotkey to start the wing session and capture its tooltip.
2. Press the same hotkey once for each remaining reward. The overlay confirms each match and shows your progress or asks you to retry.
3. After five confirmed rewards, the overlay automatically shows a ranked summary with estimated prices and short explanations for noteworthy items.

CuriousDisplay will use poe.ninja for league-specific market estimates where available. A hand-maintained Heist rule list will evaluate combinations of base type and enchantment. For example, a Twilight Regalia with a defence-related enchant can receive a higher rating than a less desirable base with the same enchant. The overlay will label the source and uncertainty of each estimate. Items can receive a qualitative rating even when market data is unavailable.

## Status

The Windows prototype uses Electron, TypeScript and Angular. It starts in the system tray and opens as an overlay in Path of Exile 1. The overlay starts on **Last wing**. Use the left sidebar to switch to **Wing history**, **Shortcuts**, **About**, or **Legal notice**. The wing views show empty states until reward capture and wing tracking are implemented.

## Build the Windows executable

On Windows, install Node.js 24 LTS with npm and run these commands from the repository root.

```powershell
npm ci
npm run build:exe
```

Open `out/CuriousDisplay.exe` to run the portable x64 build. Each successful build replaces that file. Quit the running copy before rebuilding to the same path. The executable bundles Electron and runs without Node.js installed. This local build is unsigned. [Electron Builder portable target](https://www.electron.build/v26/docs/nsis/#portable)

For a local icon preview, point `CURIOUSDISPLAY_PREVIEW_ICON` at an ICO file before running `npm run build:exe`. The preview icon appears in Explorer, the system tray and the Settings window. Clear the variable before preparing a distributable build.

## Run from source

Install Node.js 24 LTS with npm, then run from the repository root:

```sh
npm ci
npm start
```

## Use CuriousDisplay

1. Look for CuriousDisplay in the Windows system tray. Right-click its icon to open **Settings…**, see the overlay shortcut status, or **Quit**. The standard icon is a gold diamond.
2. In Path of Exile 1, use **Windowed Fullscreen** or **Windowed** mode. The first time the game has focus after CuriousDisplay starts, a brief message shows whether it's ready or a startup check found a problem. The tray menu keeps the result available. If startup fails before the tray app can run and PoE is out of focus, Windows shows an error dialog.
3. With the game focused, press the overlay shortcut (default **Ctrl+Space**) to open CuriousDisplay. The panel dims the game view underneath. Press the shortcut again or press **Esc** to hide the overlay and return focus to the game. Switching to another window also hides the overlay.
4. Use the scan shortcut (default **Ctrl+Alt+V**) to increment the scan counter. Open **Shortcuts** in the overlay to see the counter, current bindings, and their registration status.

### Change hotkeys

Open **Settings…** from the tray, enter a combination such as `Ctrl+Shift+F8` or a function key such as `F8`, then choose **Save changes**. The shortcuts apply immediately and are saved in `settings.json` in CuriousDisplay's local app data folder. If Windows rejects a shortcut, the app reports the problem and restores the previous bindings. **Restore defaults** fills in the default shortcuts for you to review before saving.

To temporarily override the overlay shortcut, set the following PowerShell variable before launching the app. The overlay field is read-only while the override is active.

```powershell
$env:CURIOUSDISPLAY_OVERLAY_SHORTCUT = 'Ctrl+Alt+O'
npm start
```

Run `& .\out\CuriousDisplay.exe` in place of `npm start` to use the override with the portable build.

## Tests and CI

- `npm test` runs both Vitest suites once. Use `npm run test:renderer` for the Angular component tests or `npm run test:electron` for the Electron main process and preload tests.
- `npm run typecheck` checks Angular templates and TypeScript for the app and tests. `npm run build` compiles the desktop app.
- The [CI workflow](.github/workflows/ci.yml) installs locked dependencies, type-checks, tests and builds on Windows with Node.js 24. It runs on pull requests targeting `main` and on pushes to `main`.

The automated tests use a simulated DOM and Electron API mocks. For the in-game check, run both apps in Windowed Fullscreen with **Shift+Space** assigned in Awakened PoE Trade. Confirm that the configured overlay shortcut opens CuriousDisplay and **Shift+Space** opens Awakened PoE Trade. Check that the configured overlay shortcut and **Esc** both return focus to the game. In Windowed mode, check that the backdrop follows the game view inside the window.

The [development notes](codex/README.md) describe the first milestone and open decisions. The [changelog](CHANGELOG.md) tracks project changes.

## Third-party notice

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

CuriousDisplay runs as a standalone desktop application. The planned scan feature will take one screenshot per manual scan keypress for local recognition. The player controls movement and reward selection. [Grinding Gear Games third-party policy](https://www.pathofexile.com/developer/docs#policy)

Market data is planned through the [documented poe.ninja economy API](https://poe.ninja/docs/api), subject to its [terms](https://poe.ninja/terms/).

## License

CuriousDisplay's software and accompanying project documentation are licensed under the [MIT License](LICENSE).
