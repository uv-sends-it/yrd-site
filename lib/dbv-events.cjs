const { parseDocument } = require("htmlparser2");

const SOURCE_URL = "https://www.dragonboatvictoria.com.au/events";
const STALE_AFTER_DAYS = 9;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function descendants(node, predicate) {
  const matches = [];
  function visit(item) {
    if (predicate(item)) matches.push(item);
    for (const child of item.children || []) visit(child);
  }
  visit(node);
  return matches;
}

function hasClass(node, name) {
  return (node.attribs?.class || "").split(/\s+/).includes(name);
}

function text(node) {
  if (node.type === "text") return node.data;
  if (["script", "style"].includes(node.name)) return "";
  return (node.children || []).map(text).join(" ").replace(/\s+/g, " ").trim();
}

function officialUrl(value, base = SOURCE_URL) {
  const url = new URL(value, base);
  if (url.protocol !== "https:" || !["www.dragonboatvictoria.com.au", "dragonboatvictoria.com.au"].includes(url.hostname) || url.username || url.password || url.port) {
    throw new Error("DBV links must use the official HTTPS website.");
  }
  url.hostname = "www.dragonboatvictoria.com.au";
  url.hash = "";
  return url;
}

function eventUrl(value) {
  const url = officialUrl(value);
  if (!/^\/events\/\d+\/?$/.test(url.pathname) || url.search) throw new Error("Invalid DBV event link.");
  return url.href.replace(/\/$/, "");
}

function validDate(value) {
  if (typeof value !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function datesFromText(value) {
  const matches = [...value.matchAll(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})\b/g)];
  if (matches.length < 1 || matches.length > 2) throw new Error("DBV event dates are missing or ambiguous.");
  const dates = matches.map(([, day, month, year]) => {
    const monthNumber = MONTHS[month.slice(0, 3).toLowerCase()];
    const value = `${year}-${String(monthNumber || 0).padStart(2, "0")}-${day.padStart(2, "0")}`;
    if (!validDate(value)) throw new Error("DBV event date is invalid.");
    return value;
  });
  if (dates.length === 2 && dates[1] < dates[0]) throw new Error("DBV event ends before it starts.");
  return { startDate: dates[0], endDate: dates[1] || dates[0] };
}

function emojiFor(title) {
  if (/lunar|new year/i.test(title)) return "🐉";
  if (/mile high|falls creek/i.test(title)) return "⛰️";
  if (/championship|champs/i.test(title)) return "🏆";
  return "🚣";
}

function parseEventsPage(html, pageUrl = SOURCE_URL) {
  if (typeof html !== "string" || html.length > 2_000_000) throw new Error("DBV calendar response is invalid or too large.");
  const doc = parseDocument(html, { decodeEntities: true });
  const heading = descendants(doc, (node) => node.name === "h1" && /^upcoming events$/i.test(text(node)));
  if (heading.length !== 1) throw new Error("DBV upcoming calendar was not found. Keeping the saved calendar.");
  const regattaLabel = descendants(doc, (node) => node.name === "label" && /^regattas?$/i.test(text(node)))[0];
  const regattaInput = regattaLabel && descendants(regattaLabel, (node) => node.name === "input" && /^\d+$/.test(node.attribs?.value || ""))[0];
  const regattaFilterUrl = regattaInput ? `${SOURCE_URL}/list?category_id=${regattaInput.attribs.value}` : null;
  const regattaFilterSelected = Boolean(regattaInput && Object.hasOwn(regattaInput.attribs, "checked"));

  const cards = descendants(doc, (node) => hasClass(node, "card-hover"));
  const events = [];
  for (const card of cards) {
    const categories = descendants(card, (node) => node.name === "a" && hasClass(node, "badge"));
    if (!categories.some((node) => /^regattas?$/i.test(text(node)))) continue;
    const anchor = descendants(card, (node) => node.name === "a" && /\/events\/\d+\/?$/.test(node.attribs?.href || ""))[0];
    if (!anchor) throw new Error("A DBV regatta has no event link.");
    const url = eventUrl(anchor.attribs.href);
    const title = text(anchor);
    if (!title || title.length > 200) throw new Error("A DBV regatta has no valid title.");
    const info = descendants(card, (node) => hasClass(node, "flex-grow-1"))[0];
    if (!info) throw new Error("A DBV regatta has an unfamiliar layout.");
    const dateNode = (info.children || []).find((node) => node.name === "div" && /\b\d{1,2}\s+[A-Za-z]{3,9}\s+20\d{2}\b/.test(text(node)));
    if (!dateNode) throw new Error("A DBV regatta has no date.");
    const locationNode = descendants(info, (node) => node.name === "div" && hasClass(node, "font-size-sm"))[0];
    const location = locationNode ? text(locationNode) : "";
    if (!location || location.length > 300) throw new Error("A DBV regatta has no valid location.");
    const statuses = descendants(card, (node) => hasClass(node, "badge") || hasClass(node, "alert"));
    const cancelled = /\bcancelled\b|\bcanceled\b/i.test([title, ...statuses.map(text)].join(" "));
    events.push({
      id: "dbv-" + new URL(url).pathname.split("/").pop(),
      title,
      ...datesFromText(text(dateNode)),
      location,
      url,
      emoji: emojiFor(title),
      cancelled
    });
  }

  const pagination = descendants(doc, (node) => hasClass(node, "pagination"));
  const links = pagination.flatMap((node) => descendants(node, (child) => child.name === "a" && child.attribs?.href));
  links.push(...descendants(doc, (node) => node.name === "a" && node.attribs?.rel?.split(/\s+/).includes("next")));
  const pageUrls = new Set();
  for (const link of links) {
    const url = officialUrl(link.attribs.href, pageUrl);
    if (!["/events", "/events/list"].includes(url.pathname.replace(/\/$/, ""))) throw new Error("DBV pagination points outside the upcoming calendar.");
    if ([...url.searchParams.keys()].some((key) => !["page", "category_id", "category_id[]"].includes(key))) throw new Error("DBV pagination contains an unexpected query.");
    pageUrls.add(url.href);
  }

  // A missing or changed event layout must not silently erase the saved dates.
  const main = descendants(doc, (node) => node.name === "main")[0] || doc;
  const explicitlyEmpty = cards.length === 0 && /\bno (?:upcoming )?events (?:found|available|to display)\b/i.test(text(main));
  if (!cards.length && !explicitlyEmpty) throw new Error("DBV returned no recognizable events. Keeping the saved calendar.");
  return { events, pageUrls: [...pageUrls], explicitlyEmpty, regattaFilterUrl, regattaFilterSelected };
}

function validateSnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.events)) throw new Error("DBV calendar data is invalid.");
  const source = officialUrl(snapshot.sourceUrl);
  if (!["/events", "/events/list"].includes(source.pathname.replace(/\/$/, "")) || source.search) throw new Error("Invalid DBV calendar source.");
  if (typeof snapshot.lastCheckedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(snapshot.lastCheckedAt) || Number.isNaN(Date.parse(snapshot.lastCheckedAt))) throw new Error("DBV calendar has no valid check time.");
  const unique = new Map();
  for (const event of snapshot.events) {
    const url = eventUrl(event.url);
    const id = "dbv-" + new URL(url).pathname.split("/").pop();
    if (event.id !== id || !validDate(event.startDate) || !validDate(event.endDate) || event.endDate < event.startDate) throw new Error("DBV calendar contains an invalid event.");
    if (typeof event.title !== "string" || !event.title.trim() || event.title.length > 200 || typeof event.location !== "string" || !event.location.trim() || event.location.length > 300 || typeof event.cancelled !== "boolean") throw new Error("DBV calendar event details are invalid.");
    const normalized = { id, title: event.title, startDate: event.startDate, endDate: event.endDate, location: event.location, url, emoji: emojiFor(event.title), cancelled: event.cancelled };
    if (unique.has(id) && JSON.stringify(unique.get(id)) !== JSON.stringify(normalized)) throw new Error("DBV lists conflicting details for the same event.");
    unique.set(id, normalized);
  }
  return { sourceUrl: SOURCE_URL, lastCheckedAt: new Date(snapshot.lastCheckedAt).toISOString(), events: [...unique.values()].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id)) };
}

function melbourneDate(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dateLabel(start, end) {
  const [year, month, day] = start.split("-");
  const [endYear, endMonth, endDay] = end.split("-");
  const monthName = new Intl.DateTimeFormat("en-AU", { month: "short", timeZone: "UTC" }).format(new Date(start + "T12:00:00Z"));
  if (start === end) return `${Number(day)} ${monthName} ${year}`;
  if (year === endYear && month === endMonth) return `${Number(day)}–${Number(endDay)} ${monthName} ${year}`;
  const format = (value) => new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T12:00:00Z"));
  return `${format(start)} – ${format(end)}`;
}

function buildCalendarView(snapshot, now = new Date()) {
  let data;
  try {
    data = validateSnapshot(snapshot);
  } catch {
    return { events: [], sourceUrl: SOURCE_URL, lastCheckedAt: null, checkedLabel: "Not yet checked", isStale: true };
  }
  const today = melbourneDate(now);
  const age = now.valueOf() - Date.parse(data.lastCheckedAt);
  return {
    ...data,
    events: data.events.filter((event) => !event.cancelled && event.endDate >= today).map((event) => ({ ...event, dateLabel: dateLabel(event.startDate, event.endDate) })),
    checkedLabel: new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Melbourne" }).format(new Date(data.lastCheckedAt)),
    isStale: age > STALE_AFTER_DAYS * 86400000 || age < -300000
  };
}

module.exports = { SOURCE_URL, STALE_AFTER_DAYS, parseEventsPage, validateSnapshot, buildCalendarView, melbourneDate, officialUrl };
