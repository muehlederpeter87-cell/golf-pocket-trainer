/* Golf Pocket Trainer – Spielformen einer Runde (v4.84.0).
   Zählspiel, Matchplay, Vierball-Bestball, Bestball-Aggregat, Vierer (Foursome), Greensome,
   Texas Scramble und Skins. Spieler 0 bin ich (r.h[].s), 1–3 sind die Mitspieler (r.pl[].s).
   Seit v4.87.0 läuft jede Spielform als zusätzliches Spiel neben dem Einzel-Scoring (Ausnahme
   Team-Ball – Vierer, Greensome, Scramble: auf deren Löchern gibt es nur den Team-Score):
   r.games = [{ id, k, t: Team je Spieler (0 = A, 1 = B), gross, from: Startloch, end: letztes Loch,
   wenn vorzeitig beendet (sonst null), ts: Team-Scores [Team A, Team B] je Loch – nur bei Team-Ball }].
   Ältere Runden mit r.fmt werden als ein Spiel ab Loch 1 gelesen.
   Vorgaben nach den WHS-Empfehlungen (Anhang C): Lochspiel 100 %, Vierball 90 % (Zählspiel 85 %),
   Vierer 50 % der Summe, Greensome 60/40 %, Scramble 35/15 % bzw. 25/20/15/10 %.
   Klassisches Skript (global), geladen nach js/round-stats.js. Getestet in tests/game-modes.test.js. */

const gmLib = (typeof module !== 'undefined' && module.exports)
  ? require('./round-stats.js')
  : { strokesReceived, playerCourseHcp, holeStableford, TEAM_BALL_MODES, roundLeaderboard };

const GAME_MODES = [
  { k: 'stroke', label: 'Zählspiel', short: 'Zählspiel', icon: 'scoreboard', desc: 'Jeder spielt seinen Ball. Gewertet wird nach Brutto bzw. Stableford-Punkten.' },
  { k: 'match', label: 'Matchplay', short: 'Matchplay', icon: 'swords', desc: 'Du gegen einen Mitspieler, Loch für Loch. Wer auf einem Loch (netto) weniger Schläge braucht, gewinnt es.' },
  { k: 'fourball', label: 'Vierball-Bestball', short: 'Vierball', icon: 'groups', desc: 'Jeder spielt seinen Ball, der bessere Score des Teams zählt. 2 gegen 2 im Lochspiel oder zu zweit als Team (Stableford).' },
  { k: 'bba', label: 'Bestball-Aggregat', short: 'Bestball-Aggr.', icon: 'join_inner', desc: '2 gegen 2: pro Loch 1 Punkt für den besten Ball und 1 Punkt für die Summe beider Scores (bei Gleichstand keiner). Dazu 1 Extrapunkt für jedes Birdie, 2 für jedes Eagle (brutto).' },
  { k: 'foursome', label: 'Vierer (Foursome)', short: 'Vierer', icon: 'handshake', desc: 'Ein Ball pro Team, abwechselnd geschlagen. Auf diesen Löchern gibt es nur den Team-Score, kein Einzel-Scoring.' },
  { k: 'greensome', label: 'Greensome', short: 'Greensome', icon: 'call_split', desc: 'Beide schlagen ab, ihr wählt den besseren Drive und spielt abwechselnd weiter. Nur Team-Score, kein Einzel-Scoring.' },
  { k: 'scramble', label: 'Texas Scramble', short: 'Scramble', icon: 'diversity_3', desc: 'Alle schlagen, der beste Ball wird gewählt – von dort spielen wieder alle. Nur Team-Score, kein Einzel-Scoring.' },
  { k: 'p420', label: '4-2-0', short: '4-2-0', icon: 'looks_3', desc: 'Zu dritt: Auf jedem Loch gibt es 6 Punkte – 4 für den Besten, 2 für den Zweiten, 0 für den Letzten. Bei Gleichstand wird geteilt (3-3-0, 4-1-1, 2-2-2).' },
  { k: 'skins', label: 'Skins', short: 'Skins', icon: 'paid', desc: 'Jedes Loch ist ein Skin wert. Wer es allein gewinnt, kassiert – bei Gleichstand wandert der Skin weiter.' }
];
const GAME_MODE_KEYS = GAME_MODES.map(m => m.k);
const GAME_TEAM_MODES = ['fourball', 'bba', 'foursome', 'greensome', 'scramble'];
const GAME_TEAM_NAMES = ['Team A', 'Team B'];

function gameModeInfo(k) {
  return GAME_MODES.find(m => m.k === k) || GAME_MODES[0];
}

function isTeamBallMode(k) {
  return gmLib.TEAM_BALL_MODES.includes(k);
}

// Übliche Team-Aufteilung: ich + erster Mitspieler gegen den Rest
function defaultGameTeams(n) {
  return Array.from({ length: n }, (_, i) => (n >= 4 && i >= 2) || (n === 3 && i === 2) ? 1 : 0);
}

// Warum eine Spielform mit dieser Spielerzahl/Aufteilung nicht geht (null = passt)
function gameSetupIssue(k, t, n) {
  if (k === 'stroke') return null;
  if (!GAME_MODE_KEYS.includes(k)) return 'Unbekannte Spielform.';
  if (k === 'match') return n === 2 ? null : 'Matchplay braucht genau einen Mitspieler.';
  if (k === 'skins') return n >= 2 ? null : 'Skins braucht mindestens einen Mitspieler.';
  if (k === 'p420') return n === 3 ? null : '4-2-0 wird zu dritt gespielt – wähle genau zwei Mitspieler.';
  const a = (t || []).slice(0, n).filter(x => x === 0).length;
  const label = gameModeInfo(k).label;
  if (k === 'bba') return n === 4 && a === 2 ? null : 'Bestball-Aggregat braucht drei Mitspieler, 2 gegen 2.';
  if (k === 'scramble') return (n === 2 && a === 2) || (n === 4 && (a === 2 || a === 4)) ? null : 'Texas Scramble: ein Mitspieler (ihr als Team) oder drei Mitspieler – 2 gegen 2 oder alle vier als Team.';
  return (n === 2 && a === 2) || (n === 4 && a === 2) ? null : `${label}: ein Mitspieler (ihr als Team) oder drei Mitspieler, 2 gegen 2.`;
}

