/* Golf Pocket Trainer – Einstieg für Neue (v4.160.0).
   Reine Funktionen (ohne DOM, getestet): Loch-Eingabe ohne Details als Start für Neue und
   drei Drills „Für dich empfohlen“ oben im Drills-Bereich.
   Klassisches Skript (global), geladen vor js/training.js und js/app.js. */

// So viele Drills zeigt die ungefilterte Liste, bis man „Alle zeigen“ tippt
const DRILLS_PREVIEW_COUNT = 6;

/* Loch-Eingabe: „Für Coach & Statistik“ zu (true) oder offen (false). Hat jemand schon einmal
   auf- oder zugeklappt, gilt das. Sonst starten Neue zugeklappt; wer schon fertige Runden hat, sieht
   die Details offen wie bisher (früher „Schnell“/„Detail“, seit v4.194.0 aufklappbar). */
function entryQuickDefault(stored, hasDoneRound) {
  if (stored === '1') return true;
  if (stored === '0') return false;
  return !hasDoneRound;
}

// Dezember bis Februar: lieber Drills, die zu Hause gehen
function drillPickIsWinter(month) {
  return month === 12 || month === 1 || month === 2;
}

/* Reihenfolge der Rubriken für die Empfehlung:
   1. der größte Hebel aus den Runden (zwei Drills daraus),
   2. Anfänger und „Platzreife“: Grundlagen, Putten, Kurzspiel,
   3. „Technik verbessern“ ohne Rundendaten: Abschlag, Annäherung, Kurzspiel,
   4. sonst Putten, Kurzspiel, Annäherung (dort liegen die meisten Schläge). */
function drillPickTopics(ctx) {
  const c = ctx || {};
  const goals = Array.isArray(c.goals) ? c.goals : [];
  const order = [];
  if (c.tipKey) order.push(c.tipKey, c.tipKey);
  if (c.level === 'new' || goals.includes('pr')) order.push('basics', 'putting', 'short');
  else if (!c.tipKey && goals[0] === 'tech') order.push('tee', 'approach', 'short');
  else order.push('putting', 'short', 'approach');
  order.push('basics', 'putting', 'short', 'approach', 'tee');
  return order;
}

/* Bis zu drei Drills für „Für dich empfohlen“.
   ctx: tipKey, level, goals, month, placesOf(d) → ['range', 'home', …], reps: { id: Trainingstage vor heute }.
   Bevorzugt Drills mit wenigen Trainingstagen, so wechselt die Auswahl von Tag zu Tag. */
function drillPicksForYou(drills, ctx) {
  const c = ctx || {};
  const reps = c.reps || {};
  const placesOf = typeof c.placesOf === 'function' ? c.placesOf : (d => d.places || []);
  const winter = drillPickIsWinter(c.month);
  const atHome = d => (placesOf(d).includes('home') ? 1 : 0);
  const picks = [];
  for (const topic of drillPickTopics(c)) {
    if (picks.length >= 3) break;
    const cands = (drills || [])
      .map((d, i) => ({ d, i }))
      .filter(x => x.d.topic === topic && !picks.includes(x.d));
    if (!cands.length) continue;
    cands.sort((a, b) => (winter ? atHome(b.d) - atHome(a.d) : 0) || (reps[a.d.id] || 0) - (reps[b.d.id] || 0) || a.i - b.i);
    picks.push(cands[0].d);
  }
  return picks;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DRILLS_PREVIEW_COUNT, entryQuickDefault, drillPickIsWinter, drillPickTopics, drillPicksForYou };
}
