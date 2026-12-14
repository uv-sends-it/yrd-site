import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { bestFaq } from "../src/assets/faq-match.mjs";
const require = createRequire(import.meta.url);
const { buildAssistant } = require("../lib/assistant-data.cjs");
const { buildSchedule } = require("../lib/schedule-data.cjs");
const read = (file) => JSON.parse(fs.readFileSync(new URL(`../content/${file}`, import.meta.url), "utf8"));
const now = new Date("2026-12-14T09:00:00Z");

test("shared club facts and links reach chatbot answers without separate edits", () => {
  const club = read("club.json");
  const site = { ...read("site.json"), memberEmail: "members@example.test" };
  club.channels.teamapp.description = "A changed club instruction.";
  const data = buildAssistant({ base: read("assistant.json"), club, site, schedule: { verified: false }, dbv: { isStale: true, events: [] } }, now);
  const facts = Object.fromEntries(data.facts.map((fact) => [fact.id, fact]));
  assert.equal(facts.teamapp.answer, club.channels.teamapp.description);
  assert.match(facts.member_email.answer, /members@example\.test/);
  assert.equal(facts.paid_membership.action.registrationKind, "membership");
  assert.equal(facts.signup.action.registrationKind, "trial");
  assert.ok(!facts.signup.patterns.includes("dragon pass"));
  assert.doesNotMatch(JSON.stringify(data), /\$\s*\d/);
});

test("stale or past training is not presented as the next session", () => {
  const snapshot = { syncedAt: "2026-12-14T08:00:00Z", sessions: [{ start: "2026-12-16T07:15:00Z", day: "Wednesday 16 Dec", time: "6:15 pm" }] };
  assert.equal(buildSchedule(snapshot, now).verified, true);
  assert.equal(buildSchedule(snapshot, new Date("2026-12-17T09:00:00Z")).verified, false);
  assert.equal(buildSchedule({ ...snapshot, syncedAt: "2026-12-01T08:00:00Z" }, now).verified, false);
  assert.equal(buildSchedule(null, now).verified, false);
  assert.equal(buildSchedule({ ...snapshot, sessions: [{ start: snapshot.sessions[0].start }] }, now).verified, false);
});

test("member questions do not send existing paddlers back to a free-trial signup", () => {
  const facts = buildAssistant({ base: read("assistant.json"), club: read("club.json"), site: read("site.json"), schedule: { verified: false }, dbv: { isStale: true, events: [] } }, now).facts;
  for (const query of ["My Dragon Pass is over", "My Dragon Pass expires soon", "What do I do after my trial?"]) {
    assert.equal(bestFaq(query, facts).fact.id, "paid_membership", query);
  }
  for (const query of ["I have just paid for membership", "I've joined. What next?"]) {
    assert.equal(bestFaq(query, facts).fact.id, "teamapp", query);
  }
  assert.equal(bestFaq("Can I use TeamApp during my Dragon Pass?", facts).fact.id, "trial_mentor");
  assert.equal(bestFaq("How do I sign up?", facts).fact.id, "signup");
});

test("chatbot uses the current calendar and withholds a stale race date", () => {
  const base = read("assistant.json"), club = read("club.json"), site = read("site.json");
  const race = { title: "Example regatta", dateLabel: "24 Jan 2027" };
  const args = { base, club, site, schedule: { verified: false }, dbv: { isStale: false, events: [race] } };
  assert.match(buildAssistant(args, now).facts.find((fact) => fact.id === "regattas").answer, /Example regatta/);
  args.dbv.isStale = true;
  assert.doesNotMatch(buildAssistant(args, now).facts.find((fact) => fact.id === "regattas").answer, /Example regatta/);
});
