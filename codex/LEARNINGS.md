# Learnings

## 2026-12-06

- Verified the Electron and Angular prototype on Windows with Node.js 24.23.0. Ctrl+Alt+V was registered and incremented the rendered counter while a separate window had focus. The maintainer also confirmed the counter increased while Path of Exile was open. The display mode was not recorded. In-game capture and OCR still need verification.
- Awakened PoE Trade uses Electron for hotkeys and overlays, Vue for the interface, and clipboard text for item data. The Curio Display prototype should evaluate OCR because the existing Heist Price Checker reports that those rewards cannot be read through the standard item-copy flow. CuriousDisplay's own capture and recognition still need an in-game test. [Awakened PoE Trade FAQ](https://github.com/SnosMe/awakened-poe-trade/blob/master/docs/faq.md) · [Heist Price Checker](https://github.com/z3r0pointflux/heist-price-checker)
- A rare item's base and enchantment can matter together. The initial counterexample for rule design is a Twilight Regalia and a less desirable base with the same defence-related enchant. The maintainer will provide real examples and ratings.
- Reviewed GGG's one-capture-per-manual-keypress rule and poe.ninja's documented economy API. API category coverage and matching for Heist rewards still need verification. [GGG policy](https://www.pathofexile.com/developer/docs#policy) · [poe.ninja API](https://poe.ninja/docs/api)
