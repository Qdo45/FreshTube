# Local data and network access

FreshTube reads cards and playback progress on www.youtube.com. It stores preferences, manual marks, lists, metadata and aggregate counts in browser-local extension storage. There is no FreshTube server.

- Local history is optional. It records a video ID, highest progress and date. Seeking counts. The known-channel filter can store up to 3,000 handles when local history is on.
- Save titles and positions also requires local history. Continue watching uses saved checkpoints. Clearing history removes those records, dates and known channels.
- Detailed statistics is opt-in. It stores daily channel and keyword counts, activity by hour and approximate playback metrics. Disable it to stop collection. Reset statistics to delete counters. A shorter retention setting removes older daily records.
- Backup JSON includes settings, rules, marks, aggregate statistics and history. It excludes resume records and detailed statistics. Retention is controlled locally. CSV contains aggregate metrics. Keep exports private.
- Check releases can request optional access to api.github.com to read the latest public release. The request sends no browsing history or settings. GitHub receives normal connection metadata. No automatic code download occurs.

- Alarms run local maintenance and timed reminders. Desktop notifications are optional. Daily GitHub checks are off by default and use the same release endpoint as manual checks.
- Repeat filters store video IDs, display counts and last display times locally. Maintenance retains up to 5,000 impression records. Clear impressions separately from playback history. Saved items can include titles, folders and reminder times.
Backups exclude saved-for-later entries, impressions and update preferences. Restoring a backup keeps your current history limits.

Settings reset stores one local recovery snapshot containing settings and profile filters. The snapshot is replaced on the next reset and removed after restoration. It is excluded from exported backups.
Named filter profiles store filter and layout preferences locally; temporary filter pauses are local and excluded from exported backups. Profile changes do not enable history, statistics or network permissions. Portrait filtering uses existing thumbnail dimensions without network requests.

## Optional settings transfer (4.3)

Settings-only export and manual browser sync include saved filter/layout profiles, preferences and channel lists when you explicitly choose to export/upload. They exclude viewing history, video-level marks, saved videos, usage counters and statistics. Browser sync is provided by the browser vendor and is not a FreshTube server. JSON can be imported in another browser. Do not share settings exports if they contain private channel preferences.
