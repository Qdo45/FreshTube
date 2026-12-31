# FreshTube 4.3.4 stable

- Passed statistics settings regression: disable in Statistics, re-enable from Performance, synchronize both toggles.
- Passed 150 offline Chromium feed assertions, including startup flicker, unified-grid sorting and layout.
- Passed delayed history and native skeleton tests, popup regression tests, all indicator modes, legacy boolean migration, and startup timeout/navigation/disable cleanup checks.
- Passed Node localization, settings, history, worker and synchronization tests. All 20 dictionaries include the new settings.
- Passed tab-switch preservation, background changes and screen cleanup regression tests; user confirmed the tab-switch fix in Opera.
- ZIP contains 55 runtime files and passes archive integrity validation.
- Existing preferences and explicit filter rules are preserved.
- Live YouTube rendering of the final overlay is not independently verified; extended cross-browser and long-session testing remain follow-up work.
