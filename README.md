# CuriousDisplay

CuriousDisplay is a planned Windows desktop overlay for Path of Exile 1 players who farm Grand Heists. It helps you compare the rewards in a wing before choosing a Curio Display.

## Planned workflow

1. Hover the first reward and press the scan hotkey to start the wing session and capture its tooltip.
2. Press the same hotkey once for each remaining reward. The overlay confirms each match and shows your progress or asks you to retry.
3. After five confirmed rewards, the overlay automatically shows a ranked summary with estimated prices and short explanations for noteworthy items.

CuriousDisplay will use poe.ninja for league-specific market estimates where available. A hand-maintained Heist rule list will evaluate combinations of base type and enchantment. For example, a Twilight Regalia with a defence-related enchant can receive a higher rating than a less desirable base with the same enchant. The overlay will label the source and uncertainty of each estimate. Items can receive a qualitative rating even when market data is unavailable.

## Status

The Windows prototype uses Electron, TypeScript and Angular. It shows the app as an overlay on demand and counts scan hotkey activations. Both views use a [shared dark palette with a gold accent](src/styles.css). Screenshot capture and OCR are planned for the next milestone.

## Run locally

Install Node.js 24 LTS with npm, then run from the repository root:

```sh
npm ci
npm start
```

1. In Path of Exile, use **Windowed Fullscreen** or **Windowed** mode.
2. With the game focused and the cursor on its display, press **Ctrl+Alt+Space** to open CuriousDisplay on top of that display. Press it again or press **Esc** in the overlay to hide the window. The app stays running.
3. Use **Ctrl+Alt+V** to increment the scan counter. The app shows the registration status of the overlay and scan shortcuts separately.

If the overlay shortcut is taken, use PowerShell to set an alternate shortcut for the current session before launching the app:

```powershell
$env:CURIOUSDISPLAY_OVERLAY_SHORTCUT = 'Ctrl+Alt+O'
npm start
```

## Tests and CI

- `npm test` runs both Vitest suites once. Use `npm run test:renderer` for the Angular component tests or `npm run test:electron` for the Electron main process and preload tests.
- `npm run typecheck` checks Angular templates and TypeScript for the app and tests. `npm run build` compiles the desktop app.
- The [CI workflow](.github/workflows/ci.yml) installs locked dependencies, type-checks, tests and builds on Windows with Node.js 24. It runs on pull requests targeting `main` and on pushes to `main`.

The automated tests use a simulated DOM and Electron API mocks. Check both system-wide shortcuts and overlay placement in the Windows app for native behavior.

The [development notes](codex/README.md) describe the first milestone and open decisions. The [changelog](CHANGELOG.md) tracks project changes.

## Third-party notice

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

CuriousDisplay runs as a standalone desktop application. The planned scan feature will take one screenshot per manual scan keypress for local recognition. The player controls movement and reward selection. [Grinding Gear Games third-party policy](https://www.pathofexile.com/developer/docs#policy)

Market data is planned through the [documented poe.ninja economy API](https://poe.ninja/docs/api), subject to its [terms](https://poe.ninja/terms/).

## License

CuriousDisplay's software and accompanying project documentation are licensed under the [MIT License](LICENSE).
