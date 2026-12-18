/* Golf Pocket Trainer – Startseite „Heute“ (was ansteht, Spontanes Training, Als Nächstes), Spruch, Verlauf.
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

// v4.238.0: Aufwärmen öffnet das Start-Fenster wie ein Training (Ablauf ansehen, dann starten)
function startWarmupFromHome(key) {
  openWarmupSheet(key);
}

/* --- Heute (v4.107.0): Kopf, „Was steht heute an?“, Spontanes Training, „Als Nächstes“ --- */
const TD_MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const TD_WEEKDAYS = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];

function todayGolfForm() {
  return computeGolfForm(localDateKey(), dailyTrainingLoad(), golfFormRoundPoints());
}

// Kopf: Datum und Golf-Form (Zahl + Status) als kleiner Knopf, Details unter Level & Erfolge
function renderTodayHeader() {
  const el = document.getElementById('todayHeader');
  if (!el) return;
  const now = new Date();
  const form = todayGolfForm();
  const status = golfFormStatus(form.value, form.lastDay !== null);
  const since = form.daysSince === null ? '' : form.daysSince === 0 ? 'heute trainiert' : form.daysSince === 1 ? 'vor 1 Tag' : `vor ${form.daysSince} Tagen`;
  const r = 14, c = 2 * Math.PI * r;
  el.innerHTML = `
    <div class="td-date">
      <span class="td-date-sub">${TD_WEEKDAYS[now.getDay()]}, ${now.getDate()}. ${TD_MONTHS[now.getMonth()]}</span>
      <h2 class="td-date-title font-display">Heute</h2>
    </div>
    <button type="button" class="td-form-pill" onclick="switchMainTab('progress')" aria-label="Golf-Form ${form.value} von 100, ${status}${since ? `, ${since}` : ''}. Details unter Level und Erfolge.">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <circle class="track" cx="17" cy="17" r="${r}" stroke-width="4" fill="none"/>
        <circle class="value" cx="17" cy="17" r="${r}" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - form.value / 100)).toFixed(1)}" transform="rotate(-90 17 17)"/>
      </svg>
      <span class="td-form-text"><span><strong>${form.value}</strong> ${status}</span><small>Golf-Form${since ? ` · ${since}` : ''}</small></span>
    </button>`;
}

