# IST v1 — Universal standard research (draft, not normative)
Research only. No final UHS angles, no UHC replacement of active regional calendar, no religious endorsement. Existing prayer settings, ten anchors, alarm and calendar choices unchanged. Experimental KHGT screen now uses geocentric geometric lunar center altitude (not topocentric apparent) for its 5-degree criterion. Other lunar methods retain existing definitions pending validation.

## Principles and layers
- UTC physical instant, local civil date IANA timezone or explicit offset. Reproducibility requires coordinates, elevation/terrain assumptions, ephemeris revision, time-scale conversion and policy identifier.
- Astronomical facts: distinguish geometric/apparent, geocentric/topocentric, center/limb; record refraction, horizon dip, elevation, rounding and uncertainty. Solar model NOAA/Meeus approximation; lunar model Astronomy Engine 2.1.19. Cross-model agreement is not observational validation.
- Worship policy: Fajr/sunset/twilight, Asr shadow factor, offsets, reference-latitude fallback; distinguish actual phenomenon from estimated proxy. Qur'an 17:78, 2:187, 2:189, 9:36, 10:5; Sahih Muslim 612. Scriptural phenomena are not numerical angles. Consult qualified scholars.
- IST mapping: fixed anchors 01:00,04:00,05:30,06:00,11:45,12:00,15:00,17:30,18:00,19:00; piecewise linear between strictly ordered instants. Civil midnight is not automatically IST midnight or Hijri sunset. Different policy inputs imply different clock rates at identical location/UTC. Missing phenomena explicitly marked. UTC alarms separate from display.
- Calendar: civil daytime Hijri date labels vs local worship-night boundary; global policy needs exact date-line/cutoff, spatial coverage, month continuity and authority provenance. KHGT 5/8 and PKG1/2 currently sampled only; MABIMS 3/6.4 with regional authority workflow. Conjunction alone does not certify start.

## Research candidates (not defaults)
Compare Fajr 15,18,19.5,20 degrees; Isha 15,17,17.5,18 and timed intervals; Asr factors 1 and 2; sunrise/set nominal center -0.833°, Dhuhr after transit, elevation/refraction and explicit margins. High latitudes strict unavailable vs angle/seventh and reference 45°; latter is a policy proxy, not physical sunset. Existing solver requires all five prayers on one civil date, a limitation at high latitudes and unusual zones. Need cross-midnight/DST studies. No numerical averages used to select a religious criterion. IST is local phase time, not a globally simultaneous clock.

## Sources
- https://quran.com/17/78 ; https://quran.com/2/187 ; https://quran.com/2/189 ; https://sunnah.com/muslim:612e
- https://kemenag.go.id/nasional/kriteria-waktu-subuh-20-derajat-benar-secara-fikih-dan-sains-qq3pfh
- https://hpt.muhammadiyah.or.id/chat/46e9c593-a1d5-4d9e-84b6-ad7d00b23b76 (Munas XXXI -18; retrieve original decision for review)
- https://praytimes.org/docs/methods ; https://praytimes.org/docs/calculation
- https://gml.noaa.gov/grad/solcalc/calcdetails.html
- https://bimasislam.kemenag.go.id/artikel/sejarah-dan-perkembangan-kriteria-hilal-mabims-dalam-penentuan-awal-bulan-hijriah
- https://muhammadiyah.or.id/2024/05/parameter-penting-dalam-kalender-hijriyah-global-tunggal-apa-saja/
- https://muhammadiyah.or.id/2026/01/mengapa-1-ramadan-1447-h-jatuh-pada-18-februari-2026-ini-penjelasan-majelis-tarjih-pp-muhammadiyah/ (geocentric Alaska)
- https://muhammadiyah.or.id/2026/02/mengapa-muhammadiyah-menetapkan-awal-ramadan-1447-pada-18-februari-2026/ (5°23′01″, elongation 8°00′06″)
- https://muhammadiyah.or.id/2026/03/berdasarkan-kalender-hijriah-global-tunggal-1-syawal-1447-h-jatuh-pada-20-maret-2026/ (explicit geocentric altitude)

## Measured initial audit (2026-12-28)
Run node test-universal-research.cjs. Four seasonal dates per year, 2000–2099, six locations. Fajr 18 vs 20, Isha 18, Asr 1, zero margin/offsets; strict vs reference 45. Not full daily or global validation. JS harness: 2400 day-locations; strict 1700 valid, 700 unavailable; reference 2400 valid, 1200 reference schedules; 24000 anchors; 1665 paired angle comparisons. 48 low-latitude cross-engine sunset comparisons, max 0.071846 min, mean 0.023979 min, not observations. Delta minutes ranges: Semarang 8–10; Makkah 8–11; London 13–15; Tromso 57–97; Sydney 9–15. Pole no strict results. Alaska altitude topocentric geometric 4.441581°, apparent 4.617491°, geocentric geometric 5.393015°, apparent 5.545204°; elongation 8.003274°. Benchmark 5.383611°. KHGT now estimates 18 Feb 2026 via PKG2 sample; regional MABIMS Ramadan 19 Feb and Syawal 21 Mar unchanged. This is a targeted reproduction, not blind validation.

## Gates before universal mode
1. Full daily multi-location century run, explicit failure classifications, unusual civil zones, DST, cross-midnight and moving observers.
2. Compare original published schedules and observed twilight/solar events across regions/seasons. Existing short CSV fixtures require provenance verification. Cross-model agreement is not field observation.
3. Full KHGT geographic search, land mask, exact NZ boundary, documented convention, multi-lunation independent regression; no inference of global absence from negative samples.
4. Publish candidate policy/test data with independent astronomy and fiqh review. Only activate separate universal mode after user approval. Regional modes and product v1 preserved.

Daily century audit infrastructure: [CENTURY-VALIDATION.md](CENTURY-VALIDATION.md). Completion requires merged run evidence; no universal policy selection yet.

Twilight research and observation ingestion: [TWILIGHT-RESEARCH.md](TWILIGHT-RESEARCH.md). Literature review and geometric simulations only; no field dataset or universal angle selected.

Clock stability research: [CLOCK-STABILITY.md](CLOCK-STABILITY.md). Fixed-anchor feasibility limits and optional-anchor subset experiment; no universal policy selected.

Published observation evidence audit and Asr/polar comparison: [HISAB-VALIDATION.md](HISAB-VALIDATION.md). Field-validation gate remains open; polar shadow solver correction required; no final policy selected.

Non-normative candidate C1 and controlled policy sensitivity audit: [IST-UHS-CANDIDATE.md](IST-UHS-CANDIDATE.md). No universal profile activation; observation and approval gates remain open.

Universal Hijri validation research: [UHC-VALIDATION.md](UHC-VALIDATION.md). Century conjunction sequence is not a century calendar validation; negative samples unresolved.

Global calendar decision research: [GLOBAL-CALENDAR.md](GLOBAL-CALENDAR.md). Positive evidence and provisional dates distinguished; century workflow pending verification.

IST-UHC C1 companion candidate: [IST-UHC-CANDIDATE.md](IST-UHC-CANDIDATE.md). Century sampled decisions completed; numbered candidate century report requires new run. Production gate remains blocked.

Integrated C1 specification and executable research contract: [IST-UNIVERSAL-SPEC.md](IST-UNIVERSAL-SPEC.md). No activation or policy approval.
