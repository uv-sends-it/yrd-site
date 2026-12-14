import assert from "node:assert/strict";
import test from "node:test";
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import calendar from "../lib/dbv-events.cjs";
import { refreshCalendar } from "../scripts/sync-dbv-events.mjs";

const { SOURCE_URL, parseEventsPage, validateSnapshot, buildCalendarView } = calendar;
const fixture = await readFile(new URL("./fixtures/dbv-upcoming.html", import.meta.url), "utf8");
const checkedAt = "2026-12-14T10:00:00.000Z";
const data = () => ({ sourceUrl: SOURCE_URL, lastCheckedAt: checkedAt, events: parseEventsPage(fixture).events });
const response = (html) => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });

test("real DBV listing yields only regattas, official links and decoded titles", () => {
  const { events } = parseEventsPage(fixture);
  assert.equal(events.length, 3);
  assert.equal(events[0].title, "January 'Mile High' Regatta - Falls Creek");
  assert.equal(events[0].url, "https://www.dragonboatvictoria.com.au/events/361757");
  assert.equal(events[0].location, "Rocky Valley Lake, Falls Creek");
  assert.equal(events[0].startDate, "2027-01-24");
  assert.equal(events[0].endDate, "2027-01-24");
  assert.equal(events[1].startDate, "2027-02-13");
  assert.equal(events[1].endDate, "2027-02-14");
  assert.ok(events.every((event) => !/pass|dragon start/i.test(event.title)));
});

test("invalid dates, unsafe links and changed layouts fail instead of erasing data", () => {
  assert.throws(() => parseEventsPage(fixture.replace("24 Jan 2027", "31 Feb 2027")), /date is invalid/);
  assert.throws(() => parseEventsPage(fixture.replaceAll("https://www.dragonboatvictoria.com.au/events/361757", "https://example.com/events/361757")), /official HTTPS/);
  assert.throws(() => parseEventsPage("<h1>Checking your browser</h1>"), /upcoming calendar/);
  assert.throws(() => parseEventsPage("<h1>Upcoming events</h1><p>Unavailable</p>"), /no recognizable events/);
});

test("updated event dates replace old dates, while conflicting duplicate IDs fail", () => {
  const changed = parseEventsPage(fixture.replace("24 Jan 2027", "25 Jan 2027")).events;
  assert.equal(changed[0].startDate, "2027-01-25");
  const snapshot = data();
  const deduped = validateSnapshot({ ...snapshot, events: [...snapshot.events, snapshot.events[0]] });
  assert.equal(deduped.events.length, 3);
  assert.throws(() => validateSnapshot({ ...snapshot, events: [...snapshot.events, changed[0]] }), /conflicting details/);
});

test("cancelled labels remove a race from the displayed calendar", () => {
  const html = fixture.replace("March Regatta - Vic Champs</a>", "March Regatta - Vic Champs</a><span class=\"badge badge-danger\">Cancelled</span>");
  const snapshot = { ...data(), events: parseEventsPage(html).events };
  assert.equal(snapshot.events[2].cancelled, true);
  const view = buildCalendarView(snapshot, new Date(checkedAt));
  assert.equal(view.events.length, 2);
});

test("Melbourne dates retain the last day of multi-day races and hide past dates", () => {
  const snapshot = data();
  const active = buildCalendarView(snapshot, new Date("2027-02-13T14:00:00Z"));
  assert.equal(active.events[0].id, "dbv-361758");
  assert.equal(active.events[0].dateLabel, "13–14 Feb 2027");
  const ended = buildCalendarView(snapshot, new Date("2027-02-14T14:00:00Z"));
  assert.equal(ended.events.length, 1);
  assert.equal(ended.events[0].id, "dbv-361759");
});

test("freshness uses the last successful fetch, not each rebuild", () => {
  assert.equal(buildCalendarView(data(), new Date("2026-12-20T10:00:00Z")).isStale, false);
  assert.equal(buildCalendarView(data(), new Date("2026-12-24T10:00:00Z")).isStale, true);
  assert.equal(buildCalendarView(data(), new Date("2026-12-13T10:00:00Z")).isStale, true);
  assert.deepEqual(buildCalendarView(null).events, []);
  assert.equal(buildCalendarView(null).isStale, true);
});

test("a network or parse failure preserves the previous snapshot and check time", async () => {
  const directory = await mkdtemp(join(tmpdir(), "yrd-dbv-"));
  const outputPath = join(directory, "calendar.json");
  const saved = JSON.stringify(data());
  try {
    await writeFile(outputPath, saved);
    await assert.rejects(refreshCalendar({ outputPath, fetchImpl: async () => new Response("Unavailable", { status: 503 }) }), /request failed/);
    assert.equal(await readFile(outputPath, "utf8"), saved);
    await assert.rejects(refreshCalendar({ outputPath, fetchImpl: async () => response("<h1>Please sign in</h1>") }), /upcoming calendar/);
    assert.equal(await readFile(outputPath, "utf8"), saved);
    const snapshot = await refreshCalendar({ outputPath, fetchImpl: async () => response(fixture), now: new Date(checkedAt) });
    assert.equal(snapshot.events.length, 3);
    assert.equal(JSON.parse(await readFile(outputPath, "utf8")).lastCheckedAt, checkedAt);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("zero regattas require an explicit empty result with the Regattas filter selected", async () => {
  const directory = await mkdtemp(join(tmpdir(), "yrd-dbv-empty-"));
  const outputPath = join(directory, "calendar.json");
  const saved = JSON.stringify(data());
  const noRegattas = fixture.replaceAll('class="badge badge-primary">Regattas</a>', 'class="badge badge-primary">Courses</a>');
  const empty = '<main><label><input type="checkbox" value="1087" checked>Regattas</label><h1>Upcoming events</h1><div class="alert">There are no events to display.</div></main>';
  try {
    await writeFile(outputPath, saved);
    await assert.rejects(refreshCalendar({ outputPath, fetchImpl: async () => response(noRegattas) }), /No regattas could be verified/);
    assert.equal(await readFile(outputPath, "utf8"), saved);
    const requests = [];
    const snapshot = await refreshCalendar({ outputPath, now: new Date(checkedAt), fetchImpl: async (url) => {
      requests.push(url);
      return response(url.includes("category_id=1087") ? empty : noRegattas);
    } });
    assert.equal(requests.length, 2);
    assert.deepEqual(snapshot.events, []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("pagination is followed and duplicate event IDs are merged", async () => {
  const directory = await mkdtemp(join(tmpdir(), "yrd-dbv-pages-"));
  const outputPath = join(directory, "calendar.json");
  const requests = [];
  try {
    const snapshot = await refreshCalendar({ outputPath, now: new Date(checkedAt), fetchImpl: async (url) => {
      requests.push(url);
      return response(url.includes("page=2") ? fixture : fixture.replace("</body>", '<nav class="pagination"><a href="/events/list?page=2">2</a></nav></body>'));
    } });
    assert.equal(requests.length, 2);
    assert.equal(snapshot.events.length, 3);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
