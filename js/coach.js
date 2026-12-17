/* Golf Pocket Trainer – Coach (v4.111.0; Training v4.112.0, Trends v4.114.0, Jahresreport v4.115.0, gespeichert ab v4.116.0, Monatsreport v4.117.0)
   Ein regelbasierter Begleiter für die Runde: Briefing vor dem Start, höchstens ein Tipp pro Loch,
   mentaler Reset nach einem Doppel-Bogey oder schlechter und ein kurzes Fazit nach der Runde.
   Alles läuft offline aus deinen eigenen Rundendaten. Jeder Tipp sagt, woher er kommt.
   Turnier-Modus (Regel 4.3): nur Briefing und mentale Hilfe, keine Tipps zu einzelnen Löchern. */

const COACH_ROUNDS = 8;          // so viele abgeschlossene Runden fließen in Briefing und Tipps ein
const COACH_MIN_ROUNDS = 2;      // darunter gibt es noch kein Briefing aus Statistik
const COACH_CUES = ['Rhythmus', 'Tempo', 'Ziel', 'Atmen', 'Geduld', 'Locker', 'Vertrauen'];
const COACH_SIDE = { left: 'links', right: 'rechts', short: 'zu kurz', long: 'zu lang' };

function coachFmt(v) {
  return (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
}

// „4, 9 und 13“
function coachList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
}

function coachPlayed(r) {
  return (r.h || []).filter(x => x && typeof x.s === 'number');
}

/* Profil aus den letzten Runden (neueste zuerst). Nur Werte mit genug Daten werden gesetzt. */
function coachProfile(rounds) {
  const list = (rounds || []).filter(r => coachPlayed(r).length).slice(0, COACH_ROUNDS);
  const p = { n: list.length, holes: 0, threePutts18: null, pen18: null, doubles18: null, tee: null, approach: null, afterBlowup: null, leaks: [] };
  let puttHoles = 0, threePutts = 0, pen = 0, doubles = 0, fwLeft = 0, fwRight = 0, fwHoles = 0, blowN = 0, blowSum = 0;
  const ap = { short: 0, long: 0, left: 0, right: 0 };
  list.forEach(r => {
    r.h.forEach((x, i) => {
      if (!x || typeof x.s !== 'number') return;
      p.holes++;
      pen += x.pen || 0;
      if (x.s - x.par >= 2) {
        doubles++;
        const nx = r.h[i + 1];
        if (nx && typeof nx.s === 'number') { blowN++; blowSum += nx.s - nx.par; }
      }
      if (typeof x.p === 'number') { puttHoles++; if (x.p >= 3) threePutts++; }
      if (x.par >= 4 && x.fw) { fwHoles++; if (x.fw === 'left') fwLeft++; if (x.fw === 'right') fwRight++; }
      if (x.ap && ap[x.ap] !== undefined) ap[x.ap]++;
    });
  });
  if (puttHoles >= 9) p.threePutts18 = (threePutts / puttHoles) * 18;
  if (p.holes >= 9) { p.pen18 = (pen / p.holes) * 18; p.doubles18 = (doubles / p.holes) * 18; }
  const fwMiss = fwLeft + fwRight;
  if (fwMiss >= 4) {
    const side = fwRight >= fwLeft ? 'right' : 'left';
    const pct = Math.round((Math.max(fwLeft, fwRight) / fwMiss) * 100);
    if (pct >= 60) p.tee = { side, pct, n: fwMiss, holes: fwHoles };
  }
  const apMiss = ap.short + ap.long + ap.left + ap.right;
  if (apMiss >= 4) {
    const side = Object.keys(ap).reduce((a, k) => (ap[k] > ap[a] ? k : a));
    const pct = Math.round((ap[side] / apMiss) * 100);
    if (pct >= 40) p.approach = { side, pct, n: apMiss };
  }
  if (blowN >= 2) p.afterBlowup = { n: blowN, avg: blowSum / blowN };
  p.leaks = coachLeaks(p);
  return p;
}

const COACH_APPROACH_TIP = {
  right: 'Ziel ist die linke Grünhälfte, auch wenn die Fahne rechts steckt.',
  left: 'Ziel ist die rechte Grünhälfte, auch wenn die Fahne links steckt.',
  short: 'Im Zweifel einen Schläger mehr nehmen und locker schwingen.',
  long: 'Lieber die Grünmitte anspielen, hinter dem Grün wird es schwer.'
};

/* Die größten Baustellen, grob nach geschätzten Schlägen pro Runde sortiert.
   Ein verfehltes Fairway oder Grün auf der Lieblingsseite kostet grob 0,2 bis 0,25 Schläge. */
function coachLeaks(p) {
  const why = `aus deinen letzten ${p.n} ${p.n === 1 ? 'Runde' : 'Runden'}`;
  const out = [];
  if (p.threePutts18 !== null && p.threePutts18 >= 1.2) {
    out.push({ key: 'putting', cost: p.threePutts18 - 0.8, title: 'Größtes Leck: 3-Putts', value: `${coachFmt(p.threePutts18)}`, unit: '/Runde',
      tip: 'Lag-Putts auf einen 1-Meter-Kreis spielen, nicht aufs Loch.', why });
  }
  if (p.tee) {
    const other = p.tee.side === 'right' ? 'linke' : 'rechte';
    out.push({ key: 'tee', cost: (p.tee.n / Math.max(1, p.n)) * (p.tee.pct / 100) * 0.25, title: `Muster: Abschlag ${COACH_SIDE[p.tee.side]}`, value: `${p.tee.pct} %`, unit: '',
      tip: `Ziel ist die ${other} Fairwayhälfte. Wo es eng wird, lieber Hybrid statt Driver.`, why: `${p.tee.pct} % deiner verfehlten Fairways gehen ${COACH_SIDE[p.tee.side]} · ${p.n} Runden` });
  }
  if (p.approach) {
    out.push({ key: 'approach', cost: (p.approach.n / Math.max(1, p.n)) * (p.approach.pct / 100) * 0.2, title: `Muster: Eisen ${COACH_SIDE[p.approach.side]}`, value: `${p.approach.pct} %`, unit: '',
      tip: COACH_APPROACH_TIP[p.approach.side], why: `${p.approach.pct} % deiner verfehlten Grüns liegen ${COACH_SIDE[p.approach.side]} · ${p.n} Runden` });
  }
  if (p.pen18 !== null && p.pen18 >= 1.5) {
    out.push({ key: 'penalty', cost: p.pen18 - 0.8, title: 'Strafschläge', value: coachFmt(p.pen18), unit: '/Runde',
      tip: 'Bei Wasser und Aus das sichere Ziel wählen. Eine Strafe kostet mehr als ein paar Meter.', why });
  }
  if (p.doubles18 !== null && p.doubles18 >= 3) {
    out.push({ key: 'doubles', cost: (p.doubles18 - 2) * 0.6, title: 'Doppel-Bogeys', value: coachFmt(p.doubles18), unit: '/Runde',
      tip: 'Nach einem Fehler zurück ins Spiel, nicht auf Risiko. Bogey ist ein guter Score.', why });
  }
  return out.sort((a, b) => b.cost - a.cost);
}

const COACH_WARMUP = {
  putting: [['10', 'Putts 1 m'], ['5', 'Lags 10 m'], ['6', 'Chips']],
  tee: [['8', 'Putts 1 m'], ['6', 'Chips'], ['8', 'Abschläge Hybrid']],
  approach: [['8', 'Putts 1 m'], ['6', 'Chips'], ['8', 'Eisen 7 aufs Ziel']],
  penalty: [['8', 'Putts 1 m'], ['6', 'Chips'], ['6', 'Abschläge mit Ziel']],
  doubles: [['10', 'Putts 1 m'], ['6', 'Chips'], ['5', 'Probeschwünge mit Routine']]
};

/* Briefing vor der Runde: höchstens zwei Punkte, Aufwärmen und das Wort für heute */
function coachBriefing(profile, cue) {
  const items = profile && profile.n >= COACH_MIN_ROUNDS ? profile.leaks.slice(0, 2) : [];
  const top = items[0] ? items[0].key : 'putting';
  return {
    items,
    warmup: COACH_WARMUP[top] || COACH_WARMUP.putting,
    cue: COACH_CUES.includes(cue) ? cue : COACH_CUES[0],
    fresh: !profile || profile.n < COACH_MIN_ROUNDS
  };
}

function coachSameCourse(a, b) {
  return a.course && b.course && a.course.toLowerCase() === b.course.toLowerCase() && a.holes === b.holes;
}

/* Tipp für ein Loch – aus früheren Runden auf diesem Platz, sonst aus dem Profil. Gibt null, wenn es nichts Sinnvolles gibt. */
function coachHoleTip(round, idx, history, profile) {
  const x = round.h[idx];
  if (!x) return null;
  const last = round.holes - 3;
  const past = (history || []).filter(r => r !== round && r.id !== round.id && coachSameCourse(r, round))
    .map(r => r.h[idx]).filter(h => h && typeof h.s === 'number');
  if (past.length >= 3) {
    if (x.par >= 4) {
      const fw = past.filter(h => h.fw);
      const right = fw.filter(h => h.fw === 'right').length;
      const left = fw.filter(h => h.fw === 'left').length;
      const side = right >= left ? 'right' : 'left';
      const n = Math.max(right, left);
      if (fw.length >= 3 && n >= 2 && n / fw.length >= 0.5) {
        const other = side === 'right' ? 'linke' : 'rechte';
        return { kind: 'hole', text: `Hier gehen deine Abschläge oft ${COACH_SIDE[side]}. Ziel ist die ${other} Fairwaykante, notfalls mit Hybrid.`, why: `${n} von ${fw.length} Abschlägen auf diesem Loch gingen ${COACH_SIDE[side]}` };
      }
    }
    const avg = past.reduce((a, h) => a + (h.s - h.par), 0) / past.length;
    if (avg >= 1.4) {
      return { kind: 'hole', text: `Dieses Loch kostet dich im Schnitt +${coachFmt(avg)}. Spiel es wie ein Par ${x.par + 1}: sichere Seite, Bogey ist ok.`, why: `${past.length} frühere Runden auf diesem Platz` };
    }
    const three = past.filter(h => typeof h.p === 'number' && h.p >= 3).length;
    if (three >= 2) {
      return { kind: 'hole', text: 'Auf diesem Grün hattest du schon öfter 3 Putts. Erster Putt: Tempo vor Linie.', why: `${three} von ${past.length} Runden mit 3-Putt auf diesem Loch` };
    }
  }
  if (x.par === 3 && profile && profile.approach && (profile.approach.side === 'left' || profile.approach.side === 'right')) {
    return { kind: 'hole', text: `Par 3: ${COACH_APPROACH_TIP[profile.approach.side]}`, why: `${profile.approach.pct} % deiner verfehlten Grüns liegen ${COACH_SIDE[profile.approach.side]}` };
  }
  if (idx === last && round.holes >= 9) {
    return { kind: 'closing', text: 'Die letzten drei Löcher. Nicht rechnen, nur ein Schlag nach dem anderen.', why: 'Schlussphase der Runde' };
  }
  return null;
}

/* Reaktion auf das gerade gespielte Loch (beim Weitergehen) */
function coachReaction(round, idx) {
  const x = round.h[idx];
  if (!x || typeof x.s !== 'number') return null;
  if (x.s - x.par >= 2) return { kind: 'reset', hole: idx };
  if (idx >= 2) {
    const run = round.h.slice(idx - 2, idx + 1);
    const before = round.h[idx - 3];
    const isGood = h => h && typeof h.s === 'number' && h.s <= h.par;
    // Nur genau beim dritten guten Loch in Folge melden, nicht bei jedem weiteren
    if (run.every(isGood) && !isGood(before)) {
      return { kind: 'streak', hole: idx, text: 'Drei Löcher Par oder besser. Gleiche Routine, gleiches Tempo.', why: `Loch ${idx - 1} bis ${idx + 1}` };
    }
  }
  return null;
}