// Golf-Form im Detail (bis v4.106.0 auf Heute, seit v4.107.0 oben auf Level & Erfolge)
function renderGolfFormHero() {
  const el = document.getElementById('progressFormHero');
  if (!el) return;
  const load = dailyTrainingLoad();
  const today = localDateKey();
  const roundPoints = golfFormRoundPoints();
  const form = computeGolfForm(today, load, roundPoints);
  const before = computeGolfForm(shiftDayKey(today, -7), load, roundPoints).value;
  const trend = form.value - before;
  const { breakdown } = computeGamificationState();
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
    const rel = Math.abs(p) < 0.5 ? 'genau auf HCP-Niveau'
      : `Ø ${formatDec(Math.abs(p))} ${Math.round(Math.abs(p) * 10) === 10 ? 'Schlag' : 'Schläge'} ${p > 0 ? 'besser' : 'schlechter'} als dein HCP`;
    roundsHtml = `<div class="md-form-rounds"><span class="material-symbols-rounded" aria-hidden="true">golf_course</span><span>${form.rounds.n === 1 ? 'Letzte Runde' : `Letzte ${form.rounds.n} Runden`}: ${rel}</span></div>`;
  } else if (typeof userHcp !== 'number' && finishedRounds().some(r => typeof r.hi !== 'number')) {
    roundsHtml = '<div class="md-form-rounds"><span class="material-symbols-rounded" aria-hidden="true">tune</span><span>Mit Handicap zählen deine Runden für die Form.</span></div>';
  }
  const rec = personalBestsWithRecords().isNew;
  const recordHtml = rec.form || rec.week || rec.streak ? ' <span class="md-form-record">🏆 Neuer Rekord diese Woche</span>' : '';

  const r = 72, c = 2 * Math.PI * r;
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
    <div class="md-form-kpis">
      <div class="md-form-kpi"><strong>${streak > 0 ? '🔥 ' : ''}${streak}</strong><span>Tage Serie</span></div>
      <div class="md-form-kpi"><strong>${Math.min(w.currentWeekDays, w.target)}/${w.target}</strong><span>Wochenziel</span></div>
      <div class="md-form-kpi"><strong>${challengeStatus === 'none' ? '–' : `${done}/${total}`}</strong><span>${isChallengePaused() ? 'Challenge ⏸' : 'Challenge'}</span></div>
    </div>
    <button type="button" class="md-tonal-btn md-form-share" onclick="shareWeek(event)">
      <span class="material-symbols-rounded" style="font-size: 18px;">ios_share</span><span>Woche teilen</span>
    </button>
    <div class="md-form-help">Aus Training (14 Tage) und Runden (6 Wochen)</div>`;
}

// Satz für einen freien Tag – derselbe Ton wie früher in der Golf-Form-Karte
function todayFreeDayMessage(form) {
  if (form.daysSince === null) return 'Starte dein erstes Training – jede Einheit und jede Runde hebt deine Form.';
  if (form.daysSince === 0) return 'Heute schon trainiert – stark! Lust auf mehr? Starte spontan eine Einheit.';
  if (form.daysSince <= 2) return `Zuletzt trainiert vor ${form.daysSince === 1 ? '1 Tag' : `${form.daysSince} Tagen`}. Eine kurze Einheit hält dich in Schwung.`;
  if ([11, 12, 1, 2].includes(new Date().getMonth() + 1)) return `${form.daysSince} Tage Pause – Winterzeit: Drills für zuhause halten dich in Schwung.`;
  return `${form.daysSince} Tage ohne Training – eine kurze Einheit reicht, um die Form zu halten.`;
}

// Stand des heutigen Check-ins: null ohne Plan, sonst Fokus, Minuten, erledigte Blöcke
function todayCheckinState() {
  const entry = dailyCheckins[localDateKey()];
  if (!entry || !Array.isArray(entry.focusKeys)) return null;
  const plan = buildTrainingPlan(entry.focusKeys, entry.place, entry.minutes, entry.reshuffle);
  const total = plan.blocks.length;
  const done = new Set(entry.done || []);
  const doneCount = plan.blocks.filter((_, i) => done.has(i)).length;
  return { label: checkinFocusLabel(entry.focusKeys), minutes: entry.minutes, total, done: doneCount, complete: total > 0 && doneCount >= total };
}

// Was heute ansteht, wichtigstes zuerst. Jeder Punkt: Symbol, Zeilen, Knopf und Aktion.
function todayAgendaItems() {
  const today = localDateKey();
  const items = [];
  const live = activeScoredRound();
  if (live) {
    const st = computeRoundStats(live);
    if (live.edit) items.push({ tone: 'round', icon: 'edit_note', kicker: `Runde wird nachbearbeitet · ${escRound(live.course)}`, title: `${formatRoundDate(live.date)} · Loch ${live.cur + 1} von ${live.holes}`, meta: st.played ? `${st.strokes} Schläge (${formatToPar(st.toPar)})` : '', btn: 'Weiter bearbeiten', btnIcon: 'edit', action: "openRoundsPage('play')" });
    else items.push({ tone: 'round', icon: 'sports_golf', kicker: `Runde läuft · ${escRound(live.course)}`, title: `Weiter auf Loch ${live.cur + 1} von ${live.holes}`, meta: st.played ? `${st.strokes} Schläge (${formatToPar(st.toPar)})` : '', btn: 'Weiter scoren', btnIcon: 'scoreboard', action: "openRoundsPage('play')" });
  }
  plannedEvents.filter(e => e.date === today && !calEventIsDone(e)).forEach(ev => {
    const t = CAL_TYPES[ev.type];
    const kicker = ['Heute', ev.time ? `${ev.time} Uhr` : '', t.label].filter(Boolean).join(' · ');
    if (ev.type === 'training') {
      // Schon als Check-in gestartet: steht unten als „Training läuft“
      if (calTrainingMatchesCheckin(ev, dailyCheckins[today])) return;
      const prep = calPrepInfo(ev);
      const own = prep ? null : calOwnInfo(ev);
      const left = prep ? daysBetweenKeys(today, prep.target.date) : 0;
      items.push({ tone: 'training', icon: prep ? 'model_training' : own ? 'event_note' : t.icon,
        kicker: prep ? `${escRound(prep.target.title)} · ${left === 1 ? 'morgen' : `in ${left} Tagen`} · ${prep.num}/${prep.total}`
          : own ? `Heute · Eigener Plan · ${own.num}/${own.total}` : kicker,
        title: escRound(ev.title), meta: ev.plan ? escRound(calPlanSummary(ev.plan)) : escRound(ev.place || ''), btn: ev.plan ? 'Plan starten' : 'Training starten', btnIcon: 'play_arrow', action: `startPlannedTraining('${ev.id}')`,
        progress: prep ? calPrepSessions(prep.target.id).filter(e => e.done).length / Math.max(1, prep.total) : own ? own.done / Math.max(1, own.total) : undefined });
    } else if (!live) {
      items.push({ tone: ev.type, icon: t.icon, kicker, title: escRound(ev.title), meta: escRound(ev.place || ''), btn: 'Runde starten', btnIcon: 'play_arrow', action: `startRoundFromEvent('${ev.id}')` });
    }
  });
  const ck = todayCheckinState();
  if (ck && !ck.complete) {
    items.push({ tone: 'training', icon: 'fitness_center', kicker: `Training läuft · ${escRound(ck.label)} · ${ck.minutes} Min.`, title: `${ck.done} von ${ck.total} Blöcken erledigt`, meta: '', btn: 'Weiter trainieren', btnIcon: 'play_arrow', action: 'openSpontanSheet()', progress: ck.total ? ck.done / ck.total : 0 });
  }
  if (challengeStatus !== 'none' && !isChallengePaused()) {
    const sessions = getChallengeSessions();
    const next = sessions.find(s => !completedChallengeDays.has(s.day));
    const iso = next ? getChallengeIsoForDay(challengeStartDate, next.day) : '';
    if (next && iso && iso <= today) {
      const title = next.custom ? `${challengePlaceOf(next.place).label} · ${next.focus}` : (next.levels[challengeLevel] || next.levels.beginner).title;
      items.push({ tone: 'chal', icon: 'calendar_month', kicker: `${challengeDisplayName()} · ${iso === today ? 'heute fällig' : 'zum Nachholen'}`, title: escRound(title), meta: `Einheit ${next.sessionNum} von ${sessions.length} · ${next.duration}`, btn: 'Einheit starten', btnIcon: 'play_arrow', action: 'openTodayChallenge()', progress: completedChallengeDays.size / Math.max(1, sessions.length) });
    }
  }
  // Rückblick nach einer Runde mit Vorbereitung (v4.110.0): ein paar Tage lang, als letzter Punkt
  calReviewEvents(CAL_REVIEW_TODAY_DAYS).forEach(ev => {
    const played = calPlayedRoundOn(ev.date);
    const t = CAL_TYPES[ev.type];
    const ago = daysBetweenKeys(ev.date, today);
    const when = ago === 0 ? 'heute' : ago === 1 ? 'gestern' : `am ${calDayShort(ev.date)}`;
    items.push(played
      ? { tone: ev.type, icon: 'insights', kicker: `Rückblick · ${t.label} ${when}`, title: `Hat sich die Vorbereitung auf ${escRound(ev.title)} gelohnt?`, meta: 'Dein Ergebnis im Vergleich zu den Runden davor', btn: 'Rückblick ansehen', btnIcon: 'insights', action: `openPrepReview('${ev.id}')` }
      : { tone: ev.type, icon: 'insights', kicker: `Rückblick · ${t.label} ${when}`, title: `Wie lief ${escRound(ev.title)}?`, meta: 'Trag deine Runde ein – dann siehst du, ob die Vorbereitung gewirkt hat', btn: 'Runde eintragen', btnIcon: 'scoreboard', action: `calEnterRoundForEvent('${ev.id}')` });
  });
  return items;
}

function renderTodayFocusCard() {
  const card = document.getElementById('todayFocusCard');
  const more = document.getElementById('todayFocusMore');
  if (!card) return;
  const items = todayAgendaItems();
  const main = items[0];
  // Freier Tag oder Training läuft schon: die Karte oben ist selbst der Einstieg, kein zweiter Knopf
  const ckRun = todayCheckinState();
  document.getElementById('todaySpontanCard')?.classList.toggle('hidden', !main || !!(ckRun && !ckRun.complete));
  if (!main) {
    const form = todayGolfForm();
    const ck = todayCheckinState();
    card.className = 'td-focus free';
    // v4.139.0: freier Tag → Tipp vom Coach (Form, Trainings, Schwächen, Termine, Jahreszeit, Wetter)
    if (!ck && typeof dayTipHtml === 'function') {
      card.classList.add('tip');
      card.innerHTML = dayTipHtml();
      return renderTodayFocusMore(more, items);
    }
    card.innerHTML = `
      <span class="td-focus-icon" aria-hidden="true"><span class="material-symbols-rounded filled">${ck ? 'task_alt' : 'wb_sunny'}</span></span>
      <h3 class="td-focus-title font-display">${ck ? 'Heute ist alles erledigt' : 'Heute ist nichts geplant'}</h3>
      <p class="td-focus-text">${ck ? `${escRound(ck.label)} · ${ck.minutes} Min. geschafft – starkes Training! 💪` : todayFreeDayMessage(form)}</p>
      <div class="td-focus-btns">
        <button type="button" class="md-filled-btn" onclick="openSpontanSheet()"><span class="material-symbols-rounded" style="font-size: 18px;">bolt</span><span>Spontan trainieren</span></button>
        <button type="button" class="md-tonal-btn" onclick="openCalendarAt()"><span class="material-symbols-rounded" style="font-size: 18px;">event</span><span>Planen</span></button>
      </div>`;
  } else {
    card.className = `td-focus ${main.tone}`;
    card.innerHTML = `
      <span class="td-focus-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">${main.icon}</span>${main.kicker}</span>
      <h3 class="td-focus-title font-display">${main.title}</h3>
      ${main.meta ? `<p class="td-focus-text">${main.meta}</p>` : ''}
      ${typeof main.progress === 'number' ? `<div class="td-focus-bar" aria-hidden="true"><i style="width: ${Math.round(main.progress * 100)}%;"></i></div>` : ''}
      <div class="td-focus-btns">
        <button type="button" class="md-filled-btn td-focus-go" onclick="${main.action}"><span class="material-symbols-rounded" style="font-size: 18px;">${main.btnIcon}</span><span>${main.btn}</span></button>
      </div>`;
  }
  renderTodayFocusMore(more, items);
}

function renderTodayFocusMore(more, items) {
  if (!more) return;
  const rest = items.slice(1);
  more.classList.toggle('hidden', !rest.length);
  more.innerHTML = rest.map(it => `
    <button type="button" class="td-more-row" onclick="${it.action}">
      <span class="td-more-icon ${it.tone}" aria-hidden="true"><span class="material-symbols-rounded filled">${it.icon}</span></span>
      <span class="td-more-text"><strong>${it.title}</strong><span>${it.kicker}</span></span>
      <span class="td-more-go">${it.btn}</span>
    </button>`).join('');
}

function renderTodaySpontanCard() {
  const card = document.getElementById('todaySpontanCard');
  if (!card) return;
  const ck = todayCheckinState();
  // v4.206.0: kompakte Kachel neben „Runde spielen“
  const sub = !ck ? 'Fokus & Dauer wählen'
    : ck.complete ? 'Noch eine Einheit?'
    : `${ck.done} von ${ck.total} erledigt`;
  card.innerHTML = `
    <span class="md-today-icon" aria-hidden="true"><span class="material-symbols-rounded filled">bolt</span></span>
    <span class="td-quick-text"><strong class="font-display">Spontan trainieren</strong><small>${sub}</small></span>`;
}

// Runde spielen (v4.123.0): versteckt, wenn eine Runde läuft oder heute schon eine Runde/ein Turnier geplant ist
function renderTodayRoundCard() {
  const card = document.getElementById('todayRoundCard');
  if (!card) return;
  const today = localDateKey();
  const planned = plannedEvents.some(e => e.date === today && e.type !== 'training' && !calEventIsDone(e));
  const hide = !!activeScoredRound() || planned;
  card.classList.toggle('hidden', hide);
  if (hide) return;
  const last = typeof finishedRounds === 'function' ? finishedRounds()[0] : null;
  const sub = last && last.course ? `zuletzt ${escRound(last.course)}` : 'Loch für Loch scoren';
  card.innerHTML = `
    <span class="md-today-icon" aria-hidden="true"><span class="material-symbols-rounded filled">sports_golf</span></span>
    <span class="td-quick-text"><strong class="font-display">Runde spielen</strong><small>${sub}</small></span>`;
}

function startTodayRound() {
  if (activeScoredRound()) { openRoundsPage('play'); return; }
  openRoundsPage('auto');
  openNewRoundForm();
}

// Die nächsten drei Punkte ab morgen: geplante Termine und Challenge-Einheiten
function renderTodayUpcomingCard() {
  const card = document.getElementById('todayUpcomingCard');
  if (!card) return;
  const today = localDateKey();
  const map = calendarItemsInRange(calIsoAddDays(today, 1), calIsoAddDays(today, 60));
  const rows = [];
  [...map.keys()].sort().forEach(d => map.get(d).forEach(it => {
    if (it.kind === 'event' && !calEventIsDone(it.ev)) rows.push({ d, it });
    else if (it.kind === 'challenge' && !it.done && !it.paused) rows.push({ d, it });
  }));
  const top = rows.slice(0, 3);
  card.innerHTML = top.length ? `
    ${top.map(({ d, it }) => {
      const isEv = it.kind === 'event';
      const type = isEv ? it.ev.type : 'chal';
      const title = isEv ? it.ev.title : `${challengeDisplayName()} · Einheit ${it.num}`;
      const sub = isEv ? [it.ev.time ? `${it.ev.time} Uhr` : '', it.ev.place].filter(Boolean).join(' · ') : it.title;
      const tag = isEv ? CAL_TYPES[it.ev.type].label : 'Challenge';
      return `<button type="button" class="cal-up-row" onclick="openCalendarAt('${d}')">
        <span class="cal-up-date"><small>${CAL_WEEKDAYS[calWeekdayIdx(d)]}</small>${Number(d.slice(8))}.${Number(d.slice(5, 7))}.</span>
        <i class="cal-dot ${type}"></i>
        <span class="cal-up-text"><strong>${escRound(title)}</strong>${sub ? `<span>${escRound(sub)}</span>` : ''}</span>
        <span class="cal-up-rel">${tag}</span>
      </button>`;
    }).join('')}
    <button type="button" class="md-text-btn td-upcoming-link" onclick="openCalendarAt()"><span class="material-symbols-rounded" style="font-size: 18px;">calendar_month</span><span>Zum Kalender${rows.length > 3 ? ` · ${rows.length - 3} weitere` : ''}</span></button>`
    : `<p class="sc-hint" style="margin: 0;">In den nächsten Wochen ist nichts geplant.</p>
    <button type="button" class="md-text-btn td-upcoming-link" onclick="openCalendarAt()"><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Training, Runde oder Turnier planen</span></button>`;
}

/* Kopf des Fensters (v4.141.0): bei einer geplanten Einheit deren Name statt „Spontanes Training“.
   Ohne Angabe bleibt der Kopf, solange das Training von heute läuft; sonst wieder „Spontanes Training“. */
const SPONTAN_HEAD_DEFAULT = { title: 'Spontanes Training', sub: 'Fokus, Ort und Dauer wählen – dein Plan steht sofort.' };
let spontanHead = null;

function openSpontanSheet(head) {
  if (head) spontanHead = head;
  else if (!(typeof isSessionTimerRunning === 'function' && isSessionTimerRunning('checkin', `checkin-${localDateKey()}`))) spontanHead = null;
  const h = spontanHead || SPONTAN_HEAD_DEFAULT;
  const t = document.getElementById('spontanTitle');
  const sub = document.getElementById('spontanSub');
  if (t) t.textContent = h.title;
  if (sub) sub.textContent = h.sub;
  if (currentMainTab !== 'stats') switchMainTab('stats');
  renderDailyCheckinCard();
  document.getElementById('spontanModal')?.classList.add('open');
}

function closeSpontanSheet() {
  document.getElementById('spontanModal')?.classList.remove('open');
}

/* Werbung für eine neue Challenge, wenn keine aktiv ist (v4.42.0) */
let challengePromoOffset = 0;

function promoProgramKey() {
  const pick = typeof challengeCoachPick === 'function' ? challengeCoachPick() : null;
  const rec = pick ? pick.key : recommendedProgramKey();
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
  const pick = typeof challengeCoachPick === 'function' ? challengeCoachPick() : null;
  const isRec = !!pick && prog.key === pick.key;
  const units = challengeScheduleDays(3, CHALLENGE_PROGRAM_DAYS).length;
  const focus = prog.focus.map(k => { const f = CHALLENGE_FOCUS.find(x => x.key === k); return `${f.icon} ${f.label}`; }).join(' · ');
  return `
    ${challengeArtBox(prog.key)}
    <div class="md-promo-top">
      <span class="md-promo-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">auto_awesome</span>Neue ${CHALLENGE_PROGRAM_DAYS}-Tage-Challenge</span>
      ${isRec ? '' : '<span class="md-assist-badge md-promo-badge">Vorschlag der Woche</span>'}
    </div>
    <div class="md-promo-head">
      <span class="md-promo-icon" aria-hidden="true">${prog.icon}</span>
      <div style="min-width: 0;">
        <div class="md-promo-title font-display">${prog.title}</div>
        <div class="md-promo-range">${prog.range} · ${CHALLENGE_PROGRAM_DAYS} Tage · ${units} Einheiten · 3× pro Woche · ${prog.minutes} Min.</div>
      </div>
    </div>
    <p class="md-promo-pitch">${prog.pitch}</p>
    ${isRec && typeof coachSaysHtml === 'function' ? coachSaysHtml('Meine Empfehlung', `<p>Die würde ich dir empfehlen. ${pick.why}</p>`, 'chal-coach-pick') : ''}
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
    <button type="button" class="md-text-btn chal-all-btn" onclick="event.stopPropagation(); openChallengeLibraryFromToday()">
      <span class="material-symbols-rounded" style="font-size: 18px;">list</span><span>Alle Challenges ansehen</span>
    </button>
    ${isChallengePaused() ? '<div class="md-home-meta">Beendet deine pausierte Challenge – die XP bleiben.</div>' : ''}`;
}

// Vorschlag-Karte bei pausierter Challenge (bei keiner Challenge übernimmt die Challenge-Karte den Vorschlag)
function renderTodayPromoCard() {
  const card = document.getElementById('planPromoCard');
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
  const card = document.getElementById('planChallengeCard');
  if (card) card.innerHTML = renderChallengePromo();
}

function renderTodayChallengeCard() {
  const card = document.getElementById('planChallengeCard');
  if (!card) return false;
  card.classList.toggle('md-chal-promo', challengeStatus === 'none');
  card.classList.toggle('md-promo-compact', challengeStatus === 'none');
  if (challengeStatus === 'none') {
    card.innerHTML = renderChallengePromo();
    return false; // Vorschlag statt laufender Challenge
  }
  if (isChallengePaused()) {
    const doneP = completedChallengeDays.size;
    const totalP = challengeTotal();
    card.innerHTML = `<div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">pause</span></span>
      <span class="md-today-text"><span class="md-today-label">${challengeDisplayName()} · pausiert</span><span class="md-today-title">Öffnen und fortsetzen</span></span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">chevron_right</span></div>
      <div class="md-mini-bar"><i style="width: ${Math.round((doneP / Math.max(1, totalP)) * 100)}%;"></i></div>
      <div class="md-home-meta">${doneP} von ${totalP} Einheiten geschafft · ${challengePauseLabel() ? `pausiert ${escRound(challengePauseLabel())}, danach geht es automatisch weiter` : `pausiert seit ${challengePausedOn.split('-').reverse().join('.')}`}</div>`;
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
    <div class="md-home-meta">Einheit ${next.sessionNum} von ${total} · ${next.duration}${gearCount ? ` · 🎒 ${gearCount} Dinge bereitlegen` : ''}</div>
    <button type="button" class="md-text-btn chal-all-btn" onclick="event.stopPropagation(); switchMainTab('challenge')">
      <span class="material-symbols-rounded" style="font-size: 18px;">checklist</span><span>${done} von ${total} Einheiten · Übersicht &amp; Einstellungen</span>
    </button>`;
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

