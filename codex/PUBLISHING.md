# Publishing CuriousDisplay

## Source license

The recommended starting point is MIT for the project's own code. It permits reuse, modification and distribution subject to preserving the copyright and license notice. Confirm the license and copyright holder before adding the standard LICENSE file. A public repository alone does not grant an open-source license. [MIT license](https://choosealicense.com/licenses/mit/) · [GitHub licensing guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)

If code is copied or adapted from another project, check its license and retain the notices it requires. Keep external data, artwork and screenshots out of the license grant for the project's own code. Check redistribution rights before including third-party material in the repository or installer.

## Game integration and market data

- Keep CuriousDisplay independent of the game client. Use one screen capture per manual scan keypress and explain what is captured. Player movement and item selection stay in the game. Keep GGG's third-party notice visible in public project material and in the app. [GGG third-party policy](https://www.pathofexile.com/developer/docs#policy)
- Use documented public poe.ninja economy endpoints and follow the usage guidelines. Cache per league and category, handle stale or unavailable data, and verify coverage before promising a price for a reward type. Check the terms before redistributing snapshots. [poe.ninja API](https://poe.ninja/docs/api) · [poe.ninja terms](https://poe.ninja/terms/)

## First downloadable release

- Process scans locally. Explain capture, retention and network requests in the release documentation based on what the app actually does. Review screenshot fixtures for personal information and permission to publish.
- Keep the Electron renderer isolated and sandboxed, with Node integration disabled and a narrow validated IPC interface via preload. [Electron security guide](https://www.electronjs.org/docs/latest/tutorial/security)
- Build and test the installer on Windows. Decide how to sign releases when packaging is ready. Publish the release from a version tag with build instructions and the matching changelog.
