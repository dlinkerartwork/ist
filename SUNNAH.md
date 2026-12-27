# IST v1 — Sunnah prayer windows

Optional home screen section: Duha, Tahajud (preferred last third), Witir. The existing five fard anchors and UTC alarm scheduler are unchanged. No Sunnah alarms, monthly exports, or extra fixed IST anchors in this change. Both local time and interpolated IST are displayed as ranges. Night rows refer to the previous evening before today's Fajr, otherwise tonight through tomorrow's Fajr. End is exclusive; displayed times rounded to minutes for presentation.

Duha: calculated start is the later of solar altitude +5 degrees in the morning or 20 minutes after astronomical sunrise, rounded upward; end is the earlier of 10 minutes before solar transit or 10 minutes before scheduled Dhuhr, rounded downward. For an imported schedule, the approximate minimum buffers are 28 minutes after listed sunrise and 15 minutes before listed Dhuhr, additionally bounded by the local calculated +5-degree event and transit when available. These are implementation choices, not a universal fatwa or official timetable. Reference latitude mode uses reference solar events and labels them as estimates. Missing or inverted windows are unavailable, not fabricated.

Tahajud: preferred last third of the scheduled Maghrib-to-next-Fajr interval, no earlier than Isha, after performing Isha and sleeping. Earlier nighttime worship may also be valid. Witir: after performing Isha until before Fajr; schedule shows the potential window, not the user's completed prayer. Night estimates follow selected schedules, including imported or estimated anchors. All are to be checked against local guidance. No automatic religious certification.

Sources:
- https://islam.nu.or.id/shalat/waktu-shalat-dhuha-dalam-kajian-fiqih-09lSI
- https://muftiwp.gov.my/en/unit-falak2/149-soalan-soalan-lazim-falak/4024-umum
- https://islam.nu.or.id/bahtsul-masail/apakah-perbedaan-shalat-malam-dan-shalat-tahajud-ufmTt
- https://islam.nu.or.id/shalat/tata-cara-shalat-witir-niat-waktu-bacaan-dan-keutamaannya-elGSZ

Test: node test-sunnah.cjs. No product version bump.
