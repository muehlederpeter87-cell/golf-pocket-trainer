/* ========================================================================
   PLÄTZE – COURSE-DATENBANK (v4.54.0)
   Hinterlegte Plätze (Par, Hcp-Reihenfolge, Längen, CR/Slope) und eigene Plätze.
   Eigene Plätze sind die gemerkten Pars (savedCourses) – anlegen, bearbeiten, löschen.
   ======================================================================== */
let coursesUi = { open: null, query: '', edit: null };

function courseRoundsOf(match) {
  return finishedRounds().filter(r => match(r));
}

function courseStatsText(rounds) {
  if (!rounds.length) return '';
  const full = rounds.filter(r => r.h.every(x => x.s !== null)).map(r => computeRoundStats(r));
  const best = full.length ? full.reduce((a, b) => (b.strokes < a.strokes ? b : a)) : null;
  const avg = full.length ? full.reduce((a, b) => a + b.strokes, 0) / full.length : null;
  return `${rounds.length} ${rounds.length === 1 ? 'Runde' : 'Runden'}${best ? ` · beste ${best.strokes} (${formatToPar(best.toPar)})` : ''}${avg !== null && full.length > 1 ? ` · Ø ${formatDec(avg)}` : ''} · zuletzt ${rounds[0].date.slice(8, 10)}.${rounds[0].date.slice(5, 7)}.${rounds[0].date.slice(2, 4)}`;
}

/* Plätze aufgeräumt (v4.202.0): kompakte Zeile je Platz, Details und „Runde starten“ erst beim Aufklappen.
   it: { key, name, icon, sub, stats, home, open, body } */
function courseItemHtml(it) {
  return `<article class="md-home-card crs-item${it.open ? ' open' : ''}">
    <button type="button" class="crs-head" aria-expanded="${it.open}" onclick="toggleCourseCard('${it.key}')">
      <span class="material-symbols-rounded crs-icon${it.home ? ' home' : ''}" aria-hidden="true">${it.home ? 'home' : it.icon}</span>
      <span class="crs-text">
        <strong>${escRound(it.name)}${it.home ? '<span class="crs-home">Heimatplatz</span>' : ''}</strong>
        <span>${it.sub}</span>
        ${it.stats ? `<span class="crs-stats">${escRound(it.stats)}</span>` : ''}
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">${it.open ? 'expand_less' : 'expand_more'}</span>
    </button>
    ${it.open ? `<div class="crs-body">${it.body}</div>` : ''}
  </article>`;
}

function courseHoleTableHtml(pars, si, tees) {
  const block = (from, to, label) => {
    const idx = [];
    for (let i = from; i < to; i++) idx.push(i);
    const sum = arr => idx.reduce((a, i) => a + arr[i], 0);
    return `<div class="sc-table-wrap"><table class="sc-table">
      <tr><th>Loch</th>${idx.map(i => `<th>${i + 1}</th>`).join('')}<th class="sum">${label}</th></tr>
      <tr><td>Par</td>${idx.map(i => `<td>${pars[i]}</td>`).join('')}<td class="sum">${sum(pars)}</td></tr>
      ${si ? `<tr><td>Hcp</td>${idx.map(i => `<td style="color: var(--md-sys-color-on-surface-variant);">${si[i]}</td>`).join('')}<td class="sum"></td></tr>` : ''}
      ${(tees || []).map(t => `<tr><td><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</td>${idx.map(i => `<td>${t.len[i]}</td>`).join('')}<td class="sum">${sum(t.len)}</td></tr>`).join('')}
    </table></div>`;
  };
  const n = pars.length;
  return n === 9 ? block(0, 9, 'Ges.') : block(0, 9, 'Out') + block(9, 18, 'In');
}

function presetItem(c) {
  const par = c.pars.reduce((a, b) => a + b, 0);
  const rounds = courseRoundsOf(r => presetFor(r.course) === c);
  return { key: c.id, name: c.name, rounds, last: rounds.length ? rounds[0].date : '', render: () => presetCardHtml(c, par, rounds) };
}

