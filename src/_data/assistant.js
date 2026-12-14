const fs = require("node:fs");
const path = require("node:path");
const { buildAssistant } = require("../../lib/assistant-data.cjs");
const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, "../../content", name), "utf8"));

module.exports = () => buildAssistant({
  base: read("assistant.json"),
  site: read("site.json"),
  club: read("club.json"),
  schedule: require("./schedule")(),
  dbv: require("./dbv")()
});
