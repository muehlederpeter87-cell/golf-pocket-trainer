/* Golf Pocket Trainer – Strategie-Minute vom Coach (v4.155.0).
   Statt die 8 Prinzipien der Spielstrategie abzuhaken, bringt der Coach etwa einmal pro Woche
   eines davon als kurzen Theorie-Block auf „Heute“: zuerst das zu deiner größten Baustelle aus den
   Runden, sonst der Reihe nach. Im Runden-Briefing steht ein Satz aus dem passenden Prinzip.
   Gelesen wird in coachState.sm gemerkt ({ Prinzip-id: Datum }).
   Oben reine Funktionen (getestet in tests/strategy-minute.test.js), unten der App-Teil. */

const STRATEGY_MIN_GAP = 7;          // Tage zwischen zwei Strategie-Minuten
const STRATEGY_MIN_REPEAT_LEAK = 21; // Prinzip zur größten Baustelle frühestens wieder nach
const STRATEGY_MIN_REPEAT = 56;      // jedes andere Prinzip frühestens wieder nach

function strategyIsoDate(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function strategyDaysBetween(a, b) {
  const t = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 86400000);
}

/* Welches Prinzip heute dran ist – oder null.
   seen: { id: 'JJJJ-MM-TT' }, leakKeys: Baustellen des Coachs, die größte zuerst,
   startedOn: Tag der App-Tour (am ersten Tag noch keine Theorie). */
function strategyMinutePick(pillars, seen, today, leakKeys, startedOn) {
  if (!Array.isArray(pillars) || !pillars.length || !strategyIsoDate(today)) return null;
  if (!strategyIsoDate(startedOn) || startedOn >= today) return null;
  const s = seen && typeof seen === 'object' ? seen : {};
  const dates = Object.values(s).filter(strategyIsoDate).sort();
  const last = dates[dates.length - 1];
  if (last && strategyDaysBetween(last, today) < STRATEGY_MIN_GAP) return null;
  const ago = id => (strategyIsoDate(s[id]) ? strategyDaysBetween(s[id], today) : Infinity);
  for (const key of leakKeys || []) {
    const p = pillars.find(x => (x.leaks || []).includes(key));
    if (p && ago(p.id) >= STRATEGY_MIN_REPEAT_LEAK) return { pillar: p, leak: key };
  }
  // Der Reihe nach: noch nie gelesene zuerst, sonst das am längsten her gelesene
  const open = pillars.filter(p => ago(p.id) >= STRATEGY_MIN_REPEAT);
  if (!open.length) return null;
  const pick = open.reduce((best, p) => (ago(p.id) > ago(best.id) ? p : best));
  return { pillar: pick, leak: null };
}

/* Satz fürs Runden-Briefing: zur größten Baustelle, sonst wechselnd nach Datum */
function strategyBriefingPick(pillars, leakKeys, today) {
  if (!Array.isArray(pillars) || !pillars.length) return null;
  for (const key of leakKeys || []) {
    const p = pillars.find(x => (x.leaks || []).includes(key) && x.cue);
    if (p) return p;
  }
  const withCue = pillars.filter(p => p.cue);
  if (!withCue.length) return null;
  const n = strategyIsoDate(today) ? Number(today.replace(/-/g, '')) : 0;
  return withCue[n % withCue.length];
}

/* ---------- App-Teil ---------- */
const STRATEGY_LEAK_LABEL = { putting: '3-Putts', tee: 'Abschläge', approach: 'Eisen ins Grün', penalty: 'Strafschläge', doubles: 'Doppel-Bogeys' };

function strategyLeakKeysNow() {
  if (typeof coachProfile !== 'function' || typeof coachHistory !== 'function') return [];
  const p = coachProfile(coachHistory());
  return p && p.n >= (typeof COACH_MIN_ROUNDS === 'number' ? COACH_MIN_ROUNDS : 2) ? p.leaks.map(l => l.key) : [];
}

function strategyMinuteNow() {
  const started = typeof userProfile !== 'undefined' && userProfile ? userProfile.tour : '';
  return strategyMinutePick(SCRATCH_PILLARS, coachState.sm, localDateKey(), strategyLeakKeysNow(), started);
}

function markStrategyMinuteSeen(id) {
  if (!coachState.sm || typeof coachState.sm !== 'object') coachState.sm = {};
  coachState.sm[id] = localDateKey();
  saveCoachState();
}

function dismissStrategyMinute(id) {
  markStrategyMinuteSeen(id);
  renderStrategyMinuteCard();
}

function readStrategyMinute(id) {
  markStrategyMinuteSeen(id);
  renderStrategyMinuteCard();
  openStrategyPrinciple(id);
}

function renderStrategyMinuteCard() {
  const el = document.getElementById('todayStrategyMinute');
  if (!el) return;
  const pick = strategyMinuteNow();
  if (!pick) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  const p = pick.pillar;
  const t = strategyPrincipleParts(p);
  el.classList.remove('hidden');
  el.innerHTML = `<div class="coach-year-card strat-minute">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Strategie-Minute</div>
      <strong class="font-display">${escRound(t.text)}</strong>
      <p>${escRound(p.core || p.summary)}</p>
      ${p.cue ? `<p class="strat-minute-cue"><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span><b>Auf der nächsten Runde:</b> ${escRound(p.cue)}</span></p>` : ''}
      ${pick.leak && STRATEGY_LEAK_LABEL[pick.leak] ? `<span class="coach-why">Passt zu deiner größten Baustelle: ${escRound(STRATEGY_LEAK_LABEL[pick.leak])}</span>` : ''}
      <div class="coach-next-btns">
        <button type="button" class="md-filled-btn" onclick="dismissStrategyMinute('${p.id}')"><span>Verstanden</span></button>
        <button type="button" class="md-text-btn" onclick="readStrategyMinute('${p.id}')"><span>Mehr lesen</span></button>
      </div>
    </div>
  </div>`;
}

/* Karte im Runden-Briefing */
function strategyBriefingHtml(leakKeys) {
  const p = strategyBriefingPick(SCRATCH_PILLARS, leakKeys, localDateKey());
  if (!p) return '';
  return `<div class="coach-card">
    <strong>Strategie heute</strong>
    <p>${escRound(p.cue)}</p>
    <span class="coach-why">Prinzip ${escRound(strategyPrincipleParts(p).num)} · ${escRound(strategyPrincipleParts(p).text)}</span>
  </div>`;
}