function presetCardHtml(c, par, rounds) {
  const isOpen = coursesUi.open === c.id;
  // v4.169.0: Abschläge mit eigenem Par (z. B. Brunnwies Gelb/Rot Par 70)
  const otherPars = c.tees.filter(t => t.pars).map(t => ({ t, par: t.pars.reduce((a, b) => a + b, 0) }));
  const teeChips = c.tees.map(t => `<span class="crs-tee"><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</span>`).join('');
  const ratingRows = c.tees.map(t => {
    const len = t.len.reduce((a, b) => a + b, 0) * (c.loop9 ? 2 : 1);
    return `<tr><td><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</td><td>${len}</td><td>${t.m ? `${formatDec(t.m.cr)} / ${t.m.slope}` : '–'}</td><td>${t.w ? `${formatDec(t.w.cr)} / ${t.w.slope}` : '–'}</td></tr>`;
  }).join('');
  const sub = [c.loc && c.loc.place ? escRound(c.loc.place) : '', c.loop9 ? `9 Loch (2×) · Par ${par}` : `18 Loch · Par ${par}`].filter(Boolean).join(' · ');
  const body = `
    <button type="button" class="md-filled-btn crs-start" onclick="startRoundOnCourse(${escRound(JSON.stringify(c.name))})"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde hier starten</span></button>
    <span class="crs-tees">${teeChips}</span>
    ${c.loop9 ? `<p class="sc-hint" style="margin: 0;">9-Loch-Platz – für 18 Loch zweimal gespielt (Par ${par * 2}).</p>` : ''}
    ${otherPars.length ? `<p class="sc-hint" style="margin: 0;">${otherPars.map(x => escRound(x.t.label)).join('/')}: Par ${otherPars[0].par} – abweichend ${otherPars[0].t.pars.map((v, i) => (v !== c.pars[i] ? `Loch ${i + 1} Par ${v}` : '')).filter(Boolean).join(', ')}.</p>` : ''}
    ${gpsCourseLineHtml(c.id, c.name, c.pars.length)}
    <div class="md-today-label">Wertung${c.loop9 ? ' (für 18 Loch)' : ''} · Course Rating / Slope</div>
    <div class="sc-table-wrap"><table class="sc-table crs-rating">
      <tr><th>Abschlag</th><th>Länge (m)</th><th>Herren</th><th>Damen</th></tr>
      ${ratingRows}
    </table></div>
    <div class="md-today-label">Löcher · Längen in Metern</div>
    ${courseHoleTableHtml(c.pars, c.si, c.tees)}
    ${c.source ? `<p class="sc-hint" style="margin: 0;">Quelle: ${escRound(c.source)}</p>` : ''}`;
  return courseItemHtml({ key: c.id, name: c.name, icon: 'golf_course', sub, stats: courseStatsText(rounds), home: courseIsHome(c.name), open: isOpen, body });
}

function customItem(c, i) {
  const key = c.name.toLowerCase();
  const rounds = courseRoundsOf(r => cleanCourseName(r.course).toLowerCase() === key && r.holes === c.holes);
  return { key: `own-${i}`, name: c.name, rounds, last: rounds.length ? rounds[0].date : '', own: true, render: () => customCourseCardHtml(c, i, rounds) };
}

function customCourseCardHtml(c, i, rounds) {
  const isOpen = coursesUi.open === `own-${i}`;
  const par = c.pars.reduce((a, b) => a + b, 0);
  const body = `
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-tonal-btn" onclick="openCourseEditor(${i})"><span class="material-symbols-rounded" style="font-size: 18px;">edit</span><span>Bearbeiten</span></button>
      <button type="button" class="md-filled-btn" onclick="startRoundOnCourse(${escRound(JSON.stringify(c.name))}, ${c.holes})"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde starten</span></button>
    </div>
    ${gpsCourseLineHtml(null, c.name, c.holes)}
    ${courseHoleTableHtml(c.pars, null, null)}`;
  return courseItemHtml({ key: `own-${i}`, name: c.name, icon: 'flag', sub: `Eigener Platz · ${c.holes} Loch · Par ${par}`, stats: courseStatsText(rounds), home: courseIsHome(c.name), open: isOpen, body });
}

function courseIsHome(name) {
  const h = typeof userProfile !== 'undefined' && userProfile.home ? String(userProfile.home).trim().toLowerCase() : '';
  if (!h) return false;
  const pre = presetFor(userProfile.home);
  return pre ? pre === presetFor(name) : h === String(name).trim().toLowerCase();
}