const COACH_DRILL = {
  putting: { topic: 'putting', title: 'Putten: Tempo aus 6 bis 10 m', text: 'Lag-Putts auf einen 1-Meter-Kreis, dazu kurze Putts unter Druck.' },
  tee: { topic: 'tee', title: 'Abschlag: Tor-Drill', text: 'Zwei Ziele als Tor, 20 Bälle mit Hybrid oder Driver.' },
  approach: { topic: 'approach', title: 'Annäherung: Grünmitte treffen', text: 'Eisen 7 und 9 auf ein Ziel, Treffpunkt notieren.' },
  penalty: { topic: 'course', title: 'Platz & Kopf: Sichere Ziele', text: 'Vor jedem Schlag Gefahr und sichere Seite benennen.' },
  doubles: { topic: 'course', title: 'Platz & Kopf: Routine unter Druck', text: 'Feste Routine und Reset nach Fehlschlägen üben.' },
  short: { topic: 'short', title: 'Kurzspiel: Up & Down', text: 'Chips und Pitches mit einem Putt danach.' }
};

/* Fazit nach der Runde: höchstens drei Zeilen und ein nächster Schritt. base = Profil der Runden davor. */
function coachDebrief(round, base) {
  const played = round.h.map((x, i) => ({ x, i })).filter(o => o.x && typeof o.x.s === 'number');
  if (played.length < 6) return null;
  const lines = [];
  const worse = [];
  const scale = 18 / played.length;
  const puttHoles = played.filter(o => typeof o.x.p === 'number');
  const tp = puttHoles.filter(o => o.x.p >= 3);
  const tp18 = puttHoles.length >= 6 ? tp.length * (18 / puttHoles.length) : null;
  if (tp18 !== null && base && base.threePutts18 !== null) {
    if (tp18 <= base.threePutts18 - 0.8) {
      const word = ['Kein', 'Nur ein', 'Nur zwei', 'Nur drei'][tp.length] || `Nur ${tp.length}`;
      lines.push({ tone: 'good', title: tp.length ? 'Weniger 3-Putts' : 'Kein einziger 3-Putt', text: `${word} 3-Putt${tp.length > 1 ? 's' : ''} statt ${coachFmt(base.threePutts18)} im Schnitt.` });
    } else if (tp18 >= base.threePutts18 + 1) {
      worse.push({ key: 'putting', cost: tp18 - base.threePutts18, line: { tone: 'warn', title: 'Mehr 3-Putts als sonst', text: `Loch ${coachList(tp.map(o => o.i + 1))}.` } });
    }
  } else if (tp.length >= 3) {
    worse.push({ key: 'putting', cost: tp.length * scale * 0.6, line: { tone: 'warn', title: `${tp.length} 3-Putts`, text: `Loch ${coachList(tp.map(o => o.i + 1))}.` } });
  }
  ['right', 'left'].forEach(side => {
    const miss = played.filter(o => o.x.par >= 4 && o.x.fw === side);
    if (miss.length >= 3) {
      const lost = miss.reduce((a, o) => a + Math.max(0, o.x.s - o.x.par), 0);
      worse.push({ key: 'tee', cost: lost * 0.6, line: { tone: 'warn', title: `Abschläge ${COACH_SIDE[side]}`, text: `Loch ${coachList(miss.map(o => o.i + 1))}${lost ? ` · dort zusammen ${lost} über Par` : ''}.` } });
    }
  });
  const pens = played.filter(o => o.x.pen > 0);
  const penSum = pens.reduce((a, o) => a + o.x.pen, 0);
  if (penSum >= 2) worse.push({ key: 'penalty', cost: penSum, line: { tone: 'warn', title: `${penSum} Strafschläge`, text: `Loch ${coachList(pens.map(o => o.i + 1))}.` } });
  const apMiss = played.filter(o => o.x.ap && o.x.ap !== 'green');
  if (apMiss.length >= 4) {
    const counts = {};
    apMiss.forEach(o => { counts[o.x.ap] = (counts[o.x.ap] || 0) + 1; });
    const side = Object.keys(counts).reduce((a, k) => (counts[k] > counts[a] ? k : a));
    if (counts[side] >= 3) worse.push({ key: 'approach', cost: counts[side] * 0.5, line: { tone: 'warn', title: `Schläge ins Grün ${COACH_SIDE[side]}`, text: `${counts[side]} von ${apMiss.length} verfehlten Grüns.` } });
  }
  worse.sort((a, b) => b.cost - a.cost);
  if (worse[0]) lines.push({ ...worse[0].line, title: `Kostete am meisten: ${worse[0].line.title}` });
  // Mentaler Reset: wie ging es nach dem ersten großen Fehler weiter?
  const blow = played.find(o => o.x.s - o.x.par >= 2 && round.h[o.i + 1] && typeof round.h[o.i + 1].s === 'number');
  if (blow) {
    const nx = round.h[blow.i + 1];
    const d = nx.s - nx.par;
    const name = d <= -1 ? 'ein Birdie' : d === 0 ? 'ein Par' : d === 1 ? 'ein Bogey' : null;
    lines.push(name
      ? { tone: 'mind', title: 'Reset hat funktioniert', text: `Nach dem Doppel-Bogey an Loch ${blow.i + 1} folgte ${name}.` }
      : { tone: 'mind', title: 'Fehler kamen doppelt', text: `Nach Loch ${blow.i + 1} folgte gleich der nächste große Fehler. Nächstes Mal den Reset nutzen.` });
  }
  if (lines.length < 3) {
    const good = played.filter(o => o.x.s <= o.x.par);
    if (good.length >= 3) lines.unshift({ tone: 'good', title: `${good.length} Löcher Par oder besser`, text: `${played.filter(o => o.x.s < o.x.par).length ? 'Inklusive Birdie. ' : ''}Darauf kannst du aufbauen.` });
  }
  const key = worse[0] ? worse[0].key : base && base.leaks[0] ? base.leaks[0].key : 'short';
  return { lines: lines.slice(0, 3), drill: { key, ...(COACH_DRILL[key] || COACH_DRILL.short) } };
}

/* ---------- Zustand (eigener Key, unabhängig vom Backup) ---------- */
let coachState = { auto: true, cue: COACH_CUES[0], r: {}, av: '', name: '' };

// Name des Coaches (v4.122.0): ohne Steuerzeichen und spitze Klammern, höchstens 20 Zeichen
function coachCleanName(v) {
  return String(v == null ? '' : v).replace(/[<>\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

function loadCoachState() {
  try {
    const raw = JSON.parse(localStorage.getItem('gpg_coach') || 'null');
    if (raw && typeof raw === 'object') {
      coachState.auto = raw.auto !== false;
      coachState.cue = COACH_CUES.includes(raw.cue) ? raw.cue : COACH_CUES[0];
      coachState.r = raw.r && typeof raw.r === 'object' ? raw.r : {};
      if (Array.isArray(raw.yr)) coachState.yr = raw.yr.filter(y => Number.isInteger(y)).slice(-10);
      if (Array.isArray(raw.mr)) coachState.mr = raw.mr.filter(m => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m)).slice(-24);
      coachState.av = typeof raw.av === 'string' && typeof GOLFER_AVATAR_KEYS !== 'undefined' && GOLFER_AVATAR_KEYS.includes(raw.av) ? raw.av : '';
      coachState.name = coachCleanName(raw.name);
      coachState.wx = raw.wx !== false;
      coachState.snz = typeof raw.snz === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.snz) ? raw.snz : '';
      if (raw.sm && typeof raw.sm === 'object') coachState.sm = Object.fromEntries(Object.entries(raw.sm).filter(([k, v]) => typeof k === 'string' && k.length < 60 && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)).slice(0, 20));
      if (raw.tr && typeof raw.tr.d === 'string' && Array.isArray(raw.tr.seen)) coachState.tr = { d: raw.tr.d, seen: raw.tr.seen.filter(x => typeof x === 'string').slice(0, 60) };
    }
  } catch (e) { /* Standardwerte behalten */ }
}

function saveCoachState() {
  // Coach-Verlauf: was auf der Runde passiert ist, bevor ältere Runden wegfallen
  if (typeof coachLogSyncCourse === 'function') coachLogSyncCourse(coachState.r);
  // Nur die drei jüngsten Runden merken
  const ids = Object.keys(coachState.r).sort((a, b) => (coachState.r[b].at || 0) - (coachState.r[a].at || 0)).slice(0, 3);
  const r = {};
  ids.forEach(id => { r[id] = coachState.r[id]; });
  coachState.r = r;
  try { localStorage.setItem('gpg_coach', JSON.stringify(coachState)); } catch (e) { /* ignorieren */ }
  if (typeof accountNoteChange === 'function') accountNoteChange();
}

function coachRoundState(round) {
  if (!coachState.r[round.id]) {
    coachState.r[round.id] = { at: Date.now(), t: coachTournamentEvent(round) ? 1 : 0, m: -1, seen: [] };
  }
  return coachState.r[round.id];
}

function coachTournamentEvent(round) {
  if (typeof plannedEvents === 'undefined') return null;
  return plannedEvents.find(e => e.type === 'tournament' && e.date === round.date) || null;
}

function coachHistory() {
  return typeof statRounds === 'function' ? statRounds() : [];
}

function coachProfileFor(round) {
  return coachProfile(coachHistory().filter(r => r.id !== round.id && r.date <= round.date));
}

/* ---------- Oberfläche ---------- */
const COACH_ICON = '<span class="material-symbols-rounded" aria-hidden="true">assignment</span>';

/* Avatar und Name des Coaches (v4.122.0): ein Golfer-Avatar aus js/avatars.js oder das Klemmbrett */
function coachAvatarInner() {
  return coachState.av && typeof golferAvatarHtml === 'function' ? golferAvatarHtml(coachState.av) || COACH_ICON : COACH_ICON;
}

function coachAvatarCls() {
  return coachState.av ? ' has-img' : '';
}

/* Erinnerung, den Coach einzurichten (v4.138.0): solange er weder Name noch Bild hat.
   „Nicht jetzt“ verschiebt die Frage um ein paar Tage (siehe setupSnoozeUntil in profile.js). */
function coachConfigured() {
  return !!(coachState.name || coachState.av);
}

function coachSetupDue(today) {
  return !coachConfigured() && (typeof setupReminderDue !== 'function' || setupReminderDue(coachState.snz, today));
}

function skipCoachSetup(event) {
  if (event) event.stopPropagation();
  coachState.snz = setupSnoozeUntil(localDateKey());
  saveCoachState();
  if (typeof renderTodayProfileCard === 'function') renderTodayProfileCard();
  showToast(`Alles klar – ich frag in ${SETUP_SNOOZE_DAYS} Tagen nochmal. Den Coach findest du jederzeit unter Menü ⋮ → Einstellungen.`, 3200);
}

function coachLabel() {
  return coachState.name || 'Dein Coach';
}

/* Coach-Nachricht (v4.143.0): grüne Sprechblase mit Coach-Bild wie auf der Runde.
   Für persönliche Tipps und Empfehlungen überall in der App; inner ist fertiges HTML. */
function coachSaysHtml(kicker, inner, cls = '') {
  return `<div class="coach-tip coach-says ${cls}" role="status">
    <span class="coach-avatar small${coachAvatarCls()}" aria-hidden="true">${coachAvatarInner()}</span>
    <div class="coach-bubble">
      <div class="coach-kicker">${escRound(coachLabel())}${kicker ? ` · ${escRound(kicker)}` : ''}</div>
      ${inner}
    </div>
  </div>`;
}

// Sichtbare Coach-Stellen neu zeichnen, nachdem Bild oder Name geändert wurden
function coachRefreshViews() {
  if (currentMainTab === 'performance' && typeof renderPerformanceOverview === 'function') renderPerformanceOverview();
  if (typeof ROUND_TABS !== 'undefined' && ROUND_TABS.includes(currentMainTab) && typeof renderRoundsView === 'function') renderRoundsView();
  if (typeof renderDailyCheckinCard === 'function') renderDailyCheckinCard();
  if (typeof renderTodayProfileCard === 'function') renderTodayProfileCard();
  updateCoachMenu();
}

