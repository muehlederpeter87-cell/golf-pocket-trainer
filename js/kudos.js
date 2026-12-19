/* Kudos für Runden von Golffreunden (v4.242.0) – baut auf dem Konto, js/friends-online.js und js/round-share.js auf;
   Datenbank in supabase/kudos.sql.

   Wo du die Runden eines Freundes siehst (unter Golffreunde und im Verlauf, wenn ihr beide Runden teilt), feierst du
   eine Runde mit „👏 Kudos“. Der Freund bekommt einmal einen Hinweis und sieht in seiner Runde, wer sie feiert.
   Gespeichert wird nur, wer wem für welche Runde Kudos gegeben hat. Nur zwischen bestätigten Freunden. */

const KD_REFRESH_GAP_MS = 60 * 1000;
const KD_SEEN_KEY = 'gpg_kudos_seen';

/* ---------- Reine Funktionen (getestet) ---------- */

function kdKey(uid, target) {
  return `${uid}:${target}`;
}

// Bekommene Kudos zu einer Runde
function kdForRound(list, roundId) {
  return (list || []).filter(k => k && k.target === roundId);
}

// Noch nicht gemeldete Kudos (seen: Liste von Schlüsseln)
function kdFresh(list, seen) {
  const s = new Set(seen || []);
  return (list || []).filter(k => k && !s.has(kdKey(k.from_uid, k.target)));
}

// „Max“, „Max und Eva“, „Max, Eva und Tom“, „Max, Eva und 3 weitere“
function kdNamesText(names) {
  const n = (names || []).filter(Boolean);
  if (n.length <= 1) return n.join('');
  if (n.length <= 3) return `${n.slice(0, -1).join(', ')} und ${n[n.length - 1]}`;
  return `${n.slice(0, 2).join(', ')} und ${n.length - 2} weitere`;
}

/* Hinweis für neue Kudos. fresh: [{ target, name }], courseOf(target) → Platz der eigenen Runde oder '' */
function kdToastText(fresh, courseOf) {
  if (!fresh.length) return '';
  const targets = new Set(fresh.map(k => k.target));
  if (targets.size === 1) {
    const course = courseOf(fresh[0].target);
    const who = kdNamesText([...new Set(fresh.map(k => k.name))]);
    return `${who} ${fresh.length === 1 ? 'feiert' : 'feiern'} deine Runde${course ? ` auf ${course}` : ''} 👏`;
  }
  return `${fresh.length} neue Kudos für deine Runden 👏`;
}

/* ---------- App-Teil (Browser) ---------- */

const kd = { mine: [], given: new Set(), loadedAt: 0, loading: null, missing: false };

function kdAvailable() {
  return typeof foReady === 'function' && foReady() && typeof fo !== 'undefined' && !!fo.profile;
}

function kdIsMissing(e) {
  const msg = String((e && e.message) || '').toLowerCase();
  return msg.includes('could not find the function') || (e && e.code === 'PGRST202');
}

function kdSenderName(k) {
  const f = golfFriends.find(g => g.uid === k.from_uid);
  return f ? f.n : (k.from || k.username || 'Ein Golffreund');
}

function kdSeen() {
  try { const s = JSON.parse(localStorage.getItem(KD_SEEN_KEY) || 'null'); return Array.isArray(s) ? s : null; } catch (e) { return null; }
}

function kdRerender() {
  if (typeof currentMainTab === 'undefined') return;
  if (['roundlog', 'rounds'].includes(currentMainTab) && typeof renderRoundsView === 'function') {
    const y = window.scrollY;
    renderRoundsView();
    window.scrollTo(0, y);
  }
  if (currentMainTab === 'friends' && typeof foRerender === 'function') foRerender();
}