function courseEditorHtml() {
  const e = coursesUi.edit;
  const parBtns = (i) => [3, 4, 5].map(p => `<button type="button" class="sc-chip ${e.pars[i] === p ? 'on' : ''}" aria-pressed="${e.pars[i] === p}" onclick="setCourseEditPar(${i}, ${p})">${p}</button>`).join('');
  return `<article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">${e.index === null ? 'add_location_alt' : 'edit_location_alt'}</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${e.index === null ? 'Neuer Platz' : 'Platz bearbeiten'}</span>
        <span class="md-today-title">Name, Löcher und Par je Loch</span>
      </span>
    </div>
    <label class="sc-field">Name des Platzes
      <input id="crsNameInput" class="sc-input" type="text" maxlength="60" placeholder="z. B. GC Musterdorf" value="${escRound(e.name)}" oninput="coursesUi.edit.name = this.value" />
    </label>
    <div class="sc-field">Löcher
      <div class="sc-chips" role="group" aria-label="Anzahl Löcher">
        ${[9, 18].map(n => `<button type="button" class="sc-chip ${e.holes === n ? 'on' : ''}" aria-pressed="${e.holes === n}" onclick="setCourseEditHoles(${n})" style="min-height: 44px;">${n} Loch</button>`).join('')}
      </div>
    </div>
    <div class="md-today-label">Par je Loch · gesamt Par ${e.pars.reduce((a, b) => a + b, 0)}</div>
    <div class="crs-par-grid">
      ${e.pars.map((_, i) => `<div class="crs-par-row"><span>Loch ${i + 1}</span><div class="sc-chips" role="group" aria-label="Par Loch ${i + 1}">${parBtns(i)}</div></div>`).join('')}
    </div>
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-text-btn" onclick="closeCourseEditor()">Abbrechen</button>
      ${e.index !== null ? `<button type="button" class="md-text-btn" style="color: var(--md-sys-color-error);" onclick="deleteCustomCourse(${e.index})"><span class="material-symbols-rounded" style="font-size: 18px;">delete</span><span>Löschen</span></button>` : ''}
      <button type="button" class="md-filled-btn" onclick="saveCourseEditor()"><span class="material-symbols-rounded" style="font-size: 18px;">check</span><span>Speichern</span></button>
    </div>
    <p class="sc-hint">Gilt für neue Runden auf diesem Platz.</p>
  </article>`;
}

function renderCoursesView() {
  const root = document.getElementById('coursesRoot');
  if (!root) return;
  if (coursesUi.edit) { root.innerHTML = courseEditorHtml(); return; }
  const q = coursesUi.query.trim().toLowerCase();
  const hit = (name, extra = []) => !q || name.toLowerCase().includes(q) || extra.some(a => String(a).toLowerCase().includes(q));
  const items = COURSE_PRESETS.filter(c => hit(c.name, (c.aliases || []).concat(c.loc && c.loc.place ? [c.loc.place] : []))).map(presetItem)
    .concat(savedCourses.map((c, i) => ({ c, i })).filter(({ c }) => !presetFor(c.name) && hit(c.name)).map(({ c, i }) => customItem(c, i)));
  // Deine Plätze: Heimatplatz, gespielte und eigene – Heimatplatz zuerst, dann zuletzt gespielt
  const mine = items.filter(it => courseIsHome(it.name) || it.rounds.length || it.own)
    .sort((a, b) => (courseIsHome(b.name) - courseIsHome(a.name)) || (a.last === b.last ? 0 : a.last < b.last ? 1 : -1));
  const rest = items.filter(it => !mine.includes(it));
  const total = COURSE_PRESETS.length + savedCourses.filter(c => !presetFor(c.name)).length;
  root.innerHTML = `
    <label class="crs-search">
      <span class="material-symbols-rounded" aria-hidden="true">search</span>
      <input id="crsSearchInput" type="search" placeholder="Platz oder Ort suchen" aria-label="Platz oder Ort suchen" value="${escRound(coursesUi.query)}" oninput="setCourseQuery(this.value)" />
    </label>
    ${!items.length ? '<p class="sc-hint" style="margin: 0;">Kein Platz passt zur Suche.</p>' : ''}
    ${mine.length ? `<div class="md-home-section">Deine Plätze (${mine.length})</div>
    <div class="md-home-stack crs-list">${mine.map(it => it.render()).join('')}</div>` : ''}
    ${rest.length ? `<div class="md-home-section">${mine.length ? 'Weitere Plätze' : 'Alle Plätze'} (${rest.length})</div>
    <div class="md-home-stack crs-list">${rest.map(it => it.render()).join('')}</div>` : ''}
    <button type="button" class="md-outlined-btn" onclick="openCourseEditor(null)"><span class="material-symbols-rounded" style="font-size: 18px;">add_location_alt</span><span>Eigenen Platz anlegen</span></button>
    <p class="sc-hint" style="margin: 0;">${total} Plätze mit Par, Hcp, Längen und Wertung. Eigene Plätze entstehen auch beim Beenden einer Runde. Club-Daten ohne Gewähr – maßgeblich ist die Scorekarte des Clubs.</p>`;
}

