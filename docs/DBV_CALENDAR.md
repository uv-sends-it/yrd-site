# DBV calendar

The membership page reads `content/dbv-events.json`. The source is [DBV's public upcoming events list](https://www.dragonboatvictoria.com.au/events). No DBV account or secret is required.

## Refresh

```sh
npm ci
node scripts/sync-dbv-events.mjs
npm run build
```

The optional first argument chooses an output path. The refresh command exits with a nonzero code if the source cannot be verified. The checked date records a successful source fetch, not an ordinary site build.

GitHub Actions runs **Refresh DBV calendar** every Monday at **8:17 am Australia/Melbourne**, including daylight saving. Scheduled runs can be delayed by GitHub. The job validates the importer, fetches DBV, checks the build, and commits only the verified calendar snapshot. It also runs after changes to the importer or its workflow. Use **Actions → Refresh DBV calendar → Run workflow** for an extra refresh.

The existing deployment workflow listens for the refresh job's successful completion, checks out current `main`, and publishes the site. This completion trigger is required because commits made with `GITHUB_TOKEN` do not start ordinary push workflows. A failed refresh leaves the saved snapshot in place and reports the problem in Actions.

**Site link and calendar checks** runs each Thursday at 8:37 am Melbourne time. It reports broken links and fails if DBV data is older than nine days. The old ChatGPT calendar task is not needed for this process.

## What is included

- Events with DBV's **Regattas** category, with a link to each official event page.
- Official names, calendar dates and locations. No membership prices or member details.
- Changed dates and locations from the next successful refresh. Duplicate event IDs are merged only when their details agree.
- Cancellation labels or titles from the upcoming event list. Cancelled races stay in the snapshot for clarity and disappear from the public carousel.
- Upcoming races and the remaining days of a race already in progress. Past dates disappear on the next site build, using Melbourne's date.

The calendar shows DBV events. It does not confirm YRD attendance, race-day arrival times, crew selection or RSVPs. Members must check their registered email and TeamApp for club plans. News-only changes that DBV has not yet applied to its event list may not appear until that list changes.

## Failure handling

The importer uses the official website only, validates dates and locations, follows upcoming-list pagination, and writes the snapshot only after the complete fetch passes. Network errors, access challenges, unexpected layouts and conflicting entries leave the last good snapshot unchanged.

A result with no regattas does not erase the calendar on its own. The importer checks DBV's Regattas category and accepts an empty calendar only when that selected view explicitly says no events are available. An explicit empty all-events calendar is also accepted.

The view reports `isStale` after nine days without a successful refresh. This gives the weekly job two days of margin. The page should show the saved check date, a stale-data notice where needed, and the official DBV link. A missing or invalid snapshot produces an empty, stale view.

## Files and data

- `scripts/sync-dbv-events.mjs`: fetch and atomic snapshot write.
- `lib/dbv-events.cjs`: HTML parsing, validation, date filtering and display labels.
- `src/_data/dbv.js`: Eleventy data named `dbv`.
- `tests/fixtures/dbv-upcoming.html`: relevant event-list markup captured from DBV on 14 December 2026.
- `tests/dbv-events.test.mjs`: parsing, dates, cancellation, pagination, safe failure and verified-empty tests.

The snapshot contains `sourceUrl`, `lastCheckedAt` and `events`. Each event has `id`, `title`, `startDate`, `endDate`, `location`, `url`, `emoji` and `cancelled`. Dates use `YYYY-MM-DD`. The Eleventy view adds each event's `dateLabel`, plus `checkedLabel` and `isStale` at the top level.

Run the focused tests with:

```sh
node --test tests/dbv-events.test.mjs
```
