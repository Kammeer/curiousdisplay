# CuriousDisplay

Before starting work, read [codex/README.md](codex/README.md) and [codex/LEARNINGS.md](codex/LEARNINGS.md). Read [codex/PUBLISHING.md](codex/PUBLISHING.md) when working on game integration, data sources, assets, or releases.

- Use Electron and TypeScript for the Windows-first desktop app.
- Capture only once per manual scan keypress. Keep OCR local and keep the app independent of the game client and game files.
- Preserve the source and context of market estimates and curated Heist ratings. An ambiguous OCR match or missing price needs an explicit state.
- Keep personal screenshots, private drafts, credentials and chat transcripts out of tracked files.
- Verify changes through the relevant entry point before handing them back. Record user-visible changes in the [changelog](CHANGELOG.md) and durable technical findings in [codex/LEARNINGS.md](codex/LEARNINGS.md). Update the project notes when decisions or milestones change.
