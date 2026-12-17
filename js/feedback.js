/* Golf Pocket Trainer – Feedback senden (v4.204.0).
   Menü ⋮ → Einstellungen → Hilfe → Feedback senden. Meldungen gehen über die Supabase-Funktion
   feedback_send (supabase/feedback.sql) an den Entwickler – auch ohne Konto. Ohne Netz bleiben sie
   in einer Warteschlange und werden beim nächsten Online-Sein gesendet. */

const FEEDBACK_STORE_KEY = 'gpg_feedback';
const FEEDBACK_KINDS = [
  { key: 'bug', label: 'Fehler', icon: 'bug_report', hint: 'Was ist passiert, und was hättest du erwartet?' },
  { key: 'idea', label: 'Idee', icon: 'lightbulb', hint: 'Was wünschst du dir in der App?' },
  { key: 'praise', label: 'Lob', icon: 'thumb_up', hint: 'Was gefällt dir besonders?' }
];
const FEEDBACK_MAX = 2000;
const FEEDBACK_CONTACT_MAX = 120;
const FEEDBACK_PER_HOUR = 3;
const FEEDBACK_HISTORY = 5;

/* ---------- Reine Logik (getestet) ---------- */

function fbKind(key) {
  return FEEDBACK_KINDS.find(k => k.key === key) || null;
}

// Meldung prüfen und kürzen; null, wenn sie nicht gesendet werden kann
function fbSanitize(m) {
  if (!m || typeof m !== 'object') return null;
  const kind = fbKind(m.kind) ? m.kind : null;
  const text = String(m.text || '').replace(/\r\n?/g, '\n').trim().slice(0, FEEDBACK_MAX);
  if (!kind || text.length < 3) return null;
  const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const id = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(m.id || '')) ? String(m.id).toLowerCase() : '';
  return {
    id,
    kind,
    text,
    contact: clean(m.contact, FEEDBACK_CONTACT_MAX),
    version: clean(m.version, 20),
    device: clean(m.device, 200),
    page: clean(m.page, 40),
    at: Number.isFinite(Number(m.at)) ? Number(m.at) : 0
  };
}

function fbSanitizeStore(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const device = /^[0-9a-f]{16,64}$/.test(String(s.device || '')) ? s.device : '';
  const queue = (Array.isArray(s.queue) ? s.queue : []).map(fbSanitize).filter(m => m && m.id).slice(-20);
  const sent = (Array.isArray(s.sent) ? s.sent : []).filter(t => Number.isFinite(t)).slice(-20);
  const history = (Array.isArray(s.history) ? s.history : [])
    .filter(h => h && fbKind(h.kind) && Number.isFinite(h.at))
    .map(h => ({ kind: h.kind, text: String(h.text || '').slice(0, 140), at: h.at }))
    .slice(0, FEEDBACK_HISTORY);
  return { device, queue, sent, history };
}

// Darf dieses Gerät jetzt noch eine Meldung schicken? (höchstens FEEDBACK_PER_HOUR je Stunde)
function fbRateOk(sent, now) {
  const hourAgo = now - 3600 * 1000;
  return (sent || []).filter(t => t > hourAgo).length < FEEDBACK_PER_HOUR;
}

