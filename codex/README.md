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

- The Electron, TypeScript and Angular prototype reports whether Ctrl+Alt+V is registered and counts activations. The maintainer verified the shortcut with Path of Exile open.
- Ctrl+Alt+Space toggles the existing window as an always-on-top overlay on the display under the cursor. It leaves Ctrl+Space free for the maintainer's Awakened PoE Trade binding. The renderer reports each shortcut's registration status and `CURIOUSDISPLAY_OVERLAY_SHORTCUT` overrides the overlay binding at launch. Verify toggle, Escape dismissal and focus return in PoE's Windowed Fullscreen mode.
- Use the shared `--color-*` properties in [src/styles.css](../src/styles.css) for app and overlay components. The palette uses dark neutral surfaces and a Curio-inspired gold accent. Keep the Electron startup background in sync with `--color-background`.
- Next, capture one frame per manual hotkey press and evaluate local OCR against representative Curio tooltips. Include Replica names and rare bases with defence-related enchantments. Record the display scaling, resolution and game language used in the in-game check.
- Then add wing sessions, the initial curated rules and documented poe.ninja economy coverage for items we can match confidently.

## Testing and CI

- Use Angular's Vitest runner and jsdom for renderer specs in `src/`. Use Vitest with mocked Electron APIs for specs in `electron/`. Run both suites with `npm test`. [Angular testing guide](https://angular.dev/guide/testing)
- The [CI workflow](../.github/workflows/ci.yml) runs `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` in one Node.js 24 job on Windows for pull requests targeting `main` and pushes to `main`. [GitHub Actions Node.js guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs)
- Extend the suites as the core logic lands. Cover tooltip parsing, ambiguous or incomplete OCR, session progress, repeated scans, and pricing and rating fallbacks. Use representative fixtures and mock external price requests.
- Keep native Windows hotkey and in-game capture checks manual. Consider a coverage threshold for mature modules once representative fixtures exist.

## Working with Codex

At the start of a task, read the root instructions and these notes, then inspect the working tree. Make a change that can be verified through its normal entry point. At handoff, record meaningful findings, update the changelog for user-visible changes, and state what still needs an in-game check.

The notes are tracked because future chats and contributors need the same context. Use the root [AGENTS.md](../AGENTS.md) as the entry point. See the [Codex guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md).