/* Welche Spielformen die Auswahl zeigt (v4.161.0). Vorher standen immer alle neun da – auch für
   jemanden ohne Mitspieler. Jetzt: „Nur Einzel“, der Vorschlag für die Spielerzahl und die gewählte Form;
   „Weitere Spielformen“ zeigt alle, die mit dieser Spielerzahl gehen. Ohne Mitspieler: keine Auswahl.
   Liefert { keys, more }: die sichtbaren Schlüssel in der Reihenfolge von GAME_MODES und wie viele
   passende Formen hinter „Weitere“ liegen. */
function suggestedGameMode(n) {
  return n === 2 ? 'match' : n === 3 ? 'p420' : 'fourball';
}

function visibleGameModes(n, selected, showAll, noStroke) {
  const fitting = GAME_MODE_KEYS.filter(k => k !== 'stroke' && !gameSetupIssue(k, defaultGameTeams(n), n));
  const show = new Set(noStroke ? [] : ['stroke']);
  if (showAll) fitting.forEach(k => show.add(k));
  else if (fitting.includes(suggestedGameMode(n))) show.add(suggestedGameMode(n));
  else if (fitting.length) show.add(fitting[0]);
  if (GAME_MODE_KEYS.includes(selected) && !(noStroke && selected === 'stroke')) show.add(selected);
  const keys = GAME_MODE_KEYS.filter(k => show.has(k));
  return { keys, more: fitting.filter(k => !show.has(k)).length };
}

function sanitizeGameFormat(raw, n) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !GAME_MODE_KEYS.includes(raw.k) || raw.k === 'stroke') return null;
  const def = defaultGameTeams(n);
  const t = def.map((d, i) => (Array.isArray(raw.t) && (raw.t[i] === 0 || raw.t[i] === 1) ? raw.t[i] : d));
  t[0] = 0; // ich bin immer in Team A
  // nc (v4.175.0): Spiel zählt nicht in Cups und Jahreswertung („nur zum Spaß“)
  return { k: raw.k, t, gross: raw.gross === true, ...(raw.nc === true ? { nc: true } : {}) };
}

const GAMES_MAX = 12;

function validScore(v) {
  return Number.isInteger(v) && v >= 1 && v <= 20 ? v : null;
}

// Spiele einer Runde (roh) – neue Liste r.games oder die alte Einzel-Spielform r.fmt
function rawRoundGames(r) {
  if (Array.isArray(r.games)) return r.games;
  return r.fmt && typeof r.fmt === 'object' && r.fmt.k && r.fmt.k !== 'stroke' ? [{ ...r.fmt, id: 'g1', from: 0, end: null, legacy: true }] : [];
}

function sanitizeRoundGames(r, n, holes) {
  const out = [];
  rawRoundGames(r).forEach((g, i) => {
    if (out.length >= GAMES_MAX || !g || typeof g !== 'object') return;
    const f = sanitizeGameFormat(g, n);
    if (!f) return;
    const from = Number.isInteger(g.from) && g.from >= 0 && g.from < holes ? g.from : 0;
    const end = Number.isInteger(g.end) && g.end >= from && g.end < holes ? g.end : null;
    let id = typeof g.id === 'string' && /^g[0-9a-z]{1,16}$/.test(g.id) ? g.id : `g${i + 1}`;
    if (out.some(o => o.id === id)) id = `g${i + 1}x${out.length}`;
    const game = { id, ...f, from, end };
    if (isTeamBallMode(f.k) || Array.isArray(g.ts)) {
      // Früher stand der Team-Score in der Zeile des ersten Team-Spielers
      const sides = gameSides(f.k, f.t, n);
      const legacy = (j) => {
        const p = sides[j] ? sides[j][0] : null;
        if (p === null || p === undefined) return [];
        if (p === 0) return Array.isArray(r.h) ? r.h.map(x => (x ? x.s : null)) : [];
        const pl = Array.isArray(r.pl) ? r.pl[p - 1] : null;
        return pl && Array.isArray(pl.s) ? pl.s : [];
      };
      game.ts = [0, 1].map(j => {
        const src = Array.isArray(g.ts) && Array.isArray(g.ts[j]) ? g.ts[j] : g.legacy ? legacy(j) : [];
        return Array.from({ length: holes }, (_, h) => validScore(src[h]));
      });
    }
    out.push(game);
  });
  return out;
}

// Deckt das Spiel Loch i ab? (ab Startloch bis zum Ende bzw. bis zum letzten Loch)
function gameCovers(g, i) {
  return !!g && i >= (g.from || 0) && (!Number.isInteger(g.end) || i <= g.end);
}

/* Team-Ball-Spiel, das Loch i abdeckt (dort gibt es nur den Team-Score, kein Einzel-Scoring).
   v4.193.0: Es entscheidet das zuletzt gestartete Spiel auf dem Loch. Vorher blieb ein vorzeitig
   entschiedener Vierer (z. B. 5 & 4) auf den Restlöchern aktiv – ein danach gestartetes Einzel-Spiel
   bekam dort keine Einzel-Scores und lief ins Leere. */
function teamBallGameAt(r, i) {
  const games = rawRoundGames(r).filter(g => gameCovers(g, i));
  const g = games.length ? games[games.length - 1] : null;
  return g && isTeamBallMode(g.k) ? g : null;
}

function hasScore(v) {
  return v !== null && v !== undefined;
}

// Löcher ab from (bis end bzw. zum letzten Loch) mit Einzel-Scores – von mir oder einem Mitspieler
function singleScoreHoles(r, from, end) {
  const last = Number.isInteger(end) ? end : r.holes - 1;
  const out = [];
  for (let i = Math.max(0, from || 0); i <= last; i++) {
    if (hasScore(r.h[i] && r.h[i].s) || (r.pl || []).some(p => Array.isArray(p.s) && hasScore(p.s[i]))) out.push(i);
  }
  return out;
}

