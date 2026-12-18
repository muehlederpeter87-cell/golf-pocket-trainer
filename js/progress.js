/* Golf Pocket Trainer – Level, XP, Abzeichen, Golf-Form, Bestwerte, Wochenkarte.
   Klassisches Skript (global), geladen vor js/app.js. */

/* ========================================================================
   GAMIFICATION LEVELS & ACHIEVEMENTS ENGINE
   ======================================================================== */
const GAMIFICATION_LEVELS = [
  {
    level: 1,
    name: 'Range-Rookie',
    minXp: 0,
    icon: 'sports_golf',
    desc: 'Dein Startpunkt: Baue Setup, Griff und erste saubere Ballkontakte auf.'
  },
  {
    level: 2,
    name: 'Platzreife-Anwärter',
    minXp: 300,
    icon: 'flag',
    desc: 'Erste Routinen sitzen! Du trainierst strukturiert an Eisen, Kurzspiel und Putten.'
  },
  {
    level: 3,
    name: 'Club-Golfer',
    minXp: 900,
    icon: 'golf_course',
    desc: 'Solide Konstanz auf der Range und ein klarer Plan für Tee 1.'
  },
  {
    level: 4,
    name: 'Single-Handicaper',
    minXp: 2000,
    icon: 'military_tech',
    desc: 'Starkes Kursmanagement, kalibrierte Wedges und kaum noch 3-Putts.'
  },
  {
    level: 5,
    name: 'Tour-Aspirant',
    minXp: 4000,
    icon: 'workspace_premium',
    desc: 'Herausragende Disziplin: Du wiederholst deine Drills Woche für Woche und sammelst Gold-Stufen.'
  },
  {
    level: 6,
    name: 'Scratch-Legende (HCP 0)',
    minXp: 7000,
    icon: 'emoji_events',
    desc: 'Maximale Meisterschaft: Du beherrschst Technik, Strategie und mentales Spiel.'
  }
];

/* --- XP-Regeln (v4.33.0): Wiederholung wird belohnt, nicht nur das erste Mal --- */
const XP_RULES = {
  drillRep: 20,            // je Drill und Trainingstag
  drillConsistency: 10,    // Konstanz-Bonus: gleicher Drill innerhalb von 7 Tagen wiederholt
  consistencyWindowDays: 7,
  warmupPhase: 10,         // je Warm-up-Phase und Tag
  checklistDay: 25,        // Range-Checkliste an einem Tag komplett
  checkin: 25,             // Trainings-Check-in je Tag
  weeklyGoal: 50,          // Wochenziel erreicht
  weeklyGoalDays: 3,       // … an 3 Tagen pro Woche trainiert
  challenge: 50,           // Challenge-Einheit (einmaliger Programm-Meilenstein)
  round9: 25,              // Golfrunde über 9 Loch (je Tag)
  round18: 40,             // Golfrunde über 18 Loch (je Tag)
  scratch: 60,             // Strategie-Prinzip „kann ich“ (einmaliger Meilenstein)
  courseDrill: 15          // v4.223.0: Platz-Aufgabe auf einer Trainingsrunde geschafft (js/course-training.js)
};

// Stufen je Drill, gezählt in verschiedenen Trainingstagen
const DRILL_MASTERY_TIERS = [
  { key: 'bronze', label: 'Bronze', icon: '🥉', days: 3, xp: 30 },
  { key: 'silver', label: 'Silber', icon: '🥈', days: 8, xp: 60 },
  { key: 'gold', label: 'Gold', icon: '🥇', days: 15, xp: 120 }
];

function drillMastery(drillId) {
  const dates = repDates('drill', drillId);
  const reps = dates.length;
  let tier = null;
  DRILL_MASTERY_TIERS.forEach(t => { if (reps >= t.days) tier = t; });
  const next = DRILL_MASTERY_TIERS.find(t => reps < t.days) || null;
  const prevDays = tier ? tier.days : 0;
  const pct = next ? Math.round(((reps - prevDays) / (next.days - prevDays)) * 100) : 100;
  const today = localDateKey();
  const lastBeforeToday = [...dates].reverse().find(d => d < today) || null;
  return { reps, tier, next, toNext: next ? next.days - reps : 0, pct, last: dates[dates.length - 1] || null, lastBeforeToday };
}