function openCoachSettings() {
  if (typeof closeToolsDropdown === 'function') closeToolsDropdown();
  const own = typeof userProfile !== 'undefined' && userProfile ? userProfile.av : '';
  const pick = (key, inner, label, extra) => `<button type="button" role="radio" class="pf-avatar-pick ${coachState.av === key ? 'on' : ''}" aria-checked="${coachState.av === key}" aria-label="${escRound(label)}" title="${escRound(label)}" onclick="setCoachAvatar('${key}')">
      <span class="coach-avatar coach-avatar-pick${key ? ' has-img' : ''}">${inner}</span>${extra || ''}</button>`;
  coachSheetOpen(`<div class="coach-head">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div>
      <div class="coach-kicker">Coach anpassen</div>
      <h2 id="coachTitle" class="font-display coach-title">${escRound(coachLabel())}</h2>
    </div>
  </div>
  <label class="cal-field"><span>Name</span><input class="sc-input" type="text" maxlength="20" placeholder="z. B. Coach Max" value="${escRound(coachState.name)}" onchange="setCoachName(this.value)" /></label>
  <div class="cal-field"><span>Bild</span>
    <div class="pf-avatars coach-avatars" role="radiogroup" aria-label="Bild des Coaches">
      ${pick('', COACH_ICON, 'Klemmbrett (Standard)')}
      ${GOLFER_AVATARS.map(a => pick(a.key, golferAvatarHtml(a.key), a.key === own ? `${a.label} – dein Profilbild` : a.label, a.key === own ? '<span class="coach-avatar-own">Du</span>' : '')).join('')}
    </div>
  </div>
  <label class="cal-prep-pause coach-auto">
    <input type="checkbox" ${coachState.auto ? 'checked' : ''} onchange="setCoachAuto(this.checked)" />
    <span><strong>Hinweise von selbst</strong><small>Briefing, Loch-Tipps, Reset und Tipps im Training.</small></span>
  </label>
  <label class="cal-prep-pause coach-auto">
    <input type="checkbox" ${coachState.wx !== false ? 'checked' : ''} onchange="setCoachWeather(this.checked)" />
    <span><strong>Wetter im Tagestipp</strong><small>Fragt das Wetter am Ort deines Heimatplatzes bei Open-Meteo ab – nie deinen Standort.</small></span>
  </label>`);
}

function setCoachAvatar(key) {
  coachState.av = key && typeof GOLFER_AVATAR_KEYS !== 'undefined' && GOLFER_AVATAR_KEYS.includes(key) ? key : '';
  saveCoachState();
  coachRefreshViews();
  openCoachSettings();
}

function setCoachName(v) {
  coachState.name = coachCleanName(v);
  saveCoachState();
  coachRefreshViews();
  openCoachSettings();
}

function setCoachWeather(on) {
  coachState.wx = !!on;
  saveCoachState();
  if (typeof renderTodayFocusCard === 'function' && currentMainTab === 'stats') renderTodayFocusCard();
}

function coachSheetOpen(html) {
  const body = document.getElementById('coachSheetBody');
  if (!body) return;
  body.innerHTML = html;
  document.getElementById('coachModal')?.classList.add('open');
}

function closeCoachSheet() {
  coachStopBreathing();
  document.getElementById('coachModal')?.classList.remove('open');
}

function coachTournamentBadgeHtml() {
  return `<div class="coach-badge"><span class="material-symbols-rounded" aria-hidden="true">shield</span><span><b>Turnier-Modus</b> · Regel 4.3: nur Briefing und mentale Hilfe, keine Tipps zu einzelnen Löchern.</span></div>`;
}

function coachBriefingHtml(round) {
  const st = coachRoundState(round);
  const b = coachBriefing(coachProfileFor(round), coachState.cue);
  return `
  <div class="coach-head">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Briefing</div>
      <h2 id="coachTitle" class="font-display coach-title">${b.items.length ? `${b.items.length === 1 ? 'Ein Punkt' : 'Zwei Punkte'} für heute` : 'Bereit für Loch 1'}</h2>
    </div>
    <button type="button" class="coach-chip ${st.t ? 'on' : ''}" aria-pressed="${!!st.t}" onclick="toggleCoachTournament('${round.id}')">${st.t ? 'Turnier' : 'Freie Runde'}</button>
  </div>
  ${st.t ? coachTournamentBadgeHtml() : ''}
  ${b.items.map(it => `
  <div class="coach-card">
    <div class="coach-card-top"><strong>${escRound(it.title)}</strong><span class="coach-val">${escRound(it.value)}${it.unit ? `<small> ${it.unit}</small>` : ''}</span></div>
    <p>${escRound(it.tip)}</p>
    <span class="coach-why">${escRound(it.why)}</span>
  </div>`).join('')}
  ${(tr => (tr ? `<div class="coach-card coach-card-trend ${tr.better ? 'good' : 'warn'}"><strong><span class="material-symbols-rounded" aria-hidden="true">${tr.better ? 'trending_up' : 'trending_down'}</span> ${escRound(tr.title)}</strong><p>${escRound(tr.text)}</p><span class="coach-why">${escRound(tr.why)}</span></div>` : ''))(coachTrendBriefingItem(coachTrends(coachHistory().filter(r => r.id !== round.id), round.date), b.items.map(it => it.key)))}
  ${typeof strategyBriefingHtml === 'function' ? strategyBriefingHtml(b.items.map(it => it.key)) : ''}
  ${b.fresh ? '<div class="coach-card"><strong>Noch zu wenig Daten</strong><p>Nach zwei abgeschlossenen Runden kennt der Coach deine Muster und gibt dir hier gezielte Hinweise.</p></div>' : ''}
  <div class="coach-card">
    <strong>Aufwärmen · 10 Min</strong>
    <div class="coach-warm">${b.warmup.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
  </div>
  <div class="coach-cue">
    <div><div class="coach-kicker light">Dein Wort für heute</div><div class="font-display coach-cue-word">${escRound(b.cue)}</div></div>
    <button type="button" class="coach-cue-btn" onclick="cycleCoachCue('${round.id}')">Ändern</button>
  </div>
  <div class="coach-actions">
    <button type="button" class="md-text-btn" onclick="toggleCoachAuto('${round.id}')"><span class="material-symbols-rounded" style="font-size: 18px;">${coachState.auto ? 'volume_off' : 'volume_up'}</span><span>${coachState.auto ? 'Coach leise' : 'Coach an'}</span></button>
    <button type="button" class="md-filled-btn" onclick="closeCoachSheet()"><span>Los geht's</span></button>
  </div>`;
}

function openCoachBriefing(id) {
  const round = scoredRounds.find(r => r.id === id) || activeScoredRound();
  if (!round) return;
  coachRoundState(round).b = 1;
  saveCoachState();
  coachSheetOpen(coachBriefingHtml(round));
}

function toggleCoachTournament(id) {
  const round = scoredRounds.find(r => r.id === id);
  if (!round) return;
  const st = coachRoundState(round);
  st.t = st.t ? 0 : 1;
  saveCoachState();
  coachSheetOpen(coachBriefingHtml(round));
  if (round.status === 'active') renderRoundsView();
}

function cycleCoachCue(id) {
  coachState.cue = COACH_CUES[(COACH_CUES.indexOf(coachState.cue) + 1) % COACH_CUES.length];
  saveCoachState();
  const round = scoredRounds.find(r => r.id === id);
  if (round) coachSheetOpen(coachBriefingHtml(round));
}

function toggleCoachAuto(id) {
  setCoachAuto(!coachState.auto);
  showToast(coachState.auto ? 'Coach meldet sich wieder von selbst.' : 'Coach ist leise. Über das Coach-Symbol oder Menü ⋮ → Einstellungen → Coach-Hinweise schaltest du ihn wieder an.', 3500);
  const round = scoredRounds.find(r => r.id === id);
  if (round) coachSheetOpen(coachBriefingHtml(round));
}

/* Menü ⋮ → Einstellungen → Coach: Coach-Hinweise an/aus (v4.113.0) */
function updateCoachMenu() {
  const icon = document.getElementById('coachMenuIcon');
  const badge = document.getElementById('coachMenuBadge');
  if (icon) icon.textContent = coachState.auto ? 'assignment' : 'assignment_late';
  if (badge) badge.textContent = coachState.auto ? 'An' : 'Aus';
  const name = document.getElementById('coachMenuName');
  if (name) name.textContent = coachState.name || 'Bild & Name';
}

function setCoachAuto(on) {
  coachState.auto = !!on;
  saveCoachState();
  updateCoachMenu();
  const round = typeof activeScoredRound === 'function' ? activeScoredRound() : null;
  if (round && typeof renderRoundsView === 'function' && typeof ROUND_TABS !== 'undefined' && ROUND_TABS.includes(currentMainTab)) renderRoundsView();
  if (typeof renderDailyCheckinCard === 'function') renderDailyCheckinCard();
}

function toggleCoachFromMenu() {
  setCoachAuto(!coachState.auto);
  showToast(coachState.auto
    ? 'Coach-Hinweise sind an: Briefing, Loch-Tipps, Reset und Tipps im Training.'
    : 'Coach-Hinweise sind aus. Einschalten jederzeit über Menü ⋮ → Einstellungen → Coach-Hinweise.', 3500);
}

/* Gleich nach dem Start einer Runde */
function coachOnRoundStart(round) {
  if (!round) return;
  coachRoundState(round);
  saveCoachState();
  if (coachState.auto) openCoachBriefing(round.id);
}

/* Beim Weitergehen zum nächsten Loch: Reset nach einem großen Fehler */
function coachOnHoleLeft(round, idx) {
  if (!round || !coachState.auto) return;
  const st = coachRoundState(round);
  if (st.m >= idx + 1) return;
  const re = coachReaction(round, idx);
  if (!re) return;
  const tag = `${re.kind}${idx}`;
  if (st.seen.includes(tag)) return;
  st.seen.push(tag);
  if (re.kind === 'reset') {
    saveCoachState();
    openCoachReset(round.id, idx);
  } else {
    st.pending = { text: re.text, why: re.why, hole: idx + 1 };
    saveCoachState();
  }
}

/* Sprechblase für das aktuelle Loch (oder null) */
function coachBubbleFor(round) {
  if (!coachState.auto) return null;
  const st = coachRoundState(round);
  const cur = round.cur;
  if (st.m >= cur) return null;
  if (st.pending && st.pending.hole === cur) return { ...st.pending, label: 'Coach', tag: `p${cur}` };
  if (round.h[cur] && typeof round.h[cur].s === 'number') return null;
  const tip = coachHoleTip(round, cur, coachHistory(), coachProfileFor(round));
  // Turnier-Modus: nur mentale Hinweise, keine Tipps aus der Statistik zu einzelnen Löchern
  if (!tip || (st.t && tip.kind !== 'closing')) return null;
  const tag = `tip${cur}`;
  if (st.seen.includes(tag)) return null;
  return { ...tip, label: `Coach · Loch ${cur + 1}`, tag };
}

function coachBubbleHtml(round) {
  const bub = coachBubbleFor(round);
  if (!bub) return '';
  const muteTo = Math.min(round.holes - 1, round.cur + 4);
  return `<div class="coach-tip" role="status">
    <span class="coach-avatar small${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div class="coach-bubble">
      <div class="coach-kicker light">${escRound(bub.label)}</div>
      <p>${escRound(bub.text)}</p>
      <span class="coach-why light">Warum: ${escRound(bub.why)}</span>
      <div class="coach-bubble-btns">
        <button type="button" class="coach-cue-btn" onclick="dismissCoachBubble('${bub.tag}')">Danke</button>
        ${muteTo > round.cur ? `<button type="button" class="coach-link-btn" onclick="muteCoachUntil(${muteTo})">Leise bis Loch ${muteTo + 1}</button>` : ''}
      </div>
    </div>
  </div>`;
}

function coachFabHtml(round) {
  return `<button type="button" class="coach-fab ${coachRoundState(round).t ? 'tour' : ''}${coachAvatarCls()}" aria-label="${escRound(coachState.name || 'Coach')} öffnen" onclick="openCoachSheet()">${coachAvatarInner()}</button>`;
}

function dismissCoachBubble(tag) {
  const round = activeScoredRound();
  if (!round) return;
  const st = coachRoundState(round);
  if (!st.seen.includes(tag)) st.seen.push(tag);
  if (tag.startsWith('p')) delete st.pending;
  saveCoachState();
  renderRoundsView();
}