function setCourseQuery(v) {
  coursesUi.query = v;
  renderCoursesView();
  const inp = document.getElementById('crsSearchInput');
  if (inp) { inp.focus(); inp.setSelectionRange(v.length, v.length); }
}

function toggleCourseCard(id) {
  coursesUi.open = coursesUi.open === id ? null : id;
  renderCoursesView();
}

function startRoundOnCourse(name, holes) {
  if (activeScoredRound()) { showToast('Es läuft schon eine Runde – beende sie zuerst.', 3000); openRoundsPage('play'); return; }
  openRoundsPage('auto');
  openNewRoundForm();
  if (!roundsUi.form) return;
  roundsUi.form.course = name;
  if (holes === 9 || holes === 18) roundsUi.form.holes = holes;
  else if (presetFor(name)?.loop9) roundsUi.form.holes = 9;
  else roundsUi.form.holes = 18;
  renderRoundsView();
}

function openCourseEditor(index) {
  const c = index === null ? null : savedCourses[index];
  coursesUi.edit = c
    ? { index, name: c.name, holes: c.holes, pars: c.pars.slice() }
    : { index: null, name: '', holes: 18, pars: DEFAULT_PARS_18.slice() };
  renderCoursesView();
  window.scrollTo(0, 0);
}

function closeCourseEditor() {
  coursesUi.edit = null;
  renderCoursesView();
}

function setCourseEditHoles(n) {
  const e = coursesUi.edit;
  if (!e || e.holes === n) return;
  e.holes = n;
  e.pars = n === 9 ? e.pars.slice(0, 9) : [...e.pars, ...DEFAULT_PARS_18.slice(e.pars.length, 18)];
  renderCoursesView();
}

function setCourseEditPar(i, p) {
  if (!coursesUi.edit) return;
  coursesUi.edit.pars[i] = p;
  renderCoursesView();
}

function saveCourseEditor() {
  const e = coursesUi.edit;
  if (!e) return;
  const name = cleanCourseName(e.name);
  if (!name) { showToast('Bitte einen Namen für den Platz eingeben.', 2600); return; }
  if (presetFor(name)) { showToast(`„${name}“ ist bereits hinterlegt – bitte einen anderen Namen wählen.`, 3200); return; }
  const clash = savedCourses.findIndex((c, i) => i !== e.index && c.name.toLowerCase() === name.toLowerCase() && c.holes === e.holes);
  if (clash !== -1) { showToast(`„${name}“ mit ${e.holes} Loch gibt es schon.`, 3000); return; }
  const entry = { name, holes: e.holes, pars: e.pars.slice(0, e.holes) };
  if (e.index === null) savedCourses = [entry, ...savedCourses].slice(0, COURSES_MAX);
  else savedCourses[e.index] = entry;
  coursesUi.edit = null;
  savePersistedState();
  updateMenuBadges();
  renderCoursesView();
  showToast(`${name} gespeichert.`, 2200);
}

function deleteCustomCourse(index) {
  const c = savedCourses[index];
  if (!c || !window.confirm(`„${c.name}“ (${c.holes} Loch) aus deinen Plätzen löschen?\n\nGespielte Runden bleiben erhalten.`)) return;
  savedCourses.splice(index, 1);
  coursesUi = { ...coursesUi, edit: null, open: null };
  savePersistedState();
  updateMenuBadges();
  renderCoursesView();
}