// Löcher ab from mit Team-Scores eines anderen Team-Ball-Spiels (exceptId = das Spiel selbst)
function teamScoreHoles(r, from, end, exceptId) {
  const last = Number.isInteger(end) ? end : r.holes - 1;
  const out = [];
  for (let i = Math.max(0, from || 0); i <= last; i++) {
    const hit = rawRoundGames(r).some(g => g && g.id !== exceptId && isTeamBallMode(g.k) && gameCovers(g, i)
      && Array.isArray(g.ts) && g.ts.some(row => Array.isArray(row) && hasScore(row[i])));
    if (hit) out.push(i);
  }
  return out;
}

// „Loch 3“, „Loch 3–5“, „Loch 3, 7–9“
function holeListText(list) {
  const parts = [];
  list.forEach(i => {
    const last = parts[parts.length - 1];
    if (last && last[1] === i - 1) last[1] = i; else parts.push([i, i]);
  });
  return `Loch ${parts.map(([a, b]) => (a === b ? `${a + 1}` : `${a + 1}–${b + 1}`)).join(', ')}`;
}

// Fortsetzen nur fürs zuletzt gestartete Spiel – sonst überlappt es das spätere (v4.193.0)
function canResumeGame(r, gid) {
  const list = rawRoundGames(r);
  const g = list.find(x => x && x.id === gid);
  return !!g && Number.isInteger(g.end) && list[list.length - 1] === g;
}

// Ein Spiel läuft noch: nicht beendet und noch nicht entschieden
function isGameRunning(g) {
  return !!g && !g.issue && g.winner === null && !g.ended;
}

/* Runde beendet (v4.175.0): Laufende Spiele enden mit, nach dem letzten gewerteten Loch – wie
   „Spielform beenden“. So zählt auch eine vorzeitig beendete Runde. Spiele ohne gewertetes Loch bleiben,
   wie sie sind. Ändert r.games, liefert die Zahl der beendeten Spiele. */
function endRunningGames(r) {
  let count = 0;
  (Array.isArray(r && r.games) ? r.games : []).forEach(game => {
    if (!game || Number.isInteger(game.end)) return;
    const g = gameResult(r, null, game);
    if (!isGameRunning(g) || !Array.isArray(g.holes)) return;
    const played = g.holes.map((h, i) => (h ? i : -1)).filter(i => i >= 0);
    if (!played.length) return;
    game.end = Math.max(...played);
    count++;
  });
  return count;
}

// Die Spieler (bzw. Teams) einer Spielform: Listen von Spieler-Indizes
function gameSides(k, t, n) {
  if (!GAME_TEAM_MODES.includes(k)) return Array.from({ length: n }, (_, i) => [i]);
  const sides = [[], []];
  for (let i = 0; i < n; i++) sides[t[i] === 1 ? 1 : 0].push(i);
  return sides.filter(s => s.length);
}

// Spielvorgabe eines Teams mit einem Ball aus den Course Handicaps der Spieler
function teamBallHandicap(k, chs) {
  const sorted = chs.slice().sort((a, b) => a - b);
  let w;
  if (k === 'foursome') w = sorted.map(() => 0.5);
  else if (k === 'greensome') w = [0.6, 0.4];
  else if (sorted.length === 2) w = [0.35, 0.15];
  else if (sorted.length === 3) w = [0.3, 0.2, 0.1];
  else w = [0.25, 0.2, 0.15, 0.1];
  return Math.round(sorted.reduce((a, ch, i) => a + ch * (w[i] || 0), 0));
}

// Vorgaben der Spielform. Liefert je Spieler (pp) bzw. je Team (sp) die Schläge, die auf der Runde gelten.
function gameHandicaps(k, chs, sides) {
  const vs = sides.length > 1;
  if (isTeamBallMode(k)) {
    const sp = sides.map(s => teamBallHandicap(k, s.map(i => chs[i])));
    const low = vs ? Math.min(...sp) : 0;
    return { pp: null, sp: sp.map(x => x - low) };
  }
  const pct = k === 'bba' ? 0.9 : k === 'fourball' ? (vs ? 0.9 : 0.85) : 1;
  const pp = chs.map(ch => Math.round(ch * pct));
  const low = vs ? Math.min(...pp) : 0;
  return { pp: pp.map(x => x - low), sp: null };
}

// Lochspiel-Stand aus den Lochergebnissen (1 = Seite A gewinnt, -1 = B, 0 = geteilt, null = offen)
function matchStatus(results, total) {
  let up = 0, played = 0, closed = null;
  results.forEach((res, i) => {
    if (closed || res === null || res === undefined) return;
    played++;
    up += res;
    if (Math.abs(up) > total - played) closed = { at: i, remaining: total - played };
  });
  const remaining = closed ? closed.remaining : total - played;
  return {
    up,
    played,
    remaining,
    over: !!closed || played === total,
    closedEarly: !!closed && closed.remaining > 0,
    closedAt: closed ? closed.at : null,
    dormie: !closed && played < total && up !== 0 && Math.abs(up) === remaining
  };
}