/* Nächster Trainingstag der laufenden Challenge (v4.132.0) – steht nur da, wenn die Einheit
   nicht schon oben als „heute fällig“ oder „zum Nachholen“ steht. Pausiert: Hinweis mit Ende der Pause. */
function renderTodayChalNext() {
  const el = document.getElementById('todayChalNext');
  if (!el) return;
  const today = localDateKey();
  const items = challengeStatus === 'none' ? [] : calendarChallengeItems();
  const next = items.filter(c => !c.done).sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  const paused = isChallengePaused();
  if (!next || (!paused && next.date <= today)) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  const diff = daysBetweenKeys(today, next.date);
  const rel = diff === 1 ? 'morgen' : `in ${diff} Tagen`;
  const weekday = CAL_WEEKDAYS_LONG[new Date(`${next.date}T12:00:00`).getDay()];
  const pct = Math.round((completedChallengeDays.size / Math.max(1, next.total)) * 100);
  const pauseTxt = paused ? (challengePauseLabel() ? `Pausiert ${escRound(challengePauseLabel())}` : 'Pausiert') : '';
  el.classList.remove('hidden');
  el.setAttribute('aria-label', paused ? `${challengeDisplayName()}: pausiert` : `${challengeDisplayName()}: nächster Trainingstag ${weekday}, ${calDayShort(next.date)}, ${rel}`);
  el.innerHTML = `
    ${paused ? '<span class="td-chal-date" aria-hidden="true"><span class="material-symbols-rounded" style="font-size: 26px; padding: 0.35rem 0;">pause</span></span>' : `<span class="td-chal-date" aria-hidden="true"><small>${CAL_WEEKDAYS[calWeekdayIdx(next.date)]}</small><b>${Number(next.date.slice(8))}.</b><small>${Number(next.date.slice(5, 7))}.</small></span>`}
    <span class="td-chal-body">
      <span class="td-chal-kicker">${escRound(challengeDisplayName())} · Einheit ${next.num} von ${next.total}</span>
      <span class="td-chal-title">${paused ? pauseTxt : `Nächster Trainingstag: ${weekday}, ${rel}`}</span>
      <span class="td-chal-meta">${paused ? 'Antippen zum Fortsetzen' : `${escRound(next.title)} · ${escRound(next.duration)}`}</span>
      <span class="td-chal-bar" aria-hidden="true"><i style="width: ${pct}%;"></i></span>
    </span>
    <span class="material-symbols-rounded" aria-hidden="true" style="color: var(--md-sys-color-on-surface-variant);">chevron_right</span>`;
}