// Nach jedem Laden der Freunde (aus foRefresh)
async function kdAfterRefresh(force) {
  if (!kdAvailable() || kd.loading) return kd.loading;
  if (!force && Date.now() - kd.loadedAt < KD_REFRESH_GAP_MS) return;
  kd.loadedAt = Date.now();
  kd.loading = (async () => {
    try {
      const [mine, given] = await Promise.all([accountRpc('kudos_mine', {}), accountRpc('kudos_given', {})]);
      const before = JSON.stringify([kd.mine.map(k => kdKey(k.from_uid, k.target)), [...kd.given]]);
      kd.mine = Array.isArray(mine) ? mine : [];
      kd.given = new Set((Array.isArray(given) ? given : []).map(k => kdKey(k.to_uid, k.target)));
      kd.missing = false;
      kdNotify();
      if (JSON.stringify([kd.mine.map(k => kdKey(k.from_uid, k.target)), [...kd.given]]) !== before) kdRerender();
    } catch (e) {
      if (kdIsMissing(e)) kd.missing = true;
    } finally {
      kd.loading = null;
    }
  })();
  return kd.loading;
}

// Neue Kudos einmal melden (beim allerersten Laden still merken)
function kdNotify() {
  const seen = kdSeen();
  const keys = kd.mine.map(k => kdKey(k.from_uid, k.target));
  if (seen) {
    const fresh = kdFresh(kd.mine, seen).map(k => ({ target: k.target, name: kdSenderName(k) }));
    const text = kdToastText(fresh, t => { const r = scoredRounds.find(x => x.id === t); return r ? r.course : ''; });
    if (text) showToast(text, 5000);
  }
  try { localStorage.setItem(KD_SEEN_KEY, JSON.stringify([...new Set([...keys, ...(seen || [])])].slice(0, 600))); } catch (e) { /* egal */ }
}

async function kdToggle(uid, target) {
  if (!kdAvailable()) return;
  const key = kdKey(uid, target);
  const on = !kd.given.has(key);
  if (on) kd.given.add(key); else kd.given.delete(key);
  kdRerender();
  try {
    await accountRpc('kudos_set', { p_uid: uid, p_target: target, p_on: on });
    if (on && typeof celebrateBurst === 'function') celebrateBurst();
  } catch (e) {
    if (on) kd.given.delete(key); else kd.given.add(key);
    if (kdIsMissing(e)) kd.missing = true;
    showToast(kdIsMissing(e) ? 'Kudos sind im Supabase-Projekt noch nicht eingerichtet (supabase/kudos.sql ausführen).' : (typeof foErrorText === 'function' ? foErrorText(e) : 'Das hat nicht geklappt.'), 4500);
    kdRerender();
  }
}

// Knopf unter der aufgeklappten Runde eines Freundes
function kdButtonHtml(uid, target, name) {
  if (!kdAvailable() || !uid || !/^r[a-z0-9]{1,24}$/.test(String(target || ''))) return '';
  const on = kd.given.has(kdKey(uid, target));
  return `<button type="button" class="${on ? 'md-tonal-btn' : 'md-outlined-btn'} kd-btn" aria-pressed="${on}" onclick="event.stopPropagation(); kdToggle('${uid}', '${target}')">
      <span aria-hidden="true">👏</span><span>${on ? 'Gefeiert' : `Kudos für ${escRound(name || 'deinen Freund')}`}</span>
    </button>`;
}

// In der eigenen Runde: wer sie feiert
function kdRoundHtml(r) {
  const list = kdForRound(kd.mine, r.id);
  if (!list.length) return '';
  const names = [...new Set(list.map(kdSenderName))];
  return `<div class="md-home-meta kd-meta"><span aria-hidden="true">👏</span> <b>${escRound(kdNamesText(names))}</b> ${names.length === 1 ? 'feiert' : 'feiern'} diese Runde.</div>`;
}

// In der eigenen Rundenliste: Anzahl
function kdListBadge(r) {
  const n = kdForRound(kd.mine, r.id).length;
  return n ? ` · 👏 ${n}` : '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { kdKey, kdForRound, kdFresh, kdNamesText, kdToastText };
}
