# IST v1 — Default azan assets
Android and Windows select assets/azan/Adzan_Subuh.mp3 for slot 0 (Subuh); assets/azan/Adzan.mp3 for slots 1–4. Existing user-imported audio always takes precedence. Removing the override returns to the bundled file without changing per-slot volume. A configured source at volume 0 stays silent (no default fallback). Pre-prayer notifications never play full azan. Alarm remains user-enabled, with pre+entry default on for native clients unless a user explicitly saved off. Existing off preference still means pre-only when lead >0. With lead 0, enabled alarm delivers at entry. Web/PWA audio behavior unchanged. Offline, no automatic download and no modified recordings. System silent/DND, exact alarm and notification safeguards remain.
## Asset installation pending
The source-code connector cannot directly read conversation binary attachments. The two original MP3s supplied by the project owner must be copied into the repository (not renamed or transcoded), then committed:
- assets/azan/Adzan.mp3 — 1423360 bytes; SHA256 43ade766272ff9c89c86908959df6ddd7f3a34961897caf09f965a3841e1bcd2
- assets/azan/Adzan_Subuh.mp3 — 706744 bytes; SHA256 29b076d0e0eb2b279768d3e7a7787144131435400be2ddc3ed00049d60e2db34
Both were decoded successfully with ffmpeg in the attachment environment. The project owner has explicitly confirmed that both recordings may be freely distributed. Without these two files, the application retains custom audio and standard notification fallback; no bundled audio is claimed. Android Gradle sync and Electron package include the asset directory when supplied. No version bump or release.

## Verification
Run `npm run test:azan-assets` after copying both files. This deliberately fails if originals are absent or checksums differ. Normal CI verifies both-or-neither, selection and missing fallback, and prints pending if assets are absent. Android APK verification compares contained MP3 hashes when present; emulator metadata test checks both recordings when packaged, never plays synthetic alarm azan. Windows smoke checks actual Chromium MP3 metadata when available. Physical playback still needs UAT.

The browser-only asset import workflow documented in BRANDING.md installs these exact originals from the approved ZIP and requests new Android and Windows builds after strict verification.
