# FreshTube

![Version](https://img.shields.io/github/v/release/Qdo45/FreshTube) ![Downloads](https://img.shields.io/github/downloads/Qdo45/FreshTube/total) ![MIT](https://img.shields.io/badge/license-MIT-55dfb4)

[Changes](CHANGELOG.md) · [Privacy](PRIVACY.md) · [Roadmap](ROADMAP.md) · [MIT license](LICENSE)

**Find videos you haven’t watched yet.** FreshTube filters the desktop YouTube feed in your browser. Hide watched videos, skip Shorts, or keep live streams out of Search while allowing them in Subscriptions.

[Download stable 4.3.4](https://github.com/Qdo45/FreshTube/releases/download/v4.3.4/FreshTube-4.3.4.zip) · [Installation](#installation) · [Privacy](#privacy) · [Report an issue](https://github.com/Qdo45/FreshTube/issues)

![Feed example with black thumbnails. Watched and live videos disappear while new uploads fill the gaps.](feed.svg)

*Illustrative feed with blank video frames. All interface screenshots use synthetic data.*

## 4.3.4 stable

- Re-enable statistics from Settings > Performance even when the statistics tab is hidden. Both statistics switches stay synchronized, and existing metrics remain intact.

## 4.3.3 stable

- Prevent unfiltered cards from flashing during initial page load; batch local watch-history lookups before revealing cards.
- Compact pending cards without empty grid cells; preserve the full width of YouTube continuation skeletons.
- Choose Off, Thin bar, or Loading screen under Settings > Performance > Initial loading indicator. The default is Thin bar; the optional screen covers the feed but leaves the header accessible.
- Preserve verified watch history and sort order when switching browser tabs; refresh only when actual changes occur.
- The startup guard fails open automatically on errors or timeout. Existing preferences and live/premiere priorities are preserved.

## 4.3.2 stable

- Fix recognition of modern live and premiere badges, including Russian viewer counts. Keep upcoming events ahead of regular uploads and completed broadcasts in date order.

## 4.3.1 stable

- In Settings → Video sorting, prioritize current live broadcasts, upcoming streams, and upcoming premieres separately. Hidden cards remain hidden. All three are enabled by default; Lightweight mode does not sort.

## 4.3.0 stable

- Resource modes (Lightweight, Balanced, Full); existing preferences preserved. Lightweight disables sorting, extra loading and statistics for the tab without deleting data.
- Filter actions: hide, dim or blur; adaptive columns are optional.
- Tab-only pause, card-level explanations, combined channel exceptions, selected-list removal.
- Profile and settings-only JSON import/export, local-time schedules and manual browser-account sync (8 KB per item; use JSON for larger collections and different browser vendors; availability depends on browser/account/extension ID).
- Per-tab language dictionary; existing 20 locales remain available. Newly introduced strings may fall back to English.
- Batched history and feed statistics, serialized impression updates; independent saved-video removal, live hotkey settings and cache reset.

User smoke testing in Opera passed. Back up your settings before updating. Extended cross-browser, long-session and browser-account sync testing remain follow-up work.

Source layout: feed-layout.js (metadata and sorting), card-rules.js (card decisions), page-chrome.js (header/sidebar controls), filter.js (scan coordination), watch-history.js (player checkpoints).

## 4.1.0 stable

- Cache live card metadata weakly, reuse parsed metrics and release observers for removed cards.
- Save and apply named filter and layout profiles. Local history, statistics and saved-video lists are kept separately.
- Pause individual filter groups for 15 minutes without changing their stored settings.
- Add channel-specific exemptions for view count, age and duration.
- Detect portrait thumbnails when intrinsic image dimensions are available. Unknown dimensions pass through; Shorts remain unchanged.
- Choose blur strength and opt in to keyboard shortcuts (Alt+Shift+F/P/H). Shortcuts are disabled by default.
- Migrate previous statistics formats to include portrait filtering.

- Complete dictionary coverage across 20 interface languages, including previously English-only settings. New translations are machine-assisted and may need linguistic refinement.

[Stable release](https://github.com/Qdo45/FreshTube/releases/tag/v4.1.0)

## 4.0.4 preview

- **Settings → Home page**: hide individual sections, pin frequently used settings, or automatically hide empty saved-video sections.
- **Simple / Advanced** modes organize the interface without changing active filters. Advanced settings remain accessible through search.
- **Filtering reasons** lists the current page’s counts. Use Show hidden to reveal individual cards with reason labels.
- Statistics navigation can disappear when collection is disabled. Local viewing history is a separate option.
- **Settings → Grid** previews the selected column count for Home and Subscriptions.
- Before a settings reset, one local recovery snapshot is saved. Restore it from the reset section. It does not contain viewing history or saved video lists.
- New interface labels are available in all supported languages. Older advanced dictionary entries have been localized in 4.1.0.

[Preview release and ZIP](https://github.com/Qdo45/FreshTube/releases/tag/v4.0.4-preview.1)

![Home customization, synthetic settings screenshot](home-settings.png)
![Grid column preview using black placeholders](grid-preview.png)

## 4.0.3 preview

- Open **Settings → Quick buttons** to hide Continue watching and Saved for later independently. Hiding either control preserves entries and recording preferences.
- Continue watching uses local history and saved positions. Saved for later works without history. Both work with statistics disabled.
- Open **Settings → Updates** for manual checks, daily notifications and preview releases. Check the installed version and last successful result before downloading. Updates are installed manually.
- [Preview release and ZIP](https://github.com/Qdo45/FreshTube/releases/tag/v4.0.3-preview.1)

## 4.0.2 preview

[Download the preview](https://github.com/Qdo45/FreshTube/releases/tag/v4.0.2-preview.1). Open **Continue watching** and enable local history and saved positions to record new checkpoints. Select an unfinished video to open it at the saved time. In Settings, choose which parts of a card to blur. Add spoiler keywords to restrict blurring to matches.

## 4.0.1 preview

Use the [preview release](https://github.com/Qdo45/FreshTube/releases/tag/v4.0.1-preview.1) to test the changes. The extension version in Opera is 4.0.1.

- **Views and dates** can be hidden separately, including when a channel shares their row.
- **Filters** include allowed title words, writing systems, limited regular expressions, repeat windows and impression counts. A card counts once per navigation after at least one second at 50% visibility. Unknown metrics pass through.
- **Settings** offers separate grid sizes for Home and Subscriptions, optional player and feed controls, local retention limits and diagnostics. Translations were expanded in 4.1.0.
- **Card menu** adds a saved list with folders, pinning and timed hiding. Enable reminder notifications in Settings to receive desktop alerts.
- **Updates** can include previews. Daily checks require opt-in. To update an unpacked installation, replace files in the same folder, reload FreshTube and refresh open YouTube tabs.

## 4.0 preview

**Upgrade:** Back up your existing settings before upgrading. Keep only one FreshTube installation enabled.

| Where | Try this |
| --- | --- |
| Filters → Advanced | Set a minimum of 5 minutes, maximum age of 30 days and two uploads per channel per 20 visible videos. Zero disables a limit. Limits use loaded card order before visual sorting. |
| Favorites → Channel rules | Enter an exact channel name or @handle. Choose a temporary block, a 24-hour age limit, repeat viewing, long videos or no live streams. Explicit blocks override favorites. |
| Filters → Spoiler groups | Enter one group per line, for example `Finals | 2027-01-31 | winner, final score`. Click a blurred card once to reveal it. |
| Settings → Grid | Adjust columns on wide screens, spacing, text size, line count and visible metadata. Layout support varies by YouTube experiment. |
| Settings → Watch history | Enable local history and Save titles and positions to use Continue watching. Progress uses checkpoints. The watched expiry rule requires dated local history. |
| Statistics → Details | Enable detailed statistics first. Activity counts processed cards per hour. New and repeat estimates use local history and a limited tab cache. Approximate mean seconds use sampled progress. |

**Shortcuts** — Alt+Shift+P pauses for five minutes or resumes. Alt+Shift+H toggles hidden cards. With right-click actions enabled, Shift+right-click keeps the browser menu. Check releases requires optional GitHub API access.

## Installation

1. Download the extension ZIP above and extract it to a permanent folder. You can also use **Code → Download ZIP** and extract the source archive.
2. Open the extensions page in your desktop browser. Use `opera://extensions` in Opera, `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
4. Pin FreshTube, refresh any open YouTube tabs and click the extension icon.

Designed for Chromium browsers with Manifest V3 support. No build step, API key or separate account is required. The extension runs on `https://www.youtube.com/*`. It does not run inside mobile apps.

**Updating an unpacked installation** — First export a private backup under Settings → Backup. Replace the extension files in the same folder, click Reload on the extensions page and refresh YouTube. Keep the existing installation to preserve its local data.

## Start with the quick filters

![FreshTube popup showing the three quick filters, shortcuts and pause control](overview.png)

By default, FreshTube hides Shorts and videos with at least 90% progress. It can use progress shown by YouTube. Enable **Settings → Watch history** to also remember progress locally. Seeking counts toward the furthest point reached.

- Pause filtering for 5, 15 or 60 minutes to browse the original feed.
- Use **Show hidden** near the search field to inspect filtered cards temporarily.
- Search settings by name or open the full settings page with the arrow in the header.

## Give each feed its own rules

![Filter profile with watch threshold, duplicates and live streams](filters.png)

**Example** — Keep tutorials in Search even after you finish them. Open Filters, choose Search, enable custom filters and turn off Hide watched videos. Home continues to use the global rule unless it has its own profile.

| Control | What it does |
| --- | --- |
| Profiles | Set rules for Home, Search, Recommendations and Subscriptions. All pages supplies the defaults. |
| Watch threshold | Choose any progress, 50%, 75%, 90%, 95% or 100%. |
| Content types | Hide duplicates, live streams, replays, upcoming premieres, mixes, playlists, posts or polls. |
| Channels and keywords | Enter one channel name or handle per line. Title phrases match partial text, ignoring case. |
| Spoilers | Blur thumbnails for matching title phrases while keeping the cards visible. |
| Thumbnail actions | Mark as watched, hide a video, block its channel or keep it after watching. Choose which buttons appear and in which corner. |
| Favorites and blocklist | Review channels and individual exceptions. Keeping a video after watching only bypasses the watched rule. |
| Sorting | Order loaded cards by age, popularity, duration or title. A unified subscriptions feed can remove repeats and separators. |
| Layout | Close grid gaps, load more cards, collapse sidebar groups and choose a theme and accent color. |

## Interface languages

Choose **Auto** in the header to follow the browser language. Unsupported languages fall back to English. All 20 supported languages can be selected manually. Refresh open YouTube tabs after switching languages to update existing controls.

Supported languages: English, Russian, Ukrainian, German, Spanish, French, Brazilian Portuguese, Italian, Polish, Turkish, Japanese, Korean, Simplified Chinese, Traditional Chinese, Hindi, Indonesian, Dutch, Czech, Vietnamese and Arabic. 20 interface languages are supported; some new 4.3 strings use English fallback. Machine-assisted translations have not been independently reviewed by native speakers. YouTube metadata interpretation is a separate feature.

The language selector changes FreshTube. YouTube’s own language is independent. Sorting uses metadata available on loaded cards. Missing dates, regional abbreviations and changes to YouTube’s layout can affect recognition. Sorting does not change the player queue.

## Statistics

![Statistics dashboard with daily counts, filtering reasons and a breakdown by YouTube section](statistics.png)

Compare today, 7, 30 or 90 days, inspect the current page or see all-time totals. The dashboard includes daily trends, reasons for hiding cards, section totals and an activity calendar. Export metrics as CSV or disable collection.

A card counts once per page visit. A Shorts shelf counts as one card. The watched statistic uses a fixed 90% milestone, independent of the threshold you choose for filtering. Revisiting a page can count again.

## Privacy

FreshTube requests the **storage** and **alarms** permissions and injects its content script on desktop YouTube. It uses local browser storage for preferences, lists, counters, manual marks and optional viewing progress. Some list entries include video IDs and titles. FreshTube has no analytics server.

- **JSON backups are private.** They can contain viewing history, lists and titles. Do not attach them to public issues. Import merges saved progress and marks, and applies the supplied preferences.
- CSV reports contain aggregate metrics without video titles.
- Clearing FreshTube history leaves your YouTube account history untouched. Statistics have their own reset control.

## Troubleshooting and development

If a card is missing, use Show hidden, check the selected profile and review the blocklist. If the popup cannot connect, reload the YouTube tab after installing or updating. To report a problem, include your browser version, FreshTube version, YouTube language, page type and steps to reproduce. Redact personal information and use black rectangles over video frames.

See [privacy details](PRIVACY.md) for optional permissions and backup exclusions.

Load the repository root as an unpacked extension. Run `node test.cjs` for offline checks covering translations, backup validation, profiles and localized metadata samples. Language strings live in `languages.js`. Keep statistics identifiers stable so existing data remains readable.

FreshTube is an independent browser extension and is not affiliated with YouTube or Google.
[Release readiness checklist](RELEASE-CHECKLIST.md).
![Filter profiles and temporary pauses](profiles-preview.png)
