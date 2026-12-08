/* Golf Pocket Trainer – Startseite „Heute“ (Karten, Spruch, Verlauf).
   Klassisches Skript (global), geladen vor js/app.js. */

/* --- Golfrunden eintragen (zählen als Training) --- */
function roundLoggedToday() {
  if (hasRepOn('round', '18')) return 18;
  if (hasRepOn('round', '9')) return 9;
  return null;
}

function warmupDoneToday() {
  const today = localDateKey();
  return Object.keys(repLog).some(k => k.startsWith('warmup:') && repLog[k].includes(today));
}

function logRound(holes) {
  const today = localDateKey();
  const current = roundLoggedToday();
  if (scoredRounds.some(r => r.status === 'done' && r.date === today && roundCreditHoles(r))) {
    showToast('Deine heutige Runde ist mit der Scorekarte erfasst – ändern kannst du sie unter „Meine Runden“.', 4200);
    return;
  }
  [9, 18].forEach(h => { removeRep('round', String(h), today); removeActivityEvent(`round-${h}@${today}`); });
  if (current === holes) {
    savePersistedState();
    showToast('Runde wieder ausgetragen.', 2400);
  } else {
    withXpFeedback(() => {
      addRep('round', String(holes), today);
      recordActivityEvent(`round-${holes}@${today}`, 'round', `Golfrunde gespielt: ${holes} Loch`, 'Zählt als Training für deine Golf-Form', holes === 18 ? 240 : 120);
    }, () => `${holes} Loch eingetragen ⛳`);
    savePersistedState();
    celebrate('Runde geschafft!', `${holes} Loch gespielt – zählt für deine Golf-Form.`, { icon: 'flag' });
  }
  renderTodayShortcuts();
  if (currentMainTab === 'warmup') renderWarmupRoundPrompt();
}

function roundButtonsHtml(current) {
  return [9, 18].map(h => `<button type="button" class="${current === h ? 'md-filled-btn' : 'md-tonal-btn'}" onclick="event.stopPropagation(); logRound(${h})">
    ${current === h ? '<span class="material-symbols-rounded" style="font-size: 18px;">check</span>' : ''}<span>${h} Loch</span></button>`).join('');
}

