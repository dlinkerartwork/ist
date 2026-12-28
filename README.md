# IST Clock — Islamic Solar Time

**Version: v1 (development; no version bump or release tag without owner approval).**

IST is an experimental local time display anchored to prayer times. It is not a replacement for UTC, a device system clock, or an official religious timetable.

## Fixed IST anchors

| Prayer | IST |
| --- | --- |
| Fajr / Subuh | 04:00 |
| Dhuhr / Zuhur | 12:00 |
| Asr / Asar | 15:00 |
| Maghrib / Magrib | 18:00 |
| Isha / Isya | 19:00 |

Interpolate monotonically between up to ten valid anchors, including five optional solar/worship markers documented in [TEN-ANCHORS.md](TEN-ANCHORS.md). The original five prayer labels remain fixed. IST units are elastic; UTC timestamps remain the canonical values for alarms, calendars and storage. IST is local, not simultaneous worldwide.

## Global support — implementation and roadmap

- Ordinary locations: compute solar events for latitude, longitude, date and configurable local prayer calculation method; support IANA time zones, DST and manual offsets.
- High latitudes with sunrise and sunset but missing twilight: support explicitly selected angle-based night fraction, one-seventh night, or an approved local timetable. Use actual adjacent sunset/sunrise instants; verify that Isha precedes next Fajr.
- Polar day/night or missing other required events: support a selected reference latitude/city or a locally approved timetable. No silent fallback; display the method and mark estimated anchors. Exact pole/reference rules require separate validation and religious review.
- Offer regional profiles, Asr shadow factor, per-prayer offsets and official schedule override. Do not claim that one method is universally accepted.
- If no valid ordered five-prayer schedule exists, show unavailable rather than fabricate times.
- Location and calculation profile changes may shift displayed IST. Keep system time and local civil date visible; travel/DST/date-line edge cases must be tested.
- Aim for offline operation with locally stored settings and configurable language.

## Acceptance criteria

- All five valid anchors map exactly to their fixed IST labels.
- Strictly monotonic interpolation across consecutive days for a fixed location/profile, including DST transitions.
- Test equator, both hemispheres, extreme latitudes, polar seasons, UTC+14/UTC-12 and fractional time zones.
- Distinguish observed/calculated, estimated, and authority-provided times; reject overlapping or missing anchors.
- Cross-check against published local prayer schedules before claiming accuracy.
- Windows and Android installable PWA first; native installers and background alarms require device testing.

## Status

The v1 global engine and PWA are implemented; see [GLOBAL-ENGINE.md](GLOBAL-ENGINE.md) and [REGIONAL-METHODS.md](REGIONAL-METHODS.md). Regional parameter presets and fixed Isha intervals are available. Open index.html for a local preview, or serve the repository via localhost or HTTPS for PWA installation. Run `node test-engine.cjs` `node test-global.cjs`, and `node test-regional.cjs`. CSV timetable import and an initial official-schedule comparison are available; see [ACCURACY.md](ACCURACY.md). Windows desktop shell and unsigned installer workflow are available; see [WINDOWS.md](WINDOWS.md). Optional Duha, Tahajud and Witir windows are described in [SUNNAH.md](SUNNAH.md); solar markers and caution windows in [PRAYER-RESTRICTIONS.md](PRAYER-RESTRICTIONS.md). The global algorithm is experimental; broader validation, religious review, installed PWA testing and native device validation remain pending. Preserve v1 while iterating.

## References