// XP, die ein heute neu eingetragener Drill bringt (ohne Wochen-/Level-Effekte)
function drillGainIfLoggedToday(drillId) {
  const m = drillMastery(drillId);
  let xp = XP_RULES.drillRep;
  if (m.lastBeforeToday && daysBetweenKeys(m.lastBeforeToday, localDateKey()) <= XP_RULES.consistencyWindowDays) xp += XP_RULES.drillConsistency;
  const reached = DRILL_MASTERY_TIERS.find(t => t.days === m.reps + 1);
  if (reached) xp += reached.xp;
  return xp;
}

// Montag der Kalenderwoche als Schlüssel
function weekKeyOf(day) {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7));
  return localDateKey(dt);
}

// Trainingstage = Tage mit eingetragenem Drill, Warm-up, Checkliste, Check-in, Challenge oder Strategie-Prinzip
function trainingDaySet() {
  const days = new Set();
  Object.values(repLog).forEach(list => list.forEach(d => days.add(d)));
  Object.keys(dailyCheckins).forEach(d => { if (isValidIsoDate(d)) days.add(d); });
  activityLog.forEach(item => {
    if (item.category === 'challenge' || item.category === 'scratch') {
      const d = localDateKey(item.timestamp);
      if (d) days.add(d);
    }
  });
  return days;
}

function computeWeeklyGoalState() {
  const perWeek = new Map();
  trainingDaySet().forEach(d => {
    const wk = weekKeyOf(d);
    perWeek.set(wk, (perWeek.get(wk) || 0) + 1);
  });
  let reached = 0;
  perWeek.forEach(n => { if (n >= XP_RULES.weeklyGoalDays) reached++; });
  const currentWeekDays = perWeek.get(weekKeyOf(localDateKey())) || 0;
  return { reached, currentWeekDays, target: XP_RULES.weeklyGoalDays };
}