// Anzeigetafel beim Scoren (v4.100.0): Zeilen { name, val, lead } – Führende zuerst – und eine Unterzeile
function gameBoardData(g) {
  const after = (n) => (n ? `nach ${n} Loch` : 'noch kein Loch');
  if (g.kind === 'match') {
    const st = g.status;
    const [A, B] = g.sides.map(s => s.name);
    if (!st.played) return { rows: [{ name: A, val: '', lead: false }, { name: B, val: '', lead: false }], meta: `${g.label} · ${after(0)}` };
    const lead = st.up > 0 ? 0 : st.up < 0 ? 1 : -1;
    const n = Math.abs(st.up);
    const val = lead < 0 ? 'AS' : st.closedEarly ? `${n} & ${st.remaining}` : `${n} AUF`;
    const order = lead === 1 ? [B, A] : [A, B];
    const done = st.over || g.winner !== null;
    return {
      rows: order.map((name, k) => ({ name, val: k === 0 ? val : '', lead: k === 0 && lead >= 0 })),
      meta: done ? g.headline : `${g.label} · ${after(st.played)}${st.dormie ? ' · Dormie' : ''}`
    };
  }
  const played = g.played || 0;
  const done = g.winner !== null && g.winner !== undefined;
  // Bestball-Aggregat: nur die Punktedifferenz wie im Lochspiel (z. B. „Ich & Anna · 5 AUF“)
  if (g.kind === 'points') {
    const [A, B] = g.sides.map(s => s.name);
    if (!played) return { rows: [{ name: A, val: '', lead: false }, { name: B, val: '', lead: false }], meta: `${g.label} · ${after(0)}` };
    const diff = g.points[0] - g.points[1];
    const order = diff < 0 ? [B, A] : [A, B];
    return {
      rows: order.map((name, k) => ({ name, val: k ? '' : diff ? `${formatHalf(Math.abs(diff))} AUF` : 'AS', lead: !k && diff !== 0 })),
      meta: done ? g.headline : `${g.label} · ${after(played)}`
    };
  }
  // 4-2-0: Punkte relativ zum Letzten – aus 8 : 2 : 2 wird 6 : 0 : 0
  if (g.kind === 'tally') {
    const low = Math.min(...g.table.map(x => x.value));
    const list = g.table.map(x => ({ name: x.name, value: x.value - low }));
    const top = list.length ? list[0].value : 0;
    const alone = list.filter(x => x.value === top).length === 1;
    return {
      rows: list.map((x, k) => ({ name: x.name, val: played ? formatHalf(x.value) || '0' : '', lead: played > 0 && k === 0 && alone && top > 0 })),
      meta: done ? g.headline : `${g.label} · ${after(played)}`
    };
  }
  if (g.kind === 'skins') {
    const list = g.table;
    const top = list.length ? list[0].value : 0;
    const alone = list.filter(x => x.value === top).length === 1;
    return {
      rows: list.map((x, k) => ({ name: x.name, val: played ? formatHalf(x.value) || '0' : '', lead: played > 0 && k === 0 && alone && top > 0 })),
      meta: done ? g.headline : `${g.label}${g.unit && g.unit !== g.label ? ` · ${g.unit}` : ''} · ${after(played)}${g.kind === 'skins' && g.open > 1 ? ` · ${g.open} im Topf` : ''}`
    };
  }
  // Ein Team (Vierball als Team, Team-Ball im Zählspiel)
  return {
    rows: [{ name: g.sides[0].name, val: played ? String(g.total) : '', lead: false }],
    meta: `${g.label} · ${g.net && g.k === 'fourball' ? 'Stableford, bester Ball' : g.net ? 'Team-Score netto' : 'Team-Schläge'} · ${after(played)}`
  };
}

// „Anna gewinnt“, „Ich gewinne“, „Ich & Anna gewinnen“
function gmVerb(name, third, first, plural) {
  return `${name} ${name.includes(' & ') ? plural : name === 'Ich' ? first : third}`;
}

function matchStatusText(st, nameA, nameB) {
  if (!st.played) return 'Noch kein Loch gespielt';
  const lead = st.up > 0 ? nameA : nameB;
  const n = Math.abs(st.up);
  if (st.closedEarly) return `${gmVerb(lead, 'gewinnt', 'gewinne', 'gewinnen')} ${n} & ${st.remaining}`;
  if (st.over) return st.up === 0 ? 'Geteilt – All Square' : `${gmVerb(lead, 'gewinnt', 'gewinne', 'gewinnen')} ${n} auf`;
  if (st.up === 0) return `All Square nach ${st.played} Loch`;
  return `${lead} ${n} auf${st.dormie ? ' · Dormie' : ''} nach ${st.played} Loch`;
}

function formatHalf(x) {
  const whole = Math.floor(x);
  return x - whole ? `${whole || ''}½` : String(whole);
}

// 4-2-0: 6 Punkte pro Loch nach Platz (4, 2, 0); Gleichstand teilt die Punkte der Plätze
const P420_POINTS = [4, 2, 0];

function points420(nets) {
  return nets.map(v => {
    const better = nets.filter(o => o < v).length;
    const same = nets.filter(o => o === v).length;
    const pts = P420_POINTS.slice(better, better + same);
    return pts.reduce((a, b) => a + b, 0) / same;
  });
}

// Skins: Wer ein Loch allein gewinnt, bekommt den Skin plus alle übertragenen
function skinsResult(nets) {
  const won = [];
  let carry = 0;
  const holes = nets.map(row => {
    if (!row) return null;
    carry++;
    const best = Math.min(...row);
    const who = row.flatMap((v, i) => (v === best ? [i] : []));
    if (who.length !== 1) return { w: null, carry };
    const value = carry;
    carry = 0;
    won.push([who[0], value]);
    return { w: who[0], value };
  });
  return { holes, won, open: carry };
}

/* Ergebnis eines Spiels der Runde. names: Anzeigenamen je Spieler (Index 0 = ich).
   game: ein Eintrag aus r.games (ohne Angabe das erste Spiel der Runde). */
