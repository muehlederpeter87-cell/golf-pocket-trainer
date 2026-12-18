/* Golf Pocket Trainer – Rundenart und Rundentitel (v4.219.0).
   Jede Runde hat eine Art. Ohne eigene Wahl setzt die App sie selbst: Turnier im Kalender an diesem Tag →
   Turnierrunde, zählt im Cup → Cup-Runde, sonst Freie Runde. Die Trainingsrunde wird nie automatisch gesetzt:
   Sie ist eine bewusste Entscheidung und die einzige Art, die nicht in Statistik, Coach und Handicap-Prognose zählt.
   Gespeichert wird nur eine eigene Wahl (r.kind) und ein freiwilliger Titel (r.title). */

const ROUND_KINDS = {
  free: { label: 'Freie Runde', short: 'Frei', icon: 'golf_course' },
  tournament: { label: 'Turnierrunde', short: 'Turnier', icon: 'emoji_events' },
  cup: { label: 'Cup-Runde', short: 'Cup', icon: 'military_tech' },
  fun: { label: 'Spaßrunde', short: 'Spaß', icon: 'sentiment_very_satisfied' },
  training: { label: 'Trainingsrunde', short: 'Training', icon: 'fitness_center', noStats: true }
};
const ROUND_KIND_ORDER = ['free', 'tournament', 'cup', 'fun', 'training'];
const ROUND_TITLE_MAX = 40;
const ROUND_KIND_NO_STATS_TEXT = 'Zählt nicht in Statistik, Coach und Handicap-Prognose. Serie und XP zählen weiter.';

/* --- Reine Funktionen (getestet) --- */

function sanitizeRoundKind(v) {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(ROUND_KINDS, v) ? v : null;
}

function sanitizeRoundTitle(v) {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, ROUND_TITLE_MAX) : '';
}

// Automatische Art aus dem, was die App über den Tag weiß – nie „Trainingsrunde“ oder „Spaßrunde“
function roundKindAuto(ctx) {
  const c = ctx || {};
  if (c.tournament) return 'tournament';
  if (c.cup) return 'cup';
  return 'free';
}

function roundKindOf(r, ctx) {
  return sanitizeRoundKind(r && r.kind) || roundKindAuto(ctx || roundKindContext(r));
}

// Nur eine bewusst gewählte Trainingsrunde fällt aus der Statistik
function roundCountsInStats(r) {
  return !(r && r.kind && ROUND_KINDS[r.kind] && ROUND_KINDS[r.kind].noStats);
}

// Name in Listen: eigener Titel, sonst die Art
function roundKindLabel(r, ctx) {
  const t = sanitizeRoundTitle(r && r.title);
  return t || ROUND_KINDS[roundKindOf(r, ctx)].label;
}

/* --- Kontext aus Kalender und Cups (nur im Browser) --- */

function roundKindContext(r) {
  if (!r) return {};
  const tournament = typeof plannedEvents !== 'undefined' && Array.isArray(plannedEvents)
    && plannedEvents.some(e => e && e.type === 'tournament' && e.date === r.date);
  let cup = false;
  try {
    cup = typeof cupConfigured === 'function' && cupConfigured() && typeof cupRoundCups === 'function'
      && (r.status !== 'active' || (r.pl && r.pl.length > 0)) && cupRoundCups(r).some(x => x.on);
  } catch (e) { cup = false; }
  return { tournament, cup };
}

// Für das Startformular: eine gedachte Runde aus den Formularwerten
function roundKindFormContext(f) {
  if (!f) return {};
  const pl = (f.pl || []).filter(p => p && String(p.n || '').trim()).map(p => ({ n: p.n.trim(), s: [] }));
  return roundKindContext({ id: 'rnew', date: f.date, status: 'active', pl, k: f.k });
}

/* --- Oberfläche --- */

function roundKindAutoReason(auto) {
  if (auto === 'tournament') return 'Automatisch: Im Kalender steht an diesem Tag ein Turnier.';
  if (auto === 'cup') return 'Automatisch: Die Runde zählt in einem Cup.';
  return '';
}