function renderTodayShortcuts() {
  // App bleibt über Nacht offen: nach dem Turnier läuft eine pausierte Challenge weiter
  if (challengeAutoResume()) updateChallengeMenuBadge();
  renderTodayHeader();
  renderGolfFormHero();
  renderTodayFocusCard();
  renderTodayChalNext();
  renderTodaySpontanCard();
  renderTodayRoundCard();
  renderTodayUpcomingCard();
  if (typeof renderBackupCard === 'function') renderBackupCard();
  if (typeof renderCoachYearCard === 'function') renderCoachYearCard();
  if (typeof renderCoachMonthCard === 'function') renderCoachMonthCard();
  if (typeof renderStrategyMinuteCard === 'function') renderStrategyMinuteCard();
  // Challenge-Karten stehen seit v4.107.0 im Kalender
  renderTodayChallengeCard();
  renderTodayPromoCard();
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

/* Einträge der Spielstrategie (früher „Weg zu Scratch“) mit dem heutigen Namen zeigen –
   ältere Einträge haben noch die alten Titel gespeichert (v4.154.1) */
function timelineItemNow(item) {
  if (!item || item.category !== 'scratch' || typeof SCRATCH_PILLARS === 'undefined') return item;
  const p = SCRATCH_PILLARS.find(x => `scratch-${x.id}` === item.refId);
  return { ...item, title: p ? `Kann ich: ${p.title}` : 'Strategie-Prinzip: kann ich', detail: p ? `Spielstrategie · ${p.categoryLabel}` : 'Spielstrategie' };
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
  // Die Spielstrategie zählt seit v4.155.0 nicht mehr mit: man hakt sie nicht mehr ab
  const totalModules = challengeTot + TRAINING_DRILLS.length + WARMUP_PHASE_TOTAL;
  const doneModules = challengeDone + completedDrills.size + Math.min(completedPhases.size, WARMUP_PHASE_TOTAL);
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
    `• Warm-up Phasen: ${breakdown.warmupReps}× absolviert${breakdown.checklistDays ? ` | Range-Checkliste (früher): an ${breakdown.checklistDays} Tagen komplett` : ''}`,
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
      // Range-Checkliste gibt es seit v4.150.0 nicht mehr: nur zeigen, wenn früher XP gesammelt wurden
      ...(breakdown.checklist ? [[`Range-Checkliste (früher) +${XP_RULES.checklistDay} je Tag`, breakdown.checklist]] : []),
      [`Challenge-Einheit (einmalig) +${XP_RULES.challenge}`, breakdown.challenge],
      // Spielstrategie wird seit v4.155.0 nicht mehr abgehakt: nur zeigen, wenn früher XP gesammelt wurden
      ...(breakdown.scratch ? [[`Spielstrategie abgehakt (früher) +${XP_RULES.scratch}`, breakdown.scratch]] : []),
      [`Golfrunde gespielt (9 / 18 Loch) +${XP_RULES.round9}/+${XP_RULES.round18}`, breakdown.round],
      [`Platz-Aufgabe geschafft (Trainingsrunde) +${XP_RULES.courseDrill}`, breakdown.courseDrill]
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

  // v4.160.0: noch nichts eingetragen – eine Karte mit Startknöpfen statt Diagrammen voller Nullen
  const statsEmpty = activityLog.length === 0;
  document.getElementById('statsEmpty')?.classList.toggle('hidden', !statsEmpty);
  document.getElementById('statsGrid')?.classList.toggle('hidden', statsEmpty);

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

  // v4.90.1: 14 gleich breite Spalten mit Wochentag und Datum, heute hervorgehoben
  const chartDays = days14.filter(d => d.count > 0).length;
  const badge14 = document.getElementById('stats14DaySumBadge');
  if (badge14) badge14.textContent = chartDays ? `${chartDays} von 14 Tagen aktiv` : 'noch nichts';

  const chartEl = document.getElementById('stats14DayChartSvg');
  if (chartEl) {
    const maxVal = Math.max(3, ...days14.map(x => x.count));
    const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const cols = days14.map((d, idx) => {
      const date = new Date(`${d.iso}T12:00:00`);
      const wd = WD[date.getDay()];
      const today = idx === 13;
      const pct = d.count ? Math.max(8, Math.round((d.count / maxVal) * 100)) : 0;
      const title = `${wd}., ${d.label}.: ${d.count ? `${d.count} ${d.count === 1 ? 'Eintrag' : 'Einträge'}` : 'keine Aktivität'}`;
      return `<div class="act14-col${today ? ' today' : ''}${d.count ? '' : ' empty'}${date.getDay() === 1 && idx ? ' week' : ''}" title="${title}" aria-label="${title}">
        <span class="act14-n">${d.count || ''}</span>
        <span class="act14-track"><i style="height: ${pct}%;"></i></span>
        <span class="act14-wd">${wd.charAt(0)}</span>
        <span class="act14-day">${date.getDate()}.</span>
      </div>`;
    }).join('');
    chartEl.classList.remove('md-svg-grid');
    chartEl.innerHTML = `<div class="act14" role="img" aria-label="Aktivität der letzten 14 Tage: ${sum14} Einträge an ${chartDays} Tagen">${cols}</div>
      <div class="act14-foot">${sum14} ${sum14 === 1 ? 'Eintrag' : 'Einträge'} · Ø ${chartDays ? formatDec(sum14 / chartDays) : '0'} pro aktivem Tag</div>`;
  }

  // 2. Module Progress Breakdown
  const moduleRows = [
    { label: challengeStatus === 'none' ? 'Challenge (keine aktiv)' : challengeDisplayName(), done: completedChallengeDays.size, total: challengeTotal(), color: 'var(--cal-chal)', tab: 'challenge' },
    { label: 'Trainings-Drills (mind. 1× trainiert)', done: completedDrills.size, total: TRAINING_DRILLS.length, color: 'var(--cal-training)', tab: 'drills' },
    { label: 'Drills auf 🥉 Bronze oder höher', done: TRAINING_DRILLS.filter(d => drillMastery(d.id).tier).length, total: TRAINING_DRILLS.length, color: '#B7791F', tab: 'drills' },
    { label: 'Warm-up Routinen (Phasen)', done: completedPhases.size, total: WARMUP_PHASE_TOTAL, color: '#138A8A', tab: 'warmup' }
  ];

  // v4.210.0: Challenge nur, wenn eine läuft; Warm-up erst, wenn schon eine Phase erledigt ist
  const shownModules = moduleRows.filter(m => (m.tab !== 'challenge' || challengeStatus !== 'none') && (m.tab !== 'warmup' || m.done > 0));
  const progSum = document.getElementById('statsProgressSummary');
  if (progSum) progSum.textContent = completedDrills.size ? `${completedDrills.size} von ${TRAINING_DRILLS.length} Drills trainiert` : 'Noch kein Drill trainiert';
  const modEl = document.getElementById('statsModuleBreakdown');
  if (modEl) {
    modEl.innerHTML = shownModules.map(m => {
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
  // Rubriken wie unter Drills (v4.83.0)
  const discGroups = DRILL_TOPICS;

  const discEl = document.getElementById('statsDisciplineBreakdown');
  if (discEl) {
    const trainedGroups = discGroups.filter(g => TRAINING_DRILLS.some(d => d.topic === g.key && completedDrills.has(d.id)));
    discEl.innerHTML = trainedGroups.length ? '' : '<p class="sc-hint" style="margin: 0;">Sobald du einen Drill trainierst, siehst du hier, welche Themen du schon abdeckst.</p>';
    discEl.innerHTML += trainedGroups.map(g => {
      const allInCat = TRAINING_DRILLS.filter(d => d.topic === g.key);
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
          Noch keine Einträge in diesem Zeitraum.
        </div>
      `;
    } else {
      const catMeta = {
        challenge: { icon: 'calendar_month', label: 'Challenge' },
        drill: { icon: 'play_circle', label: 'Trainings-Drill' },
        scratch: { icon: 'emoji_events', label: 'Spielstrategie' },
        warmup: { icon: 'timer', label: 'Warm-up' },
        checklist: { icon: 'fact_check', label: 'Checkliste' },
        checkin: { icon: 'today', label: 'Tages-Check-in' },
        round: { icon: 'golf_course', label: 'Golfrunde' }
      };

      // v4.210.0: nach Tagen gruppiert (Heute, Gestern, Datum), eine Zeile je Eintrag
      catMeta.checkin.label = 'Training';
      catMeta.drill.label = 'Drill';
      const todayKey = localDateKey();
      const yKey = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return localDateKey(d); })();
      const WD = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
      const groups = [];
      filteredLog.forEach(raw => {
        const item = timelineItemNow(raw);
        const t = new Date(item.timestamp);
        const key = Number.isNaN(t.getTime()) ? '' : localDateKey(t);
        if (!groups.length || groups[groups.length - 1].key !== key) groups.push({ key, items: [] });
        groups[groups.length - 1].items.push(item);
      });
      const dayLabel = key => {
        if (!key) return 'Früher';
        if (key === todayKey) return 'Heute';
        if (key === yKey) return 'Gestern';
        const d = new Date(`${key}T12:00:00`);
        return `${WD[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear() !== new Date().getFullYear() ? d.getFullYear() : ''}`;
      };
      listEl.innerHTML = groups.map(g => `<div class="act-tl-day">${dayLabel(g.key)}</div>
        <div class="act-tl-group">${g.items.map(item => {
          const meta = catMeta[item.category] || { icon: 'check_circle', label: '' };
          const t = new Date(item.timestamp);
          const time = Number.isNaN(t.getTime()) ? '' : `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
          return `<div class="act-tl-row cat-${item.category}">
            <span class="act-tl-icon" aria-hidden="true"><span class="material-symbols-rounded filled">${meta.icon}</span></span>
            <span class="act-tl-text"><strong>${item.title}</strong><span>${[meta.label, item.detail].filter(Boolean).join(' · ')}</span></span>
            <span class="act-tl-time">${time}</span>
          </div>`;
        }).join('')}</div>`).join('');
    }
  }
}