function gameResult(r, names, game) {
  const fmt = game || rawRoundGames(r)[0];
  if (!fmt || fmt.k === 'stroke') return null;
  const players = [{ s: r.h.map(x => x.s), hi: r.hi }, ...(r.pl || []).map(p => ({ s: p.s, hi: p.hi, tee: p.tee }))];
  const n = players.length;
  const nm = (i) => (names && names[i]) || (i ? `Spieler ${i + 1}` : 'Ich');
  const info = gameModeInfo(fmt.k);
  const t = Array.from({ length: n }, (_, i) => (fmt.t && fmt.t[i] === 1 ? 1 : 0));
  const issue = gameSetupIssue(fmt.k, t, n);
  if (issue) return { id: fmt.id, k: fmt.k, label: info.label, issue, from: fmt.from || 0 };
  const from = Number.isInteger(fmt.from) ? fmt.from : 0;
  const ended = Number.isInteger(fmt.end);
  const last = ended ? fmt.end : r.holes - 1;
  const inRange = (i) => i >= from && i <= last;
  const planned = r.holes - from;   // Löcher, über die das Spiel angesetzt war
  const span = last - from + 1;     // Löcher, über die es tatsächlich lief
  const overRange = (f) => r.h.map((_, i) => (inRange(i) ? f(i) : null));

  const sides = gameSides(fmt.k, t, n);
  const vs = sides.length > 1;
  const teamBall = isTeamBallMode(fmt.k);
  const isTeam = GAME_TEAM_MODES.includes(fmt.k);
  const sideName = (s) => (isTeam ? s.map(nm).join(' & ') : nm(s[0]));
  const chs = players.map(p => gmLib.playerCourseHcp(r, p.hi, p.tee));
  const net = !fmt.gross && Array.isArray(r.si) && chs.every(c => c !== null);
  const hc = net ? gameHandicaps(fmt.k, chs, sides) : null;
  const si = (i) => (Array.isArray(r.si) ? r.si[i] : null);
  const recPlayer = (p, i) => (net && hc.pp ? gmLib.strokesReceived(hc.pp[p], si(i)) : 0);
  const recSide = (sIdx, i) => (net && hc.sp ? gmLib.strokesReceived(hc.sp[sIdx], si(i)) : 0);
  const gross = (p, i) => { const v = players[p].s[i]; return v === null || v === undefined ? null : v; };
  // Team-Ball: eigener Team-Score je Seite (ältere Daten: Zeile des ersten Team-Spielers)
  const teamGross = (j, i) => {
    if (Array.isArray(fmt.ts)) { const v = fmt.ts[j] ? fmt.ts[j][i] : null; return v === null || v === undefined ? null : v; }
    return gross(sides[j][0], i);
  };
  const moved = (i) => r.status !== 'active' || i < r.cur;
  // Loch fertig: alle haben einen Score – oder man ist schon weitergegangen und jede Seite hat einen
  const holeReady = (i) => {
    if (teamBall) return sides.every((_, j) => teamGross(j, i) !== null);
    if (sides.every(s => s.every(p => gross(p, i) !== null))) return true;
    return moved(i) && sides.every(s => s.some(p => gross(p, i) !== null));
  };
  // Netto-Schläge der Spieler einer Seite auf Loch i (fehlende Scores = null)
  const sideNets = (sIdx, i) => (teamBall
    ? [teamGross(sIdx, i) === null ? null : teamGross(sIdx, i) - recSide(sIdx, i)]
    : sides[sIdx].map(p => (gross(p, i) === null ? null : gross(p, i) - recPlayer(p, i))));
  const bestNet = (arr) => { const v = arr.filter(x => x !== null); return v.length ? Math.min(...v) : null; };

  const strokeList = [];
  if (net) {
    if (hc.sp) sides.forEach((s, j) => { if (hc.sp[j]) strokeList.push(`${sideName(s)} ${hc.sp[j] > 0 ? '+' : ''}${hc.sp[j]}`); });
    else players.forEach((_, p) => { if (hc.pp[p]) strokeList.push(`${nm(p)} ${hc.pp[p] > 0 ? '+' : ''}${hc.pp[p]}`); });
  }
  const base = {
    id: fmt.id,
    k: fmt.k,
    from,
    last,
    ended,
    planned,
    label: info.label,
    icon: info.icon,
    net,
    teamBall,
    sides: sides.map((s, j) => ({ name: sideName(s), team: isTeam ? GAME_TEAM_NAMES[j] : null, idx: s, ph: hc ? (hc.sp ? hc.sp[j] : null) : null })),
    pp: hc && hc.pp ? hc.pp : null,
    note: net
      ? `Netto · ${strokeList.length ? `Vorgabe: ${strokeList.join(', ')}` : 'keine Vorgabeschläge'}`
      : `Brutto${!fmt.gross ? ' – ohne Vorgabe (Handicap-Index oder hinterlegter 18-Loch-Platz fehlt)' : ''}`,
    // Vorgabeschläge auf Loch i (für die Anzeige beim Scoren)
    holeStrokes: (i) => {
      if (!net) return [];
      if (hc.sp) return sides.map((s, j) => ({ name: sideName(s), rec: recSide(j, i) })).filter(x => x.rec);
      return players.map((_, p) => ({ name: nm(p), rec: recPlayer(p, i) })).filter(x => x.rec);
    }
  };


  // Lochspiel zwischen zwei Seiten: Matchplay, Vierball, Vierer, Greensome, Scramble (2 gegen 2)
  if (vs && fmt.k !== 'bba' && fmt.k !== 'skins' && fmt.k !== 'p420') {
    const results = overRange(i => {
      if (!holeReady(i)) return null;
      const a = bestNet(sideNets(0, i)), b = bestNet(sideNets(1, i));
      if (a === null && b === null) return 0;
      if (a === null) return -1;
      if (b === null) return 1;
      return a < b ? 1 : a > b ? -1 : 0;
    });
    const st = matchStatus(results, planned);
    const [A, B] = base.sides.map(s => s.name);
    let headline = matchStatusText(st, A, B);
    let winner = st.over ? (st.up > 0 ? 0 : st.up < 0 ? 1 : -1) : null;
    // Vorzeitig beendet (z. B. aufgegeben): es zählt der Stand beim Beenden
    if (ended && !st.over) {
      winner = st.up > 0 ? 0 : st.up < 0 ? 1 : -1;
      headline = winner < 0
        ? `Beendet nach Loch ${last + 1} – geteilt`
        : `${gmVerb(winner ? B : A, 'gewinnt', 'gewinne', 'gewinnen')} ${Math.abs(st.up)} auf – beendet`;
    }
    return {
      ...base,
      kind: 'match',
      status: st,
      headline,
      holes: results.map((res, i) => (res === null ? null : {
        win: res === 1 ? 0 : res === -1 ? 1 : -1,
        after: st.closedAt !== null && i > st.closedAt,
        txt: res === 0 ? '½' : res === 1 ? 'A' : 'B'
      })),
      winner
    };
  }

  if (fmt.k === 'bba') {
    const pts = [0, 0];
    let played = 0;
    const holes = overRange(i => {
      if (!holeReady(i)) return null;
      played++;
      const nets = [sideNets(0, i), sideNets(1, i)];
      const best = nets.map(bestNet);
      const agg = nets.map(v => (v.some(x => x === null) ? Infinity : v.reduce((a, b) => a + b, 0)));
      const p = [0, 0];
      // Gleichstand: niemand bekommt den Punkt
      const award = (a, b) => { if (a < b) p[0] += 1; else if (b < a) p[1] += 1; };
      award(best[0] === null ? Infinity : best[0], best[1] === null ? Infinity : best[1]);
      award(agg[0], agg[1]);
      // Bonus je Spieler für Brutto-Birdie (1), Eagle (2), Albatros (3)
      const bonus = sides.map(s => s.reduce((a, pl) => { const g = gross(pl, i); return a + (g === null ? 0 : Math.max(0, r.h[i].par - g)); }, 0));
      p[0] += bonus[0];
      p[1] += bonus[1];
      pts[0] += p[0];
      pts[1] += p[1];
      return { win: p[0] > p[1] ? 0 : p[1] > p[0] ? 1 : -1, txt: `${formatHalf(p[0]) || '0'}:${formatHalf(p[1]) || '0'}`, pts: p, bonus };
    });
    const [A, B] = base.sides.map(s => s.name);
    const over = ended || played === span;
    const leader = pts[0] > pts[1] ? 0 : pts[1] > pts[0] ? 1 : -1;
    const score = `${formatHalf(pts[0]) || '0'} : ${formatHalf(pts[1]) || '0'}`;
    return {
      ...base,
      kind: 'points',
      points: pts,
      played,
      headline: !played ? 'Noch kein Loch gespielt'
        : over ? (leader < 0 ? `Geteilt ${score}` : `${gmVerb(leader ? B : A, 'gewinnt', 'gewinne', 'gewinnen')} ${leader ? score.split(' : ').reverse().join(' : ') : score}`)
          : `${A} ${score} ${B} nach ${played} Loch`,
      holes,
      winner: over ? leader : null
    };
  }

  if (fmt.k === 'skins') {
    const nets = overRange(i => (holeReady(i)
      ? players.map((_, p) => (gross(p, i) === null ? Infinity : gross(p, i) - recPlayer(p, i)))
      : null));
    const skinsOver = (played) => ended || played === span;
    const sk = skinsResult(nets);
    const tally = players.map(() => 0);
    sk.won.forEach(([p, v]) => { tally[p] += v; });
    const order = players.map((_, p) => p).sort((a, b) => tally[b] - tally[a] || a - b);
    const played = nets.filter(Boolean).length;
    const top = tally[order[0]];
    const leaders = order.filter(p => tally[p] === top);
    return {
      ...base,
      kind: 'skins',
      tally,
      open: sk.open,
      played,
      headline: !played ? 'Noch kein Loch gespielt'
        : !top ? `Noch kein Skin vergeben – ${sk.open} im Topf`
          : skinsOver(played)
            ? `${leaders.length > 1 ? `${leaders.map(nm).join(' & ')} teilen sich den Sieg` : gmVerb(nm(leaders[0]), 'gewinnt', 'gewinne', 'gewinnen')} mit ${top} Skin${top > 1 ? 's' : ''}`
            : `${leaders.length > 1 ? `${leaders.map(nm).join(' & ')} vorn` : gmVerb(nm(leaders[0]), 'führt', 'führe', 'führen')} mit ${top} Skin${top > 1 ? 's' : ''} nach ${played} Loch`,
      unit: 'Skins',
      table: order.map(p => ({ name: nm(p), value: tally[p] })),
      holes: sk.holes.map(h => (h === null ? null : h.w === null ? { win: -1, txt: '→' } : { win: h.w, txt: `${h.value}`, who: nm(h.w) })),
      winner: skinsOver(played) ? (leaders.length === 1 ? leaders[0] : -1) : null
    };
  }

  if (fmt.k === 'p420') {
    const tally = players.map(() => 0);
    let played = 0;
    const holes = overRange(i => {
      if (!holeReady(i)) return null;
      played++;
      const pts = points420(players.map((_, p) => (gross(p, i) === null ? Infinity : gross(p, i) - recPlayer(p, i))));
      pts.forEach((v, p) => { tally[p] += v; });
      const top = Math.max(...pts);
      const tops = pts.flatMap((v, p) => (v === top ? [p] : []));
      return { win: tops.length === 1 ? tops[0] : -1, txt: pts.join('·'), pts };
    });
    const order = players.map((_, p) => p).sort((a, b) => tally[b] - tally[a] || a - b);
    const top = tally[order[0]];
    const leaders = order.filter(p => tally[p] === top);
    const over = ended || played === span;
    // Laufender Stand relativ zum Letzten (8 : 2 : 2 → 6 : 0 : 0)
    const low = Math.min(...tally);
    const stand = order.map(p => `${nm(p)} ${formatHalf(tally[p] - low) || '0'}`).join(' · ');
    return {
      ...base,
      kind: 'tally',
      tally,
      played,
      unit: 'Punkte',
      headline: !played ? 'Noch kein Loch gespielt'
        : over
          ? (leaders.length > 1 ? `${leaders.map(nm).join(' & ')} teilen sich den Sieg mit ${top} Punkten` : `${gmVerb(nm(leaders[0]), 'gewinnt', 'gewinne', 'gewinnen')} mit ${top} Punkten`)
          : `${stand} nach ${played} Loch`,
      table: order.map(p => ({ name: nm(p), value: tally[p] })),
      holes,
      winner: over ? (leaders.length === 1 ? leaders[0] : -1) : null
    };
  }

  // Ein Team: Vierball (bester Ball, Stableford mit 85 %) oder Team-Ball im Zählspiel
  if (fmt.k === 'fourball') {
    let stb = 0, strokes = 0, par = 0, played = 0;
    const holes = overRange(i => {
      const ready = sides[0].some(p => gross(p, i) !== null) && (moved(i) || sides[0].every(p => gross(p, i) !== null));
      if (!ready) return null;
      played++;
      const x = r.h[i];
      if (net) {
        const pts = sides[0].map(p => (gross(p, i) === null ? 0 : gmLib.holeStableford({ s: gross(p, i), par: x.par }, recPlayer(p, i))));
        const best = Math.max(...pts);
        stb += best;
        return { win: 0, txt: String(best), who: nm(sides[0][pts.indexOf(best)]) };
      }
      const best = bestNet(sides[0].map(p => gross(p, i)));
      strokes += best;
      par += x.par;
      return { win: 0, txt: String(best) };
    });
    return {
      ...base,
      kind: 'team',
      played,
      total: net ? stb : strokes,
      headline: !played ? 'Noch kein Loch gespielt'
        : net ? `Bester Ball: ${stb} Stableford-Punkte${played < span ? ` nach ${played} Loch` : ''}`
          : `Bester Ball: ${strokes} Schläge (${formatGamePar(strokes - par)})${played < span ? ` nach ${played} Loch` : ''}`,
      holes,
      winner: null
    };
  }

  let strokes = 0, netStrokes = 0, par = 0, played = 0;
  const holes = overRange(i => {
    const g = teamGross(0, i);
    if (g === null) return null;
    played++;
    strokes += g;
    par += r.h[i].par;
    const rec = recSide(0, i);
    netStrokes += g - rec;
    return { win: 0, txt: String(g - rec) };
  });
  const rest = played < span ? ` nach ${played} Loch` : '';
  return {
    ...base,
    kind: 'team',
    played,
    total: net ? netStrokes : strokes,
    headline: !played ? 'Noch kein Loch gespielt'
      : `Team-Score: ${strokes} brutto (${formatGamePar(strokes - par)})${net ? ` · ${netStrokes} netto (${formatGamePar(netStrokes - par)})` : ''}${rest}`,
    holes,
    winner: null
  };
}

