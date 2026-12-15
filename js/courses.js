/* ========================================================================
   PLÄTZE – COURSE-DATENBANK (v4.54.0)
   Hinterlegte Plätze (Par, Hcp-Reihenfolge, Längen, CR/Slope) und eigene Plätze.
   Eigene Plätze sind die gemerkten Pars (savedCourses) – anlegen, bearbeiten, löschen.
   ======================================================================== */
let coursesUi = { open: null, query: '', edit: null };

function courseRoundsOf(match) {
  return finishedRounds().filter(r => match(r));
}

function courseStatsHtml(rounds) {
  if (!rounds.length) return '<span class="sc-hint">Noch keine Runde hier gespielt.</span>';
  const full = rounds.filter(r => r.h.every(x => x.s !== null)).map(r => computeRoundStats(r));
  const best = full.length ? full.reduce((a, b) => (b.strokes < a.strokes ? b : a)) : null;
  const avg = full.length ? full.reduce((a, b) => a + b.strokes, 0) / full.length : null;
  return `<span class="md-home-meta">${rounds.length} ${rounds.length === 1 ? 'Runde' : 'Runden'} gespielt${best ? ` · beste ${best.strokes} (${formatToPar(best.toPar)})` : ''}${avg !== null && full.length > 1 ? ` · Ø ${formatDec(avg)}` : ''} · zuletzt ${formatRoundDate(rounds[0].date)}</span>`;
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

function presetCardHtml(c) {
  const isOpen = coursesUi.open === c.id;
  const par = c.pars.reduce((a, b) => a + b, 0);
  // v4.169.0: Abschläge mit eigenem Par (z. B. Brunnwies Gelb/Rot Par 70)
  const otherPars = c.tees.filter(t => t.pars).map(t => ({ t, par: t.pars.reduce((a, b) => a + b, 0) }));
  const parNote = otherPars.length ? ` (${otherPars.map(x => x.t.label).join('/')}: Par ${otherPars[0].par})` : '';
  const rounds = courseRoundsOf(r => presetFor(r.course) === c);
  const teeChips = c.tees.map(t => `<span class="crs-tee"><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</span>`).join('');
  const ratingRows = c.tees.map(t => {
    const len = t.len.reduce((a, b) => a + b, 0) * (c.loop9 ? 2 : 1);
    return `<tr><td><span class="crs-tee-dot" style="background-color: ${t.color};"></span>${escRound(t.label)}</td><td>${len}</td><td>${t.m ? `${formatDec(t.m.cr)} / ${t.m.slope}` : '–'}</td><td>${t.w ? `${formatDec(t.w.cr)} / ${t.w.slope}` : '–'}</td></tr>`;
  }).join('');
  return `<article class="md-home-card">
    <button type="button" class="crs-head" aria-expanded="${isOpen}" onclick="toggleCourseCard('${c.id}')">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">golf_course</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${c.loop9 ? '9 Loch · für 18 Loch zweimal gespielt' : '18 Loch'} · Par ${par}${parNote}${c.loop9 ? ` (18 Loch: Par ${par * 2})` : ''}</span>
        <span class="md-today-title">${escRound(c.name)}</span>
        <span class="crs-tees">${teeChips}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">${isOpen ? 'expand_less' : 'expand_more'}</span>
    </button>
    ${courseStatsHtml(rounds)}
    ${gpsCourseLineHtml(c.id, c.name, c.pars.length)}
    ${isOpen ? `
    <div class="md-today-label">Wertung${c.loop9 ? ' (für 18 Loch)' : ''} · Course Rating / Slope</div>
    <div class="sc-table-wrap"><table class="sc-table crs-rating">
      <tr><th>Abschlag</th><th>Länge (m)</th><th>Herren</th><th>Damen</th></tr>
      ${ratingRows}
    </table></div>
    <div class="md-today-label">Löcher · Längen in Metern</div>
    ${courseHoleTableHtml(c.pars, c.si, c.tees)}
    ${otherPars.length ? `<p class="sc-hint" style="margin: 0;">Par von ${otherPars.map(x => escRound(x.t.label)).join(' und ')} abweichend: ${otherPars[0].t.pars.map((v, i) => (v !== c.pars[i] ? `Loch ${i + 1} Par ${v}` : '')).filter(Boolean).join(', ')}.</p>` : ''}
    ${c.source ? `<p class="sc-hint">Quelle: ${escRound(c.source)}</p>` : ''}` : ''}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" onclick="startRoundOnCourse(${escRound(JSON.stringify(c.name))})"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde hier starten</span></button>
    </div>
  </article>`;
}

function customCourseCardHtml(c, i) {
  const isOpen = coursesUi.open === `own-${i}`;
  const par = c.pars.reduce((a, b) => a + b, 0);
  const key = c.name.toLowerCase();
  const rounds = courseRoundsOf(r => cleanCourseName(r.course).toLowerCase() === key && r.holes === c.holes);
  return `<article class="md-home-card">
    <button type="button" class="crs-head" aria-expanded="${isOpen}" onclick="toggleCourseCard('own-${i}')">
      <span class="md-today-icon"><span class="material-symbols-rounded">flag</span></span>
      <span class="md-today-text">
        <span class="md-today-label">${c.holes} Loch · Par ${par} · eigener Platz</span>
        <span class="md-today-title">${escRound(c.name)}</span>
      </span>
      <span class="material-symbols-rounded md-today-chevron" aria-hidden="true">${isOpen ? 'expand_less' : 'expand_more'}</span>
    </button>
    ${courseStatsHtml(rounds)}
    ${gpsCourseLineHtml(null, c.name, c.holes)}
    ${isOpen ? courseHoleTableHtml(c.pars, null, null) : ''}
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-filled-btn" onclick="startRoundOnCourse(${escRound(JSON.stringify(c.name))}, ${c.holes})"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>Runde starten</span></button>
      <button type="button" class="md-tonal-btn" onclick="openCourseEditor(${i})"><span class="material-symbols-rounded" style="font-size: 18px;">edit</span><span>Bearbeiten</span></button>
    </div>
  </article>`;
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
  const hit = (name, extra = []) => !q || name.toLowerCase().includes(q) || extra.some(a => a.includes(q));
  const presets = COURSE_PRESETS.filter(c => hit(c.name, c.aliases));
  const own = savedCourses.map((c, i) => ({ c, i })).filter(({ c }) => !presetFor(c.name) && hit(c.name));
  const ownTotal = savedCourses.filter(c => !presetFor(c.name)).length;
  root.innerHTML = `
    <article class="md-home-card">
      <div class="md-home-row">
        <span class="md-today-icon"><span class="material-symbols-rounded filled">map</span></span>
        <span class="md-today-text">
          <span class="md-today-label">Course-Datenbank · ${COURSE_PRESETS.length + ownTotal} Plätze</span>
          <span class="md-today-title">Plätze mit Par, Hcp, Längen und Wertung</span>
        </span>
      </div>
      <label class="sc-field">Platz suchen
        <input id="crsSearchInput" class="sc-input" type="search" placeholder="z. B. Donau" value="${escRound(coursesUi.query)}" oninput="setCourseQuery(this.value)" />
      </label>
    </article>

    <div class="md-home-section">Hinterlegte Plätze (${presets.length})</div>
    <div class="md-home-stack">
      ${presets.map(presetCardHtml).join('') || '<p class="sc-hint">Kein hinterlegter Platz passt zur Suche.</p>'}
    </div>

    <div class="md-home-section">Eigene Plätze (${own.length})</div>
    <div class="md-home-stack">
      ${own.map(({ c, i }) => customCourseCardHtml(c, i)).join('') || `<p class="sc-hint">${ownTotal ? 'Kein eigener Platz passt zur Suche.' : 'Noch keine eigenen Plätze – sie entstehen beim Beenden einer Runde.'}</p>`}
      <button type="button" class="md-outlined-btn" onclick="openCourseEditor(null)"><span class="material-symbols-rounded" style="font-size: 18px;">add_location_alt</span><span>Eigenen Platz anlegen</span></button>
    </div>
    <p class="sc-hint">Club-Daten ohne Gewähr – maßgeblich ist die Scorekarte des Clubs.</p>`;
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
