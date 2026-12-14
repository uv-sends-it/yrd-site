import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import calendar from "../lib/dbv-events.cjs";

const { SOURCE_URL, officialUrl, parseEventsPage, validateSnapshot } = calendar;
const MAX_PAGES = 10;
const MAX_BYTES = 2_000_000;

async function fetchPage(url, fetchImpl) {
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { "Accept": "text/html", "User-Agent": "YRD-calendar/1.0 (+https://yarrariverdragons.com.au/)" }
  });
  if (!response.ok) throw new Error(`DBV calendar request failed (${response.status}).`);
  const finalUrl = officialUrl(response.url || url);
  if (!["/events", "/events/list"].includes(finalUrl.pathname.replace(/\/$/, ""))) throw new Error("DBV redirected away from the public event calendar.");
  if (!/text\/html/i.test(response.headers.get("content-type") || "")) throw new Error("DBV did not return an HTML calendar.");
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("DBV calendar response is too large.");
  const body = await response.text();
  if (Buffer.byteLength(body) > MAX_BYTES) throw new Error("DBV calendar response is too large.");
  return parseEventsPage(body, finalUrl.href);
}

export async function refreshCalendar({ outputPath = "content/dbv-events.json", fetchImpl = fetch, now = new Date() } = {}) {
  const pending = [SOURCE_URL];
  const visited = new Set();
  const events = [];
  let explicitlyEmpty = false;
  while (pending.length) {
    const url = pending.shift();
    if (visited.has(url)) continue;
    if (visited.size >= MAX_PAGES) throw new Error("DBV calendar has too many pages to verify safely.");
    visited.add(url);
    const page = await fetchPage(url, fetchImpl);
    events.push(...page.events);
    explicitlyEmpty ||= page.explicitlyEmpty && (!new URL(url).search || page.regattaFilterSelected);
    // At season's end, other passes can remain on the all-events list. Confirm
    // zero regattas with DBV's own selected category and explicit empty message.
    if (!page.events.length && !page.explicitlyEmpty && page.regattaFilterUrl && !page.regattaFilterSelected && !visited.has(page.regattaFilterUrl)) {
      pending.push(page.regattaFilterUrl);
    }
    for (const next of page.pageUrls) if (!visited.has(next)) pending.push(next);
  }
  if (!events.length && !explicitlyEmpty) throw new Error("No regattas could be verified. Keeping the saved calendar.");
  const snapshot = validateSnapshot({ sourceUrl: SOURCE_URL, lastCheckedAt: now.toISOString(), events });
  const target = resolve(outputPath);
  const temporary = target + `.${process.pid}.tmp`;
  await mkdir(dirname(target), { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify(snapshot, null, 2) + "\n", "utf8");
    await rename(temporary, target);
  } finally {
    await unlink(temporary).catch(() => {});
  }
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const snapshot = await refreshCalendar({ outputPath: process.argv[2] });
    console.log(`Verified ${snapshot.events.length} DBV regattas at ${snapshot.lastCheckedAt}.`);
  } catch (error) {
    console.error(`DBV refresh failed: ${error.message}`);
    process.exitCode = 1;
  }
}