function renderWarmupRoundPrompt() {
  const el = document.getElementById('warmupRoundPrompt');
  if (!el) return;
  const current = roundLoggedToday();
  if (!warmupDoneToday() && !current) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="md-home-card" style="margin-top: 0.2rem;">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">golf_course</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Nach der Runde</span>
        <span class="md-today-title">${current ? `${current} Loch eingetragen – zählt für deine Golf-Form` : 'Runde gespielt? Trag sie ein – sie zählt als Training.'}</span>
      </span>
    </div>
    <div class="md-home-btns">${roundButtonsHtml(current)}</div>
  </div>`;
}

function startWarmupFromHome(key) {
  switchMainTab('warmup');
  selectWarmupRoutine(key);
  startWarmupTimer();
}

function renderTodayFormHero() {
  const el = document.getElementById('todayFormHero');
  if (!el) return;
  const load = dailyTrainingLoad();
  const today = localDateKey();
  const roundPoints = golfFormRoundPoints();
  const form = computeGolfForm(today, load, roundPoints);
  const before = computeGolfForm(shiftDayKey(today, -7), load, roundPoints).value;
  const trend = form.value - before;
  const { currentLvl, nextLvl, xpRemaining, progressPct, totalXp, breakdown } = computeGamificationState();
  const { streak } = computeActivityStreakAndDays();
  const w = breakdown.weeklyState;
  const done = completedChallengeDays.size;
  const total = challengeTotal();

  let msg;
  if (form.daysSince === null) msg = 'Starte dein erstes Training – jede Einheit und jede Runde hebt deine Form.';
  else if (form.daysSince === 0) msg = 'Heute schon trainiert – stark!';
  else if (form.daysSince <= 2) msg = `Zuletzt trainiert vor ${form.daysSince === 1 ? '1 Tag' : `${form.daysSince} Tagen`}.`;
  else if ([11, 12, 1, 2].includes(new Date().getMonth() + 1)) msg = `${form.daysSince} Tage Pause – Winterzeit: Drills für zuhause halten dich in Schwung.`;
  else msg = `${form.daysSince} Tage ohne Training – eine kurze Einheit reicht, um die Form zu halten.`;
  const trendHtml = form.daysSince !== null && trend !== 0
    ? ` <span class="md-form-trend ${trend < 0 ? 'down' : ''}">${trend > 0 ? '▲ +' : '▼ '}${trend} zur Vorwoche</span>` : '';
  // Runden-Ergebnisse im Verhältnis zum Handicap (v4.66.0)
  let roundsHtml = '';
  if (form.rounds) {
    const p = form.rounds.perf;
    const rel = Math.abs(p) < 0.5 ? 'genau auf dem Niveau deines Handicaps'
      : `Ø ${formatDec(Math.abs(p))} ${Math.round(Math.abs(p) * 10) === 10 ? 'Schlag' : 'Schläge'} ${p > 0 ? 'besser' : 'schlechter'} als für dein Handicap zu erwarten`;
    roundsHtml = `<div class="md-form-rounds"><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span>${form.rounds.n === 1 ? 'Letzte Runde' : `Letzte ${form.rounds.n} Runden`}: ${rel}</span></div>`;
  } else if (typeof userHcp !== 'number' && finishedRounds().some(r => typeof r.hi !== 'number')) {
    roundsHtml = '<div class="md-form-rounds"><span class="material-symbols-rounded" aria-hidden="true">tune</span><span>Trag dein Handicap ein, dann fließen deine Rundenergebnisse in die Form ein.</span></div>';
  }
  const rec = personalBestsWithRecords().isNew;
  const recordHtml = rec.form || rec.week || rec.streak ? ' <span class="md-form-record">🏆 Neuer Rekord diese Woche</span>' : '';

  const r = 72, c = 2 * Math.PI * r;
  el.setAttribute('aria-label', `Golf-Form ${form.value} von 100, ${golfFormStatus(form.value, form.lastDay !== null)}. Level ${currentLvl.level}: ${currentLvl.name}. Zum Fortschritt.`);
  el.innerHTML = `
    <div class="md-form-ring">
      <svg width="168" height="168" viewBox="0 0 168 168" aria-hidden="true">
        <circle class="track" cx="84" cy="84" r="${r}" stroke-width="14" fill="none"/>
        <circle class="value" cx="84" cy="84" r="${r}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - form.value / 100)).toFixed(1)}"/>
      </svg>
      <div class="md-form-ring-center">
        <span class="md-form-ring-label">Golf-Form</span>
        <span class="md-form-ring-num">${form.value}</span>
        <span class="md-form-ring-status">${golfFormStatus(form.value, form.lastDay !== null)}</span>
      </div>
    </div>
    <div class="md-form-msg">${msg}${trendHtml}${recordHtml}</div>${roundsHtml}
    <div class="md-level-pill">
      <span class="material-symbols-rounded filled" aria-hidden="true">${currentLvl.icon || 'military_tech'}</span>
      <span class="md-level-pill-text">
        <span class="md-level-pill-title">Level ${currentLvl.level} · ${currentLvl.name}</span>
        <span class="md-mini-bar"><i style="width: ${progressPct}%;"></i></span>
        <span class="md-level-pill-sub">${nextLvl ? `${totalXp} XP · noch ${xpRemaining} XP bis Level ${nextLvl.level}` : `${totalXp} XP · höchstes Level erreicht`}</span>
      </span>
      <span class="material-symbols-rounded" style="color: var(--md-sys-color-on-surface-variant);" aria-hidden="true">chevron_right</span>
    </div>
    <div class="md-form-kpis">
      <div class="md-form-kpi"><strong>${streak > 0 ? '🔥 ' : ''}${streak}</strong><span>Tage Serie</span></div>
      <div class="md-form-kpi"><strong>${Math.min(w.currentWeekDays, w.target)}/${w.target}</strong><span>Wochenziel</span></div>
      <div class="md-form-kpi"><strong>${challengeStatus === 'none' ? '–' : `${done}/${total}`}</strong><span>${isChallengePaused() ? 'Challenge ⏸' : 'Challenge'}</span></div>
    </div>
    <button type="button" class="md-tonal-btn md-form-share" onclick="shareWeek(event)" onkeydown="event.stopPropagation()">
      <span class="material-symbols-rounded" style="font-size: 18px;">ios_share</span><span>Woche teilen</span>
    </button>
    <div class="md-form-help">Golf-Form = deine Trainings & Runden der letzten 14 Tage plus deine Ergebnisse der letzten 6 Wochen im Vergleich zu deinem Handicap. Ohne Training sinkt sie – dein Level bleibt.</div>`;
}

/* Werbung für eine neue Challenge, wenn keine aktiv ist (v4.42.0) */
let challengePromoOffset = 0;

function promoProgramKey() {
  const rec = recommendedProgramKey();
  if (rec && challengePromoOffset === 0 && activeProgramKey() !== rec) return rec;
  // Sonst wöchentlich wechselnd; die zuletzt beendete Challenge wird übersprungen
  const lastName = isChallengePaused() ? challengeDisplayName() : challengeHistory[0] ? challengeHistory[0].name : '';
  // Ohne Handicap-Angabe nur Themen-Challenges (passen zu jedem Handicap)
  const pool = CHALLENGE_PROGRAMS.filter(p => p.title !== lastName && p.key !== rec && (rec || p.kind === 'theme'));
  const week = Math.floor(daysBetweenKeys('2026-01-05', localDateKey()) / 7);
  return pool[((week + challengePromoOffset) % pool.length + pool.length) % pool.length].key;
}

function renderChallengePromo() {
  const prog = challengeProgramOf(promoProgramKey());
  const isRec = prog.key === recommendedProgramKey();
  const units = challengeScheduleDays(3, CHALLENGE_PROGRAM_DAYS).length;
  const focus = prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ');
  return `
    ${challengeArtBox(prog.key)}
    <div class="md-promo-top">
      <span class="md-promo-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">auto_awesome</span>Neue ${CHALLENGE_PROGRAM_DAYS}-Tage-Challenge</span>
      <span class="md-assist-badge md-promo-badge">${isRec ? (typeof userHcp === 'number' ? `Passt zu HCP ${formatHcp(userHcp)}` : 'Passt zu dir') : 'Vorschlag der Woche'}</span>
    </div>
    <div class="md-promo-head">
      <span class="md-promo-icon" aria-hidden="true">${prog.icon}</span>
      <div style="min-width: 0;">
        <div class="md-promo-title font-display">${prog.title}</div>
        <div class="md-promo-range">${prog.range} · ${CHALLENGE_PROGRAM_DAYS} Tage · ${units} Einheiten · 3× pro Woche · ${prog.minutes} Min.</div>
      </div>
    </div>
    <p class="md-promo-pitch">${prog.pitch}</p>
    <ul class="md-promo-goals">${prog.goals.map(g => `<li><span class="material-symbols-rounded" aria-hidden="true">check_circle</span>${g}</li>`).join('')}</ul>
    <div class="md-promo-focus">${focus}</div>
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" onclick="event.stopPropagation(); startPromoChallenge('${prog.key}')">
        <span class="material-symbols-rounded" style="font-size: 18px;">flag</span><span>Jetzt starten</span>
      </button>
      <button type="button" class="md-tonal-btn" onclick="event.stopPropagation(); nextChallengePromo()">
        <span class="material-symbols-rounded" style="font-size: 18px;">autorenew</span><span>Anderer Vorschlag</span>
      </button>
    </div>
    <div class="md-home-meta">${isChallengePaused() ? `Startest du sie, endet deine pausierte Challenge – absolvierte Einheiten bleiben als XP erhalten. ` : ''}${userHcp === null && !latestRoundHcp() ? 'Tipp: Gib in der Auswahl dein Handicap an – dann schlagen wir dir den passenden Weg vor. ' : ''}Tippe auf die Karte für alle Challenges.</div>`;
}

// Vorschlag-Karte bei pausierter Challenge (bei keiner Challenge übernimmt die Challenge-Karte den Vorschlag)
function renderTodayPromoCard() {
  const card = document.getElementById('todayPromoCard');
  if (!card) return;
  const show = isChallengePaused();
  card.classList.toggle('hidden', !show);
  card.innerHTML = show ? renderChallengePromo() : '';
}

function openChallengeLibraryFromToday() {
  switchMainTab('challenge');
  openChallengeLibrary();
}

function startPromoChallenge(key) {
  switchMainTab('challenge');
  openChallengeSetup(key);
}

function nextChallengePromo() {
  challengePromoOffset++;
  if (isChallengePaused()) { renderTodayPromoCard(); return; }
  const card = document.getElementById('todayChallengeCard');
  if (card) card.innerHTML = renderChallengePromo();
}

function renderTodayChallengeCard() {
  const card = document.getElementById('todayChallengeCard');
  if (!card) return false;
  card.classList.toggle('md-chal-promo', challengeStatus === 'none');
  card.classList.toggle('md-promo-compact', challengeStatus === 'none');
  if (challengeStatus === 'none') {
    card.innerHTML = renderChallengePromo();
    return false; // Vorschlag steht unter dem Tagestraining
  }
  if (isChallengePaused()) {
    const doneP = completedChallengeDays.size;
    const totalP = challengeTotal();
    card.innerHTML = `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">pause</span></span>
      <span class="md-today-text"><span class="md-today-label">${challengeDisplayName()} · pausiert</span><span class="md-today-title">Öffnen und fortsetzen</span></span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span></div>
      <div class="md-mini-bar"><i style="width: ${Math.round((doneP / Math.max(1, totalP)) * 100)}%;"></i></div>
      <div class="md-home-meta">${doneP} von ${totalP} Einheiten geschafft · pausiert seit ${challengePausedOn.split('-').reverse().join('.')}</div>`;
    return false;
  }
  const sessions = getChallengeSessions();
  const total = sessions.length;
  const done = completedChallengeDays.size;
  const next = sessions.find(s => !completedChallengeDays.has(s.day));
  const pct = Math.round((done / Math.max(1, total)) * 100);
  if (!next) {
    card.innerHTML = `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">emoji_events</span></span>
      <span class="md-today-text"><span class="md-today-label">${challengeDisplayName()}</span><span class="md-today-title">Alle ${total} Einheiten geschafft 🎉</span></span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span></div>`;
    return false;
  }
  const today = localDateKey();
  const iso = getChallengeIsoForDay(challengeStartDate, next.day);
  const due = iso && iso <= today;
  const when = !iso ? '' : iso === today ? 'heute fällig' : iso < today ? 'bereit zum Nachholen'
    : (() => { const n = daysBetweenKeys(today, iso); return n === 1 ? 'morgen' : `in ${n} Tagen`; })();
  let title, gearCount;
  if (next.custom) {
    title = `Tag ${next.day} · ${challengePlaceOf(next.place).icon} ${challengePlaceOf(next.place).label} · ${next.focus}`;
    gearCount = mergeGear(next.gear || []).length;
  } else {
    const lvl = next.levels[challengeLevel] ? challengeLevel : 'beginner';
    title = next.levels[lvl].title;
    gearCount = mergeGear((CLASSIC_PLAN_EXTRAS[`${next.origDay}-${lvl}`] || {}).gear || []).length;
  }
  card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">calendar_month</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${challengeDisplayName()}${when ? ` · ${when}` : ''}</span>
        <span class="md-today-title">${title}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
    </div>
    <div class="md-mini-bar"><i style="width: ${pct}%;"></i></div>
    <div class="md-home-meta">Einheit ${next.sessionNum} von ${total} · ${next.duration}${gearCount ? ` · 🎒 ${gearCount} Dinge bereitlegen` : ''}</div>`;
  return due;
}

