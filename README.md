# CuriousDisplay

CuriousDisplay is a planned Windows desktop overlay for Path of Exile 1 players who farm Grand Heists. It helps you compare the rewards in a wing before choosing a Curio Display.

## Planned workflow

1. Hover the first reward and press the scan hotkey to start the wing session and capture its tooltip.
2. Press the same hotkey once for each remaining reward. The overlay confirms each match and shows your progress or asks you to retry.
3. After five confirmed rewards, the overlay automatically shows a ranked summary with estimated prices and short explanations for noteworthy items.

CuriousDisplay will use poe.ninja for league-specific market estimates where available. A hand-maintained Heist rule list will evaluate combinations of base type and enchantment. For example, a Twilight Regalia with a defence-related enchant can receive a higher rating than a less desirable base with the same enchant. The overlay will label the source and uncertainty of each estimate. Items can receive a qualitative rating even when market data is unavailable.

## Status

The Windows prototype uses Electron, TypeScript and Angular. It starts in the system tray and opens as an overlay in Path of Exile 1. The overlay starts on **Last wing**, which shows the current wing's scanned rewards. Use the left sidebar to switch to **Wing history**, **Shortcuts**, **About**, or **Legal notice**. Wing history and market totals are planned.

### Local project overview

Start the editable overview from the repository root with PowerShell 7 or later.

```powershell
pwsh -NoProfile -File ./scripts/serve-project-status.ps1 -Open
```

The browser opens [the local overview](http://127.0.0.1:43170/). Add a task under **Nächste Schritte** or **Backlog**, then use **Erledigen** or **Wieder öffnen** to change its status. The server saves standard Markdown checkboxes to [codex/README.md](codex/README.md) in this checkout. Reload the page to see edits made directly in Markdown. Stop the server with Ctrl+C.

Run `pwsh -NoProfile -File ./scripts/build-project-status.ps1` for a read-only `project-status.html` snapshot that opens directly from disk.

### Try local tooltip OCR

Save a cropped Curio tooltip as a PNG in the ignored `.local/` directory, then run this command from the repository root.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ./scripts/test-tooltip-ocr.ps1 -ImagePath ./.local/tooltip.png -Language en-US
```

The script prints the lines recognized by Windows OCR. It processes the selected file on this PC and leaves the image in place. Use `-Language de-DE` for a German tooltip, or replace the image and language arguments with `-ListLanguages` to see which OCR languages are installed. This experiment runs separately from the overlay's scan hotkey.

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
4. With PoE 1 focused and the Curio Display titles visible, press the scan shortcut (default **Ctrl+Alt+V**). The app captures the visible game area once and runs local OCR on that frame. Feedback appears at the top right without taking focus. It shows the new rewards, the types detected in the frame and progress toward five. If a title is obscured, reposition in the game and scan again. The preview reads English tooltips and requires the Windows English (United States) OCR language.
5. Press the overlay shortcut shown in the scan notice (default **Ctrl+Space**) to review results. In **Last wing**, expand **Scanned mods** for the OCR lines and numeric rolls. For supported items, the local reference can correct minor text errors and show the expected roll range. A reference match means the observed value fits the range. Lines outside it or with no clear match still offer manual review. Scan again before completing the wing if lines are missing.
6. Five recorded rewards complete the wing and save it under **Wing history**. Use **Finish wing** to save a shorter wing. Select **Start new wing** before scanning the next one. When there are two displays with the same reward name, get both in one frame so the scan can count both.

On Windows, completed wings are saved in `%APPDATA%\curiousdisplay\wing-history.json` with their completion dates, OCR text and mod confirmation states. Expand a saved wing to review its rewards or confirm its mods after a restart. Screenshots are processed in memory.

The [starter mod reference](data/curio-mods.en.json) covers Replica Abyssus, Replica Ambu's Charge and Replica Heartbreaker. It records the source and revision alongside each item and the allowed rolls for each modifier. The app preserves the original OCR and stores matches separately in new history entries. A value within the expected range is plausible and can still be a misread digit.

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

CuriousDisplay runs as a standalone desktop application. The scan takes one screenshot of the visible game area per manual scan keypress and processes it locally in memory. The player controls movement and reward selection. [Grinding Gear Games third-party policy](https://www.pathofexile.com/developer/docs#policy)

Market data is planned through the [documented poe.ninja economy API](https://poe.ninja/docs/api), subject to its [terms](https://poe.ninja/terms/).

## License

CuriousDisplay's software and accompanying project documentation are licensed under the [MIT License](LICENSE).
