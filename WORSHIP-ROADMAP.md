# IST v1 — Integrated worship system

Version locked at v1. Ten anchors unchanged. Implemented in this increment:
- Daily expansion: imsak 10 real minutes before scheduled Fajr (not start of fasting), Ishraq/start of Duha, end of first third and midpoint of scheduled Maghrib–Fajr night, fasting interval.
- Hijri calendar adapter: device Intl islamic-umalqura and islamic-civil (tabular) as estimates; user-provided authority month-start CSV, 29/30 day contiguous months, strict coverage with next month sentinel, source and location binding. No correction on imported dates, no silent fallback. Daytime dates for calendar, sunset boundary for current religious date; imported Maghrib as proxy, reference sunset labeled. No authenticated authority feed.
- Event and fasting guide: common observances, Ramadan, Monday/Thursday, white days, Tasu'a, Ashura, Arafah, six optional Shawwal days; fasting restriction supersedes recommendations on Eids and Tashriq (exceptions not adjudicated). Friday and Ramadan night guidance; Hajj/Arafah reference Saudi authority. Historical commemorations are not historical date certainties. Last nights guide from night 21, not exact Laylat al-Qadr.
- Qibla initial great-circle bearing from true north, no device compass, undefined at poles/Kaaba/antipode.
- Ibadah tab, monthly list, calendar method settings, offline packaging.

Implemented separately in [LUNAR.md](LUNAR.md): offline ephemerides, conjunction/phase times, topocentric altitude, geocentric elongation, moonset, single-site numerical screening, and basic eclipse predictions.

Pending in v1: independent validation of hilal and eclipse data, full visibility models; MABIMS regional multi-site policy, KHGT global rules, wujudul hilal and rukyat decision workflows; authenticated official calendar feeds; custom Daud tracking; special prayer windows (Eid, Friday, Tarawih with local schedules), eclipse predictions and local visibility; zakat, kurban, hajj detailed rules; calendar exports and optional alarms; Android APK and physical testing. Do not derive a religious month solely from conjunction or estimated phase. No new anchor or product version.

References: https://kemenag.go.id/nasional/penjelasan-kemenag-waktu-imsak-10-menit-sebelum-subuh-3u18r0 and https://bimasislam.kemenag.go.id/artikel/sejarah-dan-perkembangan-kriteria-hilal-mabims-dalam-penentuan-awal-bulan-hijriah . MABIMS thresholds are not implemented yet; actual official determination includes rukyat and authority decision.

Month-decision prototype: [MONTH-DECISION.md](MONTH-DECISION.md). Full geographic coverage and authenticated official feeds pending.

Special worship prototype added in [SPECIAL-WORSHIP.md](SPECIAL-WORSHIP.md); local mosque schedules, official Saudi feed, independent eclipse validation, native fasting alerts and Android remain pending.

Android source and debug build workflow added; see [ANDROID.md](ANDROID.md). Physical UAT and native background alarms pending.

Research priority before native alarms: [UNIVERSAL-STANDARD.md](UNIVERSAL-STANDARD.md). No final universal worship policy or mode yet.