function muteCoachUntil(idx) {
  const round = activeScoredRound();
  if (!round) return;
  coachRoundState(round).m = idx;
  saveCoachState();
  showToast(`Coach meldet sich wieder ab Loch ${idx + 2 <= round.holes ? idx + 2 : idx + 1}.`, 2600);
  renderRoundsView();
}

/* Coach-Symbol: Übersicht während der Runde */
function openCoachSheet() {
  const round = activeScoredRound();
  if (!round) return;
  const st = coachRoundState(round);
  const tip = st.t ? null : coachHoleTip(round, round.cur, coachHistory(), coachProfileFor(round));
  coachSheetOpen(`
  <div class="coach-head">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Loch ${round.cur + 1}</div>
      <h2 id="coachTitle" class="font-display coach-title">Wie kann ich helfen?</h2>
    </div>
  </div>
  ${st.t ? coachTournamentBadgeHtml() : ''}
  ${tip ? `<div class="coach-card"><strong>Zu diesem Loch</strong><p>${escRound(tip.text)}</p><span class="coach-why">${escRound(tip.why)}</span></div>` : ''}
  <div class="coach-cue">
    <div><div class="coach-kicker light">Dein Wort für heute</div><div class="font-display coach-cue-word">${escRound(coachState.cue)}</div></div>
  </div>
  <div class="coach-menu">
    <button type="button" class="coach-menu-btn" onclick="openCoachReset('${round.id}', -1)"><span class="material-symbols-rounded" aria-hidden="true">self_improvement</span><span><strong>Mentaler Reset</strong><small>Atemübung 4-7-8 und neu fokussieren</small></span></button>
    <button type="button" class="coach-menu-btn" onclick="openCoachBriefing('${round.id}')"><span class="material-symbols-rounded" aria-hidden="true">assignment</span><span><strong>Briefing ansehen</strong><small>Deine Punkte für heute, Turnier-Modus</small></span></button>
    <button type="button" class="coach-menu-btn" onclick="toggleCoachAuto('${round.id}')"><span class="material-symbols-rounded" aria-hidden="true">${coachState.auto ? 'volume_off' : 'volume_up'}</span><span><strong>${coachState.auto ? 'Coach leise' : 'Coach an'}</strong><small>${coachState.auto ? 'Keine Hinweise von selbst, nur über dieses Symbol' : 'Briefing, Loch-Tipps und Reset wieder von selbst'}</small></span></button>
  </div>`);
}

function openCoachReset(id, idx) {
  const round = scoredRounds.find(r => r.id === id) || activeScoredRound();
  if (!round) return;
  const st = coachRoundState(round);
  const prof = coachProfileFor(round);
  const x = idx >= 0 ? round.h[idx] : null;
  const ab = prof.afterBlowup;
  const hist = ab ? (ab.avg <= 1
    ? 'Aus früheren Runden: Nach einem Doppel-Bogey spielst du das nächste Loch meist solide. Bogey ist ein guter Start.'
    : 'Aus früheren Runden: Nach einem Doppel-Bogey folgt bei dir oft der nächste Fehler. Genau dafür ist dieser Moment da.') : 'Ein Fehler kostet einen Schlag. Der Ärger darüber oft drei.';
  coachSheetOpen(`
  ${st.t ? coachTournamentBadgeHtml() : ''}
  <div>
    <div class="coach-kicker">${escRound(coachLabel())} · Reset${x ? ` nach Loch ${idx + 1}` : ''}</div>
    <h2 id="coachTitle" class="font-display coach-title">Abhaken. Der nächste Schlag ist der wichtigste.</h2>
  </div>
  <div class="coach-breathe">
    <div class="coach-breathe-ring"><div class="coach-breathe-core" id="coachBreathCore"><b id="coachBreathNum">4</b><span id="coachBreathLabel">einatmen</span></div></div>
    <div class="coach-warm light"><div><b>4 s</b><span>einatmen</span></div><div><b>7 s</b><span>halten</span></div><div><b>8 s</b><span>ausatmen</span></div></div>
    <button type="button" id="coachBreathBtn" class="coach-breathe-btn" onclick="startCoachBreathing()">3 Atemzüge starten</button>
  </div>
  <div class="coach-card">
    <span class="coach-why">Dein Wort für heute</span>
    <div class="font-display" style="font-size: 1.25rem; font-weight: 800;">${escRound(coachState.cue)}</div>
    <p>${escRound(hist)}</p>
  </div>
  <div class="coach-actions">
    <button type="button" class="md-filled-btn" style="flex: 1;" onclick="closeCoachSheet()"><span>${round.status === 'active' ? `Weiter zu Loch ${round.cur + 1}` : 'Schließen'}</span></button>
  </div>`);
}

let coachBreathTimer = null;
const COACH_BREATH_STEPS = [[4, 'einatmen', 'in'], [7, 'halten', 'hold'], [8, 'ausatmen', 'out']];

function startCoachBreathing() {
  coachStopBreathing();
  let cycle = 0, step = 0, left = COACH_BREATH_STEPS[0][0];
  const btn = document.getElementById('coachBreathBtn');
  if (btn) { btn.textContent = 'Atemzug 1 von 3'; btn.disabled = true; }
  const paint = () => {
    const [, label, cls] = COACH_BREATH_STEPS[step];
    const core = document.getElementById('coachBreathCore');
    if (!core) { coachStopBreathing(); return; }
    core.className = `coach-breathe-core ${cls}`;
    document.getElementById('coachBreathNum').textContent = left;
    document.getElementById('coachBreathLabel').textContent = label;
  };
  paint();
  coachBreathTimer = setInterval(() => {
    left--;
    if (left <= 0) {
      step++;
      if (step >= COACH_BREATH_STEPS.length) { step = 0; cycle++; }
      if (cycle >= 3) {
        coachStopBreathing();
        const b = document.getElementById('coachBreathBtn');
        if (b) { b.textContent = 'Noch einmal'; b.disabled = false; }
        const lbl = document.getElementById('coachBreathLabel');
        if (lbl) lbl.textContent = 'bereit';
        return;
      }
      left = COACH_BREATH_STEPS[step][0];
      const b = document.getElementById('coachBreathBtn');
      if (b) b.textContent = `Atemzug ${cycle + 1} von 3`;
    }
    paint();
  }, 1000);
}

function coachStopBreathing() {
  if (coachBreathTimer) clearInterval(coachBreathTimer);
  coachBreathTimer = null;
}

/* Fazit-Karte in der Rundenansicht */
function coachDebriefHtml(round) {
  const base = coachProfile(coachHistory().filter(r => r.id !== round.id && r.date <= round.date));
  const d = coachDebrief(round, base);
  if (!d || !d.lines.length) return '';
  const icon = { good: 'check', warn: 'priority_high', mind: 'self_improvement' };
  return `<div class="md-home-section">Coach-Fazit</div>
  <article class="md-home-card coach-debrief">
    ${d.lines.map(l => `<div class="coach-line"><span class="coach-line-icon ${l.tone}"><span class="material-symbols-rounded" aria-hidden="true">${icon[l.tone]}</span></span><div><strong>${escRound(l.title)}</strong><p>${escRound(l.text)}</p></div></div>`).join('')}
    <div class="coach-next">
      <div class="coach-kicker">Nächster Schritt</div>
      <strong>Training: ${escRound(COACH_PLAN_TITLE[d.drill.topic] || 'Grundlagen')}</strong>
      <p>Mit einer Challenge zu diesem Bereich oder einem eigenen Plan mit festen Trainingstagen.</p>
      <div class="coach-next-btns">${coachRecoButtonsHtml(d.drill.topic, false)}</div>
    </div>
  </article>`;
}

/* ---------- Trends über Wochen (v4.114.0) ---------- */
const COACH_TREND_DAYS = 28;   // „jetzt“ = Runden der letzten 4 Wochen
const COACH_TREND_BASE = 8;    // verglichen mit bis zu 8 Runden davor

// Kennzahlen eines Rundensatzes, pro 18 Loch bzw. in Prozent; null, wo zu wenig Daten da sind
function coachTrendMetrics(rounds) {
  let holes = 0, toPar = 0, puttHoles = 0, putts = 0, three = 0, fwHoles = 0, fwHit = 0, girHoles = 0, gir = 0, scrTry = 0, scrOk = 0, pen = 0;
  rounds.forEach(r => r.h.forEach(x => {
    if (!x || typeof x.s !== 'number') return;
    holes++;
    toPar += x.s - x.par;
    pen += x.pen || 0;
    if (typeof x.p === 'number') {
      puttHoles++; putts += x.p; if (x.p >= 3) three++;
      girHoles++;
      if (x.s - x.p <= x.par - 2) gir++;
      else { scrTry++; if (x.s <= x.par) scrOk++; }
    }
    if (x.par >= 4 && x.fw) { fwHoles++; if (x.fw === 'hit') fwHit++; }
  }));
  const per18 = (v, n) => (n >= 9 ? (v / n) * 18 : null);
  const pct = (v, n, min) => (n >= min ? (v / n) * 100 : null);
  return {
    rounds: rounds.length, holes,
    toPar: per18(toPar, holes),
    putts: per18(putts, puttHoles),
    threePutts: per18(three, puttHoles),
    fw: pct(fwHit, fwHoles, 7),
    gir: pct(gir, girHoles, 9),
    scramble: pct(scrOk, scrTry, 6),
    pen: per18(pen, holes)
  };
}

// lowerBetter: kleinere Zahl ist besser; step: ab dieser Änderung zählt es als Trend
const COACH_TREND_AREAS = [
  { key: 'toPar', label: 'Score', lowerBetter: true, step: 1.5, topic: null, fmt: v => (coachFmt(v) === '0' ? '±0' : `${v > 0 ? '+' : ''}${coachFmt(v)}`), unit: 'zu Par pro Runde' },
  { key: 'putts', label: 'Putten', lowerBetter: true, step: 1, topic: 'putting', fmt: coachFmt, unit: 'Putts pro Runde' },
  { key: 'threePutts', label: '3-Putts', good: 'Weniger 3-Putts', bad: 'Mehr 3-Putts', lowerBetter: true, step: 0.6, topic: 'putting', fmt: coachFmt, unit: '3-Putts pro Runde' },
  { key: 'fw', label: 'Abschlag', lowerBetter: false, step: 8, topic: 'tee', fmt: v => `${Math.round(v)} %`, unit: 'Fairways' },
  { key: 'gir', label: 'Annäherung', lowerBetter: false, step: 8, topic: 'approach', fmt: v => `${Math.round(v)} %`, unit: 'Grüns in Regulation' },
  { key: 'scramble', label: 'Kurzspiel', lowerBetter: false, step: 10, topic: 'short', fmt: v => `${Math.round(v)} %`, unit: 'Scrambling' },
  { key: 'pen', label: 'Strafschläge', good: 'Weniger Strafschläge', bad: 'Mehr Strafschläge', lowerBetter: true, step: 0.7, topic: 'course', fmt: coachFmt, unit: 'Strafschläge pro Runde' }
];

/* Trends: Runden der letzten 4 Wochen gegen die Runden davor. rounds = abgeschlossene Runden, neueste zuerst.
   Ohne genug Runden in den 4 Wochen: die letzten 3 gegen die 3–8 davor. Gibt null oder { recentN, baseN, byDate, items }. */
