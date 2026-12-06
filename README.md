# CuriousDisplay

CuriousDisplay is a planned Windows desktop overlay for Path of Exile 1 players who farm Grand Heists. It helps you compare the rewards in a wing before choosing a Curio Display.

## Planned workflow

1. Start a scan session when you enter the reward room.
2. Hover each reward and press the scan hotkey once to capture its visible tooltip. The overlay confirms the match or asks you to retry.
3. Finish the session to see a ranked summary of the scanned rewards, with estimated prices and short explanations for noteworthy items.

CuriousDisplay will use poe.ninja for league-specific market estimates where available. A hand-maintained Heist rule list will evaluate combinations of base type and enchantment. For example, a Twilight Regalia with a defence-related enchant can receive a higher rating than a less desirable base with the same enchant. The overlay will label the source and uncertainty of each estimate. Items can receive a qualitative rating even when market data is unavailable.

## Status

Early planning. The desktop app and installer are pending. The intended stack is Electron and TypeScript, with local OCR and a first prototype for Windows in borderless windowed mode.

The [development notes](codex/README.md) describe the first milestone and open decisions. The [changelog](CHANGELOG.md) tracks project changes.

## Third-party notice

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

The project is designed as a standalone application. Each manual scan hotkey captures one screenshot for local recognition. The player controls movement and reward selection. See the [Grinding Gear Games third-party policy](https://www.pathofexile.com/developer/docs#policy).

Market data is planned through the [documented poe.ninja economy API](https://poe.ninja/docs/api), subject to its [terms](https://poe.ninja/terms/).

## License

The project is intended to be open source. License selection is pending.