// Kurze Gerätebeschreibung, ohne den ganzen User-Agent
function fbDeviceInfo(ua, w, h, standalone) {
  const s = String(ua || '');
  const dev = typeof accountDeviceLabel === 'function' ? accountDeviceLabel(s) : 'Gerät';
  let browser = 'Browser';
  if (/Edg\//.test(s)) browser = 'Edge';
  else if (/SamsungBrowser/.test(s)) browser = 'Samsung Internet';
  else if (/Firefox\/|FxiOS/.test(s)) browser = 'Firefox';
  else if (/Chrome\/|CriOS/.test(s)) browser = 'Chrome';
  else if (/Safari\//.test(s)) browser = 'Safari';
  const os = (s.match(/OS (\d+)[_.](\d+)/) || s.match(/Android (\d+)/) || []).slice(1).filter(Boolean).join('.');
  const size = w && h ? ` · ${w}×${h}` : '';
  return `${dev}${os ? ` ${os}` : ''} · ${browser}${standalone ? ' · App' : ''}${size}`.slice(0, 200);
}

// Argumente für feedback_send
function fbRpcArgs(m, device) {
  return {
    p_client_id: m.id,
    p_kind: m.kind,
    p_message: m.text,
    p_contact: m.contact,
    p_app_version: m.version,
    p_device_info: m.device,
    p_page: m.page,
    p_device: device
  };
}

/* ---------- App-Teil (Browser) ---------- */

let fbStore = null;
const fbUi = { kind: 'idea', text: '', contact: '', busy: false, done: '', error: '' };

function loadFbStore() {
  if (fbStore) return fbStore;
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(FEEDBACK_STORE_KEY) || 'null'); } catch (e) { raw = null; }
  fbStore = fbSanitizeStore(raw);
  if (!fbStore.device) {
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
    fbStore.device = [...a].map(b => b.toString(16).padStart(2, '0')).join('');
    saveFbStore();
  }
  return fbStore;
}

function saveFbStore() {
  try { localStorage.setItem(FEEDBACK_STORE_KEY, JSON.stringify(fbStore)); } catch (e) { /* voll */ }
}