function computeXpBreakdown() {
  const drillIds = new Set(TRAINING_DRILLS.map(d => d.id));
  let drills = 0, consistency = 0, mastery = 0, drillReps = 0;
  drillIds.forEach(id => {
    const dates = repDates('drill', id);
    dates.forEach((day, i) => {
      drillReps++;
      drills += XP_RULES.drillRep;
      if (i > 0 && daysBetweenKeys(dates[i - 1], day) <= XP_RULES.consistencyWindowDays) consistency += XP_RULES.drillConsistency;
    });
    DRILL_MASTERY_TIERS.forEach(t => { if (dates.length >= t.days) mastery += t.xp; });
  });

  let warmupReps = 0;
  Object.keys(repLog).forEach(key => {
    if (key.startsWith('warmup:') && parseWarmupPhaseKey(key.slice(7))) warmupReps += repLog[key].length;
  });

  const checklistDayCount = new Map();
  CHECKLIST_ITEMS.forEach(item => repDates('chk', item.id).forEach(d => checklistDayCount.set(d, (checklistDayCount.get(d) || 0) + 1)));
  let checklistDays = 0;
  checklistDayCount.forEach(n => { if (n >= CHECKLIST_ITEMS.length) checklistDays++; });

  const weekly = computeWeeklyGoalState();
  const parts = {
    drills,
    consistency,
    mastery,
    warmup: warmupReps * XP_RULES.warmupPhase,
    checklist: checklistDays * XP_RULES.checklistDay,
    checkin: Object.keys(dailyCheckins).length * XP_RULES.checkin,
    weekly: weekly.reached * XP_RULES.weeklyGoal,
    challenge: (completedChallengeDays.size + challengeArchivedSessions) * XP_RULES.challenge,
    scratch: masteredScratchPillars.size * XP_RULES.scratch,
    round: repDates('round', '9').length * XP_RULES.round9 + repDates('round', '18').length * XP_RULES.round18,
    courseDrill: (typeof ctOkCount === 'function' ? ctOkCount() : 0) * XP_RULES.courseDrill
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return Object.assign({ total, drillReps, warmupReps, checklistDays, weeklyGoalsReached: weekly.reached, weeklyState: weekly }, parts);
}

function computeGamificationState() {
  const breakdown = computeXpBreakdown();
  const totalXp = breakdown.total;

  let currentIdx = 0;
  for (let i = 0; i < GAMIFICATION_LEVELS.length; i++) {
    if (totalXp >= GAMIFICATION_LEVELS[i].minXp) {
      currentIdx = i;
    }
  }

  const currentLvl = GAMIFICATION_LEVELS[currentIdx];
  const nextLvl = GAMIFICATION_LEVELS[currentIdx + 1] || null;
  let progressPct = 100;
  let xpRemaining = 0;

  if (nextLvl) {
    const span = nextLvl.minXp - currentLvl.minXp;
    const gainedInLevel = totalXp - currentLvl.minXp;
    progressPct = Math.min(100, Math.max(0, Math.round((gainedInLevel / span) * 100)));
    xpRemaining = Math.max(0, nextLvl.minXp - totalXp);
  }

  return { totalXp, currentLvl, nextLvl, progressPct, xpRemaining, breakdown };
}

function getGamificationAchievements() {
  const { activeDays, streak } = computeActivityStreakAndDays();
  const indoorDrillsCount = TRAINING_DRILLS.filter(d => d.discipline === 'indoor' && completedDrills.has(d.id)).length;
  const puttingDrills = TRAINING_DRILLS.filter(d => d.discipline === 'putting');
  const puttingBronze = puttingDrills.filter(d => drillMastery(d.id).tier).length;
  const tierCount = key => {
    const min = DRILL_MASTERY_TIERS.find(t => t.key === key).days;
    return TRAINING_DRILLS.filter(d => repDates('drill', d.id).length >= min).length;
  };
  const dailyCheckinCount = Object.keys(dailyCheckins).length;
  const xp = computeXpBreakdown();

  return [
    {
      id: 'ach-first-step',
      icon: 'rocket_launch',
      title: 'Erster Abschlag',
      desc: 'Ersten Meilenstein in der App abgeschlossen.',
      earned: activityLog.length >= 1
    },
    {
      id: 'ach-daily-checkin',
      icon: 'today',
      title: 'Tages-Routine',
      desc: 'Mindestens 5 Trainings-Check-ins abgeschlossen.',
      earned: dailyCheckinCount >= 5
    },
    {
      id: 'ach-range-pro',
      icon: 'fact_check',
      title: 'Range-Stratege',
      desc: `An 5 Tagen alle ${CHECKLIST_ITEMS.length} Punkte der früheren Range-Checkliste abgehakt.`,
      earned: xp.checklistDays >= 5
    },
    {
      id: 'ach-drill-master',
      icon: 'fitness_center',
      title: 'Drill-Entdecker',
      desc: `Mindestens 6 verschiedene Drills trainiert (${Math.min(6, completedDrills.size)}/6).`,
      earned: completedDrills.size >= 6
    },
    {
      id: 'ach-drill-bronze',
      icon: 'repeat',
      title: 'Erste Routine',
      desc: 'Einen Drill an 3 verschiedenen Tagen trainiert (🥉 Bronze).',
      earned: tierCount('bronze') >= 1
    },
    {
      id: 'ach-drill-silver',
      icon: 'workspace_premium',
      title: 'Muskelgedächtnis',
      desc: `3 Drills auf 🥈 Silber gebracht – je 8 Trainingstage (${Math.min(3, tierCount('silver'))}/3).`,
      earned: tierCount('silver') >= 3
    },
    {
      id: 'ach-drill-gold',
      icon: 'emoji_events',
      title: 'Gold-Standard',
      desc: 'Einen Drill an 15 verschiedenen Tagen trainiert (🥇 Gold).',
      earned: tierCount('gold') >= 1
    },
    {
      id: 'ach-weekly-rhythm',
      icon: 'event_repeat',
      title: 'Wochen-Rhythmus',
      desc: `Das Wochenziel (${XP_RULES.weeklyGoalDays} Trainingstage) in 4 Wochen erreicht (${Math.min(4, xp.weeklyGoalsReached)}/4).`,
      earned: xp.weeklyGoalsReached >= 4
    },
    {
      id: 'ach-putt-wizard',
      icon: 'adjust',
      title: 'Grün-Flüsterer',
      desc: `Alle ${puttingDrills.length} Putting-Drills auf 🥉 Bronze gebracht (${puttingBronze}/${puttingDrills.length}).`,
      earned: puttingDrills.length > 0 && puttingBronze >= puttingDrills.length
    },
    {
      id: 'ach-winter-warrior',
      icon: 'ac_unit',
      title: 'Winter-Krieger',
      desc: 'Mindestens 2 Drills für zu Hause absolviert.',
      earned: indoorDrillsCount >= 2
    },
    {
      id: 'ach-chal-half',
      icon: 'calendar_month',
      title: 'Challenge-Halbzeit',
      desc: `Mindestens die Hälfte der Einheiten deiner Challenge geschafft (${completedChallengeDays.size}/${Math.ceil(challengeTotal() / 2)}).`,
      earned: completedChallengeDays.size >= Math.ceil(challengeTotal() / 2) || challengeHistory.some(h => h.done >= Math.ceil(h.total / 2))
    },
    {
      id: 'ach-chal-finisher',
      icon: 'verified',
      title: 'Challenge-Finisher',
      desc: `Alle ${challengeTotal()} Einheiten einer Challenge abgeschlossen.`,
      earned: completedChallengeDays.size >= challengeTotal() || challengeHistory.some(h => h.done >= h.total)
    },
    {
      id: 'ach-scratch-mind',
      icon: 'psychology',
      title: 'Strategie-Kopf',
      desc: 'Früher mindestens 4 Prinzipien der Spielstrategie abgehakt.',
      earned: masteredScratchPillars.size >= 4
    },
    {
      id: 'ach-streak-3',
      icon: 'local_fire_department',
      title: 'Trainings-Serie',
      desc: 'An mindestens 3 verschiedenen Tagen aktiv trainiert.',
      earned: activeDays >= 3 || streak >= 3
    }
  // Range-Checkliste gibt es seit v4.150.0 nicht mehr: ihr Abzeichen nur zeigen, wenn es schon verdient ist
  // Spielstrategie wird seit v4.155.0 nicht mehr abgehakt: ihr Abzeichen ebenso
  ].filter(a => (a.id !== 'ach-range-pro' && a.id !== 'ach-scratch-mind') || a.earned);
}

/* ========================================================================
   GOLF-FORM (v4.36.0): aktuelle Trainingsform aus den letzten 14 Tagen.
   Das Level (XP) kann nur steigen – die Form sinkt ohne Training.
   ======================================================================== */
const FORM_RULES = {
  windowDays: 14,   // betrachteter Zeitraum
  decay: 0.85,      // jeder Tag Abstand zählt 15 % weniger
  dayCap: 50,       // mehr als 50 Punkte pro Tag zählen nicht
  target: 100,      // ≈ 3 gute Trainings pro Woche = Form 100
  points: { challenge: 40, round18: 40, round9: 25, checkinActive: 30, checkinPlan: 10, drill: 12, drillMax: 30, warmup: 10, checklist: 5, scratch: 20 }
};

// Trainingspunkte je Tag (YYYY-MM-DD -> Punkte)
function dailyTrainingLoad() {
  const P = FORM_RULES.points;
  const load = new Map();
  const add = (day, pts) => { if (isValidIsoDate(day)) load.set(day, (load.get(day) || 0) + pts); };
  const drillsPerDay = new Map();
  const onceFlags = new Set();
  Object.keys(repLog).forEach(key => {
    (repLog[key] || []).forEach(day => {
      if (key.startsWith('drill:')) drillsPerDay.set(day, (drillsPerDay.get(day) || 0) + 1);
      else if (key.startsWith('warmup:')) { if (!onceFlags.has('w' + day)) { onceFlags.add('w' + day); add(day, P.warmup); } }
      else if (key.startsWith('chk:')) { if (!onceFlags.has('c' + day)) { onceFlags.add('c' + day); add(day, P.checklist); } }
      else if (key === 'round:18') add(day, P.round18);
      else if (key === 'round:9') add(day, P.round9);
    });
  });
  drillsPerDay.forEach((n, day) => add(day, Math.min(P.drillMax, n * P.drill)));
  Object.keys(dailyCheckins).forEach(day => {
    const e = dailyCheckins[day];
    if (!e || !Array.isArray(e.focusKeys)) return;
    add(day, Array.isArray(e.done) && e.done.length ? P.checkinActive : P.checkinPlan);
  });
  activityLog.forEach(item => {
    if (item.category !== 'challenge' && item.category !== 'scratch') return;
    add(localDateKey(item.timestamp), item.category === 'challenge' ? P.challenge : P.scratch);
  });
  load.forEach((v, k) => load.set(k, Math.min(FORM_RULES.dayCap, v)));
  return load;
}

function shiftDayKey(day, delta) {
  const [y, m, d] = day.split('-').map(Number);
  return localDateKey(new Date(y, m - 1, d + delta));
}

/* v4.66.0: Die Golf-Form berücksichtigt auch die Ergebnisse der letzten Runden – gemessen am Handicap
   (zur Runde eingetragener HCP-Index, sonst dein eigener). Rechenlogik in js/round-stats.js. */
function golfFormRoundPoints() {
  return roundFormPoints(finishedRounds(), typeof userHcp === 'number' ? userHcp : null);
}

function trainingFormAt(load, day) {
  let sum = 0;
  for (let i = 0; i < FORM_RULES.windowDays; i++) sum += (load.get(shiftDayKey(day, -i)) || 0) * Math.pow(FORM_RULES.decay, i);
  return Math.min(100, Math.round((sum / FORM_RULES.target) * 100));
}

function computeGolfForm(refDay = localDateKey(), load = dailyTrainingLoad(), roundPoints = golfFormRoundPoints()) {
  const training = trainingFormAt(load, refDay);
  const rounds = roundFormAt(roundPoints, refDay);
  const { value, roundShare } = combineGolfForm(training, rounds);
  const lastDay = [...load.keys()].filter(d => d <= refDay && load.get(d) > 0).sort().pop() || null;
  return { value, training, rounds, roundShare, lastDay, daysSince: lastDay ? daysBetweenKeys(lastDay, refDay) : null };
}

function golfFormStatus(value, hasHistory) {
  if (value >= 80) return 'Top in Form';
  if (value >= 55) return 'In Form';
  if (value >= 30) return 'Im Aufbau';
  if (value > 0) return 'Eingerostet';
  return hasHistory ? 'Pause' : 'Bereit zum Start';
}

/* ========================================================================
   PERSÖNLICHE BESTWERTE & WOCHENKARTE ZUM TEILEN (v4.38.0) – ohne Server
   ======================================================================== */
function formValueAt(load, day, roundPoints = golfFormRoundPoints()) {
  return combineGolfForm(trainingFormAt(load, day), roundFormAt(roundPoints, day)).value;
}

// Alle Tage mit Training (Drills, Warm-up, Check-in, Challenge, Runden …)
function allTrainingDays() {
  const days = trainingDaySet();
  activityLog.forEach(item => { const d = localDateKey(item.timestamp); if (d) days.add(d); });
  return days;
}

// Bestwerte bis einschließlich 'until'
function computePersonalBests(until = localDateKey(), load = dailyTrainingLoad(), daySet = allTrainingDays(), roundPoints = golfFormRoundPoints()) {
  const bests = { form: { value: 0, day: null }, streak: { value: 0, day: null }, week: { value: 0, day: null } };
  const loadDays = [...load.keys()].filter(d => d <= until && load.get(d) > 0).sort();
  if (loadDays.length) {
    // Form: jeden Tag ab dem ersten Training (höchstens 2 Jahre) durchrechnen
    let d = loadDays[0];
    const earliest = shiftDayKey(until, -730);
    if (d < earliest) d = earliest;
    while (d <= until) {
      const v = formValueAt(load, d, roundPoints);
      if (v > bests.form.value) bests.form = { value: v, day: d };
      d = shiftDayKey(d, 1);
    }
  }
  const days = [...daySet].filter(d => isValidIsoDate(d) && d <= until).sort();
  let run = 0, prev = null;
  const perWeek = new Map();
  days.forEach(d => {
    run = prev && shiftDayKey(prev, 1) === d ? run + 1 : 1;
    if (run > bests.streak.value) bests.streak = { value: run, day: d };
    prev = d;
    const wk = weekKeyOf(d);
    perWeek.set(wk, (perWeek.get(wk) || 0) + 1);
  });
  perWeek.forEach((n, wk) => { if (n > bests.week.value) bests.week = { value: n, day: wk }; });
  return bests;
}

// Bestwerte jetzt + welche davon diese Woche neu aufgestellt wurden
function personalBestsWithRecords() {
  const load = dailyTrainingLoad();
  const daySet = allTrainingDays();
  const today = localDateKey();
  const monday = weekKeyOf(today);
  const rp = golfFormRoundPoints();
  const now = computePersonalBests(today, load, daySet, rp);
  const before = computePersonalBests(shiftDayKey(monday, -1), load, daySet, rp);
  const isNew = k => now[k].value > 0 && now[k].value > before[k].value && now[k].day >= monday;
  return { bests: now, isNew: { form: isNew('form'), streak: isNew('streak'), week: isNew('week') } };
}

function formatDayShort(day) {
  if (!day) return '';
  const [y, m, d] = day.split('-');
  return `${d}.${m}.${String(y).slice(2)}`;
}

function weekShareSummary() {
  const today = localDateKey();
  const monday = weekKeyOf(today);
  const sunday = shiftDayKey(monday, 6);
  const load = dailyTrainingLoad();
  const daysThisWeek = [...allTrainingDays()].filter(d => d >= monday && d <= today).length;
  const inWeek = list => list.filter(d => d >= monday && d <= today).length;
  const r9 = inWeek(repDates('round', '9')), r18 = inWeek(repDates('round', '18'));
  const form = formValueAt(load, today);
  const { currentLvl } = computeGamificationState();
  const { streak } = computeActivityStreakAndDays();
  const { bests, isNew } = personalBestsWithRecords();
  const records = [];
  if (isNew.form) records.push(`Golf-Form ${bests.form.value}`);
  if (isNew.week) records.push(`${bests.week.value} Trainingstage in einer Woche`);
  if (isNew.streak) records.push(`${bests.streak.value} Tage Serie`);
  const [, m1, d1] = monday.split('-');
  const [, m2, d2] = sunday.split('-');
  return {
    range: `${d1}.${m1}. – ${d2}.${m2}.`,
    form, status: golfFormStatus(form, allTrainingDays().size > 0),
    days: daysThisWeek, target: XP_RULES.weeklyGoalDays,
    rounds: r9 + r18, holes: r9 * 9 + r18 * 18,
    streak, level: currentLvl,
    challenge: challengeStatus === 'none' ? '' : `${completedChallengeDays.size}/${challengeTotal()}`,
    records
  };
}

function weekShareText(w = weekShareSummary()) {
  const lines = [
    `⛳ Meine Golf-Woche (${w.range})`,
    `Golf-Form ${w.form} · ${w.status}`,
    `${w.days} Trainingstage${w.rounds ? ` · ${w.rounds} ${w.rounds === 1 ? 'Runde' : 'Runden'} (${w.holes} Loch)` : ''}${w.streak > 1 ? ` · ${w.streak} Tage Serie` : ''}`,
    `Level ${w.level.level} · ${w.level.name}`
  ];
  if (w.records.length) lines.push(`🏆 Neuer Rekord: ${w.records.join(', ')}`);
  lines.push('– Golf Pocket Trainer');
  return lines.join('\n');
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function renderWeekShareImage(w = weekShareSummary()) {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const F = 'Roboto, "Helvetica Neue", Arial, sans-serif';
  const FD = F;
  try { await Promise.all(['400', '700', '800'].map(wt => document.fonts.load(`${wt} 40px Roboto`))); } catch (e) { /* Systemschrift */ }

  ctx.fillStyle = '#0B3324';
  ctx.fillRect(0, 0, W, H);
  // Höhenlinien wie im Green-Buch
  ctx.strokeStyle = 'rgba(166, 221, 184, 0.13)';
  ctx.lineWidth = 3;
  for (let k = 1; k <= 11; k++) {
    const base = 70 * k;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const r = base * (1 + 0.13 * Math.sin(2 * a + k * 0.35) + 0.07 * Math.sin(3 * a - k * 0.5) + 0.04 * Math.cos(5 * a + k));
      const x = W - 120 + r * Math.cos(a) * 1.25, y = 190 + r * Math.sin(a);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E9D49C';
  ctx.font = `800 40px ${F}`;
  ctx.fillText('Meine Golf-Woche', W / 2, 110);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `400 34px ${F}`;
  ctx.fillText(w.range, W / 2, 160);

  // Ring
  const cx = W / 2, cy = 445, r = 210;
  ctx.lineWidth = 42; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  if (w.form > 0) {
    ctx.strokeStyle = '#E9D49C';
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (w.form / 100)); ctx.stroke();
  }
  ctx.fillStyle = '#CDEBD5'; ctx.font = `700 32px ${F}`;
  ctx.fillText('Golf-Form', cx, cy - 90);
  ctx.fillStyle = '#FFFFFF'; ctx.font = `800 170px ${FD}`;
  ctx.fillText(String(w.form), cx, cy + 58);
  ctx.font = `700 38px ${F}`;
  ctx.fillText(w.status, cx, cy + 118);

  // Kacheln
  const tiles = [
    [`${w.days}/${w.target}`, 'Trainingstage'],
    [String(w.rounds), w.rounds ? `Runden · ${w.holes} Loch` : 'Runden'],
    [String(w.streak), 'Tage Serie']
  ];
  const tw = 300, th = 190, gap = 30, ty = 735, tx0 = (W - (tw * 3 + gap * 2)) / 2;
  tiles.forEach(([val, lab], i) => {
    const x = tx0 + i * (tw + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRectPath(ctx, x, ty, tw, th, 26); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = `800 76px ${FD}`;
    ctx.fillText(val, x + tw / 2, ty + 105);
    ctx.fillStyle = '#CDEBD5'; ctx.font = `400 30px ${F}`;
    ctx.fillText(lab, x + tw / 2, ty + 155);
  });

  // Level
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRectPath(ctx, tx0, 960, tw * 3 + gap * 2, 110, 26); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = `700 42px ${F}`;
  ctx.fillText(`Level ${w.level.level} · ${w.level.name}`, W / 2, 1030);

  // Rekord
  let y = 1150;
  if (w.records.length) {
    ctx.fillStyle = '#E9D49C'; ctx.font = `800 40px ${F}`;
    ctx.fillText('🏆 Neuer Rekord', W / 2, y);
    ctx.fillStyle = '#FFFFFF'; ctx.font = `400 34px ${F}`;
    ctx.fillText(w.records.join(' · '), W / 2, y + 50, W - 120);
  } else {
    ctx.fillStyle = '#CDEBD5'; ctx.font = `400 34px ${F}`;
    ctx.fillText(w.challenge ? `Challenge: ${w.challenge} Einheiten` : 'Training, das zählt.', W / 2, y + 20);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = `700 30px ${F}`;
  ctx.fillText('⛳ Golf Pocket Trainer', W / 2, H - 60);

  return new Promise(resolve => cv.toBlob(b => resolve(b), 'image/png'));
}

let shareWeekState = { url: '', text: '' };

async function shareWeek(ev) {
  if (ev) ev.stopPropagation();
  const w = weekShareSummary();
  const text = weekShareText(w);
  let blob = null;
  try { blob = await renderWeekShareImage(w); } catch (e) { blob = null; }
  if (blob && typeof File === 'function' && navigator.canShare) {
    const file = new File([blob], 'golf-woche.png', { type: 'image/png' });
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  openShareWeekModal(blob, text);
}

function openShareWeekModal(blob, text) {
  if (shareWeekState.url) URL.revokeObjectURL(shareWeekState.url);
  shareWeekState = { url: blob ? URL.createObjectURL(blob) : '', text };
  const img = document.getElementById('shareWeekPreview');
  const dl = document.getElementById('shareWeekDownload');
  if (img) { img.src = shareWeekState.url; img.classList.toggle('hidden', !blob); }
  if (dl) { dl.href = shareWeekState.url || '#'; dl.classList.toggle('hidden', !blob); }
  const t = document.getElementById('shareWeekText');
  if (t) t.textContent = text;
  document.getElementById('shareWeekTextBtn')?.classList.toggle('hidden', !navigator.share);
  const lbl = document.getElementById('shareWeekCopyLabel');
  if (lbl) lbl.textContent = 'Text kopieren';
  document.getElementById('shareWeekModal')?.classList.add('open');
}

function closeShareWeekModal() {
  document.getElementById('shareWeekModal')?.classList.remove('open');
}

async function shareWeekTextOnly() {
  try { await navigator.share({ text: shareWeekState.text }); } catch (e) { /* abgebrochen */ }
}

async function copyWeekShareText() {
  const lbl = document.getElementById('shareWeekCopyLabel');
  let ok = false;
  try { await navigator.clipboard.writeText(shareWeekState.text); ok = true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = shareWeekState.text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    document.body.removeChild(ta);
  }
  if (lbl) { lbl.textContent = ok ? 'Kopiert!' : 'Kopieren nicht möglich'; setTimeout(() => { lbl.textContent = 'Text kopieren'; }, 2000); }
}

function renderPersonalBestsCard() {
  const el = document.getElementById('personalBestsCard');
  if (!el) return;
  const { bests, isNew } = personalBestsWithRecords();
  const tile = (key, value, label, when) => `
    <div class="md-best">
      ${isNew[key] ? '<span class="md-best-new">Neu</span>' : ''}
      <strong>${value}</strong>
      <span class="md-best-label">${label}</span>
      <span class="md-best-when">${when}</span>
    </div>`;
  el.innerHTML = `
    <div class="md-bests-head">
      <div style="display: flex; align-items: center; gap: 0.5rem;">
        <span class="material-symbols-rounded filled" style="color: var(--md-sys-color-primary);" aria-hidden="true">trophy</span>
        <h3 class="font-display" style="font-size: 1.02rem; font-weight: 800;">Deine Bestwerte</h3>
      </div>
      <button type="button" class="md-tonal-btn md-form-share" onclick="shareWeek(event)">
        <span class="material-symbols-rounded" style="font-size: 18px;">ios_share</span><span>Woche teilen</span>
      </button>
    </div>
    <div class="md-bests-grid">
      ${tile('form', bests.form.value, 'Höchste Golf-Form', bests.form.day ? `am ${formatDayShort(bests.form.day)}` : 'noch offen')}
      ${tile('streak', bests.streak.value, `Längste Serie (${bests.streak.value === 1 ? 'Tag' : 'Tage'})`, bests.streak.day ? `bis ${formatDayShort(bests.streak.day)}` : 'noch offen')}
      ${tile('week', bests.week.value, 'Trainingstage in einer Woche', bests.week.day ? `Woche ab ${formatDayShort(bests.week.day)}` : 'noch offen')}
    </div>`;
}
