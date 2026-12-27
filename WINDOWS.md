# IST Clock v1 — Windows desktop (Step 08)

Electron desktop wrapper reuses the existing PWA UI and shared engine. Windows x64 NSIS installer, per-user installation, Start menu and desktop shortcuts. Product label remains v1; package metadata 1.0.0 is required by npm/NSIS and is not a new release or tag.

## Build
Install Node.js 22 on a development PC, then run:
    npm install
    npm test
    npm start
    npm run build:windows

The packaged app includes Chromium/Node and requires neither Python, Node.js nor an external browser on the end user's computer. Windows Actions builds an unsigned installer as an artifact (not a release). No lockfile yet; direct dependencies are pinned, transitive dependencies not locked. Signing and real-device installation testing remain pending.

## Operation
- Close the window to hide in the system tray. Double-click tray icon to restore.
- Tray menu: Open, start at Windows login (opt-in, installed build only), test notification, exit completely.
- Native notifications are scheduled in the main process using UTC prayer timestamps and the same validated settings as the renderer. Notifications depend on Windows notification permissions/focus settings. No notification when app exits or PC is off. Resume catches only events within the last 2 minutes; older missed events are intentionally not replayed. Native azan audio and closed-app OS scheduling are deferred to Step 10.
- Location preset/manual, regional/global calculation and imported CSV are available offline. GPS disabled in desktop shell; no online location service. External HTTPS documentation links open the system browser. Network requests in the embedded renderer are blocked.
- Context-isolated sandbox, no Node in renderer, narrow validated IPC.
- Smoke test verifies loaded renderer and engine, not actual tray or toast delivery. Verify tray, autostart, installer/uninstaller, notifications, offline operation and sleep/resume on a real Windows machine before release.