function coachTrends(rounds, today) {
  const list = (rounds || []).filter(r => coachPlayed(r).length >= 9);
  const from = coachIsoAddDays(today, -COACH_TREND_DAYS);
  let recent = list.filter(r => r.date > from && r.date <= today);
  let base;
  let byDate = true;
  if (recent.length >= 2) {
    base = list.filter(r => r.date <= from).slice(0, COACH_TREND_BASE);
  } else {
    byDate = false;
    recent = list.slice(0, 3);
    base = list.slice(3, 3 + COACH_TREND_BASE);
  }
  if (recent.length < 2 || base.length < 3) return null;
  const now = coachTrendMetrics(recent);
  const was = coachTrendMetrics(base);
  const items = [];
  COACH_TREND_AREAS.forEach(a => {
    if (now[a.key] === null || was[a.key] === null) return;
    const delta = now[a.key] - was[a.key];
    if (Math.abs(delta) < a.step) return;
    const better = a.lowerBetter ? delta < 0 : delta > 0;
    items.push({ key: a.key, label: a.label, topic: a.topic, better, strength: Math.abs(delta) / a.step,
      now: a.fmt(now[a.key]), before: a.fmt(was[a.key]), unit: a.unit,
      title: better ? (a.good || `${a.label} wird besser`) : (a.bad || `${a.label} lässt nach`),
      text: `${a.fmt(now[a.key])} statt ${a.fmt(was[a.key])} ${a.unit}.` });
  });
  // Deutlichste Veränderung zuerst
  items.sort((x, y) => y.strength - x.strength);
  return { recentN: recent.length, baseN: base.length, byDate, items };
}

function coachIsoAddDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function coachTrendPeriod(t) {
  return t.byDate
    ? `Letzte 4 Wochen (${t.recentN} Runden) im Vergleich zu den ${t.baseN} Runden davor`
    : `Deine letzten ${t.recentN} Runden im Vergleich zu den ${t.baseN} davor`;
}

function coachTrendsNow() {
  return coachTrends(coachHistory(), localDateKey());
}

// Eine Zeile fürs Briefing: zuerst Rückenwind, sonst eine Warnung
const COACH_LEAK_TREND = { putting: ['putts', 'threePutts'], tee: ['fw'], approach: ['gir'], penalty: ['pen'], doubles: [] };

// leakKeys: Baustellen, die das Briefing schon nennt – dazu keinen (womöglich widersprüchlichen) Trend
function coachTrendBriefingItem(t, leakKeys) {
  if (!t || !t.items.length) return null;
  const skip = new Set(['toPar', ...(leakKeys || []).flatMap(k => COACH_LEAK_TREND[k] || [])]);
  const good = t.items.find(i => i.better && !skip.has(i.key));
  const bad = t.items.find(i => !i.better && !skip.has(i.key));
  const it = good || bad;
  if (!it) return null;
  return { better: it.better, title: `Trend: ${it.title}`, text: it.better ? `${it.text} Vertrau heute darauf.` : `${it.text} Heute dort lieber auf Sicherheit spielen.`, why: t.byDate ? 'letzte 4 Wochen gegenüber den Runden davor' : `letzte ${t.recentN} Runden gegenüber den ${t.baseN} davor` };
}

/* ---------- Jahresreport (v4.115.0) ---------- */
const COACH_MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const COACH_MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

function coachYearRounds(rounds, year) {
  return (rounds || []).filter(r => r.date && r.date.slice(0, 4) === String(year) && coachPlayed(r).length);
}

function coachRoundSummary(r) {
  const pl = coachPlayed(r);
  return { id: r.id, date: r.date, course: r.course, holes: pl.length, full: pl.length === r.holes,
    strokes: pl.reduce((a, x) => a + x.s, 0), toPar: pl.reduce((a, x) => a + x.s - x.par, 0),
    birdies: pl.filter(x => x.s < x.par).length };
}

/* Jahresreport: Kennzahlen des Jahres, Vergleich zum Vorjahr und Monat für Monat (auch gegen den Vorjahresmonat). */
function coachYearReport(rounds, year) {
  const cur = coachYearRounds(rounds, year);
  if (!cur.length) return null;
  const prev = coachYearRounds(rounds, year - 1);
  const now = coachTrendMetrics(cur);
  const was = prev.length ? coachTrendMetrics(prev) : null;
  const sums = cur.map(coachRoundSummary);
  const best = sums.filter(x => x.full && x.holes === 18).sort((a, b) => a.toPar - b.toPar || a.date.localeCompare(b.date))[0]
    || sums.filter(x => x.full).sort((a, b) => a.toPar - b.toPar)[0] || null;
  const months = COACH_MONTHS.map((name, i) => {
    const key = String(i + 1).padStart(2, '0');
    const m = cur.filter(r => r.date.slice(5, 7) === key);
    const pm = prev.filter(r => r.date.slice(5, 7) === key);
    const mm = m.length ? coachTrendMetrics(m) : null;
    const pmm = pm.length ? coachTrendMetrics(pm) : null;
    return { month: i + 1, name, short: COACH_MONTHS_SHORT[i], rounds: m.length, prevRounds: pm.length,
      toPar: mm ? mm.toPar : null, putts: mm ? mm.putts : null, prevToPar: pmm ? pmm.toPar : null };
  });
  const played = months.filter(m => m.rounds && m.toPar !== null);
  const bestMonth = played.length >= 2 ? played.slice().sort((a, b) => a.toPar - b.toPar)[0] : null;
  const busiest = months.slice().sort((a, b) => b.rounds - a.rounds)[0];
  const compare = [];
  if (was) {
    COACH_TREND_AREAS.forEach(a => {
      if (now[a.key] === null || was[a.key] === null) return;
      const delta = now[a.key] - was[a.key];
      const better = Math.abs(delta) < a.step / 2 ? null : a.lowerBetter ? delta < 0 : delta > 0;
      compare.push({ key: a.key, label: a.label, topic: a.topic, better, strength: Math.abs(delta) / a.step,
        now: a.fmt(now[a.key]), before: a.fmt(was[a.key]), unit: a.unit });
    });
  }
  const improved = compare.filter(c => c.better === true && c.key !== 'toPar').sort((a, b) => b.strength - a.strength)[0] || null;
  const declined = compare.filter(c => c.better === false && c.key !== 'toPar').sort((a, b) => b.strength - a.strength)[0] || null;
  const lines = [];
  const scoreCmp = compare.find(c => c.key === 'toPar');
  if (scoreCmp && scoreCmp.better !== null) {
    lines.push({ tone: scoreCmp.better ? 'good' : 'warn', title: scoreCmp.better ? 'Besser als im Vorjahr' : 'Etwas schwächer als im Vorjahr', text: `Im Schnitt ${scoreCmp.now} statt ${scoreCmp.before} zu Par pro Runde.` });
  } else if (scoreCmp) {
    lines.push({ tone: 'mind', title: 'Auf Vorjahresniveau', text: `Im Schnitt ${scoreCmp.now} zu Par pro Runde, wie ${year - 1}.` });
  }
  if (improved) lines.push({ tone: 'good', title: `Größter Fortschritt: ${improved.label}`, text: `${improved.now} statt ${improved.before} ${improved.unit}.` });
  if (bestMonth) lines.push({ tone: 'good', title: `Bester Monat: ${bestMonth.name}`, text: `Im Schnitt ${COACH_TREND_AREAS[0].fmt(bestMonth.toPar)} zu Par pro Runde aus ${bestMonth.rounds} ${bestMonth.rounds === 1 ? 'Runde' : 'Runden'}.` });
  if (declined) lines.push({ tone: 'warn', title: `Baustelle: ${declined.label}`, text: `${declined.now} statt ${declined.before} ${declined.unit}.` });
  const goalTopic = declined && declined.topic ? declined.topic : null;
  return {
    year, rounds: cur.length, prevRounds: prev.length, holes: now.holes, now, was, best, months, bestMonth,
    busiest: busiest.rounds ? busiest : null, birdies: sums.reduce((a, x) => a + x.birdies, 0), compare, lines: lines.slice(0, 4),
    goal: declined ? { topic: goalTopic, text: `Ziel für ${year + 1}: ${declined.label} zurück auf ${declined.before} ${declined.unit}.` }
      : improved ? { topic: improved.topic, text: `Ziel für ${year + 1}: ${improved.label} auf dem neuen Niveau halten.` } : null
  };
}

/* ---------- Gespeicherte Jahresreports (v4.116.0) ----------
   Am ersten App-Start im neuen Jahr wird der Report des Vorjahres als Kopie gespeichert (gpg_year_reports, auch im Backup).
   Abgeschlossene Jahre ohne Kopie werden dabei nachgeholt. */
let yearReports = {};
const YEAR_REPORTS_MAX = 30;

function coachSafeStr(v, max) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

