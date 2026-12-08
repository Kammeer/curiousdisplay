# Changelog

## Unreleased

- Added a sourced reference for three replica uniques to correct small OCR text errors, check roll ranges and highlight readings that need review.
- Added scanned mod lines and numeric rolls to reward details, with manual verification per item.
- Saved completed wings as local JSON and made their reward details available in Wing history across restarts.
- Added a manual single-frame Curio scan with local OCR and a top-right overlay showing the number of detected rewards by type.
- Separated scan results from retry hints and added progress toward five rewards, a wing summary and controls for finishing a wing or starting the next one.
- Linked scan feedback to the live Last wing result list, which shows item titles, base types and reward categories before the wing is complete.
- Added a local project overview that reads the documentation and saves added or completed To-dos to the Markdown checklists.
- Added a local Windows OCR experiment for testing saved tooltip images.
- The OCR experiment now reports when it finds no readable text in an image.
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