/* Score-Verlauf (v4.52.0): gemeinsame Datenbasis für Startseite und Rundenliste.
   Nur Runden ab 9 gespielten Löchern, über Par auf 18 Loch hochgerechnet – älteste zuerst. */
function scoreTrendSeries(rounds, limit = 10) {
  return rounds.map(r => {
    const st = computeRoundStats(r);
    return st.played >= 9 ? { v: (st.toPar / st.played) * 18, date: r.date, est: st.played < 18 } : null;
  }).filter(Boolean).slice(0, limit).reverse();
}

// Saubere Achsenteilung (1/2/5er-Schritte), mindestens minSpan Spannweite (Standard: 2 Schläge)
function scoreTrendScale(vals, maxTicks = 4, minSpan = 2) {
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < minSpan) { const m = (hi + lo) / 2; lo = m - minSpan / 2; hi = m + minSpan / 2; }
  const raw = (hi - lo) / (maxTicks - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map(f => f * mag).find(x => x >= raw - 1e-9);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 100) / 100);
  return { lo, hi, ticks };
}

function trendDayLabel(day) {
  const [, m, d] = day.split('-');
  return `${d}.${m}.`;
}

function gameSparkline(rounds) {
  const pts = scoreTrendSeries(rounds);
  if (pts.length < 3) return '';
  const vals = pts.map(p => p.v);
  const best = Math.min(...vals), worst = Math.max(...vals);
  const W = 132, H = 44, padL = 26, padR = 4, padY = 6;
  const span = Math.max(1, worst - best);
  const y = v => padY + ((v - best) / span) * (H - 2 * padY);
  const xy = pts.map((p, i) => [padL + (i * (W - padL - padR)) / (pts.length - 1), y(p.v)]);
  const d = xy.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${yy.toFixed(1)}`).join(' ');
  const [lx, ly] = xy[xy.length - 1];
  const lbl = (v, yy) => `<text x="${padL - 4}" y="${yy.toFixed(1)}" text-anchor="end" dominant-baseline="middle" font-size="9" font-weight="700" fill="var(--md-sys-color-on-surface-variant)">${formatToPar(Math.round(v))}</text>`;
  const grid = (yy) => `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="var(--md-sys-color-outline-variant)" stroke-width="1" stroke-dasharray="2 3"/>`;
  return `<div class="md-game-spark-wrap">
    <svg class="md-game-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Score-Verlauf der letzten ${pts.length} Runden, über Par auf 18 Loch: beste ${formatToPar(Math.round(best))}, schlechteste ${formatToPar(Math.round(worst))}, zuletzt ${formatToPar(Math.round(pts[pts.length - 1].v))}. Oben ist besser.">
      ${grid(padY)}${grid(H - padY)}${lbl(best, padY)}${lbl(worst, H - padY)}
      <path d="${d}" fill="none" stroke="var(--md-sys-color-primary)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3" fill="var(--md-sys-color-primary)"/>
    </svg>
    <span class="md-game-spark-cap">über Par · ${pts.length} Runden</span>
  </div>`;
}

function renderTodayRoundCard() {
  const card = document.getElementById('todayRoundCard');
  if (!card) return;
  const current = roundLoggedToday();
  const active = activeScoredRound();
  if (active) {
    const st = computeRoundStats(active);
    card.onclick = () => openRoundsPage('play');
    card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">sports_golf</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Runde läuft · ${escRound(active.course)}</span>
        <span class="md-today-title">Loch ${active.cur + 1} von ${active.holes}${st.played ? ` · ${st.strokes} Schläge (${formatToPar(st.toPar)})` : ''}</span>
      </span>
    </div>
    <div class="md-home-btns"><button type="button" class="md-filled-btn" onclick="event.stopPropagation(); openRoundsPage('play')"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Weiter scoren</span></button></div>`;
    return;
  }
  const done = finishedRounds();
  const quickLog = `<div class="md-game-quick"><span>Ohne Scorekarte eintragen:</span>${[9, 18].map(h => `<button type="button" class="md-text-btn ${current === h ? 'on' : ''}" onclick="event.stopPropagation(); logRound(${h})">${current === h ? '✓ ' : ''}${h} Loch</button>`).join('')}</div>`;
  const scoreBtn = `<button type="button" class="md-filled-btn" onclick="event.stopPropagation(); openRoundsPage('auto'); openNewRoundForm();"><span class="material-symbols-rounded" style="font-size: 18px;">scoreboard</span><span>Runde scoren</span></button>`;
  if (!done.length) {
    card.onclick = null;
    card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">scoreboard</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Runden & Scorekarte</span>
        <span class="md-today-title">Score deine erste Runde – die App zeigt dir danach Schnitt, Trend und dein größtes Score-Leck.</span>
      </span>
    </div>
    <div class="md-home-btns">${scoreBtn}</div>
    ${hcpEditorOpen ? hcpEditorHtml() : hcpRowHtml()}
    ${quickLog}`;
    return;
  }
  card.onclick = () => openRoundsPage('list');
  const last = done[0];
  const ls = computeRoundStats(last);
  const recent = done.slice(0, 10);
  const agg = computeRoundsAggregate(recent);
  const year = localDateKey().slice(0, 4);
  const full18 = (rs) => rs.filter(r => r.holes === 18 && r.h.every(x => x.s !== null)).map(r => computeRoundStats(r).strokes);
  const yearBest = full18(done.filter(r => r.date.startsWith(year)));
  const best = yearBest.length ? { v: Math.min(...yearBest), l: `Beste ${year}` } : (full18(done).length ? { v: Math.min(...full18(done)), l: 'Beste Runde' } : null);
  const hcpRound = latestRoundHcp();
  const hcpVal = typeof userHcp === 'number' ? formatHcp(userHcp) : hcpRound ? formatHcp(hcpRound.hi) : '–';
  const leak = findBiggestLeak(agg);
  const leakName = leak ? leak.title.split(' · ')[0] : '';
  const daysAgo = daysBetweenKeys(last.date, localDateKey());
  const when = daysAgo === 0 ? 'heute' : daysAgo === 1 ? 'gestern' : daysAgo < 60 ? `vor ${daysAgo} Tagen` : formatRoundDate(last.date);
  card.innerHTML = `
    <div class="md-game-head">
      <div class="md-game-last">
        <span class="md-today-label">Letzte Runde · ${when}</span>
        <span class="md-game-score">${ls.strokes}<small>${formatToPar(ls.toPar)}${ls.played < last.holes ? ` · ${ls.played} Loch` : ''}</small></span>
        <span class="md-home-meta md-game-course">${escRound(last.course)}</span>
      </div>
      ${gameSparkline(done)}
    </div>
    <div class="md-game-kpis">
      <div><b>${agg.toPar18 === null ? '–' : formatToPar(Math.round(agg.toPar18))}</b><span>Ø letzte ${recent.length}</span></div>
      <div><b>${best ? best.v : '–'}</b><span>${best ? best.l : 'Beste Runde'}</span></div>
      <button type="button" class="md-game-kpi-btn" onclick="openHcpEditor(event)" aria-label="Handicap-Index ${hcpVal === '–' ? 'eintragen' : `${hcpVal} ändern`}"><b>${hcpVal}</b><span>HCP-Index <span class="material-symbols-rounded" aria-hidden="true">edit</span></span></button>
    </div>
    ${hcpEditorOpen ? hcpEditorHtml() : ''}
    ${userHcp === null && hcpRound ? `<button type="button" class="md-game-hint" onclick="adoptRoundHcp(event)"><span class="material-symbols-rounded" aria-hidden="true">add_task</span><span>HCP ${formatHcp(hcpRound.hi)} aus deinen Runden als dein Handicap übernehmen</span></button>` : ''}
    ${leak && leak.key ? `<button type="button" class="md-game-hint" onclick="event.stopPropagation(); openDrillsForLeak('${leak.key}')"><span class="material-symbols-rounded" aria-hidden="true">${leak.icon}</span><span>Größtes Score-Leck: <strong>${escRound(leakName)}</strong> – passende Drills</span><span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></button>` : ''}
    <div class="md-home-btns">
      ${scoreBtn}
      <button type="button" class="md-tonal-btn" onclick="event.stopPropagation(); openRoundsPage('list')"><span class="material-symbols-rounded" style="font-size: 18px;">bar_chart</span><span>Alle ${done.length} Runden</span></button>
    </div>
    ${quickLog}`;
}

// Plans · Heute (v4.73.0): laufende Runde ganz oben, Tippen führt nach Play
function renderTodayLiveRoundCard() {
  const card = document.getElementById('todayLiveRoundCard');
  if (!card) return;
  const active = activeScoredRound();
  card.classList.toggle('hidden', !active);
  if (!active) { card.innerHTML = ''; return; }
  const st = computeRoundStats(active);
  card.innerHTML = `
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">sports_golf</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Runde läuft · ${escRound(active.course)}</span>
        <span class="md-today-title">Weiter auf Loch ${active.cur + 1} von ${active.holes}${st.played ? ` · ${st.strokes} Schläge (${formatToPar(st.toPar)})` : ''}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span>
    </div>`;
}

function renderTodayShortcuts() {
  renderTodayLiveRoundCard();
  renderTodayFormHero();
  const due = renderTodayChallengeCard();
  renderTodayPromoCard();
  renderTodayRoundCard();
  // Fällige Challenge-Einheit steht vor dem Tagestraining
  const stack = document.getElementById('todayTrainStack');
  const ch = document.getElementById('todayChallengeCard');
  const ck = document.getElementById('dailyCheckinCard');
  if (stack && ch && ck) {
    if (due && stack.firstElementChild !== ch) stack.insertBefore(ch, ck);
    if (!due && stack.firstElementChild !== ck) stack.insertBefore(ck, ch);
  }
}

/* ========================================================================
   MENTAL TEE-BOX (Spruch wechselt per Tipp)
   ======================================================================== */
function restartMentalProgressBar() {
  const bar = document.getElementById('mentalProgressBar');
  if (!bar) return;
  bar.classList.remove('running');
  void bar.offsetWidth;
  if (isMentalAutoPlaying) {
    bar.classList.add('running');
  }
}

function renderMentalQuote(withFade = true) {
  const q = MENTAL_QUOTES[mentalQuoteIdx % MENTAL_QUOTES.length];
  const contentEl = document.getElementById('mentalQuoteContent');
  const textEl = document.getElementById('mentalInlineText');
  const authorEl = document.getElementById('mentalInlineAuthor');
  if (!textEl || !authorEl) return;

  if (withFade && contentEl) {
    contentEl.classList.add('fading');
    setTimeout(() => {
      textEl.textContent = q.text;
      authorEl.textContent = `— ${q.author}`;
      contentEl.classList.remove('fading');
      restartMentalProgressBar();
    }, 200);
  } else {
    textEl.textContent = q.text;
    authorEl.textContent = `— ${q.author}`;
    restartMentalProgressBar();
  }
}

function startMentalAutoTimer() {
  if (mentalAutoInterval) clearInterval(mentalAutoInterval);
  if (!isMentalAutoPlaying) return;
  mentalAutoInterval = setInterval(() => {
    mentalQuoteIdx = (mentalQuoteIdx + 1) % MENTAL_QUOTES.length;
    renderMentalQuote(true);
  }, 10000);
}

function nextMentalQuote() {
  mentalQuoteIdx = (mentalQuoteIdx + 1) % MENTAL_QUOTES.length;
  renderMentalQuote(true);
  if (isMentalAutoPlaying) startMentalAutoTimer();
}

function toggleMentalAutoPlay() {
  isMentalAutoPlaying = !isMentalAutoPlaying;
  const iconEl = document.getElementById('mentalPlayPauseIcon');
  if (iconEl) iconEl.textContent = isMentalAutoPlaying ? 'pause' : 'play_arrow';
  if (isMentalAutoPlaying) {
    restartMentalProgressBar();
    startMentalAutoTimer();
  } else {
    if (mentalAutoInterval) clearInterval(mentalAutoInterval);
    const bar = document.getElementById('mentalProgressBar');
    if (bar) bar.classList.remove('running');
  }
}

/* ========================================================================
   TAB 9: PERSONAL STATISTICS & CHRONOLOGICAL TIMELINE
   ======================================================================== */
function setStatsTimelineFilter(rangeKey) {
  currentStatsRange = rangeKey;
  document.querySelectorAll('.stats-range-btn').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.range === rangeKey);
  });
  renderStatsView();
}

function formatTimelineTimestamp(isoStr) {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'Kürzlich';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} · ${hh}:${min} Uhr`;
  } catch (e) {
    return 'Kürzlich';
  }
}

