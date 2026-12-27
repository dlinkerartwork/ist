# IST v1 — Month decision engine (experimental)

Input is the civil daytime date of first day of current Hijri month. Day 29 = start + 28 days. The next month starts on start + 29 or 30 days. No implicit change to active calendar.

MABIMS: Indonesia 13 sampled sites, Malaysia 5, Brunei 1, Singapore 1 or user location. At local sunset check current conjunction, apparent topocentric center altitude >=3 and geocentric elongation >=6.4. Match yields estimate 29; complete sample without match estimates 30, not proof for entire region. Incomplete data without match unresolved.

Wujudul hilal: local approximate upper limb altitude (center + angular semidiameter), conjunction before sunset. Separate historical criterion, not current Muhammadiyah policy.

KHGT: experimental coarse worldwide grid of 84 points (20° latitude, 30° longitude, +/-60°), 5/8 before UTC cutoff; PKG2 ten named America locations with sunsets after cutoff and conjunction before approximate Wellington dawn (-18°). Includes published Alaska reference point for Ramadan 1447. Not exhaustive, no exact NZ boundary or mainland mask. No qualifying witness returns unresolved, not 30 days. Do not represent as certified KHGT.

Rukyat: user-entered seen/not-seen/pending, mandatory source. No authentication. Authority: explicit date and source, 29/30 validation. Separate two-row CSV draft covers current month, next start as closing sentinel. User independently verifies and extends calendar; no automatic fallback or live feed.

References:
- https://bimasislam.kemenag.go.id/artikel/pemerintah-tetapkan-1-ramadan-1447-h-jatuh-pada-kamis-19-februari-2026
- https://dki.kemenag.go.id/berita/pemerintah-tetapkan-1-syawal-1447-h-bertepatan-21-maret-2026-zqvEE
- https://muhammadiyah.or.id/2025/10/muhammadiyah-tetapkan-awal-ramadan-1447-h-jatuh-pada-18-februari-2026/
- https://muhammadiyah.or.id/2024/05/parameter-penting-dalam-kalender-hijriyah-global-tunggal-apa-saja/
- https://muhammadiyah.or.id/2022/03/mengenal-rukyatul-hilal-imkan-rukyat-dan-wujudul-hilal/

Version v1, 10 anchors unchanged. Run node test-month-decision.cjs. Independent altitude/refraction validation, more lunations, official feed and device testing pending.

Actual reference test output (including KHGT comparison status):
```json
{"regionalRamadan":"2026-02-19","regionalSyawal":"2026-03-21","khgtRamadan":null,"khgtStatus":"unresolved","khgtRule":"no-sampled-match","alaska":{"name":"Alaska — titik rujukan maklumat 1447","lat":56.81361111111111,"lon":-158.86222222222221,"available":true,"sunset":1771386142092,"height":4.617491373691834,"elongation":8.00327365291624,"upper":4.878447293441644,"after":true,"mabims":true,"khgt":false,"wujud":true},"nzDawn":1771344374290,"wujud":30,"rukyat":"PASS","authority":"PASS","draft":"PASS","rollover":"PASS","polar":"PASS"}
```
Published KHGT Ramadan date is 2026-02-18. An unresolved result is a validation gap, not a competing calendar date.

Research correction: KHGT now uses geocentric geometric altitude rather than the previous topocentric apparent value. See [UNIVERSAL-STANDARD.md](UNIVERSAL-STANDARD.md). Prior unresolved output is historical. Geographic search remains coarse and experimental.
