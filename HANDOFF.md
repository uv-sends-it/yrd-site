# Resume Yarra River Dragons site maintenance

**Say:** “Resume YRD site maintenance in `uv-sends-it/yrd-site`. Start with HANDOFF.md and give me the three most useful fixes.”

[Production site](https://yarrariverdragons.com.au/) · [Source](https://github.com/uv-sends-it/yrd-site) · [Actions](https://github.com/uv-sends-it/yrd-site/actions)

## What you own
This Eleventy site helps people find the club, get a free Dragon Pass and attend their first session. Keep the light theme, one clear join path, and current club details. Maintain the site rather than redesigning it unless asked. Do not add membership prices without club approval.

## Start a fresh session
1. Clone the repo, fetch all branches, and inspect current `main` and open PRs. Read [README](README.md), project guidance and deployment workflow. If this handoff is on a docs branch, make implementation changes from current `main`, not the docs branch.
2. Run `npm ci`, then `TZ=Australia/Melbourne npm run build`. Serve with `npm run serve`. Use the existing Playwright procedure in the README. Test mobile and desktop. Node 20 is the deployment baseline in the current workflow.
3. Compare the live homepage, /join/, /come-and-try/, and upcoming sessions against the local build. Separate production issues from preview differences; verify the custom-domain build uses root-relative paths.

## Where to look
- `src/`: templates, member journey, components, CSS and metadata. Search for the exact text or route before editing.
- `content/`: fallback schedule, committee/coaches, newsletters and site data. The schedule updater is `scripts/sync-teamapp-schedule.mjs`.
- [Deploy workflow](.github/workflows/deploy.yml): GitHub Pages, push to main and scheduled rebuilds. Team App feed is optional and supplied through a repository secret. Use approved local/calendar access or a synthetic feed to test. Never print or commit the private feed URL or its raw events.
- [Weekday induction change](https://github.com/uv-sends-it/yrd-site/pull/6): read the merged change before editing first-session instructions. Public club and DBV calendars are different sources; a regatta listing is not confirmed club attendance.

## First maintenance pass
- Check the next visible session in Melbourne time. Verify cancellations, duplicates and fallback behavior. Saturday’s usual training starts at 8:15 am, but this does not establish the next actual session. Keep weekday first-timer instructions distinct from Saturday induction.
- Check that newcomers can find the free pass, the location, and what to do before arriving. Compare the join hero, next-session card and checklist for contradictions. Check redirects, map and Linktree.
- Check mobile navigation, join CTA and image accessibility. Verify Open Graph image, canonical links and sitemap locally; Google re-indexing is a separate check.
- Do not change DNS, expose calendars, sync private Team App posts to the public site, or publish a redesign without separate approval.

**Done means:** a scoped PR, named tests and visible before/after evidence. Check the GitHub Pages deploy and smoke-test production only after an authorized merge.
