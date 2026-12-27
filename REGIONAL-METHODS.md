# IST v1 — Regional prayer methods (Step 06)

These are parameter presets, not certified official timetables. Fajr/Isha depression angles: Kemenag 20/18, MWL 18/17, ISNA legacy 15/15, Egypt 19.5/17.5, Karachi 18/18, JAKIM 18/18, MUIS 20/18. Umm al-Qura Fajr 18.5, Isha 90 minutes after astronomical sunset, or 120 minutes (manual Ramadan preset). The 120-minute setting applies to every calculated date until changed, including exports; do not export mixed Ramadan/non-Ramadan months under one preset as if official. Margins and per-prayer offsets are applied separately after raw calculation, so independent offsets can change the final Maghrib–Isha interval. The profile is changed to Custom when angle or interval parameters no longer match; the Asr factor and margins are intentionally independent. No automatic religious method selection. Existing users retain their numeric settings.

Sources:
- https://praytimes.org/docs/methods
- https://fiqhcouncil.org/the-suggested-calculation-method-for-fajr-and-isha/
- https://jupem.gov.my/ms/info-semasa/pengumuman/18 (Malaysia Fajr update)
- https://www.muftiselangor.gov.my/taudhih/15-taudhih-al-falak-fajar-sadiq-dalam-menentukan-permulaan-waktu-solat-subuh/
- https://jurnalbimasislam.kemenag.go.id/index.php/jbi/article/view/166

The same existing global estimation rules apply. A fixed Isha interval is not replaced with an angle; missing sunset requires reference mode. Invalid or overlapping schedules remain unavailable. Profile ID and interval are exported to CSV; the profile label is exported to ICS. Official timetable import and independent comparisons are still pending.

Tests: node test-engine.cjs; node test-global.cjs; node test-regional.cjs. No version bump.
