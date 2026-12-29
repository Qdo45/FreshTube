# FreshTube 4.1 release checklist

## Completed

- Offline feed regression fixture: 91 assertions; popup profile, pause, recovery and default shortcut checks.
- Local backup and statistics migration tests, release channel and update ordering checks.
- All 378 catalogued interface keys covered in all 20 supported languages. Machine-assisted additions checked for alignment and missing entries; native-speaker review remains welcome.
- Opera live smoke test of the existing installed build: Subscriptions showed 77 hidden items, revealed and restored all 77; Home and Search also filtered. The installed extension version could not be independently inspected.
- Synthetic performance comparison: unchanged 1,000-card repeat scans took a median 14.1 ms in 4.0.4 versus 3.2 ms in the 4.1 preview, and replacement scans 33.0 vs 26.35 ms (one local run of 12 iterations in Chrome). This is not a real YouTube CPU benchmark.
- The synthetic JS heap increased from about 1.85 to 5.29 MB in 4.0.4 and 2.21 to 5.72 MB in the preview during a synchronous replacement loop. This does not establish a memory reduction or leak; browser observer processing was not allowed between loop iterations.
- English documentation and synthetic screenshots with blank video thumbnails.

## Follow-up validation

- Real YouTube Watch page and longer sessions in Opera, Chrome, Edge and Brave; Brave was not available locally.
- Explicit migration in a live existing installation and denial of optional update permissions; covered by offline logic tests only in part.
- Real-session CPU and retained browser-process memory measurements.
- Native-speaker localization review and regional YouTube metadata cases.
- Browser store submission: review policies, support contact, privacy disclosures and screenshots; not submitted.

The GitHub stable package is available for manual installation. No store review or certification is implied.
