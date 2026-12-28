# IST v1 — Universal Twilight Research (non-normative)

## Evidence review
USNO computational geometric Sun center twilight limits 6/12/18 degrees are conventions, not automatically religious thresholds. Sahih Muslim 1094c distinguishes horizontal true dawn from vertical false dawn; Muslim 612 describes prayer periods. Red and white twilight endings must be separate labels. No universal fixed angle is established by these sources.

Reviewed public landing-page abstracts and authority statements, not raw measurement series:
- Kemenag: https://bimasislam.kemenag.go.id/artikel/kemenag-jelaskan-fakta-ilmiah-dan-fikih-di-balik-penetapan-waktu-subuh-indonesia — reports repeated 19–20-degree detections at several sites; policy 20.
- https://iopscience.iop.org/article/10.1088/1742-6596/1523/1/012007 — 83 moonless photometer measurements at five Indonesian sites, 2011–2018, recommends 18.5 degrees for Fajr.
- https://journal.uinsgd.ac.id/index.php/asy-syariah/article/view/45366 — three Indonesian climate types, image analysis around 19 degrees; SQM more variable.
- https://eudl.eu/doi/10.4108/eai.2-10-2018.2295598 — reports 15–18 degrees in SQM study.
- https://knova.um.edu.my/research_publications_2011_2015/2082/ — Malaysian single-site Isha observations, reported annual averages 17.3–19.5 degrees.
- https://journal.ummat.ac.id/index.php/orbita/article/view/11363 — 12 days of dusk photometry, earliest/latest reported solar depression 16°22′17″ to 17°28′47″; photometric darkening not independently confirmed red-shafaq disappearance.
- https://uijournal.usim.edu.my/index.php/uij/article/view/269 — multi-country SQM research reports shallower twilight thresholds; do not pool incompatible definitions.
- https://hpt.muhammadiyah.or.id/wiki/putusan/tanfidz-waktu-subuh-2025 — Muhammadiyah 18-degree policy and prior observations.
- https://aa.usno.navy.mil/faq/RST_defs ; https://sunnah.com/muslim:1094c ; https://sunnah.com/muslim:612e

These are heterogeneous reported results, not a meta-analysis. No source timestamps or individual measurements transcribed. No fabricated field records; template empty. Raw observation archive acquisition, method review and independent validation pending.

## Reproducible simulation
research/twilight.cjs uses existing unrounded solar solver with 6, 12–21 and 18.5 degrees, no policy margins, no estimate or angle fallback; dawn/dusk separately. 10 sites × 4 seasonal dates 2026, 960 candidate crossings. Missing crossings stay null. Cross-check available roots with Astronomy Engine geometric topocentric altitude at elevation zero; independent code, not observational evidence. Root disagreement near grazing events or missed crossings must be investigated before relying on solver. Not a century scan.
Actual test output:
```json
{
  "kind": "simulation-not-observation",
  "angles": [
    6,
    12,
    13,
    14,
    15,
    16,
    17,
    18,
    18.5,
    19,
    20,
    21
  ],
  "sites": 10,
  "cycleDays": 40,
  "possibleCrossings": 960,
  "present": 821,
  "missing": 139,
  "crossEngineChecks": 821,
  "crossEngineNotFound": 0,
  "maxCrossEngineSeconds": 19.417767578125,
  "meanCrossEngineSeconds": 1.1123419190939974
}
```
Run node test-twilight.cjs or npm run research:twilight -- output.json.

## Observation data contract
Use JSON array, one row per actual detection: id, kind ("field"), site, lat, lon, elevationM, zone (IANA or manual + tz), cycleDate (civil date of transit), utc (ISO UTC timestamp with seconds), event (fajr-sadiq / red-shafaq-end / white-shafaq-end / photometric-dawn / photometric-dusk), instrument, method, source (traceable archive or publication + row), sky (cloud/haze/light pollution), horizon (obstruction/direction), moonCondition (phase/position/contamination), uncertaintySeconds, reviewer, quality (accepted/excluded/unreviewed). Retain raw images/SQM trace separately, include calibration, timestamp sync, measurement cadence, spectral band and azimuth/elevation in method/source. Do not treat schedule values as observations. Acceptance is supplied by reviewer, not authenticated by code. Field evaluation refuses synthetic rows, duplicate IDs, malformed timestamps and inconsistent cycle/event timing. Excluded/unreviewed kept in report but not in accepted statistics.
node research/twilight.cjs evaluate observations.json report.json
Reports geometric topocentric solar altitude, timestamp-uncertainty interval (endpoint approximation), signed prediction minus observed time, MAE/bias and missing count for each candidate, grouped by kind/site/event/method. Does not select an angle automatically or aggregate incompatible events. Elevation used for observation altitude; prediction retains sea-level model and comparison does not compensate terrain/refraction. Only timestamp uncertainty included, not total instrument/model uncertainty. No real observation evaluation yet.

## Policy research gates
Collect repeated east/west horizon image sequences and calibrated photometry, moon/air/cloud/horizon metadata, seasons and latitudes; distinguish first horizontal light, red/white shafaq and photometric proxies. Pre-register acceptance rules and hold out sites/seasons, report coverage and asymmetric early/late errors, avoid selection based on pooled MAE alone. Missing event at high latitude is not an observed zero; compare explicitly labeled estimation policies independently. Seek astronomy and fiqh review before adopting any fixed or adaptive criterion. No change to IST production parameters, regional modes, ten anchors or version v1.
