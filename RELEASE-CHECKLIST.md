# FreshTube 4.1 release checklist

## Completed locally

- Offline Chromium, Chrome and Edge feed regression fixtures (91 assertions).
- Popup tests for presets, paused filters, statistics visibility, reset recovery and disabled shortcuts.
- Legacy statistics migration and backup tests.
- Synthetic 5,000-card repeat scan: 4,700 cache misses in 4.0.4 versus zero in 4.1.0 preview with unchanged DOM and settings. This is a cache-work measurement, not a CPU, memory or wall-clock benchmark.
- English documentation and synthetic screenshots with blank thumbnails.

## Required validation before changing the stable release

- Test real YouTube Home, Subscriptions, Search and Watch pages in Opera, Chrome, Edge and Brave.
- Test both themes, narrow windows and mixed YouTube metadata.
- Upgrade an existing 3.3/4.0 installation with a backup. Verify history, channel rules, manual marks and per-page filters.
- Confirm that no viewing-history writes occur with local history disabled and that statistics stay off.
- Measure CPU load and retained memory during extended scrolling, sorting and navigating.
- Review remaining translations and regional metadata cases. The new interface labels are translated, but older labels still fall back to English in some languages.
- Verify update checks using the installed browser, including denied permission and preview/stable selection.
- Run the GitHub Actions workflow and check its artifacts.

## Store preparation

- Package only runtime files, manifest, icons and MIT license.
- Keep optional GitHub API and notification permissions explained in the privacy policy.
- Review browser-specific store submission requirements, screenshots, support contact and privacy disclosures before submission.
- Keep store release version distinct from preview; do not mark a preview as stable.