/* Jahreswertung (v4.84.0): Wer hat gewonnen? Sieg = 1 Punkt, geteilt = ½, zu dritt Zweiter ½ (v4.173.0).
   Jedes entschiedene Spiel der Runde zählt einzeln (Lochspiel-Formen nach dem Ergebnis, Skins und 4-2-0
   nach Punkten). Gibt es kein gewertetes Spiel, zählt die Einzelwertung (Zählspiel, alle mit gleich
   vielen Löchern, mindestens 9) – nicht, wenn alle zusammen ein Team waren. Spieler werden über den
   Namen erkannt, ich = ''. */
function roundStandingsList(r) {
  return roundStandingsGames(r).map(x => x.ps);
}

// Wie roundStandingsList, aber mit Bezeichnung je Spiel: [{ label, ps }]
function roundStandingsGames(r) {
  const pl = r.pl || [];
  if (r.status !== 'done' || !pl.length) return [];
  const names = ['Ich', ...pl.map(p => p.n)];
  const n = names.length;
  const entry = (side, rank) => names.map((name, i) => ({ key: i ? name.toLowerCase() : '', name, side: side[i], rank: rank[i] }));
  const list = [];
  let skipped = false;
  let oneTeam = false;
  rawRoundGames(r).forEach(game => {
    if (game && game.nc) { skipped = true; return; }
    const g = gameResult(r, names, game);
    if (g && !g.issue && g.sides && g.sides.length === 1) oneTeam = true;
    if (!g || g.issue || g.winner === null || g.winner === undefined) return;
    if (g.kind === 'skins' || g.kind === 'tally') {
      list.push({ label: g.label, ps: entry(names.map((_, i) => i), g.tally.map(v => 1 + g.tally.filter(o => o > v).length)) });
    } else {
      const side = names.map((_, i) => g.sides.findIndex(sd => sd.idx.includes(i)));
      list.push({ label: g.label, ps: entry(side, side.map(sd => (g.winner === -1 || sd === g.winner ? 1 : 2))) });
    }
  });
  if (list.length) return list;
  // Ein Spiel „zählt nicht“: dann auch keine Einzelwertung als Ersatz (v4.175.0)
  if (skipped) return [];
  // Ihr habt als ein Team gespielt (Vierball zu zweit, Scramble alle zusammen): keine Einzelwertung
  // gegeneinander, sonst stünde im Cup ein Duell zwischen Partnern (v4.193.0)
  if (oneTeam) return [];
  const lb = gmLib.roundLeaderboard(r);
  const most = Math.max(...lb.rows.map(x => x.played));
  if (most < 9 || lb.rows.some(x => x.played !== most)) return [];
  const rank = Array(n).fill(null);
  lb.rows.forEach(x => { rank[x.me ? 0 : x.idx + 1] = x.rank; });
  return [{ label: lb.byStb ? 'Einzel · Stableford' : 'Einzel · Brutto', ps: entry(names.map((_, i) => i), rank) }];
}