/* chosen: eigene Wahl oder null (automatisch); act(key) liefert den onclick-Text, reset den für „Automatisch“.
   v4.220.0: fünf gleich breite Kacheln in einer Zeile (Symbol über Kurzname) statt umbrechender Chips;
   ein Hinweis nur, wenn er etwas sagt (Grund der Automatik, Rücksprung, Trainingsrunde). */
function roundKindPickerHtml(chosen, auto, act, reset) {
  const cur = chosen || auto;
  const esc = typeof escRound === 'function' ? escRound : String;
  const chips = ROUND_KIND_ORDER.map(k => {
    const on = k === cur;
    return `<button type="button" class="rk-tile ${on ? 'on' : ''}" aria-pressed="${on}" aria-label="${esc(ROUND_KINDS[k].label)}" title="${esc(ROUND_KINDS[k].label)}" onclick="${act(k)}"><span class="material-symbols-rounded" aria-hidden="true">${ROUND_KINDS[k].icon}</span><span>${esc(ROUND_KINDS[k].short)}</span></button>`;
  }).join('');
  const hint = cur === 'training' ? ROUND_KIND_NO_STATS_TEXT
    : chosen && chosen !== auto ? `<button type="button" class="cup-link" onclick="${reset}">Wieder automatisch</button> (${esc(ROUND_KINDS[auto].label)})`
      : roundKindAutoReason(auto);
  return `<div class="rk-tiles" role="group" aria-label="Art der Runde">${chips}</div>
    ${hint ? `<p class="sc-hint${cur === 'training' ? ' rk-warn' : ''}" style="margin: 0;">${cur === 'training' ? '<span class="material-symbols-rounded" aria-hidden="true">bar_chart_off</span>' : ''}${hint}</p>` : ''}`;
}

function roundTitleFieldHtml(value, onchange) {
  const esc = typeof escRound === 'function' ? escRound : String;
  return `<label class="sc-field">Titel (freiwillig)
      <input class="sc-input" type="text" maxlength="${ROUND_TITLE_MAX}" value="${esc(sanitizeRoundTitle(value))}" placeholder="z. B. Clubmeisterschaft Tag 2" onchange="${onchange}" />
    </label>`;
}

/* Titel hinter „Titel hinzufügen“, bis man ihn braucht (v4.220.0); open: Feld schon aufgeklappt,
   id: Feld-ID für den Fokus, onopen: onclick des Knopfs */
function roundTitleSlotHtml(value, onchange, open, id, onopen) {
  if (open || sanitizeRoundTitle(value)) return roundTitleFieldHtml(value, onchange).replace('<input ', `<input id="${id}" `);
  return `<div><button type="button" class="md-text-btn nr-add" onclick="${onopen}"><span class="material-symbols-rounded" aria-hidden="true">edit</span><span>Titel hinzufügen</span></button></div>`;
}

function focusRoundTitle(id) {
  const inp = document.getElementById(id);
  if (inp) inp.focus();
}

/* Startformular. v4.232.0: Art und Titel zugeklappt – die App wählt die Art meist selbst richtig.
   Offen, sobald man sie aufklappt, eine Trainingsrunde gewählt hat oder einen Titel eingibt. */
function newRoundKindHtml() {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f) return '';
  const auto = roundKindAuto(roundKindFormContext(f));
  const chosen = sanitizeRoundKind(f.kind);
  const cur = chosen || auto;
  const esc = typeof escRound === 'function' ? escRound : String;
  const title = sanitizeRoundTitle(f.title);
  const sum = [ROUND_KINDS[cur].label, chosen ? '' : 'automatisch', title ? `„${esc(title)}“` : ''].filter(Boolean).join(' · ');
  const open = f.kindOpen || cur === 'training' || f.titleOpen;
  return `<details class="sc-extra nr-more" ${open ? 'open' : ''} ontoggle="roundsUi.form && (roundsUi.form.kindOpen = this.open)">
      <summary><span class="material-symbols-rounded" aria-hidden="true">${ROUND_KINDS[cur].icon}</span><span>Art der Runde</span><span class="sc-extra-sum">${sum}</span></summary>
      <div class="sc-fold-stack">
        ${roundKindPickerHtml(chosen, auto, k => `setFormRoundKind('${k}')`, 'setFormRoundKind(null)')}
        ${cur === 'training' && typeof newRoundPlanHtml === 'function' ? newRoundPlanHtml(f) : ''}
        ${roundTitleSlotHtml(f.title, "setFormRoundTitle(this.value)", f.titleOpen, 'scRoundTitle', 'openFormRoundTitle()')}
      </div>
    </details>`;
}

