export function normalize(value) {
  return value.toLowerCase().replace(/[’‘]/g, "'").replace(/\bteam\s+app\b/g, "teamapp").replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim();
}

export function bestFaq(question, facts) {
  const q = normalize(question);
  const use = (id) => ({ fact: facts.find((fact) => fact.id === id), score: 100 });
  const passContext = /\b(dragon pass|trial|pass)\b/.test(q);
  if (passContext && /\b(teamapp|paddlers|access)\b/.test(q)) return use("trial_mentor");
  if (passContext && /\b(expir\w*|finished|over|ends?|ending|after|completed?)\b/.test(q)) return use("paid_membership");
  if (/\b(?:i(?:'ve| have)?(?: just| already)? (?:paid|joined)|i am (?:already )?a (?:paid )?member|(?:just|already) (?:paid|joined|became))\b/.test(q)) return use("teamapp");

  const qTokens = new Set(q.split(" ").filter((word) => word.length > 2));
  let best = null;
  let bestScore = 0;
  for (const fact of facts) {
    let score = 0;
    for (const pattern of fact.patterns || []) {
      const p = normalize(pattern);
      if (q === p) score += 20;
      else if (p.length >= 5 && q.includes(p)) score += 10;
    }
    for (const keyword of fact.keywords || []) {
      const k = normalize(keyword);
      if (q === k) score += 8;
      else if (k.includes(" ") && q.includes(k)) score += 5;
      else if (!k.includes(" ") && qTokens.has(k)) score += 3;
    }
    if (score > bestScore) { best = fact; bestScore = score; }
  }
  return { fact: best, score: bestScore };
}
