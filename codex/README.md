# Development notes

## Product scope

The first version helps PoE 1 Grand Heist farmers choose one reward per wing. The first scan starts a session. The overlay shows progress toward five confirmed rewards and flags scans that need another attempt. The fifth confirmed reward automatically opens the summary.

The session is a collection of individual snapshots. Each deliberate scan keypress captures one frame. Once the expected rewards are collected, the overlay can show the summary automatically using the existing scan results. A single shortcut that starts a stream and reads successive tooltips as the player moves would exceed the one-read-per-keypress limit in [GGG's overlay rules](https://www.pathofexile.com/developer/docs#policy).

## Evaluation

- Market estimates come from the selected league. Store the source and data timestamp with the estimate. Identify a rare item's base price as a base estimate when the market data covers only the base.
- The maintainer's hand-edited rules express Heist expertise. Start with rules keyed by base type and enchantment. Each rule can supply a qualitative rating and a short reason. Consider optional league-specific value ranges once real examples are available.
- Show market estimates and curated ratings with clear labels. Preserve unknown prices and ambiguous matches. Decide how to rank conflicting signals after reviewing sample reward rooms.
- Use a readily editable data file for the first rules. Decide later whether the maintainer's complete list ships with the app or stays local.

## Progress and next milestones

- The Electron, TypeScript and Angular prototype reports whether the scan shortcut is registered and counts activations. The maintainer verified the default Ctrl+Alt+V with Path of Exile open.
- CuriousDisplay starts in the Windows system tray. The overlay shortcut defaults to Ctrl+Space and opens a frameless, always-on-top panel with a translucent backdrop over the focused Path of Exile 1 client area. The panel can scroll when space is limited and keeps its scrollbar hidden. The tray menu shows the overlay binding's registration status and provides Settings and Quit.
- The overlay starts on Last wing and keeps the selected page while the app runs. The left sidebar lists all five pages even in compact windows. Wing history reserves a place for completed wings and a currency total. The wing views use empty states until capture, wing tracking and totals are implemented. The Shortcuts page shows live bindings and scan activations. About and Legal notice provide the project description and MIT license attribution.
- The Settings window edits both hotkeys and stores them under `hotkeys` in the Electron user data folder's `settings.json`. Changes apply during the current session after the modified bindings register successfully. `CURIOUSDISPLAY_OVERLAY_SHORTCUT` still takes precedence at launch and locks the overlay field during that session.
- `npm run build:exe` stages the portable Windows x64 build with Electron Builder and replaces `out/CuriousDisplay.exe` after packaging succeeds. The staging directory is removed at the end of the build. Both launch paths load the overlay and check hotkey registration before announcing the result in the tray menu and the next time PoE 1 has focus. Extend `checkStartup`'s list with asynchronous API checks once the app needs them. Current startup checks are local.
- Signing the portable Windows executable is an open task for the first downloadable release. See the [publishing checklist](PUBLISHING.md#first-downloadable-release).
- The optional `CURIOUSDISPLAY_PREVIEW_ICON` build setting applies a local ICO to the portable executable, tray and Settings window. The Heist Display Case artwork is for local evaluation. Ask GGG for written permission before distributing it.
- The startup notice measures its rendered message before it appears. Keep the measurement in an isolated world so page scripts can stay disabled.
- Use the shared `--color-*` properties in [src/styles.css](../src/styles.css) for app and overlay components. The palette uses dark neutral surfaces and a Curio-inspired gold accent. Keep the Electron startup background in sync with `--color-background`.
- Next, capture one frame per manual hotkey press and evaluate local OCR against representative Curio tooltips. Include Replica names and rare bases with defence-related enchantments. Record the display scaling, resolution and game language used in the in-game check.
- Then add wing sessions, the initial curated rules and documented poe.ninja economy coverage for items we can match confidently. Add league selection in Settings when market estimates can use it.

## TODO: Windows tray and in-game overlay

- [x] Start CuriousDisplay in the Windows system tray with the app window hidden. Keep the overlay out of the taskbar and provide a Quit action in the tray menu.
- [x] Open the overlay with its shortcut only while Path of Exile 1 has focus. Press the shortcut again or Esc to hide the overlay and return focus to the game. Keep CuriousDisplay running in the tray.
- [x] Verify in a display-sized borderless PoE 1 window with both apps running. Ctrl+Alt+Space opened only CuriousDisplay. The installed Awakened PoE Trade profile opened its overlay with Shift+Space. The CuriousDisplay shortcut and Esc both returned focus to PoE.
- [x] Confirm that the new Ctrl+Space default opens CuriousDisplay in the game. The maintainer reported that this worked.
- [x] Confirm that a customized scan shortcut counts activations in PoE. The maintainer verified this with Ctrl+V.
- [ ] Check customized overlay and scan bindings in PoE, including dismissal, focus return and use alongside Awakened PoE Trade.
- [ ] Investigate why the backdrop still visibly fills the game view in PoE after disabling the Windows transition. Compare Windowed and Windowed Fullscreen modes and check display scaling.

## Testing and CI

- Use Angular's Vitest runner and jsdom for renderer specs in `src/`. Use Vitest with mocked Electron APIs for specs in `electron/`. Run both suites with `npm test`. [Angular testing guide](https://angular.dev/guide/testing)
- The [CI workflow](../.github/workflows/ci.yml) runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` in one Node.js 24 job on Windows for pull requests targeting `main` and pushes to `main`. [GitHub Actions Node.js guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs)
- Extend the suites as the core logic lands. Cover tooltip parsing, ambiguous or incomplete OCR, session progress, repeated scans, and pricing and rating fallbacks. Use representative fixtures and mock external price requests.
- Keep native Windows hotkey and in-game capture checks manual. Consider a coverage threshold for mature modules once representative fixtures exist.

## Working with Codex

At the start of a task, read the root instructions and these notes, then inspect the working tree. Make a change that can be verified through its normal entry point. At handoff, record meaningful findings, update the changelog for user-visible changes, and state what still needs an in-game check.

The notes are tracked because future chats and contributors need the same context. Use the root [AGENTS.md](../AGENTS.md) as the entry point. See the [Codex guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md).