function openFormRoundTitle() {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f) return;
  f.titleOpen = true;
  renderRoundsView();
  focusRoundTitle('scRoundTitle');
}

function setFormRoundKind(k) {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (!f) return;
  const key = sanitizeRoundKind(k);
  // Tipp auf die automatische Art: wieder automatisch
  f.kind = key && key !== roundKindAuto(roundKindFormContext(f)) ? key : null;
  renderRoundsView();
}

function setFormRoundTitle(v) {
  const f = typeof roundsUi !== 'undefined' ? roundsUi.form : null;
  if (f) f.title = sanitizeRoundTitle(v);
}

// Laufende oder beendete Runde: Abschnitt mit Art und Titel
function roundKindSectionHtml(r, bare) {
  if (!r) return '';
  const id = typeof escRound === 'function' ? escRound(r.id) : r.id;
  const auto = roundKindAuto(roundKindContext(r));
  const open = typeof roundsUi !== 'undefined' && roundsUi.titleOpen === r.id;
  const body = `${roundKindPickerHtml(sanitizeRoundKind(r.kind), auto, k => `setRoundKind('${id}', '${k}')`, `setRoundKind('${id}', null)`)}
    ${typeof ctPlanSectionHtml === 'function' ? ctPlanSectionHtml(r) : ''}
    ${roundTitleSlotHtml(r.title, `setRoundTitle('${id}', this.value)`, open, 'rkTitle', `openRoundTitle('${id}')`)}`;
  if (bare) return body;
  return `<div class="md-home-section">Art der Runde</div>
  <article class="md-home-card">${body}</article>`;
}

function openRoundTitle(id) {
  if (typeof roundsUi === 'undefined') return;
  roundsUi.titleOpen = id;
  if (typeof renderRoundsView === 'function') renderRoundsView();
  focusRoundTitle('rkTitle');
}

function roundById(id) {
  return typeof scoredRounds !== 'undefined' ? scoredRounds.find(x => x.id === id) || null : null;
}

function roundKindChanged() {
  if (typeof savePersistedState === 'function') savePersistedState();
  if (typeof renderRoundsView === 'function') renderRoundsView();
  if (typeof updateMenuBadges === 'function') updateMenuBadges();
}

function setRoundKind(id, k) {
  const r = roundById(id);
  if (!r) return;
  const key = sanitizeRoundKind(k);
  const auto = roundKindAuto(roundKindContext(r));
  if (key && key !== auto) r.kind = key;
  else delete r.kind;
  roundKindChanged();
  if (typeof showToast === 'function' && key === 'training') showToast('Trainingsrunde – zählt nicht in der Statistik.', 2600);
}

function setRoundTitle(id, v) {
  const r = roundById(id);
  if (!r) return;
  const t = sanitizeRoundTitle(v);
  if (t) r.title = t; else delete r.title;
  roundKindChanged();
}

// Kleines Schild in Listen und im Kopf einer Runde
function roundKindBadgeHtml(r) {
  const k = roundKindOf(r);
  return `<span class="rk-badge rk-${k}"><span class="material-symbols-rounded" aria-hidden="true">${ROUND_KINDS[k].icon}</span>${ROUND_KINDS[k].label}</span>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ROUND_KINDS, ROUND_KIND_ORDER, ROUND_TITLE_MAX, sanitizeRoundKind, sanitizeRoundTitle, roundKindAuto, roundKindOf, roundCountsInStats, roundKindLabel };
}