function fbNewId() {
  if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const a = new Uint8Array(16);
  (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
  a[6] = (a[6] & 0x0f) | 0x40; a[8] = (a[8] & 0x3f) | 0x80;
  const h = [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function fbConfigured() {
  return typeof cupConfigured === 'function' && cupConfigured();
}

// Die Seite, von der aus der Nutzer zuletzt unterwegs war (z. B. „Kalender“)
function fbPageLabel() {
  if (typeof lastNavSection === 'undefined' || typeof NAV_GROUPS === 'undefined') return '';
  for (const items of Object.values(NAV_GROUPS)) {
    const hit = items.find(([k]) => k === lastNavSection);
    if (hit) return hit[1];
  }
  return String(lastNavSection || '');
}

async function fbSendOne(m) {
  const store = loadFbStore();
  const base = String(CUP_CONFIG.url).replace(/\/+$/, '');
  let res;
  try {
    res = await fetch(`${base}/rest/v1/rpc/feedback_send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CUP_CONFIG.key, Authorization: `Bearer ${CUP_CONFIG.key}` },
      body: JSON.stringify(fbRpcArgs(m, store.device))
    });
  } catch (e) {
    throw Object.assign(new Error('offline'), { offline: true });
  }
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).message || ''; } catch (e) { /* kein JSON */ }
    throw Object.assign(new Error(msg || `HTTP ${res.status}`), { status: res.status });
  }
  return true;
}

function fbRemember(m) {
  const store = loadFbStore();
  store.history.unshift({ kind: m.kind, text: m.text.slice(0, 140), at: Date.now() });
  store.history = store.history.slice(0, FEEDBACK_HISTORY);
}

// Wartende Meldungen senden (beim Start und wenn das Netz zurück ist)
async function fbFlushQueue() {
  if (!fbConfigured()) return;
  const store = loadFbStore();
  if (!store.queue.length) return;
  const rest = [];
  let sentAny = false;
  for (const m of store.queue) {
    try {
      await fbSendOne(m);
      fbRemember(m);
      sentAny = true;
    } catch (e) {
      // Offline oder Serverfehler: später noch einmal. Abgelehnte Meldungen (400) verwerfen.
      if (e.offline || !e.status || e.status >= 500 || e.status === 404) rest.push(m);
    }
  }
  store.queue = rest;
  saveFbStore();
  if (sentAny) {
    if (typeof showToast === 'function') showToast('Dein gespeichertes Feedback wurde gesendet. Danke!', 3500);
    fbRerender();
  }
}

function fbErrorText(e) {
  const msg = String(e && e.message || '');
  if (/too many/i.test(msg)) return 'Du hast gerade schon einige Meldungen geschickt. Bitte versuch es in einer Stunde noch einmal.';
  if (e && e.status === 404) return 'Feedback ist auf dem Server noch nicht eingerichtet. Deine Meldung ist gespeichert und wird später gesendet.';
  return 'Das hat nicht geklappt. Bitte versuch es gleich noch einmal.';
}

async function sendFeedback() {
  if (fbUi.busy) return;
  const store = loadFbStore();
  const ta = document.getElementById('fbText');
  const ct = document.getElementById('fbContact');
  if (ta) fbUi.text = ta.value;
  if (ct) fbUi.contact = ct.value;
  const m = fbSanitize({
    id: fbNewId(),
    kind: fbUi.kind,
    text: fbUi.text,
    contact: fbUi.contact,
    version: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '',
    device: fbDeviceInfo(navigator.userAgent, window.screen && screen.width, window.screen && screen.height,
      window.matchMedia && matchMedia('(display-mode: standalone)').matches),
    page: fbPageLabel(),
    at: Date.now()
  });
  fbUi.error = '';
  fbUi.done = '';
  if (!m) { fbUi.error = 'Schreib bitte ein paar Worte dazu.'; fbRerender(); return; }
  if (!fbRateOk(store.sent, Date.now())) {
    fbUi.error = 'Du hast gerade schon einige Meldungen geschickt. Bitte versuch es in einer Stunde noch einmal.';
    fbRerender();
    return;
  }
  fbUi.busy = true;
  fbRerender();
  try {
    await fbSendOne(m);
    fbRemember(m);
    fbUi.done = 'Danke! Dein Feedback ist angekommen.';
  } catch (e) {
    if (e.offline || e.status === 404 || (e.status && e.status >= 500)) {
      store.queue.push(m);
      fbUi.done = e.offline
        ? 'Du bist gerade offline. Dein Feedback ist gespeichert und wird gesendet, sobald du wieder online bist.'
        : 'Dein Feedback ist gespeichert und wird später automatisch gesendet.';
    } else {
      fbUi.error = fbErrorText(e);
    }
  }
  if (!fbUi.error) {
    store.sent.push(Date.now());
    store.sent = store.sent.slice(-20);
    fbUi.text = '';
    fbUi.contact = '';
  }
  saveFbStore();
  fbUi.busy = false;
  fbRerender();
}

function setFeedbackKind(key) {
  if (!fbKind(key)) return;
  const ta = document.getElementById('fbText');
  const ct = document.getElementById('fbContact');
  if (ta) fbUi.text = ta.value;
  if (ct) fbUi.contact = ct.value;
  fbUi.kind = key;
  fbUi.done = '';
  fbUi.error = '';
  fbRerender();
}

function fbOnInput(el) {
  if (el.id === 'fbText') {
    fbUi.text = el.value;
    const c = document.getElementById('fbCount');
    if (c) c.textContent = `${el.value.length} / ${FEEDBACK_MAX}`;
  } else if (el.id === 'fbContact') {
    fbUi.contact = el.value;
  }
}

function fbDateText(at) {
  const d = new Date(at);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

function feedbackViewHtml() {
  const esc = typeof escRound === 'function' ? escRound : (v => String(v));
  const store = loadFbStore();
  const kind = fbKind(fbUi.kind) || FEEDBACK_KINDS[1];
  if (!fbConfigured()) {
    return `<div class="md-home-card fb-card"><p class="fb-intro">Feedback ist in dieser Version der App nicht eingerichtet.</p></div>`;
  }
  const chips = FEEDBACK_KINDS.map(k => `<button type="button" class="fb-kind${k.key === kind.key ? ' on' : ''}" aria-pressed="${k.key === kind.key}" onclick="setFeedbackKind('${k.key}')">
      <span class="material-symbols-rounded" aria-hidden="true">${k.icon}</span><span>${k.label}</span></button>`).join('');
  const queued = store.queue.length
    ? `<p class="fb-note"><span class="material-symbols-rounded" aria-hidden="true">schedule_send</span><span>${store.queue.length === 1 ? '1 Meldung wartet' : `${store.queue.length} Meldungen warten`} auf Internet und wird automatisch gesendet.</span></p>`
    : '';
  const history = store.history.length
    ? `<div class="md-home-section">Zuletzt gesendet</div>
    <div class="md-home-card hub-list">${store.history.map(h => {
      const k = fbKind(h.kind);
      return `<div class="hub-row fb-hist"><span class="material-symbols-rounded hub-row-icon" aria-hidden="true">${k.icon}</span>
        <span class="hub-row-text"><span class="fb-hist-text">${esc(h.text)}</span><span class="fb-hist-meta">${k.label} · ${fbDateText(h.at)}</span></span></div>`;
    }).join('')}</div>`
    : '';
  return `<div class="md-home-card fb-card">
    <p class="fb-intro">Hast du einen Fehler gefunden, eine Idee oder einfach Lob? Schreib es hier – die Nachricht geht direkt an den Entwickler der App.</p>
    <div class="fb-kinds" role="group" aria-label="Art der Meldung">${chips}</div>
    <label class="cal-field"><span>Deine Nachricht</span>
      <textarea id="fbText" class="sc-input fb-text" maxlength="${FEEDBACK_MAX}" rows="5" placeholder="${esc(kind.hint)}" oninput="fbOnInput(this)">${esc(fbUi.text)}</textarea>
      <span id="fbCount" class="fb-count">${fbUi.text.length} / ${FEEDBACK_MAX}</span>
    </label>
    <label class="cal-field"><span>Kontakt (freiwillig)</span>
      <input id="fbContact" class="sc-input" type="text" maxlength="${FEEDBACK_CONTACT_MAX}" autocomplete="email" placeholder="Name oder E-Mail für eine Antwort" value="${esc(fbUi.contact)}" oninput="fbOnInput(this)" />
    </label>
    <p class="fb-meta">Mitgeschickt werden App-Version (${esc(typeof APP_VERSION !== 'undefined' ? APP_VERSION : '')}), Gerät und Browser – das hilft, Fehler nachzustellen. Keine Runden, kein Standort.</p>
    ${fbUi.error ? `<p class="fb-msg err" role="alert">${esc(fbUi.error)}</p>` : ''}
    ${fbUi.done ? `<p class="fb-msg ok" role="status"><span class="material-symbols-rounded" aria-hidden="true">check_circle</span><span>${esc(fbUi.done)}</span></p>` : ''}
    <div class="cal-form-actions"><button type="button" class="md-filled-btn" onclick="sendFeedback()" ${fbUi.busy ? 'disabled' : ''}>
      <span class="material-symbols-rounded" style="font-size: 18px;" aria-hidden="true">send</span><span>${fbUi.busy ? 'Wird gesendet …' : 'Senden'}</span></button></div>
    ${queued}
  </div>
  ${history}`;
}

function renderFeedbackView() {
  const root = document.getElementById('feedbackRoot');
  if (!root) return;
  root.innerHTML = feedbackViewHtml();
}

function fbRerender() {
  const sec = document.getElementById('tabFeedback');
  if (sec && !sec.classList.contains('hidden')) renderFeedbackView();
}

function openFeedback() {
  fbUi.done = '';
  fbUi.error = '';
  if (typeof openMenuPage === 'function') openMenuPage('feedback');
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('online', () => { fbFlushQueue(); });
  setTimeout(() => { fbFlushQueue(); }, 4000);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fbSanitize, fbSanitizeStore, fbRateOk, fbDeviceInfo, fbRpcArgs, fbKind, FEEDBACK_KINDS, FEEDBACK_MAX, FEEDBACK_PER_HOUR };
}
