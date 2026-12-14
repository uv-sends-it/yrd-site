function buildAssistant({ base, site, club, schedule, dbv }, now = new Date()) {
  const result = structuredClone(base);
  result.updated = now.toISOString().slice(0, 10);
  result.generatedAt = now.toISOString();
  const byId = new Map(result.facts.map((fact) => [fact.id, fact]));
  const set = (id, values) => Object.assign(byId.get(id), values);
  const link = (label, href, registrationKind) => ({ type: "link", label, href, ...(registrationKind ? { registrationKind } : {}) });

  set("signup", {
    answer: club.trial.summary,
    patterns: byId.get("signup").patterns.filter((pattern) => pattern !== "dragon pass"),
    action: link("Get your Dragon Pass", site.dragonPassUrl, "trial")
  });
  set("rock_up", { action: link("Get your Dragon Pass", site.dragonPassUrl, "trial") });
  set("gear", { answer: club.gear });
  set("facilities", { answer: club.facilities });
  set("location", { answer: `We train at ${site.location}.`, action: link("Get directions", site.mapsUrl) });
  set("trial_cost", {
    answer: `${club.trial.summary} ${club.membership.prices}`,
    action: link("See membership options", site.membershipUrl + "#dragon-pass")
  });
  set("paid_membership", {
    answer: `${club.membership.summary} ${club.membership.prices}`,
    patterns: [...byId.get("paid_membership").patterns, "my dragon pass expires", "my dragon pass is expiring", "dragon pass expires", "pass has expired", "pass expires", "pass is expiring", "pass ends", "expiring dragon pass", "renew my membership", "renew membership", "membership renewal"],
    keywords: [...byId.get("paid_membership").keywords, "renew", "renewal", "expired", "expiring"],
    action: link("Choose or renew membership", site.dragonPassUrl, "membership")
  });
  set("teamapp", {
    answer: club.channels.teamapp.description,
    patterns: [...byId.get("teamapp").patterns, "i have joined", "i've joined", "i have paid", "i've paid", "already a member", "already joined", "just became a member"],
    action: link("New member steps", site.membershipUrl + "#new-member")
  });
  set("facebook_group", {
    answer: club.channels.facebook.description,
    action: link(club.channels.facebook.actionLabel, site.facebookGroupUrl)
  });
  set("member_email", {
    answer: `${club.channels.email.description} For joining help, email ${site.memberEmail}.`,
    action: link("Member guide", site.membershipUrl)
  });
  set("calendar", {
    answer: club.calendarHelp,
    action: link("Subscribe through TeamApp", site.calendarSubscriptionHelpUrl)
  });
  set("cancellation", { answer: club.cancellation, action: link("Open TeamApp", site.teamAppUrl) });

  const next = schedule.verified && schedule.sessions[0];
  set("schedule", {
    answer: next
      ? next.cancelled
        ? "The next listed training session is cancelled. Check TeamApp before travelling."
        : `Next listed training: ${next.day}, ${next.time}. Check TeamApp for changes and confirm your first visit with your mentor.`
      : "The next training session is not verified here. Check TeamApp, or contact your mentor before your first visit.",
    action: link("View training details", "/join/")
  });
  const race = !dbv.isStale && dbv.events?.[0];
  set("regattas", {
    answer: race
      ? `Next DBV regatta: ${race.title}, ${race.dateLabel}. ${club.attendanceNote}`
      : `Check the official DBV calendar for the latest dates. ${club.attendanceNote}`,
    action: link("Explore regattas", site.membershipUrl + "#regattas")
  });
  result.facts.push({
    id: "trial_mentor",
    patterns: ["who is my mentor", "how do i confirm my seat", "dragon pass mentor", "can i use teamapp during my trial", "teamapp on dragon pass"],
    keywords: ["mentor", "confirm my seat", "trial access"],
    answer: `${club.trial.mentor} ${club.trial.access}`,
    action: link("Your Dragon Pass steps", site.membershipUrl + "#dragon-pass")
  }, {
    id: "gallery",
    patterns: ["where are the photos", "where are the videos", "show me the gallery", "on the water"],
    keywords: ["photos", "gallery", "videos", "instagram"],
    answer: "Open the gallery to view club photos here. You can also choose to load public Instagram clips.",
    action: link("Open the gallery", "/gallery/")
  });
  return result;
}

module.exports = { buildAssistant };