// Bilanz mit einem Mitspieler (v4.88.0): als Gegner (vs) und als Partner im Team (with),
// je Jahr und insgesamt, dazu die gemeinsamen Spiele (neueste zuerst). Ergebnis aus meiner Sicht.
function friendRecord(rounds, name) {
  const key = String(name || '').trim().toLowerCase();
  const rec = () => ({ w: 0, h: 0, l: 0 });
  const total = { vs: rec(), with: rec() };
  const years = new Map();
  const games = [];
  if (!key) return { total, years: [], games };
  [...rounds].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1)).forEach(r => {
    roundStandingsGames(r).forEach(({ label, ps }) => {
      const me = ps[0];
      const q = ps.find((p, i) => i && p.key === key);
      if (!q) return;
      const together = q.side === me.side;
      const res = together
        ? (me.rank !== 1 ? 'l' : ps.some(o => o.side !== me.side && o.rank === 1) ? 'h' : 'w')
        : (me.rank < q.rank ? 'w' : me.rank > q.rank ? 'l' : 'h');
      const year = r.date.slice(0, 4);
      if (!years.has(year)) years.set(year, { year, vs: rec(), with: rec() });
      const kind = together ? 'with' : 'vs';
      years.get(year)[kind][res]++;
      total[kind][res]++;
      games.push({ id: r.id, date: r.date, course: r.course, label, together, res });
    });
  });
  return { total, years: [...years.values()], games };
}

