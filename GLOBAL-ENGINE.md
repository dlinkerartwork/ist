# IST v1 — Global engine development

Implemented: strict (default), missing twilight estimation by angle/60 or one seventh of the actual adjacent night, and optional reference latitude (all five prayers throughout the year above the selected absolute latitude, default 45 degrees). The reference uses the same longitude, civil zone and hemisphere. Each prayer is tagged solar/angle/seventh/reference. This is an experimental convention, not an approved universal religious timetable. No fallback silently activates. Local schedules crossing the civil date boundary may still be rejected, as are invalid zone/coordinate combinations.

Run Node.js 22:
    node test-engine.cjs
    node test-global.cjs

Local test run: 22 locations, 8,030 location-days, 40,150 mapped anchors, including 12,775 estimated anchors. Regression: 21,500 mapped anchors in strict mode. These counts measure the mapping algorithm, not the accuracy of prayer times against official schedules. Reference mode tested for the full 2026 year; angle/seventh tested for London on the June solstice. Official timetable overrides and religious review remain pending. No version bump or release tag.

Open index.html for a preview; serve via localhost or HTTPS for PWA. START-WINDOWS.bat requires Python. Android install requires HTTPS hosting. Background alarms still not guaranteed. The standalone mobile preview passed DOM interaction tests; PWA installation and service-worker tests remain pending.
