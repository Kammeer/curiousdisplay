# Changelog

## Unreleased

- Added an opt-in local icon preview for the portable executable, system tray and Settings window.
- Moved the overlay navigation to a left sidebar and made the startup notice fit its message.
- Expanded the in-game overlay into a larger panel with navigation for Last wing, Wing history, Shortcuts, About, and Legal notice. The wing views show empty states.
- Disabled Windows opening transitions for the in-game overlay.
- The portable build replaces `out/CuriousDisplay.exe` after packaging and removes its staging files.
- The frameless in-game overlay dims the game view while open and hides the panel's scrollbar.
- Added a tray Settings window for changing and saving the overlay and scan shortcuts. Changes apply immediately and persist across restarts.
- Added a portable Windows executable and startup checks. CuriousDisplay shows the result in PoE without taking focus and keeps the status in the tray menu.
- CuriousDisplay starts in the Windows system tray. Ctrl+Space opens the overlay on the active Path of Exile 1 display. Press the shortcut again or press Esc to return focus to the game. The tray menu shows the overlay shortcut status and lets you quit.
- Applied a darker shared palette with a gold accent to the app window and overlay.
- Added Vitest integration tests for the hotkey UI and Electron IPC, and a Windows GitHub Actions workflow for type-checking, testing and building.
- Added an Electron and Angular prototype that reports registration and activations for the global Ctrl+Alt+V shortcut.
- Added the MIT License for CuriousDisplay's software and accompanying documentation.
- Specified automatic display of the wing summary after five confirmed scans.
- Documented the Grand Heist scan workflow and the planned combination of market prices and curated Heist ratings.
- Added repository instructions, project notes and publishing guidance for development with Codex.
