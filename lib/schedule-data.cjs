const FALLBACK = {
  day: "Check TeamApp",
  time: "",
  notes: "Next training session not verified. Check TeamApp before attending."
};

function buildSchedule(snapshot, now = new Date()) {
  const fallback = () => ({ verified: false, sessions: [{ ...FALLBACK }] });
  if (!snapshot || !Array.isArray(snapshot.sessions)) return fallback();
  const checked = Date.parse(snapshot.syncedAt);
  const fresh = Number.isFinite(checked) && checked <= now.getTime() + 60000 && now - checked <= 48 * 60 * 60 * 1000;
  const next = snapshot.sessions.find((session) => session && typeof session.day === "string" && session.day.trim() && typeof session.time === "string" && session.time.trim() && Number.isFinite(Date.parse(session.start)) && Date.parse(session.start) >= now.getTime());
  if (!fresh || !next) return fallback();
  return { ...snapshot, verified: true, sessions: [next] };
}

module.exports = { buildSchedule };
