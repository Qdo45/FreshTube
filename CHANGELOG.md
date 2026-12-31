# 4.3.4 stable

- Keep the statistics collection toggle accessible under Settings > Performance even when the statistics tab is hidden. Synchronize both toggles and hide inaccessible search results.

# 4.3.3 stable

- Preserve verified watch history, card cache and sort order across ordinary tab switches; refresh only when actual background mutations or settings changes require it.

- Optional initial-load indicator with off, thin bar, and opaque loading-screen modes; the screen leaves the masthead accessible, and all modes respect reduced-motion preferences.

- Batch-check startup watch history independently of visibility, and collapse pending cards in the compact/unified feed to prevent temporary empty cells.

- Keep native continuation skeletons on a full-width row so the unified feed does not temporarily shrink them into the remaining video columns.

- Prevent initial unfiltered card flicker with a bounded document-start gate; release each processed card without hiding the player, menus or page.
- Add an optional anti-flicker setting (enabled by default) and a three-second idle fail-open timeout with a 12-second absolute startup cap, including delayed initial batches.

# 4.3.2 stable

- Recognize current YouTube live and premiere thumbnail badges, including modern camel-case markup and Russian viewer counts.
- Keep scheduled streams and premieres ahead of normal uploads; completed broadcasts stay in chronological order.
- Refresh cached event classification when a thumbnail badge changes.

# 4.3.1 stable

- Prioritize current live streams, upcoming streams, and upcoming premieres independently, including cards without upload dates. Explicit hide rules still take precedence.
- Use the same event detection for filter and sorting logic; completed broadcasts remain ordinary dated videos.

# 4.3.0 stable

- Add an independent toggle for the card explanation button, including permanent card controls.
- Fix live settings, history-independent saved-video removal and impression cache invalidation.
- Add serialized progress and impression writes, narrow feed observer, per-language content dictionaries and optional resource modes.
- Add profiles import/export/scheduling/manual sync, combined channel rules, filter actions, adaptive columns, current-tab pause and bulk selection.
- Preserve existing filters and settings. New installations opt into statistics explicitly; upgrades retain existing preferences.

# Changelog

## 4.1.0 stable

- Complete the 20-language interface dictionary with 3,939 missing localized entries.
- Add strict dictionary coverage tests and regressions for stable/preview release selection.
- Keep keyboard shortcuts disabled by default.
- Promote the 4.1.0 preview features to stable. See the release checklist for validation limits.

## 4.1.0 preview 1

- Reuse live-card metadata and parsed metrics through weakly referenced caches.
- Add named filter profiles, per-filter pauses and channel-specific numeric exceptions.
- Add portrait-thumbnail filtering, adjustable blur strength and opt-in keyboard shortcuts.
- Migrate old statistics to include portrait videos while preserving counter positions.

## 4.0.4 preview 1

- Add configurable Home sections, simple and advanced modes, pinned settings, optional empty-section hiding and statistics tab visibility.
- Explain filtering reasons and allow revealing cards directly from the popup.
- Preview grid columns for Home and Subscriptions.
- Create a local recovery snapshot before resetting settings.
- Translate new interface labels into all 20 supported languages and avoid rescanning feeds for popup-only settings.

## 4.0.3 preview 1

- Add independent Home visibility controls for Continue watching and Saved for later.
- Move the release checker to Settings. Show the installed version and check time. Reset displayed results when switching channels.
- Compare numeric release versions, skip drafts and suppress downgrade downloads. Schedule checks separately from history cleanup.

## 4.0.2 preview 1

- Blur thumbnails, titles and channels independently when no spoiler terms are set. With spoiler terms, only matching cards are blurred.
- Continue watching now shows recording status, offers explicit local opt-in and updates saved timestamps while open.
- Save positions every five seconds and on seeking, pausing and leaving the page.

## 4.0.1 preview 1

- Preserve linked authors in combined metadata rows. Ignore author links when identifying broadcasts.
- Check availability badges independently of video titles. Keep live filtering active when watch history expires.
- Add optional impression rules, timed saves, page grid overrides, interface controls and release notifications.
- Improve resume checkpoints after seeking backward, legacy backup handling and consecutive channel limits.

## 4.0.0 preview

- New profile limits for duration, age, views and channel repetition. Unknown numbers pass through.
- Timed channel rules, spoiler groups, grid controls and local playback checkpoints.
- Optional detailed statistics and retention. Legacy counters are converted on read. Merge daily records by maximum for the same day and count separate days independently.
- Localized reveal labels, consistent Shorts toggles and core navigation in 13 additional languages.
- Reduced progress writes, limited list caching, optional manual update check and offline regression tests.

## 3.3.0

Seven interface languages, localized actions and statistics, illustrated setup instructions.
