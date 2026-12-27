# IST v1 — Step 07 initial accuracy audit

Sample: 26–30 December 2026, two official published timetables (Singapore and Kuala Lumpur/Putrajaya). Source URLs and manually transcribed sample rows are in `reference-samples.json`. Coordinates are city-center approximations, default margin 2 minutes, no individual corrections. Compare against official *published minutes*, not observed astronomical truth. Delta = calculated minus reference. Negative means calculated earlier. No calibration or passing tolerance has been assumed.

| City | Samples | MAE (min) | Max abs (min) | Earlier | Within 2 min |
|---|---:|---:|---:|---:|---:|
| Singapore | 25 | 1.28 | 2.00 | 0 | 25 |
| Kuala Lumpur | 25 | 0.60 | 2.00 | 2 | 25 |

The sample is not representative of the world, seasons, or Ramadan. Official schedules are rounded to minutes, so second-level accuracy cannot be established. Import: exact CSV header `date,fajr,sunrise,dhuhr,asr,maghrib,isha`, 24h times, 1–366 dates; source label mandatory, location bound; rejects duplicates, invalid dates, non-increasing times, DST gaps/folds. No automatic fallback or margin/offset on imported times. For the live clock, yesterday/today/tomorrow must exist. For calendars missing dates are excluded. Imported data is user-supplied and not authenticated. Use authoritative local schedules; template contains only header. Test: `node test-accuracy.cjs`. All three prior suites rerun. Browser/device and wider geographical validation pending. Version remains v1.