- [Prayer Times Calculation](https://praytimes.org/docs/calculation)
- [International Astronomical Center — high latitude prayer times](https://astronomycenter.net/latitude.html?l=en)
- [Fiqh Council of North America — Fajr and Isha](https://fiqhcouncil.org/the-suggested-calculation-method-for-fajr-and-isha/)
- [Kemenag prayer timetable](https://sihat.kemenag.go.id/jadwal-salat)

## Integrated worship roadmap

See [WORSHIP-ROADMAP.md](WORSHIP-ROADMAP.md) for daily markers, Hijri calendar and imported month starts, events, fasting guide and qibla. Offline lunar astronomy and basic eclipse predictions are implemented in [LUNAR.md](LUNAR.md); full regional/global hilal decisions remain pending.

See [MONTH-DECISION.md](MONTH-DECISION.md) for experimental regional and KHGT sampling, wujudul hilal, reported rukyat and authority decisions. No automatic official month determination.

See [SPECIAL-WORSHIP.md](SPECIAL-WORSHIP.md) for special prayer guides, Eid/fitrah/qurban, Saudi Hajj dates, fasting plan export and eclipse visibility estimates.

Android development build: [ANDROID.md](ANDROID.md). Native Java/WebView shell, bundled IST assets, debug APK CI. Background alarm and production signing pending.

Universal standard research draft and century seasonal audit: [UNIVERSAL-STANDARD.md](UNIVERSAL-STANDARD.md). Existing regional prayer and calendar defaults unchanged.

Global century validation: [CENTURY-VALIDATION.md](CENTURY-VALIDATION.md), daily sharded audit of 100 test sites.

Twilight research: [TWILIGHT-RESEARCH.md](TWILIGHT-RESEARCH.md); candidate angle simulation and provenance-aware observation comparison, separate from production schedules.

Clock stability diagnostics and research-only anchor subset experiment: [CLOCK-STABILITY.md](CLOCK-STABILITY.md). Production interpolation and prayer times unchanged.

Hisab evidence audit: [HISAB-VALIDATION.md](HISAB-VALIDATION.md), published derived-angle data, Asr cross-engine geometry and high-latitude policy comparison. Known polar Asr solver limitation; no production changes.

Experimental Universal Hisab Standard C1: [IST-UHS-CANDIDATE.md](IST-UHS-CANDIDATE.md). Research comparison only; not an active profile.

Universal Hijri research: [UHC-VALIDATION.md](UHC-VALIDATION.md). Independent phase comparison, global UTC grid, empirical visibility and month-chain audit; no active calendar changes.

Global calendar decision research: [GLOBAL-CALENDAR.md](GLOBAL-CALENDAR.md); pinned land mask and adaptive sampled UTC search. No active calendar change.

Research-only IST-UHC C1: [IST-UHC-CANDIDATE.md](IST-UHC-CANDIDATE.md). Numbered provisional calendar with explicit source status and local sunset lookup; no activation.

Integrated research specification: [IST-UNIVERSAL-SPEC.md](IST-UNIVERSAL-SPEC.md) (UTS/UHS/UHC C1, isolated preview contract, production blocked).

Universal C1 experimental tab (offline, isolated from regional settings and alarms): [UNIVERSAL-PREVIEW.md](UNIVERSAL-PREVIEW.md).

Candidate technical validation and separate C1 century audit: [UNIVERSAL-VALIDATION.md](UNIVERSAL-VALIDATION.md). Research-only; production gate remains blocked.

Automatic foreground location (Android/web): [LOCATION.md](LOCATION.md). Opt-in, offline retained fix, import safety; geographic timezone lookup pending.

Offline approximate timezone lookup and reference places: [GEOGRAPHIC-TIMEZONE.md](GEOGRAPHIC-TIMEZONE.md).

Android native regional prayer reminders (bounded offline plan, exact-alarm permission): [NATIVE-ALARM.md](NATIVE-ALARM.md). Full azan playback and physical-device testing pending.

Android offline per-prayer audio and separate pre/entry reminders: [AZAN-AUDIO.md](AZAN-AUDIO.md).
Windows offline per-prayer audio while running in tray: [WINDOWS-AZAN.md](WINDOWS-AZAN.md).

Opt-in Android travel session with bounded regional alarms: [BACKGROUND-LOCATION.md](BACKGROUND-LOCATION.md).

Widget and local device integration: [DEVICE-INTEGRATION.md](DEVICE-INTEGRATION.md). No cloud API or universal production activation.

Local SDK/API commands: `npm run sdk:snapshot -- examples/sdk-settings.json` and optional authenticated loopback API `npm run sdk:serve -- examples/sdk-settings.json`. See DEVICE-INTEGRATION.md for token setup and limits.

Precise location picker, Windows location estimate and local transfer code: [PRECISE-LOCATION.md](PRECISE-LOCATION.md).

Offline map, city search and QR location transfer: [LOCATION-QR.md](LOCATION-QR.md).
Default Subuh/general azan support and original asset installation: [DEFAULT-AZAN.md](DEFAULT-AZAN.md).

Selected transparent IST Clock logo, Windows executable resource settings and Android launcher asset wiring: [BRANDING.md](BRANDING.md). Original icon and MP3 binaries must be installed together from the supplied asset overlay; strict verification: `npm run test:release-assets`.

Global offline settlement packs: [GLOBAL-GEOGRAPHY.md](GLOBAL-GEOGRAPHY.md). Existing city search, GPS, network, QR and map stay available.

The native EXE/APK distribution pipeline is now [Global Installer Builds](.github/workflows/global-installers.yml), embedding all GeoNames country databases; see GLOBAL-GEOGRAPHY.md.

Security warning investigation and manual official signing: [OFFICIAL-SIGNING.md](OFFICIAL-SIGNING.md). Do not bypass browser malware warnings or treat successful builds as a malware clearance.