function yearStandings(rounds, year) {
  return { year, ...tallyStandings(rounds.filter(r => r.date.startsWith(year)).flatMap(roundStandingsList), '') };
}

/* Tabelle aus einer Liste gewerteter Spiele (je Spiel ps = [{ key, name, side, rank }]).
   meKey = Schlüssel des eigenen Spielers ('' in den eigenen Runden, beim gemeinsamen Cup der Name in
   Kleinbuchstaben, v4.165.0). Duelle zählen nur Spiele, in denen ich mitgespielt habe. */
/* Zu dritt (v4.173.0): Spielen genau drei Spieler jeder für sich und steht die Reihenfolge 1., 2., 3. fest,
   bekommt der Zweite ein U (½ Punkt). Bei gleichem Platz 2 oder nur bekanntem Sieger bleibt es bei 0. */
function thirdPlaceOrder(ps) {
  return ps.length === 3 && new Set(ps.map(p => p.side)).size === 3 && [1, 2, 3].every(r => ps.filter(p => p.rank === r).length === 1);
}

function tallyStandings(pss, meKey) {
  const table = new Map();
  const duels = new Map();
  let count = 0;
  pss.forEach(ps => {
    count++;
    const runnerUp = thirdPlaceOrder(ps);
    ps.forEach(p => {
      const res = p.rank !== 1 ? (runnerUp && p.rank === 2 ? 'h' : 'l') : ps.some(q => q.side !== p.side && q.rank === 1) ? 'h' : 'w';
      const row = table.get(p.key) || { key: p.key, name: p.name, me: p.key === meKey, rounds: 0, w: 0, h: 0, l: 0 };
      row[res]++;
      row.rounds++;
      table.set(p.key, row);
    });
    const me = ps.find(p => p.key === meKey);
    if (!me) return;
    ps.forEach(q => {
      if (q === me || q.side === me.side) return;
      const d = duels.get(q.key) || { name: q.name, w: 0, h: 0, l: 0 };
      d[me.rank < q.rank ? 'w' : me.rank > q.rank ? 'l' : 'h']++;
      duels.set(q.key, d);
    });
  });
  const rows = [...table.values()].map(x => ({ ...x, pts: x.w + x.h / 2 }));
  rows.sort((a, b) => b.pts - a.pts || b.pts / b.rounds - a.pts / a.rounds || (a.me ? -1 : b.me ? 1 : a.name.localeCompare(b.name)));
  rows.forEach((x, i) => { x.rank = i && x.pts === rows[i - 1].pts && x.pts / x.rounds === rows[i - 1].pts / rows[i - 1].rounds ? rows[i - 1].rank : i + 1; });
  const duelRows = [...duels.values()].sort((a, b) => b.w + b.h + b.l - (a.w + a.h + a.l) || a.name.localeCompare(b.name));
  return { rounds: count, rows, duels: duelRows };
}

// Jahre mit mindestens einer gewerteten Runde, neuestes zuerst
function standingsYears(rounds) {
  return [...new Set(rounds.filter(r => roundStandingsList(r).length).map(r => r.date.slice(0, 4)))].sort().reverse();
}

/* Saison-Cup (v4.159.0): Stand der Saison aus deiner Sicht – dein Platz, Abstand zum Ersten bzw. Vorsprung.
   y = yearStandings(...). Liefert null, wenn du in der Saison noch nicht gewertet bist. */
function seasonCupStatus(y) {
  const me = y.rows.find(x => x.me);
  if (!me) return null;
  const leaders = y.rows.filter(x => x.rank === 1);
  const others = y.rows.filter(x => !x.me);
  if (me.rank === 1) {
    const next = others.find(x => x.rank !== 1);
    const shared = leaders.length > 1;
    return { rank: 1, pts: me.pts, games: me.rounds, leading: !shared, shared, lead: !shared && next ? me.pts - next.pts : 0, gap: 0, of: y.rows.length };
  }
  return { rank: me.rank, pts: me.pts, games: me.rounds, leading: false, shared: false, lead: 0, gap: leaders[0].pts - me.pts, of: y.rows.length };
}

/* Cup-Sieger der abgeschlossenen Saisons (alle Jahre vor thisYear), neueste zuerst.
   Bei Gleichstand teilen sich alle Ersten den Titel; Saisons ohne Punkte zählen nicht. */
function seasonCupChampions(rounds, thisYear) {
  return standingsYears(rounds).filter(y => y < String(thisYear)).map(year => {
    const y = yearStandings(rounds, year);
    const top = y.rows.filter(x => x.rank === 1 && x.pts > 0);
    return { year, names: top.map(x => (x.me ? 'Ich' : x.name)), me: top.some(x => x.me), pts: top.length ? top[0].pts : 0 };
  }).filter(c => c.names.length);
}

function formatGamePar(n) {
  return n === 0 ? '±0' : n > 0 ? `+${n}` : `−${-n}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    gameBoardData,
    GAME_MODES,
    GAME_MODE_KEYS,
    GAME_TEAM_MODES,
    gameModeInfo,
    isTeamBallMode,
    defaultGameTeams,
    gameSetupIssue,
    suggestedGameMode,
    visibleGameModes,
    sanitizeGameFormat,
    endRunningGames,
    sanitizeRoundGames,
    rawRoundGames,
    isGameRunning,
    teamBallGameAt,
    gameCovers,
    singleScoreHoles,
    teamScoreHoles,
    holeListText,
    canResumeGame,
    gameSides,
    teamBallHandicap,
    gameHandicaps,
    matchStatus,
    matchStatusText,
    skinsResult,
    points420,
    gameResult,
    formatHalf,
    roundStandingsList,
    tallyStandings,
    thirdPlaceOrder,
    yearStandings,
    roundStandingsGames,
    friendRecord,
    standingsYears,
    seasonCupStatus,
    seasonCupChampions
  };
}
