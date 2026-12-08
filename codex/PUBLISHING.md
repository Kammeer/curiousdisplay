# Publishing CuriousDisplay

## Source license

The project's own software and accompanying documentation are available under the [MIT License](../LICENSE), with Kammer named in the copyright notice.

If code is copied or adapted from another project, check its license and retain the notices it requires. Keep external data, artwork and screenshots out of the license grant for the project's own code. Check redistribution rights before including third-party material in the repository or installer.

The curated Heist list is planned as a local user file. Its publication and licensing are open decisions. If Kammer publishes the original ratings and notes as a separate dataset, CC BY 4.0 is an option for reuse with attribution. Record the chosen dataset license and its scope alongside the file and in the root README. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Game integration and market data

- Keep CuriousDisplay independent of the game client. Use one screen capture per manual scan keypress and explain what is captured. Player movement and item selection stay in the game. Keep GGG's third-party notice visible in public project material and in the app. [GGG third-party policy](https://www.pathofexile.com/developer/docs#policy)
- Use documented public poe.ninja economy endpoints and follow the usage guidelines. Cache per league and category, handle stale or unavailable data, and verify coverage before promising a price for a reward type. Check the terms before redistributing snapshots. [poe.ninja API](https://poe.ninja/docs/api) · [poe.ninja terms](https://poe.ninja/terms/)
- The local mod reference records the source for each manually verified item and its ranges. Establish provenance and redistribution terms for a bulk catalogue before distributing one. [GGG documented resources](https://www.pathofexile.com/developer/docs#available-resources)

## First downloadable release

- Process scans locally. Explain capture, retention and network requests in the release documentation based on what the app actually does. Review screenshot fixtures for personal information and permission to publish.
- Keep the Electron renderer isolated and sandboxed, with Node integration disabled and a narrow validated IPC interface via preload. [Electron security guide](https://www.electronjs.org/docs/latest/tutorial/security)
- `npm run build:exe` produces the unsigned portable Windows x64 executable for local testing. Publish the release from a version tag with build instructions and the matching changelog.
- [ ] Sign the portable Windows executable and verify its Authenticode signature before publishing the first downloadable release.
