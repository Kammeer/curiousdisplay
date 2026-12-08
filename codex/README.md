# Development notes

## Next milestones

- [ ] Before expanding the mod catalogue, clarify source terms, attribution and permission for automated access and redistribution. Then test a small import through the [PoE Wiki Cargo API](https://www.poewiki.net/wiki/Path_of_Exile_Wiki:Data_query_API) if those terms allow the intended use.
- [x] Run the Windows OCR experiment on the maintainer's three Grand Heist screenshots. Compare the full frames, cropped tooltips and clipped headers.
- [ ] Extend the OCR check to rare bases with defence-related enchantments. Record Windows scaling, game resolution and language in the next in-game check.
- [ ] Verify incomplete and ambiguous scan states. Curios with clipped or obscured item names need a clear retry state. Validate quantities separately from item names.
- [x] Verify the portable scan shortcut in PoE. The maintainer reported that the scan recognized rewards and their types.
- [ ] Verify wing progress and the revised scan notice in PoE, including two identical rewards in one frame where possible.
- [ ] Verify numeric mod rolls and reviewed mod details in the in-game overlay and on a saved wing.
- [ ] Expand the mod reference to Replica Uniques and Thief's Trinkets, then to rare and experimented Curio bases. Model item level, mod tiers, variants, legacy rolls and quality where they change the valid ranges.
- [ ] Add currency totals when market data is available.
- [ ] Collect real Heist examples and ratings, then add editable rules keyed by base type and enchantment.
- [ ] Check documented poe.ninja economy coverage for reliably matched rewards. Add market estimates with source and data timestamp, and add league selection in Settings.
- [ ] Check whether market data supports roll-sensitive comparisons for specific uniques and separate those estimates from item-level prices.

## Backlog

- [ ] Replace the text labels in scan feedback with icons for Currency, Unique, Trinket, Experimental Base, Enchanted Equipment and other rewards. Keep readable labels and counts, and confirm artwork permissions before distribution.
- [ ] Investigate why the backdrop visibly spreads across the PoE window when the overlay opens. The maintainer retested Windowed and Windowed Fullscreen modes with different Windows scaling settings and still observed the issue after Windows transitions were disabled.

## Product scope

The first version helps PoE 1 Grand Heist farmers choose one reward per wing. The first scan starts a session. The overlay shows progress toward five recorded rewards and flags scans that need another attempt. The fifth reward selects the summary for the next overlay opening.

The session is a collection of individual snapshots. Each deliberate scan keypress captures one frame. Once the expected rewards are collected, the overlay can show the summary automatically using the existing scan results. A single shortcut that starts a stream and reads successive tooltips as the player moves would exceed the one-read-per-keypress limit in [GGG's overlay rules](https://www.pathofexile.com/developer/docs#policy).

## Evaluation

- Market estimates come from the selected league. Store the source and data timestamp with the estimate. Identify a rare item's base price as a base estimate when the market data covers only the base.
- The maintainer's hand-edited rules express Heist expertise. Start with rules keyed by base type and enchantment. Each rule can supply a qualitative rating and a short reason. Consider optional league-specific value ranges once real examples are available.
- Show market estimates and curated ratings with clear labels. Preserve unknown prices and ambiguous matches. Decide how to rank conflicting signals after reviewing sample reward rooms.
- Use a readily editable data file for the first rules. Decide later whether the maintainer's complete list ships with the app or stays local.

## Implemented

- The local project overview reads the documentation on each request. Its To-do controls save standard Markdown checkboxes in this file's **Next milestones** and **Backlog** sections. See [local project overview](../README.md#local-project-overview) for the start command.
- A standalone [Windows OCR experiment](../README.md#try-local-tooltip-ocr) reads a selected image and prints recognized lines.
- A manually pressed scan hotkey captures one frame of the focused PoE window. Windows OCR uses English item headers and returns word positions. The app groups visible Curio displays, reports reward type counts and wing progress in an inactive notice at the top right and shows a separate retry hint for a missing title.
- Five recorded rewards complete the current wing and save it locally. The player can finish a shorter wing manually and explicitly start the next wing. Repeated scans use item names and bases to reconcile observations. Identical rewards count separately when their Curio Displays appear together in one frame. Separate frames cannot yet distinguish identical rewards reliably, and stack sizes are excluded from matching.
- Reward details show recognized mod lines and numeric rolls with their review status. Players can confirm lines by item, including in Wing history. A clear repeat scan can update unverified lines when it identifies a single matching reward. The app preserves manually confirmed lines and leaves the mods empty when it cannot delimit a readable modifier region.
- The [starter mod reference](../data/curio-mods.en.json) is a local PoE 1 catalogue keyed by exact unique title and base. It requires an unambiguous text match, preserves the observed digits, and records the modifier ID, expected ranges, source URL and reference revision with new scans. Unknown, ambiguous and out-of-range readings remain available for manual review. A range check does not establish that the OCR read every modifier or the exact roll.
- Completed wings are stored in the versioned `wing-history.json` in Electron's user-data directory. Saving replaces the file atomically, and unreadable or unsupported history is left in place. The active wing remains in memory. Market prices are a separate milestone.
- The Electron, TypeScript and Angular prototype reports whether the scan shortcut is registered and counts activations. The maintainer verified the default Ctrl+Alt+V with Path of Exile open.
- CuriousDisplay starts in the Windows system tray. The overlay shortcut defaults to Ctrl+Space and opens a frameless, always-on-top panel with a translucent backdrop over the focused Path of Exile 1 client area. The panel can scroll when space is limited and keeps its scrollbar hidden. The tray menu shows the overlay binding's registration status and provides Settings and Quit.
- The overlay starts on Last wing. Recording another reward or completing the wing selects that page for the next overlay opening. Last wing lists the recognized titles, distinct base types and reward categories. Scan feedback displays the active overlay shortcut when the wing has results. The left sidebar lists all five pages even in compact windows. Wing history lists saved wings and their reward details.
- The Settings window edits both hotkeys and stores them under `hotkeys` in the Electron user data folder's `settings.json`. Changes apply during the current session after the modified bindings register successfully. `CURIOUSDISPLAY_OVERLAY_SHORTCUT` still takes precedence at launch and locks the overlay field during that session.
- `npm run build:exe` stages the portable Windows x64 build with Electron Builder and replaces `out/CuriousDisplay.exe` after packaging succeeds. The staging directory is removed at the end of the build. Both launch paths load the overlay and check hotkey registration before announcing the result in the tray menu and the next time PoE 1 has focus. Extend `checkStartup`'s list with asynchronous API checks once the app needs them. Current startup checks are local.
- Signing the portable Windows executable is an open task for the first downloadable release. See the [publishing checklist](PUBLISHING.md#first-downloadable-release).
- The optional `CURIOUSDISPLAY_PREVIEW_ICON` build setting applies a local ICO to the portable executable, tray and Settings window. The Heist Display Case artwork is for local evaluation. Ask GGG for written permission before distributing it.
- The startup notice measures its rendered message before it appears. Keep the measurement in an isolated world so page scripts can stay disabled.
- Use the shared `--color-*` properties in [src/styles.css](../src/styles.css) for app and overlay components. The palette uses dark neutral surfaces and a Curio-inspired gold accent. Keep the Electron startup background in sync with `--color-background`.

## Windows tray and in-game overlay checks

- [x] Start CuriousDisplay in the Windows system tray with the app window hidden. Keep the overlay out of the taskbar and provide a Quit action in the tray menu.
- [x] Open the overlay with its shortcut only while Path of Exile 1 has focus. Press the shortcut again or Esc to hide the overlay and return focus to the game. Keep CuriousDisplay running in the tray.
- [x] Verify in a display-sized borderless PoE 1 window with both apps running. Ctrl+Alt+Space opened only CuriousDisplay. The installed Awakened PoE Trade profile opened its overlay with Shift+Space. The CuriousDisplay shortcut and Esc both returned focus to PoE.
- [x] Confirm that the new Ctrl+Space default opens CuriousDisplay in the game. The maintainer reported that this worked.
- [x] Confirm that a customized scan shortcut counts activations in PoE. The maintainer verified this with Ctrl+V.
- [x] Check customized overlay and scan bindings in PoE, including dismissal, focus return and use alongside Awakened PoE Trade. The maintainer confirmed the check passed.
- [x] Verify the local preview build's sidebar and startup notice in PoE 1 and its preview icon in the Windows tray. The maintainer confirmed all three checks passed.

## Testing and CI

- Use Angular's Vitest runner and jsdom for renderer specs in `src/`. Use Vitest with mocked Electron APIs for specs in `electron/`. Run both suites with `npm test`. [Angular testing guide](https://angular.dev/guide/testing)
- The [CI workflow](../.github/workflows/ci.yml) runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` in one Node.js 24 job on Windows for pull requests targeting `main` and pushes to `main`. [GitHub Actions Node.js guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs)
- Extend the suites as the core logic lands. Cover tooltip parsing, ambiguous or incomplete OCR, session progress, repeated scans, and pricing and rating fallbacks. Use representative fixtures and mock external price requests.
- Keep native Windows hotkey and in-game capture checks manual. Consider a coverage threshold for mature modules once representative fixtures exist.

## Working with Codex

At the start of a task, read the root instructions and these notes, then inspect the working tree. Make a change that can be verified through its normal entry point. At handoff, record meaningful findings, update the changelog for user-visible changes, and state what still needs an in-game check.

The notes are tracked because future chats and contributors need the same context. Use the root [AGENTS.md](../AGENTS.md) as the entry point. See the [Codex guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md).
