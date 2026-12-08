/* Golf Pocket Trainer – Performance → Übersicht (v4.73.0).
   Trainingsdisziplin (letzte 4 Wochen) und Bereiche (Abschlag, Annäherung, Kurzspiel, Putten)
   als Balken; ein Tipp öffnet die Detail-Analyse. Klassisches Skript (global), geladen vor js/app.js. */
const PERF_DISCIPLINE_WEEKS = 4;
const PERF_AREA_WEEKS = 8;
const PERF_ROUNDS = 10;

// Trainingstage der letzten 4 Wochen gegen das Wochenziel (3 Tage pro Woche)
function computePracticeDiscipline() {
  const today = localDateKey();
  const days = [...trainingDaySet()].filter(d => {
    const n = daysBetweenKeys(d, today);
    return n >= 0 && n < PERF_DISCIPLINE_WEEKS * 7;
  });
  const target = XP_RULES.weeklyGoalDays * PERF_DISCIPLINE_WEEKS;
  return { days: days.length, target, pct: Math.min(100, Math.round((days.length / target) * 100)) };
}

// Pro Woche (älteste zuerst): Trainingstage mit einem Drill dieses Bereichs.
// Seit v4.83.0 nach Rubrik (topic): auch Drills für zu Hause zählen für ihren Bereich.
function areaTrainingWeeks(area) {
  const ids = new Set(TRAINING_DRILLS.filter(d => d.topic === area.key).map(d => d.id));
  const thisWeek = weekKeyOf(localDateKey());
  const weeks = [];
  for (let i = PERF_AREA_WEEKS - 1; i >= 0; i--) {
    const [y, m, d] = thisWeek.split('-').map(Number);
    weeks.push(localDateKey(new Date(y, m - 1, d - 7 * i)));
  }
  const perWeek = new Map(weeks.map(w => [w, new Set()]));
  Object.keys(repLog).forEach(key => {
    if (!key.startsWith('drill:') || !ids.has(key.slice(6))) return;
    repLog[key].forEach(day => { const w = perWeek.get(weekKeyOf(day)); if (w) w.add(day); });
  });
  return weeks.map(w => perWeek.get(w).size);
}

function perfAreaValue(area, agg) {
  return { fw: agg.fwPct, gir: agg.girPct, ud: agg.udPct, putts: agg.putts18 }[area.metric];
}

function perfDisciplineHtml() {
  const dsc = computePracticeDiscipline();
  const word = dsc.pct >= 85 ? 'Konsequent' : dsc.pct >= 55 ? 'Auf Kurs' : dsc.pct >= 25 ? 'Ausbaufähig' : 'Unregelmäßig';
  return `
  <button type="button" class="perf-card perf-discipline" onclick="switchMainTab('activity')" aria-label="Trainingsdisziplin ${dsc.pct} Prozent – Verlauf ansehen">
    <span class="perf-head"><span class="perf-title">Trainingsdisziplin</span><span class="perf-pct">${dsc.pct} %</span></span>
    <span class="perf-gradient"><span class="perf-marker" style="left: ${dsc.pct}%;"></span></span>
    <span class="perf-scale"><span>Unregelmäßig</span><span>Konsequent</span></span>
    <span class="perf-sub">${word} · ${dsc.days} von ${dsc.target} Trainingstagen in ${PERF_DISCIPLINE_WEEKS} Wochen (Ziel ${XP_RULES.weeklyGoalDays} pro Woche)</span>
  </button>`;
}

function perfAreaHtml(area, agg, rounds) {
  const value = rounds ? perfAreaValue(area, agg) : null;
  const score = value === null || value === undefined ? null : perfAreaScore(area.metric, value);
  const lvl = score === null ? null : hcpLevelForMetric(area.metric, value);
  const weeks = areaTrainingWeeks(area);
  const trained = weeks.filter(n => n > 0).length;
  const valueTxt = score === null ? '' : `${formatMetric(area.metric, value)} ${ROUND_METRICS[area.metric].label}`;
  const levelTxt = lvl === null ? 'Noch keine Werte – trag den Wert in deinen Runden ein.' : `${valueTxt} · Niveau ≈ HCP ${lvl === 0 ? '0 (Scratch)' : formatHcp(lvl)}`;
  const action = score === null ? `openRoundsPage('auto')` : `openRoundMetric('${area.metric}')`;
  return `
  <button type="button" class="perf-card perf-area perf-${area.key}" onclick="${action}" aria-label="${area.label}: ${score === null ? 'noch keine Werte' : `${score} Prozent`} – Detail-Analyse">
    <span class="perf-head"><span class="perf-title">${area.label}</span><span class="perf-pct">${score === null ? '–' : `${score} %`}</span></span>
    <span class="perf-bar"><span class="perf-bar-fill" style="width: ${score === null ? 0 : Math.max(3, score)}%;"></span></span>
    <span class="perf-sub">${levelTxt}</span>
    <span class="perf-train">
      <span class="perf-train-label">Training</span>
      <span class="perf-dashes" title="Trainingstage je Woche, letzte ${PERF_AREA_WEEKS} Wochen">${weeks.map(n => `<i class="${n >= 2 ? 'on2' : n === 1 ? 'on1' : ''}"></i>`).join('')}</span>
      <span class="perf-train-count">${trained}/${PERF_AREA_WEEKS} Wo.</span>
    </span>
  </button>`;
}

function openDrillsForArea(key) {
  currentDrillPlace = 'any';
  currentTrainingFilter = key;
  switchMainTab('drills');
}

function renderPerformanceOverview() {
  const root = document.getElementById('perfOverview');
  if (!root) return;
  const recent = finishedRounds().slice(0, PERF_ROUNDS);
  const agg = computeRoundsAggregate(recent);
  root.innerHTML = `
    ${perfDisciplineHtml()}
    <div class="perf-section"><span>Bereiche</span><span>${recent.length ? `Fortschritt · letzte ${recent.length === 1 ? 'Runde' : `${recent.length} Runden`}` : 'Fortschritt'}</span></div>
    ${PERF_AREAS.map(a => perfAreaHtml(a, agg, recent.length)).join('')}
    <div class="perf-drill-links" role="group" aria-label="Passende Drills">
      <span>Passende Drills:</span>
      ${PERF_AREAS.map(a => `<button type="button" class="md-filter-chip" onclick="openDrillsForArea('${a.key}')">${a.label} <span class="drill-chip-count">${TRAINING_DRILLS.filter(d => d.topic === a.key).length}</span></button>`).join('')}
    </div>
    <p class="sc-hint" style="margin: 0;">100 % = Scratch-Niveau (HCP 0), 0 % = HCP 54. Die Striche zeigen, in welchen der letzten ${PERF_AREA_WEEKS} Wochen du den Bereich mit Drills trainiert hast. Tipp auf einen Bereich öffnet die Detail-Analyse.</p>`;
}
