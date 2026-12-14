# Visitor journey, Ask YRD and social distribution

## What is implemented

### Visitor journey analytics

The site loads Umami using the website ID in `content/site.json`. See
[member content and tracking](MEMBER_CONTENT.md) for the member journey events and their limits.

Umami is used because the site needs lightweight acquisition + behaviour data rather than a
marketing stack. Page views provide the path through the site. The additional events capture:

- `page_engaged` after 15 seconds.
- `scroll_depth_reached` at 25%, 50%, 75% and 90%.
- `page_left` with the deepest tracked scroll point.
- `join_info_clicked`.
- `dragon_pass_clicked`.
- `membership_registration_clicked` and `membership_guide_clicked`.
- `calendar_subscription_help_clicked` (opens instructions, not a completed subscription).
- `facebook_group_clicked`, `facebook_page_clicked` and `dbv_clicked`.
- `teamapp_clicked`.
- `instagram_clicked`.
- `chat_opened`, `chat_question_asked` and `chat_answered`.
- `contact_started`, `contact_submitted` and `contact_failed`.

Raw chatbot questions, names, emails and contact messages are deliberately not sent to analytics.

### Recommended Umami reports

Build these after data starts arriving:

1. **New paddler funnel:** Home → Join → Dragon Pass click.
2. **Question-assisted funnel:** Home/Join → chat opened → Dragon Pass click or contact submitted.
3. **Drop-off journey:** Start at Home and explore the next 3–5 steps. Compare users who reach
   25% versus 75% scroll depth before ending their session.
4. **Social acquisition:** Filter by `utm_source=instagram`, `facebook` or `linkedin`, then
   compare Join and Dragon Pass conversion.
5. **Friction topics:** Break down `chat_question_asked.intent` to see whether swimming, signup,
   location, cost, schedule or another concern is blocking conversion.

The first question should be *where* people leave. Causes are hypotheses until supported by
behaviour: low scroll depth suggests the page fails early; Join views without Dragon Pass clicks
suggest registration friction; repeated chat/contact around one intent suggests missing or unclear
content.

Do not enable session replay by default. If journeys show a persistent unexplained problem,
consider a short, reviewed replay/heatmap study and keep chat/contact inputs excluded.

## Ask YRD

Newcomer and member questions use the generated `/assets/assistant.json` file. Its answers combine
shared club guidance, links and calendar data with the FAQ phrases in `content/assistant.json`.
See [member content](MEMBER_CONTENT.md) before editing answers.

The current chatbot matches reviewed FAQ answers. It does not load a language model. If no
answer matches, it offers the contact form.

The contact form contains only name, email and query/feedback. It posts through FormSubmit to
`admin@yarrariverdragons.com.au`. FormSubmit requires the club to confirm that address after
the first submission before delivery becomes active.

## Social distribution

The repository has a publish-once handoff in `.github/workflows/social-publish.yml`.

It intentionally does **not** auto-post every code or design change. Social promotion should
happen for content worth promoting:

- A new file in `content/newsletters/` is detected automatically.
- Other items use a small manifest in `content/social/*.json`.

Example:

```json
{
  "kind": "video",
  "title": "Hit-pause drill",
  "caption": "Quick technique refresher from training on the Yarra.",
  "url": "/join/",
  "media_url": "https://example.com/yrd/hit-pause-drill.mp4",
  "campaign": "hit-pause-drill",
  "publish": true
}
```

The GitHub Action creates platform-specific tracked links. It sends the payload only when an
Activepieces webhook is configured. This file describes the intended flow; a repository workflow
alone does not prove that connected social accounts or publishing are active. The payload sets
`approval_required: true`, but the receiving flow must enforce that approval.

### Activepieces flow

1. Create a Webhook trigger and copy its URL into the GitHub repository secret
   `ACTIVEPIECES_SOCIAL_WEBHOOK_URL`.
2. Reject payloads with no `content`.
3. Turn each item into platform-specific copy.
4. Pause for a committee/member approval.
5. Branch to the connected channels:
   - Instagram for Business → Upload Photo / Upload Reel / Publish Story or Carousel.
   - Facebook Pages → Create Page Post / Photo / Video.
   - LinkedIn → Create Company Update if YRD wants LinkedIn distribution.
6. Use the supplied `tracked_links.<platform>` URL, not the untagged link.
7. Log success/failure. Failed channels should not block successful ones.

For Damo's videos, keep the large media in the existing media/social storage rather than Git.
Add a small `content/social/*.json` manifest that points at the final public media URL. This
keeps the repository light and creates one approval point for all channels.
