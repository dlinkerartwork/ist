# IST v1 — Solar markers and prayer caution windows

The five obligatory IST anchors remain unchanged. Sunrise (Syuruq), transit and physical sunset are displayed as dynamic IST/local markers; sunrise also appears in the monthly table. No fixed sunrise anchor was added. Three estimated solar caution windows: sunrise through start of Duha; end of Duha through the later of scheduled Dhuhr and transit plus 1 minute; earlier of descending solar altitude +5 degrees and 20 minutes before physical sunset, through physical sunset rounded up. These are conservative software conventions, not exact universal legal boundaries. After-Fajr and after-Asr rows represent potential windows only: the legal condition depends on actually performing the prayer. The latter ends at physical sunset (rounded up), not the margin-adjusted Maghrib time. Current solar windows are highlighted; conditional rows only show conditional text, never a categorical ruling. No all-prayer prohibition and no assertion of permissibility outside displayed windows. Fiqh exceptions (including prayers with a cause, qada, differences on Friday and sacred precincts) need local guidance.

For reference latitude, markers/windows follow the selected reference, not physical local phenomena. Imported sunrise is from the supplied table; other solar markers are derived locally where available and tagged estimates, not official table values. Missing physical phenomena remain unavailable. Duha start/end retain existing cautious rules. No new alarms or exports of these restriction windows. Monthly table adds sunrise, CSV/ICS schema unchanged.

References:
- https://tarjih.muhammadiyah.or.id/waktu-waktu-dilarang-shalat
- https://islam.nu.or.id/shalat/lima-waktu-yang-diharamkan-shalat-n3gQC
- https://islam.nu.or.id/syariah/waktu-waktu-yang-makruh-untuk-shalat-eB1li

Test: node test-restrictions.cjs. Version unchanged.
