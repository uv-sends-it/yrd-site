import fs from "node:fs/promises";
import calendar from "../lib/dbv-events.cjs";

let snapshot;
try { snapshot = JSON.parse(await fs.readFile("content/dbv-events.json", "utf8")); }
catch { snapshot = null; }
const view = calendar.buildCalendarView(snapshot);
const message = view.isStale
  ? "DBV calendar needs attention: no verified update within nine days. The website directs visitors to the official calendar."
  : `DBV calendar checked ${view.checkedLabel}; ${view.events.length} upcoming regattas.`;
console.log(message);
if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, "## Calendar freshness\n" + message + "\n");
if (view.isStale) process.exitCode = 1;
