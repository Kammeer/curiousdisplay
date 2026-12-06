# Development notes

## Product scope

The first version helps PoE 1 Grand Heist farmers choose one reward per wing. A session collects the visible Curio Display tooltips the player manually scans and ends when the player opens the summary. Show how many rewards were captured and which scans need another attempt.

The session is a collection of individual snapshots. Each deliberate scan keypress captures one frame. Once the expected rewards are collected, the overlay can show the summary automatically using the existing scan results. A single shortcut that starts a stream and reads successive tooltips as the player moves would exceed the one-read-per-keypress limit in [GGG's overlay rules](https://www.pathofexile.com/developer/docs#policy).

## Evaluation

- Market estimates come from the selected league. Store the source and data timestamp with the estimate. Identify a rare item's base price as a base estimate when the market data covers only the base.
- The maintainer's hand-edited rules express Heist expertise. Start with rules keyed by base type and enchantment. Each rule can supply a qualitative rating and a short reason. Consider optional league-specific value ranges once real examples are available.
- Show market estimates and curated ratings with clear labels. Preserve unknown prices and ambiguous matches. Decide how to rank conflicting signals after reviewing sample reward rooms.
- Use a readily editable data file for the first rules. Decide later whether the maintainer's complete list ships with the app or stays local.

## First milestone

1. Verify a Windows development environment with Git and an LTS Node.js distribution that includes npm.
2. Create the Electron and TypeScript app with a dev command, a type check and a locked dependency tree.
3. Evaluate local OCR against representative Curio tooltips. Include Replica names and rare bases with defence-related enchantments.
4. Validate a manual hotkey capture in borderless PoE and display the recognized tooltip details. Record the tested display scaling, resolution and game language.
5. Add wing sessions, the initial curated rules and documented poe.ninja economy coverage for items we can match confidently.

## Working with Codex

At the start of a task, read the root instructions and these notes, then inspect the working tree. Make a change that can be verified through its normal entry point. At handoff, record meaningful findings, update the changelog for user-visible changes, and state what still needs an in-game check.

The notes are tracked because future chats and contributors need the same context. Use the root [AGENTS.md](../AGENTS.md) as the entry point. See the [Codex guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md).