function coachSafeNum(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function coachSafeInt(v) {
  const n = coachSafeNum(v);
  return n === null ? 0 : Math.max(0, Math.min(9999, Math.round(n)));
}

function sanitizeYearReport(r, year) {
  if (!r || typeof r !== 'object' || !Array.isArray(r.months) || r.months.length !== 12) return null;
  const metrics = m => (m && typeof m === 'object' ? { toPar: coachSafeNum(m.toPar), holes: coachSafeInt(m.holes) } : null);
  const best = r.best && typeof r.best === 'object' && coachSafeNum(r.best.strokes) !== null
    ? { strokes: coachSafeInt(r.best.strokes), holes: coachSafeInt(r.best.holes), toPar: coachSafeNum(r.best.toPar), date: coachSafeStr(r.best.date, 10), course: coachSafeStr(r.best.course, 60) } : null;
  const tones = ['good', 'warn', 'mind'];
  return {
    year,
    rounds: coachSafeInt(r.rounds),
    prevRounds: coachSafeInt(r.prevRounds),
    holes: coachSafeInt(r.holes),
    now: metrics(r.now) || { toPar: null, holes: 0 },
    was: metrics(r.was),
    best,
    birdies: coachSafeInt(r.birdies),
    months: r.months.map((m, i) => ({
      month: i + 1, name: COACH_MONTHS[i], short: COACH_MONTHS_SHORT[i],
      rounds: coachSafeInt(m && m.rounds), prevRounds: coachSafeInt(m && m.prevRounds),
      toPar: coachSafeNum(m && m.toPar), putts: coachSafeNum(m && m.putts), prevToPar: coachSafeNum(m && m.prevToPar)
    })),
    compare: (Array.isArray(r.compare) ? r.compare : []).slice(0, 10).filter(c => c && typeof c === 'object').map(c => ({
      key: coachSafeStr(c.key, 20), label: coachSafeStr(c.label, 30), better: c.better === true ? true : c.better === false ? false : null,
      now: coachSafeStr(c.now, 20), before: coachSafeStr(c.before, 20), unit: coachSafeStr(c.unit, 40)
    })),
    lines: (Array.isArray(r.lines) ? r.lines : []).slice(0, 4).filter(l => l && typeof l === 'object').map(l => ({
      tone: tones.includes(l.tone) ? l.tone : 'mind', title: coachSafeStr(l.title, 80), text: coachSafeStr(l.text, 160)
    })),
    goal: r.goal && typeof r.goal === 'object' ? { topic: /^[a-z]{2,12}$/.test(r.goal.topic || '') ? r.goal.topic : null, text: coachSafeStr(r.goal.text, 160) } : null
  };
}

function sanitizeYearReports(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.keys(raw).filter(k => /^(19|20)\d\d$/.test(k)).sort().slice(-YEAR_REPORTS_MAX).forEach(k => {
    const e = raw[k];
    if (!e || typeof e !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(e.savedAt || '')) return;
    const report = sanitizeYearReport(e.report, Number(k));
    if (report) out[k] = { savedAt: e.savedAt, report };
  });
  return out;
}

/* Rein: welche abgeschlossenen Jahre brauchen eine Kopie? Gibt { reports, added } zurück, reports neu (existing bleibt unverändert). */
function coachSnapshotYearReports(rounds, today, existing) {
  const year = Number(today.slice(0, 4));
  const reports = { ...(existing || {}) };
  const added = [];
  const years = [...new Set((rounds || []).map(r => Number(String(r.date).slice(0, 4))))].filter(y => y < year && !reports[y]).sort();
  years.forEach(y => {
    const rep = coachYearReport(rounds, y);
    if (!rep) return;
    reports[y] = { savedAt: today, report: sanitizeYearReport(JSON.parse(JSON.stringify(rep)), y) };
    added.push(y);
  });
  return { reports, added };
}

// Weichen die gespeicherte und die aktuelle Fassung voneinander ab?
function coachYearReportChanged(saved, fresh) {
  if (!saved || !fresh) return !!saved !== !!fresh;
  const f = sanitizeYearReport(JSON.parse(JSON.stringify(fresh)), fresh.year);
  return saved.rounds !== f.rounds || saved.prevRounds !== f.prevRounds || saved.birdies !== f.birdies
    || coachFmt(saved.now.toPar || 0) !== coachFmt(f.now.toPar || 0)
    || saved.months.some((m, i) => m.rounds !== f.months[i].rounds);
}

function coachDateDe(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}.${iso.slice(0, 4)}` : '';
}

let coachYearSaveChecked = '';

function coachAutoSaveYearReports() {
  const today = localDateKey();
  if (coachYearSaveChecked === today) return;
  coachYearSaveChecked = today;
  const { reports, added } = coachSnapshotYearReports(coachHistory(), today, yearReports);
  if (!added.length) return;
  yearReports = reports;
  savePersistedState();
  const last = Number(today.slice(0, 4)) - 1;
  if (added.includes(last)) showToast(`Dein Jahresreport ${last} ist gespeichert. Du findest ihn unter Statistik ganz unten.`, 4000);
}

function resaveCoachYearReport(year) {
  const rep = coachYearReport(coachHistory(), year);
  if (!rep) return;
  if (yearReports[year] && !window.confirm(`Gespeicherte Fassung von ${year} durch den aktuellen Stand ersetzen?`)) return;
  yearReports[year] = { savedAt: localDateKey(), report: sanitizeYearReport(JSON.parse(JSON.stringify(rep)), year) };
  savePersistedState();
  showToast(`Jahresreport ${year} gespeichert.`, 2500);
  coachSheetOpen(coachYearReportHtml(year));
}

// Welcher Report gerade „fällig“ ist: im Dezember das laufende Jahr, im Januar das Vorjahr
function coachYearReportDue(today) {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  if (m === 12) return y;
  if (m === 1) return y - 1;
  return null;
}

function coachYearsWithRounds() {
  const saved = typeof yearReports !== 'undefined' ? Object.keys(yearReports).map(Number) : [];
  return [...new Set([...coachHistory().map(r => Number(r.date.slice(0, 4))), ...saved])].sort((a, b) => b - a);
}

function coachYearReportHtml(year, live) {
  const saved = typeof yearReports !== 'undefined' ? yearReports[year] : null;
  const fresh = coachYearReport(coachHistory(), year);
  const showSaved = !!saved && !live;
  const rep = showSaved ? saved.report : fresh;
  if (!rep) return '<p class="sc-hint">Für dieses Jahr gibt es noch keine Runden.</p>';
  const fmtPar = COACH_TREND_AREAS[0].fmt;
  const years = coachYearsWithRounds();
  const changed = saved && coachYearReportChanged(saved.report, fresh);
  const savedOn = saved ? coachDateDe(saved.savedAt) : '';
  const isPast = year < Number(localDateKey().slice(0, 4));
  const banner = saved
    ? `<div class="coach-saved ${showSaved ? '' : 'live'}">
        <span class="material-symbols-rounded" aria-hidden="true">${showSaved ? 'inventory_2' : 'refresh'}</span>
        <div style="flex: 1; min-width: 0;">
          <strong>${showSaved ? `Gespeicherte Fassung vom ${savedOn}` : 'Aktuell aus deinen Runden berechnet'}</strong>
          <p>${showSaved
            ? (changed ? `Seitdem haben sich deine Runden für ${year} geändert.` : 'Entspricht dem aktuellen Stand deiner Runden.')
            : `Gespeichert ist die Fassung vom ${savedOn}${changed ? ', sie weicht davon ab' : ''}.`}</p>
          <div class="coach-next-btns">
            ${showSaved
              ? (changed ? `<button type="button" class="md-text-btn" onclick="openCoachYearReport(${year}, true)">Aktuelle Berechnung ansehen</button>` : '')
              : `<button type="button" class="md-text-btn" onclick="openCoachYearReport(${year})">Gespeicherte Fassung</button>${fresh && changed ? `<button type="button" class="md-text-btn" onclick="resaveCoachYearReport(${year})">Neu speichern</button>` : ''}`}
          </div>
        </div>
      </div>`
    : isPast
      ? (fresh ? `<div class="coach-saved live"><span class="material-symbols-rounded" aria-hidden="true">inventory_2</span><div style="flex: 1; min-width: 0;"><strong>Noch keine gespeicherte Fassung</strong><div class="coach-next-btns"><button type="button" class="md-text-btn" onclick="resaveCoachYearReport(${year})">Jetzt speichern</button></div></div></div>` : '')
      : `<p class="coach-why" style="margin: 0;">Am Jahresende speichert die App automatisch eine Kopie dieses Reports.</p>`;
  const maxR = Math.max(1, ...rep.months.map(m => Math.max(m.rounds, m.prevRounds)));
  const kpi = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const icon = { good: 'trending_up', warn: 'trending_down', mind: 'trending_flat' };
  return `
  <div class="coach-head">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Jahresreport</div>
      <h2 id="coachTitle" class="font-display coach-title">Dein Golfjahr ${year}</h2>
    </div>
  </div>
  ${banner}
  ${years.length > 1 ? `<div class="coach-years" role="group" aria-label="Jahr wählen">${years.map(y => `<button type="button" class="coach-chip ${y === year ? 'on-plain' : ''}" aria-pressed="${y === year}" onclick="openCoachYearReport(${y})">${y}</button>`).join('')}</div>` : ''}
  <div class="coach-cue coach-year-kpis">
    ${kpi(rep.rounds, rep.rounds === 1 ? 'Runde' : 'Runden')}
    ${kpi(rep.now.toPar !== null ? fmtPar(rep.now.toPar) : '–', 'Ø zu Par')}
    ${kpi(rep.best ? rep.best.strokes : '–', rep.best ? `Beste (${rep.best.holes} L.)` : 'Beste Runde')}
    ${kpi(rep.birdies, rep.birdies === 1 ? 'Birdie' : 'Birdies')}
  </div>
  ${rep.lines.length ? `<div class="coach-card coach-year-lines">${rep.lines.map(l => `<div class="coach-line"><span class="coach-line-icon ${l.tone}"><span class="material-symbols-rounded" aria-hidden="true">${icon[l.tone]}</span></span><div><strong>${escRound(l.title)}</strong><p>${escRound(l.text)}</p></div></div>`).join('')}</div>` : ''}
  ${rep.was ? `<div class="coach-card">
    <strong>${year} gegen ${year - 1}</strong>
    <span class="coach-why">${rep.rounds} gegen ${rep.prevRounds} ${rep.prevRounds === 1 ? 'Runde' : 'Runden'}, Werte pro 18 Loch</span>
    <table class="coach-table">
      <thead><tr><th scope="col">Bereich</th><th scope="col">${year}</th><th scope="col">${year - 1}</th></tr></thead>
      <tbody>${rep.compare.map(c => `<tr><th scope="row">${escRound(c.label)}</th><td class="${c.better === true ? 'up' : c.better === false ? 'down' : ''}">${escRound(c.now)}${c.better === true ? ' <span class="material-symbols-rounded" role="img" aria-label="besser">trending_up</span>' : c.better === false ? ' <span class="material-symbols-rounded" role="img" aria-label="schlechter">trending_down</span>' : ''}</td><td>${escRound(c.before)}</td></tr>`).join('')}</tbody>
    </table>
  </div>` : `<div class="coach-card"><strong>Kein Vorjahresvergleich</strong><p>Für ${year - 1} sind keine Runden gespeichert. Nächstes Jahr vergleicht der Coach mit ${year}.</p></div>`}
  <div class="coach-card">
    <strong>Monat für Monat</strong>
    <span class="coach-why">Runden pro Monat${rep.prevRounds ? `, hell: ${year - 1}` : ''}</span>
    <div class="coach-months" role="img" aria-label="Runden pro Monat ${year}: ${rep.months.map(m => `${escRound(m.short)} ${m.rounds}`).join(', ')}">
      ${rep.months.map(m => `<div class="coach-month"><div class="coach-month-bars">${rep.prevRounds ? `<i class="prev" style="height: ${Math.round((m.prevRounds / maxR) * 100)}%"></i>` : ''}<i style="height: ${Math.round((m.rounds / maxR) * 100)}%"></i></div><span>${escRound(m.short)}</span></div>`).join('')}
    </div>
    <table class="coach-table">
      <thead><tr><th scope="col">Monat</th><th scope="col">Runden</th><th scope="col">Ø zu Par</th><th scope="col">${rep.prevRounds ? `Vorjahr` : 'Putts'}</th></tr></thead>
      <tbody>${rep.months.filter(m => m.rounds || m.prevRounds).map(m => `<tr><th scope="row">${m.rounds ? `<button type="button" class="coach-month-link" onclick="openCoachMonthReport('${year}-${String(m.month).padStart(2, '0')}')">${escRound(m.name)}</button>` : escRound(m.name)}</th><td>${m.rounds || '–'}</td><td class="${m.toPar !== null && m.prevToPar !== null ? (m.toPar < m.prevToPar - 0.5 ? 'up' : m.toPar > m.prevToPar + 0.5 ? 'down' : '') : ''}">${m.toPar !== null ? fmtPar(m.toPar) : '–'}</td><td>${rep.prevRounds ? (m.prevToPar !== null ? fmtPar(m.prevToPar) : '–') : (m.putts !== null ? coachFmt(m.putts) : '–')}</td></tr>`).join('')}</tbody>
    </table>
  </div>
  ${rep.goal ? `<div class="coach-next">
    <div class="coach-kicker">Nächstes Jahr</div>
    <strong>${escRound(rep.goal.text)}</strong>
    ${rep.goal.topic ? `<div class="coach-next-btns">${coachRecoButtonsHtml(rep.goal.topic, true)}</div>` : ''}
  </div>` : ''}`;
}

function openCoachYearReport(year, live) {
  const y = Number(year) || coachYearsWithRounds()[0];
  if (!y) { showToast('Noch keine Runden für einen Jahresreport.', 2600); return; }
  if (!Array.isArray(coachState.yr)) coachState.yr = [];
  if (!coachState.yr.includes(y)) { coachState.yr.push(y); saveCoachState(); }
  coachSheetOpen(coachYearReportHtml(y, !!live));
  if (typeof renderCoachYearCard === 'function') renderCoachYearCard();
}

// Karte auf „Heute“ im Dezember und Januar, bis der Report einmal geöffnet oder weggeklickt wurde
function renderCoachYearCard() {
  const el = document.getElementById('todayYearReport');
  if (!el) return;
  coachAutoSaveYearReports();
  const y = coachYearReportDue(localDateKey());
  const rep = y ? ((typeof yearReports !== 'undefined' && yearReports[y] && yearReports[y].report) || coachYearReport(coachHistory(), y)) : null;
  const seen = Array.isArray(coachState.yr) && coachState.yr.includes(y);
  if (!rep || seen) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = `<div class="coach-year-card">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Jahresreport</div>
      <strong class="font-display">Dein Golfjahr ${y} ist ausgewertet</strong>
      <p>${rep.rounds} ${rep.rounds === 1 ? 'Runde' : 'Runden'}${rep.was ? `, Vergleich mit ${y - 1}` : ''} und dein bester Monat.</p>
      <div class="coach-next-btns">
        <button type="button" class="md-filled-btn" onclick="openCoachYearReport(${y})"><span>Report ansehen</span></button>
        <button type="button" class="md-text-btn" onclick="dismissCoachYearCard(${y})">Später</button>
      </div>
    </div>
  </div>`;
}

function dismissCoachYearCard(y) {
  if (!Array.isArray(coachState.yr)) coachState.yr = [];
  if (!coachState.yr.includes(y)) coachState.yr.push(y);
  saveCoachState();
  renderCoachYearCard();
  showToast('Den Jahresreport findest du jederzeit unter Statistik ganz unten.', 3000);
}

/* ---------- Monatsreport (v4.117.0) ---------- */
function coachShiftMonth(ym, n) {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + n;
  const yy = y + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return `${yy}-${String(mm + 1).padStart(2, '0')}`;
}

function coachMonthName(ym) {
  return `${COACH_MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
}

/* Monatsreport: Runden und Training eines Monats, verglichen mit dem Vormonat und dem Schnitt der 6 Monate davor.
   trainings = [{ date, minutes, focus: [keys] }]. Gibt null, wenn im Monat weder gespielt noch trainiert wurde. */
function coachMonthReport(rounds, trainings, ym) {
  const inMonth = (d, k) => typeof d === 'string' && d.slice(0, 7) === k;
  const played = (rounds || []).filter(r => coachPlayed(r).length);
  const cur = played.filter(r => inMonth(r.date, ym));
  const prevYm = coachShiftMonth(ym, -1);
  const prev = played.filter(r => inMonth(r.date, prevYm));
  const from = coachShiftMonth(ym, -6);
  const base = played.filter(r => r.date.slice(0, 7) >= from && r.date.slice(0, 7) < ym);
  const tr = (trainings || []).filter(t => inMonth(t.date, ym));
  const trPrev = (trainings || []).filter(t => inMonth(t.date, prevYm));
  if (!cur.length && !tr.length) return null;
  const now = cur.length ? coachTrendMetrics(cur) : null;
  const was = base.length >= 2 ? coachTrendMetrics(base) : null;
  const sums = cur.map(coachRoundSummary);
  const best = sums.filter(x => x.full).sort((a, b) => a.toPar - b.toPar || a.date.localeCompare(b.date))[0] || null;
  const compare = [];
  if (now && was) {
    COACH_TREND_AREAS.forEach(a => {
      if (now[a.key] === null || was[a.key] === null) return;
      const delta = now[a.key] - was[a.key];
      const better = Math.abs(delta) < a.step / 2 ? null : a.lowerBetter ? delta < 0 : delta > 0;
      compare.push({ key: a.key, label: a.label, topic: a.topic, better, strength: Math.abs(delta) / a.step, now: a.fmt(now[a.key]), before: a.fmt(was[a.key]), unit: a.unit });
    });
  }
  const focusCount = {};
  tr.forEach(t => (t.focus || []).forEach(k => { focusCount[k] = (focusCount[k] || 0) + 1; }));
  const topFocus = Object.keys(focusCount).sort((a, b) => focusCount[b] - focusCount[a])[0] || null;
  const training = { days: tr.length, minutes: tr.reduce((a, t) => a + (Number(t.minutes) || 0), 0), prevDays: trPrev.length, topFocus };
  const lines = [];
  const score = compare.find(c => c.key === 'toPar');
  if (score && score.better !== null) lines.push({ tone: score.better ? 'good' : 'warn', title: score.better ? 'Besser als zuletzt' : 'Schwächer als zuletzt', text: `Im Schnitt ${score.now} statt ${score.before} zu Par pro Runde.` });
  const improved = compare.filter(c => c.better === true && c.key !== 'toPar').sort((a, b) => b.strength - a.strength)[0] || null;
  const declined = compare.filter(c => c.better === false && c.key !== 'toPar').sort((a, b) => b.strength - a.strength)[0] || null;
  if (improved) lines.push({ tone: 'good', title: `Stark: ${improved.label}`, text: `${improved.now} statt ${improved.before} ${improved.unit}.` });
  if (training.days) {
    const diff = training.days - training.prevDays;
    lines.push({ tone: diff >= 0 ? 'good' : 'mind', title: `${training.days} ${training.days === 1 ? 'Trainingstag' : 'Trainingstage'}`,
      text: `${training.minutes ? `Rund ${training.minutes} Minuten geplant. ` : ''}${training.prevDays ? (diff > 0 ? `${diff} mehr als im Vormonat.` : diff < 0 ? `${-diff} weniger als im Vormonat.` : 'So viele wie im Vormonat.') : 'Im Vormonat hast du nicht trainiert.'}` });
  } else if (cur.length) {
    lines.push({ tone: 'mind', title: 'Kein Training eingetragen', text: 'Schon zwei kurze Einheiten pro Monat halten dein Spiel stabil.' });
  }
  if (declined) lines.push({ tone: 'warn', title: `Baustelle: ${declined.label}`, text: `${declined.now} statt ${declined.before} ${declined.unit}.` });
  const next = coachMonthName(coachShiftMonth(ym, 1)).split(' ')[0];
  const goal = declined
    ? { topic: declined.topic, text: `Fokus im ${next}: ${declined.label}. Dafür eine Challenge oder einen eigenen Plan starten.` }
    : !cur.length ? { topic: null, text: `Im ${next} mindestens eine Runde spielen, dann vergleicht der Coach dein Spiel.` }
    : improved ? { topic: improved.topic, text: `Im ${next} dranbleiben: ${improved.label} auf diesem Niveau halten.` }
    : training.days < 4 ? { topic: null, text: `Im ${next} einmal pro Woche trainieren.` } : null;
  return { ym, name: coachMonthName(ym), rounds: cur.length, prevRounds: prev.length, baseRounds: base.length, now, was, best,
    birdies: sums.reduce((a, x) => a + x.birdies, 0), compare, training, lines: lines.slice(0, 4), goal };
}

function coachTrainingDays() {
  if (typeof dailyCheckins === 'undefined') return [];
  return Object.values(dailyCheckins).filter(e => e && typeof e.date === 'string' && Array.isArray(e.focusKeys))
    .map(e => ({ date: e.date, minutes: e.minutes, focus: e.focusKeys }));
}

function coachMonthsWithData() {
  const set = new Set([...coachHistory().map(r => r.date.slice(0, 7)), ...coachTrainingDays().map(t => t.date.slice(0, 7))]);
  return [...set].filter(ym => ym <= localDateKey().slice(0, 7)).sort().reverse();
}

function coachMonthReportHtml(ym) {
  const rep = coachMonthReport(coachHistory(), coachTrainingDays(), ym);
  const months = coachMonthsWithData();
  const idx = months.indexOf(ym);
  const older = idx >= 0 ? months[idx + 1] : months.find(m => m < ym);
  const newer = idx > 0 ? months[idx - 1] : idx < 0 ? months.slice().reverse().find(m => m > ym) : null;
  const icon = { good: 'trending_up', warn: 'trending_down', mind: 'trending_flat' };
  const kpi = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  const fmtPar = COACH_TREND_AREAS[0].fmt;
  const nav = `<div class="coach-month-nav">
    <button type="button" class="md-icon-btn" ${older ? `onclick="openCoachMonthReport('${older}')"` : 'disabled'} aria-label="Früherer Monat"><span class="material-symbols-rounded">chevron_left</span></button>
    <span>${coachMonthName(ym)}</span>
    <button type="button" class="md-icon-btn" ${newer ? `onclick="openCoachMonthReport('${newer}')"` : 'disabled'} aria-label="Späterer Monat"><span class="material-symbols-rounded">chevron_right</span></button>
  </div>`;
  const head = `<div class="coach-head">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Monatsreport</div>
      <h2 id="coachTitle" class="font-display coach-title">Dein ${COACH_MONTHS[Number(ym.slice(5, 7)) - 1]}</h2>
    </div>
  </div>${nav}`;
  if (!rep) return `${head}<div class="coach-card"><strong>Keine Daten</strong><p>In diesem Monat hast du weder gespielt noch trainiert.</p></div>`;
  const focusLabel = rep.training.topFocus && typeof checkinFocusLabel === 'function' ? checkinFocusLabel([rep.training.topFocus]) : '';
  return `${head}
  <div class="coach-cue coach-year-kpis">
    ${kpi(rep.rounds, rep.rounds === 1 ? 'Runde' : 'Runden')}
    ${kpi(rep.now && rep.now.toPar !== null ? fmtPar(rep.now.toPar) : '–', 'Ø zu Par')}
    ${kpi(rep.best ? rep.best.strokes : '–', rep.best ? `Beste (${rep.best.holes} L.)` : 'Beste Runde')}
    ${kpi(rep.training.days, rep.training.days === 1 ? 'Trainingstag' : 'Trainingstage')}
  </div>
  ${rep.lines.length ? `<div class="coach-card coach-year-lines">${rep.lines.map(l => `<div class="coach-line"><span class="coach-line-icon ${l.tone}"><span class="material-symbols-rounded" aria-hidden="true">${icon[l.tone]}</span></span><div><strong>${escRound(l.title)}</strong><p>${escRound(l.text)}</p></div></div>`).join('')}</div>` : ''}
  ${rep.compare.length ? `<div class="coach-card">
    <strong>${COACH_MONTHS[Number(ym.slice(5, 7)) - 1]} gegen die Monate davor</strong>
    <span class="coach-why">${rep.rounds} ${rep.rounds === 1 ? 'Runde' : 'Runden'} gegen ${rep.baseRounds} aus den 6 Monaten davor, Werte pro 18 Loch</span>
    <table class="coach-table">
      <thead><tr><th scope="col">Bereich</th><th scope="col">Monat</th><th scope="col">Schnitt davor</th></tr></thead>
      <tbody>${rep.compare.map(c => `<tr><th scope="row">${escRound(c.label)}</th><td class="${c.better === true ? 'up' : c.better === false ? 'down' : ''}">${escRound(c.now)}${c.better === true ? ' <span class="material-symbols-rounded" role="img" aria-label="besser">trending_up</span>' : c.better === false ? ' <span class="material-symbols-rounded" role="img" aria-label="schlechter">trending_down</span>' : ''}</td><td>${escRound(c.before)}</td></tr>`).join('')}</tbody>
    </table>
  </div>` : rep.rounds ? '<div class="coach-card"><strong>Noch kein Vergleich</strong><p>Für den Vergleich braucht der Coach mindestens 2 Runden aus den 6 Monaten davor.</p></div>' : ''}
  ${rep.training.days ? `<div class="coach-card"><strong>Training</strong><p>${rep.training.days} ${rep.training.days === 1 ? 'Tag' : 'Tage'}${rep.training.minutes ? ` · rund ${rep.training.minutes} Min. geplant` : ''}${focusLabel ? ` · meist ${escRound(focusLabel)}` : ''}</p><span class="coach-why">Vormonat: ${rep.training.prevDays} ${rep.training.prevDays === 1 ? 'Tag' : 'Tage'}</span></div>` : ''}
  ${rep.goal ? `<div class="coach-next">
    <div class="coach-kicker">Nächster Monat</div>
    <strong>${escRound(rep.goal.text)}</strong>
    <div class="coach-next-btns">
      ${rep.goal.topic ? coachRecoButtonsHtml(rep.goal.topic, true) : `<button type="button" class="md-tonal-btn" onclick="closeCoachSheet(); openOwnPlanForm()"><span class="material-symbols-rounded" style="font-size: 18px;">event_note</span><span>Eigener Plan</span></button>`}
    </div>
  </div>` : ''}
  <div class="coach-next-btns"><button type="button" class="md-text-btn" onclick="openCoachYearReport(${Number(ym.slice(0, 4))})"><span class="material-symbols-rounded" style="font-size: 18px;">calendar_month</span><span>Jahresreport ${ym.slice(0, 4)}</span></button></div>`;
}

function openCoachMonthReport(ym) {
  const months = coachMonthsWithData();
  const target = /^\d{4}-\d{2}$/.test(ym || '') ? ym : (coachMonthReportDue(localDateKey()) || months[0]);
  if (!target) { showToast('Noch keine Runden oder Trainings für einen Monatsreport.', 2600); return; }
  if (!Array.isArray(coachState.mr)) coachState.mr = [];
  if (!coachState.mr.includes(target)) { coachState.mr.push(target); saveCoachState(); }
  coachSheetOpen(coachMonthReportHtml(target));
  renderCoachMonthCard();
}

// In der ersten Woche eines Monats ist der Report des Vormonats fällig
function coachMonthReportDue(today) {
  return Number(today.slice(8, 10)) <= 7 ? coachShiftMonth(today.slice(0, 7), -1) : null;
}

function renderCoachMonthCard() {
  const el = document.getElementById('todayMonthReport');
  if (!el) return;
  const ym = coachMonthReportDue(localDateKey());
  const rep = ym ? coachMonthReport(coachHistory(), coachTrainingDays(), ym) : null;
  const seen = Array.isArray(coachState.mr) && coachState.mr.includes(ym);
  if (!rep || seen) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = `<div class="coach-year-card">
    <span class="coach-avatar${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div style="flex: 1; min-width: 0;">
      <div class="coach-kicker">${escRound(coachLabel())} · Monatsreport</div>
      <strong class="font-display">Dein ${escRound(rep.name)} im Rückblick</strong>
      <p>${rep.rounds} ${rep.rounds === 1 ? 'Runde' : 'Runden'} und ${rep.training.days} ${rep.training.days === 1 ? 'Trainingstag' : 'Trainingstage'}.</p>
      <div class="coach-next-btns">
        <button type="button" class="md-filled-btn" onclick="openCoachMonthReport('${ym}')"><span>Report ansehen</span></button>
        <button type="button" class="md-text-btn" onclick="dismissCoachMonthCard('${ym}')">Später</button>
      </div>
    </div>
  </div>`;
}

function dismissCoachMonthCard(ym) {
  if (!Array.isArray(coachState.mr)) coachState.mr = [];
  if (!coachState.mr.includes(ym)) coachState.mr.push(ym);
  saveCoachState();
  renderCoachMonthCard();
  showToast('Den Monatsreport findest du jederzeit unter Statistik ganz unten.', 3000);
}

/* ---------- Coach im Training (v4.112.0) ---------- */
const COACH_PAUSE_MIN = 45;

// Allgemeine Hinweise je Drill-Rubrik, wenn die Statistik nichts Besonderes zeigt
const COACH_DRILL_HINT = {
  driver: 'Vor jedem Ball ein kleines Ziel wählen und die volle Routine spielen, wie auf dem Platz.',
  irons: 'Achte auf den Treffpunkt: erst Ball, dann Boden. Lieber locker und sauber als voll.',
  shaping: 'Nur eine Kurve pro Serie. Erst wenn sie dreimal klappt, die andere probieren.',
  wedges: 'Landepunkt wählen, nicht die Fahne. Gleicher Rhythmus, nur die Schwunglänge ändert sich.',
  putting: 'Tempo vor Linie. Ein Putt, der 30 cm hinters Loch rollt, ist ein guter Putt.',
  basics: 'Langsam und bewusst. Lieber 10 saubere Wiederholungen als 30 schnelle.',
  warmup: 'Behandle jeden Ball wie einen Schlag auf dem Platz: Ziel, Routine, Schlag, abhaken.',
  fitness: 'Saubere Ausführung vor Tempo. Atme bei der Anstrengung aus.',
  indoor: 'Spiegel oder Handykamera helfen: kurz prüfen, dann weiter üben.'
};

/* Ein Hinweis für den Trainingsplan. ctx: { elapsedMin, running, total, doneCount, justDone, next, prep, profile, seen }
   next = { idx, discipline, title, finisher }; prep = { days, title, num, total }. Gibt null oder { tag, kind, title, text, why }. */
function coachTrainingTip(ctx) {
  const seen = ctx.seen || [];
  const open = tag => !seen.includes(tag);
  const left = ctx.total - ctx.doneCount;
  if (ctx.running && ctx.elapsedMin >= COACH_PAUSE_MIN && left > 0 && open('pause')) {
    return { tag: 'pause', kind: 'pause', title: 'Kurze Pause', text: `${ctx.elapsedMin} Minuten konzentriert geübt. Trink etwas und mach 2 Minuten Pause, danach triffst du wieder sauberer.`, why: 'Nach etwa 45 Minuten lässt die Konzentration nach' };
  }
  if (ctx.justDone !== null && ctx.justDone !== undefined && left > 0 && open(`done${ctx.justDone}`)) {
    const n = ctx.doneCount;
    const text = left === 1 && ctx.next && ctx.next.finisher
      ? 'Nur noch der Abschluss-Test. Spiel ihn wie auf dem Platz: ein Ball, volle Routine.'
      : left === 1 ? 'Nur noch ein Block. Bleib bei der Qualität, nicht bei der Menge.'
      : n === 1 ? 'Guter Start. Jetzt bist du warm, ab hier zählt jeder Ball.'
      : n * 2 >= ctx.total && (n - 1) * 2 < ctx.total ? `Halbzeit: ${n} von ${ctx.total} Blöcken erledigt. Weiter so.`
      : `${n} von ${ctx.total} Blöcken erledigt. Noch ${left}.`;
    return { tag: `done${ctx.justDone}`, kind: 'praise', title: 'Stark', text, why: `${n} von ${ctx.total} Blöcken` };
  }
  if (ctx.prep && ctx.prep.days >= 0 && open('prep')) {
    const when = ctx.prep.days === 0 ? 'heute' : ctx.prep.days === 1 ? 'morgen' : `in ${ctx.prep.days} Tagen`;
    return { tag: 'prep', kind: 'prep', title: `Vorbereitung ${ctx.prep.num} von ${ctx.prep.total}`, text: `${ctx.prep.title} ist ${when}. ${ctx.prep.days <= 1 ? 'Keine neuen Baustellen mehr: Gefühl und Routine stehen im Vordergrund.' : 'Diese Einheit zahlt direkt auf dein Ergebnis dort ein.'}`, why: 'aus deinem Kalender' };
  }
  if (ctx.next && ctx.next.discipline && open(`drill${ctx.next.idx}`)) {
    const p = ctx.profile;
    const d = ctx.next.discipline;
    let text = COACH_DRILL_HINT[d] || null;
    let why = `Tipp zu „${ctx.next.title}“`;
    if (p && d === 'putting' && p.threePutts18 !== null && p.threePutts18 >= 1.2) {
      text = `Im Schnitt hast du ${coachFmt(p.threePutts18)}-mal pro Runde einen 3-Putt. Achte hier vor allem aufs Tempo: Jeder lange Putt soll im 1-Meter-Kreis liegen bleiben.`;
      why = `aus deinen letzten ${p.n} Runden`;
    } else if (p && d === 'driver' && p.tee) {
      text = `${p.tee.pct} % deiner verfehlten Fairways gehen ${COACH_SIDE[p.tee.side]}. Leg dir einen Zielstock und prüfe nach jedem Ball, ob er ${p.tee.side === 'right' ? 'links' : 'rechts'} vom Ziel startet oder gerade.`;
      why = `aus deinen letzten ${p.n} Runden`;
    } else if (p && (d === 'irons' || d === 'shaping') && p.approach) {
      text = `Deine verfehlten Grüns liegen meist ${COACH_SIDE[p.approach.side]} (${p.approach.pct} %). ${p.approach.side === 'short' ? 'Prüf hier, ob du mit einem Schläger mehr entspannter schwingst.' : p.approach.side === 'long' ? 'Prüf hier deine echten Längen pro Schläger.' : 'Prüf hier deine Ausrichtung mit einem Schläger am Boden.'}`;
      why = `aus deinen letzten ${p.n} Runden`;
    }
    if (!text) return null;
    return { tag: `drill${ctx.next.idx}`, kind: 'drill', title: 'Nächste Übung', text, why };
  }
  return null;
}

let coachTrainingJustDone = null;

function coachTrainingSeen(day) {
  if (!coachState.tr || coachState.tr.d !== day) coachState.tr = { d: day, seen: [] };
  return coachState.tr.seen;
}

function coachTrainingContext(entry, plan) {
  const day = entry.date;
  const done = new Set(entry.done || []);
  const running = typeof isSessionTimerRunning === 'function' && isSessionTimerRunning('checkin', `checkin-${day}`);
  const elapsedMin = running && sessionTimer ? Math.floor(sessionTimerResolve(sessionTimer, Date.now()).elapsedMs / 60000) : 0;
  const nextIdx = plan.blocks.findIndex((b, i) => !done.has(i) && b.type === 'drill');
  let next = null;
  if (nextIdx >= 0) {
    const b = plan.blocks[nextIdx];
    const d = TRAINING_DRILLS.find(x => x.id === b.id);
    if (d) next = { idx: nextIdx, discipline: d.discipline, title: d.title, finisher: !!b.finisher };
  }
  let prep = null;
  if (typeof plannedEvents !== 'undefined' && typeof calPrepInfo === 'function') {
    const ev = plannedEvents.find(e => e.type === 'training' && e.date === day && e.prep && (!e.plan || calTrainingMatchesCheckin(e, entry)));
    const info = ev ? calPrepInfo(ev) : null;
    if (info) prep = { days: daysBetweenKeys(day, info.target.date), title: info.target.title, num: info.num, total: info.total };
  }
  return {
    elapsedMin, running, total: plan.blocks.length, doneCount: plan.blocks.filter((_, i) => done.has(i)).length,
    justDone: coachTrainingJustDone, next, prep, profile: coachProfile(coachHistory()), seen: coachTrainingSeen(day)
  };
}

function coachTrainingTipHtml(entry, plan) {
  if (!coachState.auto) return '';
  const tip = coachTrainingTip(coachTrainingContext(entry, plan));
  if (!tip) return '';
  return `<div class="coach-tip coach-tip-training" role="status">
    <span class="coach-avatar small${coachAvatarCls()}">${coachAvatarInner()}</span>
    <div class="coach-bubble">
      <div class="coach-kicker light">Coach · ${escRound(tip.title)}</div>
      <p>${escRound(tip.text)}</p>
      <span class="coach-why light">Warum: ${escRound(tip.why)}</span>
      <div class="coach-bubble-btns">
        <button type="button" class="coach-cue-btn" onclick="dismissCoachTrainingTip('${tip.tag}', event)">Danke</button>
        <button type="button" class="coach-link-btn" onclick="muteCoachTraining(event)">Coach leise</button>
      </div>
    </div>
  </div>`;
}

function dismissCoachTrainingTip(tag, ev) {
  if (ev) ev.stopPropagation();
  const seen = coachTrainingSeen(localDateKey());
  if (!seen.includes(tag)) seen.push(tag);
  if (tag.startsWith('done')) coachTrainingJustDone = null;
  saveCoachState();
  renderDailyCheckinCard();
}

function muteCoachTraining(ev) {
  if (ev) ev.stopPropagation();
  setCoachAuto(false);
  showToast('Coach ist leise. Wieder einschalten: Menü ⋮ → Einstellungen → Coach-Hinweise oder unten im Trainingsplan.', 4000);
}

// Im Trainingsplan, wenn der Coach leise ist: kleiner Knopf zum Wiedereinschalten
function coachTrainingOffHtml() {
  if (coachState.auto) return '';
  return `<button type="button" class="md-text-btn coach-on-btn" onclick="event.stopPropagation(); setCoachAuto(true); showToast('Coach-Hinweise sind wieder an.', 2500)"><span class="material-symbols-rounded" style="font-size: 18px;">assignment</span><span>Coach-Tipps einschalten</span></button>`;
}

// Vom Trainingsplan: ein Block wurde abgehakt (oder wieder geöffnet)
function coachOnTrainingBlock(i, isDone) {
  coachTrainingJustDone = isDone ? i : coachTrainingJustDone === i ? null : coachTrainingJustDone;
}

// Vom Timer, einmal pro Minute: Pause nach 45 Minuten melden, auch wenn der Plan gerade nicht offen ist
function coachTrainingMinute(elapsedMin) {
  if (!coachState.auto || elapsedMin < COACH_PAUSE_MIN || !sessionTimer || sessionTimer.kind !== 'checkin') return;
  const day = localDateKey();
  const seen = coachTrainingSeen(day);
  if (seen.includes('pauseToast')) return;
  const entry = typeof dailyCheckins !== 'undefined' ? dailyCheckins[day] : null;
  if (!entry || !Array.isArray(entry.focusKeys)) return;
  const done = (entry.done || []).length;
  const total = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle).blocks.length;
  if (done >= total) return;
  seen.push('pauseToast');
  saveCoachState();
  showToast(`Coach: ${elapsedMin} Minuten geübt. Zeit für 2 Minuten Pause und einen Schluck Wasser.`, 6000);
  renderDailyCheckinCard();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { coachCleanName, COACH_CUES, COACH_PAUSE_MIN, coachShiftMonth, coachMonthName, coachMonthReport, coachMonthReportDue, sanitizeYearReports, coachSnapshotYearReports, coachYearReportChanged, coachDateDe, coachYearReport, coachYearReportDue, coachTrendMetrics, coachTrends, coachTrendBriefingItem, coachIsoAddDays, coachFmt, coachList, coachProfile, coachLeaks, coachBriefing, coachHoleTip, coachReaction, coachDebrief, coachTrainingTip };
}
