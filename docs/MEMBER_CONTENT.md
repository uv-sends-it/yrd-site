# Member information and checks

## Edit club information once

- `content/site.json`: club links, contact addresses, TeamApp and DBV destinations.
- `content/club.json`: Dragon Pass guidance, membership steps, communication channels, facilities, gear and the race attendance note.
- `content/assistant.json`: FAQ phrases and answers that do not come from shared club data. Shared answers are added during the build.
- `content/dbv-events.json`: the verified DBV snapshot. Use the refresh job rather than typing event dates into the page.

The Membership and Join pages read these shared facts. `lib/assistant-data.cjs` builds chatbot answers from the same facts, the current training schedule and DBV calendar. Eleventy writes the finished FAQ file to `/assets/assistant.json`. Do not add a separate static copy under `src/assets`.

The chatbot distinguishes an expiring pass from a first-time signup. Paid-registration actions carry the same tracking label as the member page. It does not verify membership, access private channels, register paddlers or claim that YRD will attend a DBV event.

Training data is treated as unverified if its last check is more than 48 hours old, its next session is in the past, or required fields are missing. Visitors then get a link to TeamApp instead of an old date.

## Tracking

Umami already runs on the site. The additional events are:

| Event | Meaning |
| --- | --- |
| `dragon_pass_clicked` | A visitor opens the registration portal from a trial action. |
| `membership_registration_clicked` | A visitor opens the portal from a paid membership action. |
| `membership_guide_clicked` | A visitor opens the member guide. |
| `calendar_subscription_help_clicked` | A visitor opens TeamApp's subscription instructions. |
| `facebook_group_clicked` / `facebook_page_clicked` | A visitor opens the corresponding Facebook destination. |
| `dbv_clicked` | A visitor opens DBV's website, calendar or an event. |

These are clicks, not completed subscriptions or paid memberships. The old `calendar_subscribed` event was a help-link click and should not be treated as a completed subscription. Existing `teamapp_clicked`, `instagram_clicked` and contact events remain. No names, emails, private calendar URLs or raw chat questions are sent to analytics.

## Checks

```sh
npm ci
npm test
npm run build
npm run check:site
npm run check:calendar
npm run check:site -- --external
```

The static check covers internal links, assets, anchors, empty icons and accidental private-calendar values. External checks flag definite missing pages (404/410). Access challenges, rate limits and network failures appear as warnings for a browser review. A successful HTTP response cannot prove a private Facebook or TeamApp link grants access.

GitHub runs browser interaction checks on pull requests and pushes to `main`. Rendered screenshots are attached to the UI checks run for review. The weekly health job checks link destinations and DBV freshness without posting messages to club channels.

The club's social publishing workflow remains account-dependent. This release does not enable automated Facebook or Instagram publishing, expose private TeamApp posts, or change registration approvals.
