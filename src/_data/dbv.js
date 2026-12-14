const fs = require("node:fs");
const path = require("node:path");
const { buildCalendarView } = require("../../lib/dbv-events.cjs");

module.exports = function () {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(__dirname, "../../content/dbv-events.json"), "utf8"));
    return buildCalendarView(data);
  } catch {
    return buildCalendarView(null);
  }
};
