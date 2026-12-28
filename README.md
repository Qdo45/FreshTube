# FreshTube

**Find videos you haven’t watched yet.** FreshTube filters the desktop YouTube feed in your browser. Hide watched videos, skip Shorts, or keep live streams out of Search while allowing them in Subscriptions.

[Download FreshTube 3.3.0](https://github.com/Qdo45/FreshTube/releases/download/v3.3.0/FreshTube-3.3.0.zip) · [Installation](#installation) · [Privacy](#privacy) · [Report an issue](https://github.com/Qdo45/FreshTube/issues)

![Feed example with black thumbnails. Watched and live videos disappear while new uploads fill the gaps.](feed.svg)

*Illustrative feed with blank video frames. All interface screenshots use synthetic data.*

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

## Seven interface languages

Choose **Auto** in the header to follow the browser language. Unsupported languages fall back to English. You can select English, Russian, Ukrainian, German, Spanish, French or Brazilian Portuguese manually. Refresh open YouTube tabs after switching languages to update existing controls.

The language selector changes FreshTube. YouTube’s own language is independent. Sorting uses metadata available on loaded cards. Missing dates, regional abbreviations and changes to YouTube’s layout can affect recognition. Sorting does not change the player queue.

## Statistics

![Statistics dashboard with daily counts, filtering reasons and a breakdown by YouTube section](statistics.png)

Compare today, 7, 30 or 90 days, inspect the current page or see all-time totals. The dashboard includes daily trends, reasons for hiding cards, section totals and an activity calendar. Export metrics as CSV or disable collection.

A card counts once per page visit. A Shorts shelf counts as one card. The watched statistic uses a fixed 90% milestone, independent of the threshold you choose for filtering. Revisiting a page can count again.

## Privacy

FreshTube requests the **storage** permission and injects its content script on desktop YouTube. It uses local browser storage for preferences, lists, counters, manual marks and optional viewing progress. Some list entries include video IDs and titles. FreshTube has no analytics server.

- **JSON backups are private.** They can contain viewing history, lists and titles. Do not attach them to public issues. Import merges saved progress and marks, and applies the supplied preferences.
- CSV reports contain aggregate metrics without video titles.
- Clearing FreshTube history leaves your YouTube account history untouched. Statistics have their own reset control.

## Troubleshooting and development

If a card is missing, use Show hidden, check the selected profile and review the blocklist. If the popup cannot connect, reload the YouTube tab after installing or updating. To report a problem, include your browser version, FreshTube version, YouTube language, page type and steps to reproduce. Redact personal information and use black rectangles over video frames.

Load the repository root as an unpacked extension. Run `node test.cjs` for offline checks covering translations, backup validation, profiles and localized metadata samples. Language strings live in `languages.js`. Keep statistics identifiers stable so existing data remains readable.

FreshTube is an independent browser extension and is not affiliated with YouTube or Google.
