const fs = require("node:fs");
const path = require("node:path");
const { buildSchedule } = require("../../lib/schedule-data.cjs");
module.exports = () => {
  try { return buildSchedule(JSON.parse(fs.readFileSync(path.join(__dirname, "../../content/schedule.json"), "utf8"))); }
  catch { return buildSchedule(null); }
};
