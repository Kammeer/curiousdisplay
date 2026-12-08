# CuriousDisplay

Before starting work, read [codex/README.md](codex/README.md) and [codex/LEARNINGS.md](codex/LEARNINGS.md). Read [codex/PUBLISHING.md](codex/PUBLISHING.md) when working on game integration, data sources, assets, or releases.

- Use Electron and TypeScript for the Windows-first desktop app.
- Capture only once per manual scan keypress. Keep OCR local and keep the app independent of the game client and game files.
- Preserve the source and context of market estimates and curated Heist ratings. An ambiguous OCR match or missing price needs an explicit state.
- Keep personal screenshots, private drafts, credentials and chat transcripts out of tracked files.
- Read the **Next milestones** and **Backlog** checklists in [codex/README.md](codex/README.md) as the current shared project To-dos. The local project overview writes to those checklists. Preserve user-entered tasks and update their status when the work is verified.
- Use the maintainer's primary checkout for the editor, local project overview and private OCR fixtures. Keep these entry points together when starting a focused branch.
- Start each focused change from current `main` on a short-lived branch. Keep pull requests small enough to review and merge quickly.
- When opening a CuriousDisplay pull request, request a review from `Kammeer` if GitHub allows it. A pull request opened under `Kammeer` appears under their own pull requests.
- Before handing back a change, verify it through the relevant entry point and review the Markdown against the current implementation. Keep setup and usage accurate in the [README](README.md), record user-visible changes in the [changelog](CHANGELOG.md), and record decisions, current milestones and open work in [codex/README.md](codex/README.md).
- After changes to the desktop app, including layout, behavior, dependencies, and packaging, run `npm run build:exe` before handoff so the maintainer can test the current build directly. Verify that `out/CuriousDisplay.exe` was replaced and include its path in the handoff. Documentation-only and test-only changes can skip the portable build.
- Record durable technical findings and checks in [codex/LEARNINGS.md](codex/LEARNINGS.md). Note the environment, the result and any remaining checks when they matter. Attribute in-game results reported by the maintainer.