/* Gesamtfortschritt (v4.52.0): Summen aus denselben Quellen wie die Modul-Balken –
   vorher waren Challenge (14) und Warm-up-Phasen (10) fest eingetragen. */
function computeOverallModules() {
  const challengeTot = challengeStatus === 'none' ? 0 : challengeTotal();
  const challengeDone = challengeStatus === 'none' ? 0 : Math.min(completedChallengeDays.size, challengeTot);
  const totalModules = challengeTot + TRAINING_DRILLS.length + SCRATCH_PILLARS.length + WARMUP_PHASE_TOTAL + CHECKLIST_ITEMS.length;
  const doneModules = challengeDone + completedDrills.size + masteredScratchPillars.size + Math.min(completedPhases.size, WARMUP_PHASE_TOTAL) + checklistIdsOn().size;
  return { totalModules, doneModules };
}

// Aktive Tage & Serie aus denselben Trainingstagen wie Bestwerte und Wochenziel
function computeActivityStreakAndDays() {
  const daySet = new Set([...allTrainingDays()].filter(d => isValidIsoDate(d)));

  let streak = 0;
  const cursor = new Date();
  const todayKey = localDateKey(cursor);
  if (!daySet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (daySet.has(localDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { activeDays: daySet.size, streak };
}

function clearActivityLogHistory() {
  if (!confirmReset('Den gesamten Aktivitätsverlauf (XP, Drill-Stufen und Wiederholungen bleiben erhalten)')) return;
  activityLog = [];
  savePersistedState();
  updateStatsMenuBadge();
  renderStatsView();
}

function exportStatsSummaryText() {
  const { totalModules, doneModules } = computeOverallModules();
  const pct = totalModules ? Math.min(100, Math.round((doneModules / totalModules) * 100)) : 0;
  const { activeDays, streak } = computeActivityStreakAndDays();
  const estMins = activityLog.reduce((acc, item) => acc + (item.minutes || 10), 0);
  const { totalXp, currentLvl, breakdown } = computeGamificationState();
  const bronzePlus = TRAINING_DRILLS.filter(d => drillMastery(d.id).tier).length;

  const summary = [
    `Golf Pocket Trainer (${APP_VERSION}) – Persönliche Statistik`,
    `• Aktuelles Level: Level ${currentLvl.level} – ${currentLvl.name} (${totalXp} XP)`,
    `• Gesamt-Fortschritt: ${pct}% (${doneModules}/${totalModules} Meilensteine)`,
    `• Tägliche Check-ins: ${Object.keys(dailyCheckins).length} Tage eingecheckt`,
    `• Challenge: ${completedChallengeDays.size}/${challengeTotal()} Einheiten`,
    `• Trainings-Drills: ${completedDrills.size}/${TRAINING_DRILLS.length} trainiert · ${breakdown.drillReps} Wiederholungen · ${bronzePlus} auf Bronze oder höher`,
    `• Wochenziel (${XP_RULES.weeklyGoalDays} Trainingstage): ${breakdown.weeklyGoalsReached}× erreicht · diese Woche ${breakdown.weeklyState.currentWeekDays}/${XP_RULES.weeklyGoalDays}`,
    `• Scratch (HCP 0) Säulen: ${masteredScratchPillars.size}/${SCRATCH_PILLARS.length} gemeistert`,
    `• Warm-up Phasen: ${breakdown.warmupReps}× absolviert | Range-Checkliste: an ${breakdown.checklistDays} Tagen komplett`,
    `• Aktive Trainingstage: ${activeDays} (Aktuelle Serie: ${streak} Tage) · ~${estMins} Min. Trainingszeit`
  ].join('\n');

  const ta = document.createElement('textarea');
  ta.value = summary;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    const lbl = document.getElementById('btnCopyStatsLabel');
    if (lbl) {
      lbl.textContent = 'Kopiert!';
      setTimeout(() => { lbl.textContent = 'Bericht kopieren'; }, 2000);
    }
  } catch (e) {}
  document.body.removeChild(ta);
}

function renderStatsView() {
  updateStatsMenuBadge();
  renderDailyCheckinCard();
  renderTodayPlanCard();
  renderTodayProfileCard();
  renderTodayShortcuts();
  renderPersonalBestsCard();

  // Render Gamification Level Hero & Steps
  const { totalXp, currentLvl, nextLvl, progressPct, xpRemaining } = computeGamificationState();
  const lvlIcon = document.getElementById('gamificationLevelIcon');
  const lvlBadge = document.getElementById('gamificationLevelBadge');
  const lvlXp = document.getElementById('gamificationTotalXp');
  const lvlTitle = document.getElementById('gamificationLevelTitle');
  const lvlDesc = document.getElementById('gamificationLevelDesc');
  const nextLbl = document.getElementById('gamificationNextLevelLabel');
  const xpToNext = document.getElementById('gamificationXpToNext');
  const xpBarFill = document.getElementById('gamificationXpBarFill');
  const stepsEl = document.getElementById('gamificationLevelSteps');

  if (lvlIcon) lvlIcon.textContent = currentLvl.icon;
  if (lvlBadge) lvlBadge.textContent = `Level ${currentLvl.level} / ${GAMIFICATION_LEVELS.length}`;
  if (lvlXp) lvlXp.textContent = `${totalXp} XP`;
  if (lvlTitle) lvlTitle.textContent = currentLvl.name;
  if (lvlDesc) lvlDesc.textContent = currentLvl.desc;
  if (xpBarFill) xpBarFill.style.width = `${progressPct}%`;

  const { breakdown } = computeGamificationState();
  const weeklyEl = document.getElementById('gamificationWeeklyGoal');
  if (weeklyEl) {
    const w = breakdown.weeklyState;
    const dots = Array.from({ length: w.target }, (_, i) => `<span class="md-weekly-dot ${i < w.currentWeekDays ? 'on' : ''}"></span>`).join('');
    weeklyEl.innerHTML = `
      <span class="material-symbols-rounded filled" style="font-size: 18px;">event_repeat</span>
      <span>Wochenziel: ${Math.min(w.currentWeekDays, w.target)}/${w.target} Trainingstage</span>
      <span class="md-weekly-dots">${dots}</span>
      <span style="opacity: 0.85;">${w.currentWeekDays >= w.target ? 'erreicht ✓' : `+${XP_RULES.weeklyGoal} XP`}</span>`;
  }
  const rulesEl = document.getElementById('statsXpRules');
  if (rulesEl) {
    const tiers = DRILL_MASTERY_TIERS.map(t => `${t.icon} ${t.days}`).join(' · ');
    const rows = [
      [`Drill trainiert (je Drill & Tag) +${XP_RULES.drillRep}`, breakdown.drills],
      [`Konstanz-Bonus (gleicher Drill innerhalb ${XP_RULES.consistencyWindowDays} Tagen) +${XP_RULES.drillConsistency}`, breakdown.consistency],
      [`Stufen-Bonus (${tiers} Tage) +${DRILL_MASTERY_TIERS.map(t => t.xp).join('/+')}`, breakdown.mastery],
      [`Wochenziel (${XP_RULES.weeklyGoalDays} Trainingstage) +${XP_RULES.weeklyGoal}`, breakdown.weekly],
      [`Trainings-Check-in (je Tag) +${XP_RULES.checkin}`, breakdown.checkin],
      [`Warm-up-Phase (je Tag) +${XP_RULES.warmupPhase}`, breakdown.warmup],
      [`Range-Checkliste komplett (je Tag) +${XP_RULES.checklistDay}`, breakdown.checklist],
      [`Challenge-Einheit (einmalig) +${XP_RULES.challenge}`, breakdown.challenge],
      [`Scratch-Säule (einmalig) +${XP_RULES.scratch}`, breakdown.scratch],
      [`Golfrunde gespielt (9 / 18 Loch) +${XP_RULES.round9}/+${XP_RULES.round18}`, breakdown.round]
    ];
    rulesEl.innerHTML = rows.map(([label, xp]) => `<div><span>${label}</span><strong class="font-mono">${xp} XP</strong></div>`).join('');
  }

  if (nextLbl && xpToNext) {
    if (nextLvl) {
      nextLbl.textContent = `Nächstes Level: ${nextLvl.name}`;
      xpToNext.textContent = `Noch ${xpRemaining} XP bis Level ${nextLvl.level}`;
    } else {
      nextLbl.textContent = 'Maximales Level erreicht!';
      xpToNext.textContent = 'Scratch-Legende (100%)';
    }
  }

  if (stepsEl) {
    stepsEl.innerHTML = GAMIFICATION_LEVELS.map(lvl => {
      const isUnlocked = totalXp >= lvl.minXp;
      const isCurrent = lvl.level === currentLvl.level;
      return `
        <div class="md-level-step-chip ${isUnlocked ? 'unlocked' : ''} ${isCurrent ? 'current' : ''}">
          <div style="display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; column-gap: 0.4rem;">
            <span class="font-mono" style="font-weight: 800; color: var(--md-sys-color-primary);">Lvl ${lvl.level}</span>
            <span class="font-mono" style="font-size: 0.65rem; opacity: 0.8;">${lvl.minXp} XP</span>
          </div>
          <div style="overflow-wrap: anywhere; line-height: 1.25;">${lvl.name}</div>
        </div>
      `;
    }).join('');
  }

  // Render Unlockable Achievements
  const achievements = getGamificationAchievements();
  const earnedCount = achievements.filter(a => a.earned).length;
  const achBadge = document.getElementById('statsBadgesCountBadge');
  const achGrid = document.getElementById('statsAchievementsGrid');
  if (achBadge) achBadge.textContent = `${earnedCount} / ${achievements.length} Abzeichen`;
  if (achGrid) {
    achGrid.innerHTML = achievements.map(a => `
      <div class="md-achievement-tile ${a.earned ? 'earned' : ''}">
        <div class="md-kpi-icon-circle" style="${a.earned ? '' : 'background-color: var(--md-sys-color-surface-container-highest); color: var(--md-sys-color-on-surface-variant);'}">
          <span class="material-symbols-rounded ${a.earned ? 'filled' : ''}">${a.earned ? a.icon : 'lock'}</span>
        </div>
        <div>
          <div style="font-weight: 800; font-size: 0.83rem;">${a.title}</div>
          <div style="font-size: 0.74rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.1rem; line-height: 1.35;">${a.desc}</div>
        </div>
      </div>
    `).join('');
  }

  const { totalModules, doneModules } = computeOverallModules();
  const overallPct = totalModules ? Math.min(100, Math.round((doneModules / totalModules) * 100)) : 0;
  const { activeDays, streak } = computeActivityStreakAndDays();
  const estMinutes = activityLog.reduce((sum, item) => sum + (item.minutes || 10), 0);

  document.getElementById('statTotalActions').textContent = `${activityLog.length} Meilensteine`;
  document.getElementById('statActiveDays').textContent = `${activeDays} Tage (${streak} Serie)`;
  document.getElementById('statOverallPct').textContent = `${overallPct} % (${doneModules}/${totalModules})`;
  document.getElementById('statEstMinutes').textContent = estMinutes >= 60
    ? `${Math.floor(estMinutes / 60)} Std. ${estMinutes % 60} Min.`
    : `${estMinutes} Min.`;

  // „Bericht kopieren“ erst anbieten, wenn es etwas zu berichten gibt
  document.getElementById('statsReportActions')?.classList.toggle('hidden', activityLog.length === 0);
  const firstBadge = document.getElementById('statsFirstActiveBadge');
  if (firstBadge) {
    if (activityLog.length > 0) {
      const oldest = activityLog[activityLog.length - 1];
      firstBadge.textContent = `Erste Aktivität: ${formatTimelineTimestamp(oldest.timestamp).split(' · ')[0]}`;
    } else {
      firstBadge.textContent = 'Noch keine Aktivitäten erfasst';
    }
  }

  // 1. 14-Day Bar Chart
  const days14 = [];
  const countByDay = new Map();
  activityLog.forEach(item => {
    const key = localDateKey(item.timestamp);
    if (key) countByDay.set(key, (countByDay.get(key) || 0) + 1);
  });

  let sum14 = 0;
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = localDateKey(d);
    const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    const count = countByDay.get(iso) || 0;
    sum14 += count;
    days14.push({ iso, label, count });
  }

  const badge14 = document.getElementById('stats14DaySumBadge');
  if (badge14) badge14.textContent = `${sum14} in 14 Tagen`;

  const chartEl = document.getElementById('stats14DayChartSvg');
  if (chartEl) {
    const maxVal = Math.max(3, ...days14.map(x => x.count));
    const bars = days14.map((d, idx) => {
      const x = 18 + idx * 32;
      const barH = d.count > 0 ? Math.max(3, Math.round((d.count / maxVal) * 96)) : 2;
      const y = 122 - barH;
      const fill = d.count > 0 ? 'var(--svg-turf-stroke)' : 'var(--svg-line-dashed)';
      return `
        <g>
          <rect x="${x}" y="${y}" width="20" height="${barH}" rx="5" fill="${fill}" opacity="${d.count > 0 ? '0.92' : '0.45'}" />
          ${d.count > 0 ? `<text x="${x + 10}" y="${y - 5}" text-anchor="middle" fill="var(--svg-text-main)" font-size="9.5" font-weight="800">${d.count}</text>` : ''}
          <text x="${x + 10}" y="138" text-anchor="middle" fill="var(--svg-text-sub)" font-size="8.2" font-weight="600">${idx % 2 === 0 || idx === 13 ? d.label : ''}</text>
        </g>
      `;
    }).join('');

    chartEl.innerHTML = `
      <svg viewBox="0 0 480 152" role="img" aria-label="14-Tage Aktivitätsverlauf">
        <line x1="14" y1="122" x2="466" y2="122" stroke="var(--svg-line-muted)" stroke-width="1.3" />
        ${bars}
      </svg>
    `;
  }

  // 2. Module Progress Breakdown
  const moduleRows = [
    { label: challengeStatus === 'none' ? 'Challenge (keine aktiv)' : challengeDisplayName(), done: completedChallengeDays.size, total: challengeTotal(), color: '#0B7A43', tab: 'challenge' },
    { label: 'Trainings-Drills (mind. 1× trainiert)', done: completedDrills.size, total: TRAINING_DRILLS.length, color: '#2F6FED', tab: 'drills' },
    { label: 'Drills auf 🥉 Bronze oder höher', done: TRAINING_DRILLS.filter(d => drillMastery(d.id).tier).length, total: TRAINING_DRILLS.length, color: '#B7791F', tab: 'drills' },
    { label: 'Scratch (HCP 0) Säulen', done: masteredScratchPillars.size, total: SCRATCH_PILLARS.length, color: '#E08A00', tab: 'scratch' },
    { label: 'Warm-up Routinen (Phasen)', done: completedPhases.size, total: WARMUP_PHASE_TOTAL, color: '#138A8A', tab: 'warmup' },
    { label: 'Driving-Range Checkliste (heute)', done: checklistIdsOn().size, total: CHECKLIST_ITEMS.length, color: '#56615A', tab: null }
  ];

  const modEl = document.getElementById('statsModuleBreakdown');
  if (modEl) {
    modEl.innerHTML = moduleRows.map(m => {
      const pct = Math.min(100, Math.round((m.done / m.total) * 100));
      return `
        <div style="display: flex; flex-direction: column; gap: 0.3rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.82rem;">
            <span style="font-weight: 700;">${m.label}</span>
            <span class="font-mono" style="font-weight: 700; color: var(--md-sys-color-primary);">${m.done} / ${m.total} (${pct}%)</span>
          </div>
          <div class="md-progress-track">
            <div class="md-progress-fill" style="width: ${pct}%; background-color: ${m.color};"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // 3. Discipline Focus Breakdown
  const discGroups = [
    { key: 'driver', label: 'Driver & Abschlag' },
    { key: 'irons', label: 'Eisenschläge' },
    { key: 'wedges', label: 'Wedges & Kurzspiel' },
    { key: 'putting', label: 'Putten & Grün' },
    { key: 'basics', label: 'Setup & Griff' },
    { key: 'shaping', label: 'Draw & Fade' },
    { key: 'indoor', label: 'Winter & Indoor' },
    { key: 'fitness', label: 'Fitness' }
  ];

  const discEl = document.getElementById('statsDisciplineBreakdown');
  if (discEl) {
    discEl.innerHTML = discGroups.map(g => {
      const allInCat = TRAINING_DRILLS.filter(d => d.discipline === g.key);
      const doneInCat = allInCat.filter(d => completedDrills.has(d.id)).length;
      const repsInCat = allInCat.reduce((sum, d) => sum + repDates('drill', d.id).length, 0);
      const pct = allInCat.length > 0 ? Math.round((doneInCat / allInCat.length) * 100) : 0;
      return `
        <div style="display: flex; flex-direction: column; gap: 0.25rem;">
          <div style="display: flex; align-items: center; justify-content: space-between; font-size: 0.8rem;">
            <span style="font-weight: 600;">${g.label}</span>
            <span class="font-mono" style="font-size: 0.75rem; color: var(--md-sys-color-on-surface-variant);">${doneInCat} / ${allInCat.length} Drills · ${repsInCat}× trainiert</span>
          </div>
          <div class="md-progress-track" style="height: 0.42rem;">
            <div class="md-progress-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // 4. Chronological Activity Timeline
  const nowMs = Date.now();
  const filteredLog = activityLog.filter(item => {
    if (currentStatsRange === 'all') return true;
    const daysLimit = parseInt(currentStatsRange, 10);
    const itemMs = new Date(item.timestamp).getTime();
    if (Number.isNaN(itemMs)) return true;
    return (nowMs - itemMs) <= daysLimit * 86400000;
  });

  const listEl = document.getElementById('statsTimelineList');
  if (listEl) {
    if (filteredLog.length === 0) {
      listEl.innerHTML = `
        <div style="background-color: var(--md-sys-color-surface-container); border-radius: 1rem; padding: 1.25rem; text-align: center; font-size: 0.84rem; color: var(--md-sys-color-on-surface-variant);">
          <strong>Noch keine Einträge in diesem Zeitraum.</strong><br/>
          Hake einen Drill, eine Challenge-Einheit, eine Scratch-Säule oder einen Checklisten-Punkt ab – dein Zeitverlauf füllt sich dann automatisch!
        </div>
      `;
    } else {
      const catMeta = {
        challenge: { icon: 'calendar_month', label: 'Challenge' },
        drill: { icon: 'play_circle', label: 'Trainings-Drill' },
        scratch: { icon: 'emoji_events', label: 'Scratch (HCP 0)' },
        warmup: { icon: 'timer', label: 'Warm-up' },
        checklist: { icon: 'fact_check', label: 'Checkliste' },
        checkin: { icon: 'today', label: 'Tages-Check-in' },
        round: { icon: 'golf_course', label: 'Golfrunde' }
      };

      listEl.innerHTML = filteredLog.map(item => {
        const meta = catMeta[item.category] || { icon: 'check_circle', label: 'Aktivität' };
        return `
          <div class="md-timeline-item cat-${item.category}">
            <span class="material-symbols-rounded filled" style="font-size: 20px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">${meta.icon}</span>
            <div style="flex: 1; min-width: 0;">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; flex-wrap: wrap;">
                <span style="font-size: 0.7rem; font-weight: 700; color: var(--md-sys-color-primary);">${meta.label}</span>
                <span class="font-mono" style="font-size: 0.7rem; color: var(--md-sys-color-on-surface-variant);">${formatTimelineTimestamp(item.timestamp)}</span>
              </div>
              <div style="font-weight: 700; font-size: 0.86rem; margin-top: 0.1rem;">${item.title}</div>
              <div style="font-size: 0.78rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.1rem;">${item.detail}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}
