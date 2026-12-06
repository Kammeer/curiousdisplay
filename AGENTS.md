# CuriousDisplay

Before starting work, read [codex/README.md](codex/README.md) and [codex/LEARNINGS.md](codex/LEARNINGS.md). Read [codex/PUBLISHING.md](codex/PUBLISHING.md) when working on game integration, data sources, assets, or releases.

- Use Electron and TypeScript for the Windows-first desktop app.
- Capture only once per manual scan keypress. Keep OCR local and keep the app independent of the game client and game files.
- Preserve the source and context of market estimates and curated Heist ratings. An ambiguous OCR match or missing price needs an explicit state.
- Keep personal screenshots, private drafts, credentials and chat transcripts out of tracked files.
- Before handing back a change, verify it through the relevant entry point and review the Markdown against the current implementation. Keep setup and usage accurate in the [README](README.md), record user-visible changes in the [changelog](CHANGELOG.md), and record decisions, current milestones and open work in [codex/README.md](codex/README.md).
- Record durable technical findings and checks in [codex/LEARNINGS.md](codex/LEARNINGS.md). Note the environment, the result and any remaining checks when they matter. Attribute in-game results reported by the maintainer.
