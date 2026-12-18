/* Gemeinsamer Cup (v4.165.0, mehrere Cups gleichzeitig ab v4.172.0): Freunde tragen ihre Spiele in einen Cup bei Supabase ein und sehen alle
   dieselbe Tabelle. Freiwillig – ohne Cup bleibt alles auf dem Handy. Kein Konto: Wer den Cup-Code kennt,
   ist dabei. Hochgeladen werden je Spiel nur Datum, Platzname, Spielernamen und Platzierungen.
   Doppelte Runden: Spielen mehrere Cup-Mitglieder zusammen und zählen alle mit, ergibt das je Handy einen
   Eintrag derselben Runde. Der Schlüssel (Datum + Spielergruppe, „Ich“ durch den Cup-Namen ersetzt) ist auf
   allen Handys gleich; die Datenbank nimmt je Schlüssel nur einen Eintrag an, die Wertung zählt ihn einmal. */

const CUP_STORE_KEY = 'gpg_cup';
const CUP_MAX = 10;   // so viele Cups gleichzeitig auf einem Handy (v4.172.0)

// Name vergleichbar machen: Leerzeichen zusammenfassen, Kleinbuchstaben
function cupNameKey(n) {
  return String(n || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function cupCleanName(n, max) {
  return String(n || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function cupCleanCode(code) {
  return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/* Cup-Einträge aus den eigenen Runden einer Saison: [{ key, roundId, payload }].
   payload = { v: 1, date, course, games: [{ label, ps: [{ n, s, r }]}] } mit s = Seite, r = Platz im Spiel.
   Spielt dieselbe Gruppe am selben Tag mehrmals, bekommt jede weitere Runde #2, #3 … (nach Startzeit).
   alias = { name in Kleinbuchstaben: Name im Cup } aus „Namen zuordnen“ (v4.166.0), gilt nur für den Cup.
   tags (v4.186.0, nur mit Konto) = { me: Kennzeichen, byName: { Name in Kleinbuchstaben: Kennzeichen } }: dann
   bekommt jeder Spieler mit Konto u = Kennzeichen und der Eintrag who = { n: dein Cup-Name, u: dein Kennzeichen }. */
function cupEntriesFromRounds(rounds, meName, season, alias, tags) {
  const map = alias && typeof alias === 'object' ? alias : {};
  const tg = tags && typeof tags === 'object' ? tags : {};
  const byName = tg.byName && typeof tg.byName === 'object' ? tg.byName : {};
  const tagOf = p => (p.key ? byName[cupNameKey(p.name)] : tg.me) || '';
  const me = cupCleanName(meName, 24);
  if (!me) return [];
  // Nachbearbeiten (r.edit, v4.192.0) zählt weiter als beendet – sonst fiele die Runde währenddessen aus dem Cup,
  // und der Eintrag eines Mitspielers würde für immer an ihre Stelle treten
  const list = rounds
    .filter(r => r && (r.status === 'done' || r.edit) && typeof r.date === 'string' && r.date.startsWith(String(season)))
    .map(r => {
      const games = roundStandingsGames(r).map(g => ({
        label: g.label,
        ps: g.ps.map(p => {
          const x = { n: p.key ? cupCleanName(map[cupNameKey(p.name)] || p.name, 24) : me, s: p.side, r: p.rank };
          const u = tagOf(p);
          if (u) x.u = u;
          return x;
        })
      }));
      if (!games.length) return null;
      const group = [...new Set(games[0].ps.map(p => cupNameKey(p.n)))].sort().join(',');
      return { r, games, base: `${r.date}|${group}` };
    })
    .filter(Boolean)
    .sort((a, b) => (a.r.id < b.r.id ? -1 : a.r.id > b.r.id ? 1 : 0));
  const seen = new Map();
  return list.map(({ r, games, base }) => {
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return {
      key: n > 1 ? `${base}#${n}` : base,
      roundId: r.id,
      payload: { v: 1, date: r.date, course: cleanCourseName(r.course) || 'Golfrunde', games, ...(tg.me ? { who: { n: me, u: tg.me } } : {}) }
    };
  });
}

/* Tabelle des Cups aus den Einträgen aller Mitglieder (je Schlüssel einer, siehe oben). Zur Sicherheit wird
   auch hier jeder Schlüssel nur einmal gezählt. Ergebnis wie yearStandings, me = mein Cup-Name. */
function cupStandings(entries, meName, season) {
  const seen = new Set();
  const pss = [];
  (entries || []).forEach(e => {
    const p = e && e.payload;
    if (!p || seen.has(e.key) || typeof p.date !== 'string' || !p.date.startsWith(String(season)) || !Array.isArray(p.games)) return;
    seen.add(e.key);
    p.games.forEach(g => {
      if (!g || !Array.isArray(g.ps) || g.ps.length < 2) return;
      const ps = g.ps.filter(x => x && cupNameKey(x.n)).map(x => ({ key: cupNameKey(x.n), name: cupCleanName(x.n, 24), side: x.s, rank: x.r }));
      if (ps.length === g.ps.length) pss.push(ps);
    });
  });
  return { year: String(season), ...tallyStandings(pss, cupNameKey(meName)) };
}

/* Namen, die im Cup schon vorkommen (v4.166.0), alphabetisch. Gleiche Namen in anderer Schreibweise
   (Groß/klein, Leerzeichen) zählen als einer; angezeigt wird die häufigste Schreibweise. */
function cupNamesFromEntries(entries) {
  const byKey = new Map();
  (entries || []).forEach(e => {
    const games = e && e.payload && Array.isArray(e.payload.games) ? e.payload.games : [];
    games.forEach(g => (g && Array.isArray(g.ps) ? g.ps : []).forEach(x => {
      const name = cupCleanName(x && x.n, 24);
      const key = cupNameKey(name);
      if (!key) return;
      const spell = byKey.get(key) || new Map();
      spell.set(name, (spell.get(name) || 0) + 1);
      byKey.set(key, spell);
    }));
  });
  return [...byKey.values()]
    .map(spell => [...spell.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0])
    .sort((a, b) => a.localeCompare(b, 'de'));
}

/* Zusammengeführte Namen (v4.179.0): alias = { Name in Kleinbuchstaben: Name im Cup } gilt auch für die
   Anzeige – so werden z. B. „Peter“ und „Peter Mühleder“ in Tabelle und Spieleliste ein Spieler, auch in
   den Einträgen der Freunde. Kommt ein Spieler danach in einem Spiel doppelt vor, zählt er einmal. */
function cupAliasName(name, alias) {
  const map = alias && typeof alias === 'object' ? alias : {};
  let n = name;
  for (let i = 0; i < 5; i++) {
    const to = map[cupNameKey(n)];
    if (!to || cupNameKey(to) === cupNameKey(n)) break;
    n = to;
  }
  return n;
}

function cupApplyAlias(entries, alias) {
  if (!alias || !Object.keys(alias).length) return entries || [];
  return (entries || []).map(e => {
    const p = e && e.payload;
    if (!p || !Array.isArray(p.games)) return e;
    const games = p.games.map(g => {
      if (!g || !Array.isArray(g.ps)) return g;
      const seen = new Set();
      const ps = g.ps.map(x => (x ? { ...x, n: cupAliasName(x.n, alias) } : x)).filter(x => {
        const k = x ? cupNameKey(x.n) : '';
        if (k && seen.has(k)) return false;
        if (k) seen.add(k);
        return true;
      });
      return { ...g, ps };
    });
    return { ...e, payload: { ...p, games } };
  });
}

/* Spieler mit Konto (v4.186.0): Golffreunde, die mit ihrem Konto verbunden sind, bekommen im Cup ein
   Kennzeichen. Es wird aus Konto-ID und Cup-Code berechnet – auf allen Handys gleich, in jedem Cup anders,
   und die Konto-ID selbst lässt sich daraus nicht ablesen. */
function cupHash(str, seed) {
  let h = seed >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function cupUidTag(uid, code) {
  const u = String(uid || '').toLowerCase();
  const c = cupCleanCode(code);
  if (!/^[0-9a-f-]{36}$/.test(u) || c.length !== 8) return '';
  return cupHash(`${c}|${u}`, 0x811c9dc5) + cupHash(`${u}|${c}`, 0x01234567).slice(0, 4);
}

const CUP_TAG_RE = /^[0-9a-f]{12}$/;

// { Kennzeichen: Cup-Name } – den Namen bestimmt jeder selbst („du spielst als“), er steht in who seiner Einträge
function cupTagNames(entries) {
  const out = {};
  (entries || []).forEach(e => {
    const w = e && e.payload && e.payload.who;
    const name = w ? cupCleanName(w.n, 24) : '';
    if (w && CUP_TAG_RE.test(w.u) && cupNameKey(name)) out[w.u] = name;
  });
  return out;
}

/* Automatisch zuordnen (v4.186.0): Wer mit Konto dabei ist, wird unter seinem Cup-Namen geführt – egal, wie
   er auf diesem oder einem anderen Handy heißt („Maxi“ hier, „Max“ im Cup). byName = { Name in Kleinbuchstaben:
   Kennzeichen } der eigenen Golffreunde mit Konto. Liefert ein alias wie bei „Namen zuordnen“. Ein Name, der
   zu zwei Kennzeichen passt oder selbst der Cup-Name eines anderen Spielers ist, bleibt unberührt. */
function cupAutoAlias(entries, byName) {
  const names = cupTagNames(entries);
  const taken = new Map(Object.entries(names).map(([u, n]) => [cupNameKey(n), u]));
  const want = new Map();
  const add = (name, u) => {
    const key = cupNameKey(name);
    if (!key || !names[u] || cupNameKey(names[u]) === key) return;
    if (taken.has(key) && taken.get(key) !== u) return;
    want.set(key, want.has(key) && want.get(key) !== u ? null : u);
  };
  Object.entries(byName && typeof byName === 'object' ? byName : {}).forEach(([key, u]) => add(key, u));
  (entries || []).forEach(e => {
    const games = e && e.payload && Array.isArray(e.payload.games) ? e.payload.games : [];
    games.forEach(g => (g && Array.isArray(g.ps) ? g.ps : []).forEach(x => { if (x && CUP_TAG_RE.test(x.u)) add(x.n, x.u); }));
  });
  const out = {};
  want.forEach((u, key) => { if (u) out[key] = names[u]; });
  return out;
}

/* Abweichende Ergebnisse (v4.190.0): Zählen zwei dieselbe Runde mit, gilt im Cup der Eintrag, der zuerst
   ankam. Hier wird verglichen, ob deine Fassung dieselben Platzierungen hat. own = deine Einträge (wie beim
   Hochladen), entries = Einträge im Cup (mine = von deinem Gerät), alias = Zuordnungen. Verglichen werden nur
   Spieler und Platzierungen, nicht Spielform-Namen oder Platzname. ok = { Schlüssel: Signatur }, die du mit
   „Passt so“ bestätigt hast. Liefert [{ key, date, course, mine, theirs, who, sig }]. */
function cupResultSig(payload) {
  const games = payload && Array.isArray(payload.games) ? payload.games : [];
  return games
    .map(g => (g && Array.isArray(g.ps) ? g.ps : []).map(x => `${cupNameKey(x && x.n)}:${x && x.r}`).sort().join(','))
    .sort()
    .join('|');
}

function cupWinnersText(payload) {
  const games = payload && Array.isArray(payload.games) ? payload.games : [];
  return games
    .map(g => (g && Array.isArray(g.ps) ? g.ps : []).filter(x => x && x.r === 1).map(x => cupCleanName(x.n, 24)).join(' & '))
    .filter(Boolean)
    .join(', ');
}

function cupResultConflicts(own, entries, alias, ok) {
  const done = ok && typeof ok === 'object' ? ok : {};
  const out = [];
  (own || []).forEach(e => {
    const row = (entries || []).find(x => x && x.key === e.key);
    if (!row || row.mine || !row.payload) return;
    const theirs = cupApplyAlias([row], alias)[0].payload;
    const sig = cupResultSig(theirs);
    if (sig === cupResultSig(e.payload) || done[e.key] === sig) return;
    out.push({
      key: e.key,
      date: e.payload.date,
      course: cupCleanName(e.payload.course, 60) || 'Golfrunde',
      mine: cupWinnersText(e.payload),
      theirs: cupWinnersText(theirs),
      who: row.payload.who ? cupCleanName(row.payload.who.n, 24) : '',
      sig
    });
  });
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/* Wohl dieselbe Person (v4.179.0): ein Name ist nur der Vorname des anderen („Alois“ und „Alois Mühleder“).
   Gibt es zu einem Vornamen mehrere lange Namen, ist es unklar – dann kein Vorschlag. distinct = Paare,
   die du als verschiedene Spieler markiert hast. Liefert [{ short, long, key }]. */
function cupMergeSuggestions(entries, distinct) {
  const names = cupNamesFromEntries(entries);
  const keep = new Set(Array.isArray(distinct) ? distinct : []);
  // Beide spielen mit eigenem Konto (v4.186.0): sicher zwei verschiedene Spieler
  const own = new Set(Object.values(cupTagNames(entries)).map(cupNameKey));
  const out = [];
  names.filter(n => !cupNameKey(n).includes(' ')).forEach(short => {
    const sk = cupNameKey(short);
    const longs = names.filter(n => cupNameKey(n).startsWith(`${sk} `));
    if (longs.length !== 1) return;
    const key = `${sk}|${cupNameKey(longs[0])}`;
    if (own.has(sk) && own.has(cupNameKey(longs[0]))) return;
    if (!keep.has(key)) out.push({ short, long: longs[0], key });
  });
  return out;
}

/* Zusammenführen: from wird zu to – in der Anzeige (alias), in deinen nachgetragenen Spielen und bei deinem
   eigenen Namen. Einträge der Freunde bleiben auf dem Server, wie sie sind, erscheinen bei dir aber zusammengeführt. */
function cupMergeInto(cup, from, to) {
  const c = cup;
  const fk = cupNameKey(from);
  if (!fk || fk === cupNameKey(to)) return c;
  if (!c.alias || typeof c.alias !== 'object') c.alias = {};
  Object.keys(c.alias).forEach(k => { if (cupNameKey(c.alias[k]) === fk) c.alias[k] = to; });
  c.alias[fk] = to;
  delete c.alias[cupNameKey(to)];
  Object.values(c.manual && typeof c.manual === 'object' ? c.manual : {}).forEach(m => {
    if (!m || !m.payload || !Array.isArray(m.payload.games)) return;
    m.payload = { ...m.payload, games: m.payload.games.map(g => (g && Array.isArray(g.ps) ? { ...g, ps: g.ps.map(x => (x && cupNameKey(x.n) === fk ? { ...x, n: to } : x)) } : g)) };
  });
  if (cupNameKey(c.me) === fk) c.me = to;
  return c;
}

// Vorschlag für „Wer bist du?“: der Name aus dem Profil, wenn er (oder sein Vorname) im Cup vorkommt
function cupGuessName(names, profileName) {
  const full = cupNameKey(profileName);
  if (!full) return '';
  const first = full.split(' ')[0];
  return names.find(n => cupNameKey(n) === full) || names.find(n => cupNameKey(n) === first) || '';
}

/* Namen zuordnen (v4.166.0): Mitspieler auf diesem Handy, die in den Einträgen der anderen nicht vorkommen
   (z. B. hier „Maxi“, im Cup „Max“). Dann wäre er zweimal in der Tabelle und gemeinsame Runden zählten doppelt.
   Liefert [{ name, key, to, open, options }]: to = aktuelle Zuordnung, open = noch nicht entschieden,
   options = Cup-Namen, ähnliche zuerst. */
function cupNameMatches(rounds, season, meName, entries, alias) {
  const map = alias && typeof alias === 'object' ? alias : {};
  const meKey = cupNameKey(meName);
  const cupNames = cupNamesFromEntries((entries || []).filter(e => e && !e.mine)).filter(n => cupNameKey(n) !== meKey);
  const cupKeys = new Set(cupNames.map(cupNameKey));
  const local = new Map();
  rounds.filter(r => r && r.status === 'done' && typeof r.date === 'string' && r.date.startsWith(String(season))).forEach(r => {
    roundStandingsGames(r).forEach(g => g.ps.forEach(p => {
      const name = cupCleanName(p.name, 24);
      if (p.key && cupNameKey(name) && !local.has(cupNameKey(name))) local.set(cupNameKey(name), name);
    }));
  });
  const prefix = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
  return [...local.entries()]
    .filter(([key]) => key !== meKey && (map[key] !== undefined || !cupKeys.has(key)))
    .map(([key, name]) => ({
      name, key,
      to: map[key] || name,
      open: map[key] === undefined,
      options: cupNames.slice().sort((a, b) => prefix(cupNameKey(b), key) - prefix(cupNameKey(a), key) || a.localeCompare(b, 'de'))
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

/* Spiele im Cup (v4.167.0): alle gewerteten Spiele der Saison als Liste, neueste zuerst.
   [{ key, date, course, label, winners, others, draw, team, mine }]; draw = alle teilen sich Platz 1,
   team = die Sieger bilden ein Team (Anzeige „Peter & Anna“). Wie die Tabelle zählt jeder Schlüssel einmal. */
function cupGameLog(entries, season) {
  const seen = new Set();
  const out = [];
  (entries || []).forEach(e => {
    const p = e && e.payload;
    if (!p || seen.has(e.key) || typeof p.date !== 'string' || !p.date.startsWith(String(season)) || !Array.isArray(p.games)) return;
    seen.add(e.key);
    p.games.forEach(g => {
      if (!g || !Array.isArray(g.ps) || g.ps.length < 2) return;
      const ps = g.ps.filter(x => x && cupNameKey(x.n));
      if (ps.length !== g.ps.length) return;
      const win = ps.filter(x => x.r === 1);
      const rest = ps.filter(x => x.r !== 1).sort((a, b) => a.r - b.r);
      out.push({
        key: e.key,
        date: p.date,
        course: cupCleanName(p.course, 60) || 'Golfrunde',
        label: cupCleanName(g.label, 60),
        winners: win.map(x => cupCleanName(x.n, 24)),
        others: rest.map(x => cupCleanName(x.n, 24)),
        draw: !rest.length,
        team: win.length > 1 && new Set(win.map(x => x.s)).size === 1,
        mine: !!e.mine,
        manual: !!p.manual
      });
    });
  });
  return out.sort((a, b) => (a.date === b.date ? (a.key < b.key ? 1 : a.key > b.key ? -1 : 0) : a.date < b.date ? 1 : -1));
}

/* Cup-Stand als Nachricht (v4.168.0), z. B. für die WhatsApp-Gruppe: Tabelle, die letzten Spiele, Code.
   day = Datumsformat (optional), url = Link zur App (optional). */
function cupStandingsText(state, day, url) {
  const s = state || {};
  const view = cupApplyAlias(s.entries, cupAlias(s));
  const y = cupStandings(view, s.me, s.season);
  const fmt = typeof formatHalf === 'function' ? formatHalf : (x => String(x).replace('.5', '½'));
  const medal = ['🥇', '🥈', '🥉'];
  const title = String(s.name || 'Cup') + (String(s.name || '').includes(String(s.season)) ? '' : ` ${s.season}`);
  const lines = [`🏆 ${title} · ${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'}`, ''];
  if (!y.rows.length) lines.push('Noch keine Spiele eingetragen.');
  y.rows.forEach(x => {
    const pts = fmt(x.pts) || '0';
    lines.push(`${x.rank <= 3 && x.pts ? medal[x.rank - 1] : `${x.rank}.`} ${x.name} – ${pts} ${pts === '1' ? 'Punkt' : 'Punkte'} (${x.rounds} ${x.rounds === 1 ? 'Spiel' : 'Spiele'}, ${x.w}–${x.h}–${x.l})`);
  });
  const log = cupGameLog(view, s.season).slice(0, 3);
  if (log.length) {
    lines.push('', 'Letzte Spiele:');
    log.forEach(g => {
      const res = g.draw ? `Unentschieden (${g.winners.join(', ')})`
        : `${g.winners.join(g.team ? ' & ' : ', ')}${g.winners.length > 1 && !g.team ? ' (geteilt)' : ''}${g.others.length ? ` vor ${g.others.join(', ')}` : ''}`;
      lines.push(`• ${day ? day(g.date) : g.date} ${g.course}, ${g.label}: ${res}`);
    });
  }
  lines.push('', 'Sieg = 1 Punkt, geteilt = ½, zu dritt bekommt der Zweite ½');
  lines.push(`Mitmachen im Golf Pocket Trainer: Spielen → Cups → Beitreten, Code ${s.code}${url ? `\n${url}` : ''}`);
  return lines.join('\n');
}

/* Ergebnis nachtragen (v4.168.0): Spiele, die nicht mit der App gezählt wurden.
   form = { date, course, label, team, players: [{ n, side, win }], result: 'a' | 'b' | 'draw' }.
   Einzel: angetippte Sieger Platz 1, alle anderen Platz 2 (alle angetippt = Unentschieden).
   Zu dritt mit einem Sieger kann einer „Zweiter“ sein (second): dann Plätze 1, 2, 3.
   Team: Seite 0 = Team A, 1 = Team B; result entscheidet. Liefert { payload, base } oder { error }. */
const CUP_MANUAL_LABELS = ['Einzel · Stableford', 'Einzel · Zählspiel', 'Matchplay', 'Vierball-Bestball', 'Bestball-Aggregat', 'Vierer', 'Greensome', 'Scramble', 'Sonstiges'];
// Spielformen, die immer im Team gespielt werden (v4.172.2): Auswahl stellt „Zwei Teams“ ein
const CUP_TEAM_LABELS = ['Vierball-Bestball', 'Bestball-Aggregat', 'Vierer', 'Greensome', 'Scramble'];
const CUP_SOLO_LABELS = ['Einzel · Stableford', 'Einzel · Zählspiel'];

/* Reparatur (v4.172.2): Teamspiele, die vor v4.172.2 unter „Jeder für sich“ nachgetragen wurden
   (Sieger angetippt), zählten als geteilt. Ist die Spielform ein Teamspiel und haben genau halb so viele
   gewonnen, bilden die Sieger Team A und die anderen Team B. Liefert die (ggf. reparierte) Payload. */
function cupFixManualTeam(payload) {
  const p = payload;
  if (!p || !p.manual || !Array.isArray(p.games)) return p;
  let changed = false;
  const games = p.games.map(g => {
    const ps = g && Array.isArray(g.ps) ? g.ps : null;
    if (!ps || !CUP_TEAM_LABELS.includes(g.label) || ps.length < 4 || ps.length % 2) return g;
    if (new Set(ps.map(x => x.s)).size !== ps.length) return g;
    if (ps.filter(x => x.r === 1).length !== ps.length / 2) return g;
    changed = true;
    return { ...g, ps: ps.map(x => ({ ...x, s: x.r === 1 ? 0 : 1 })) };
  });
  return changed ? { ...p, games } : p;
}

function cupManualPayload(form, season) {
  const f = form || {};
  const date = String(f.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Bitte ein Datum wählen.' };
  if (!date.startsWith(String(season))) return { error: `Der Cup gilt für ${season} – bitte ein Datum aus dieser Saison wählen.` };
  const seen = new Set();
  const players = [];
  (Array.isArray(f.players) ? f.players : []).forEach(p => {
    const n = cupCleanName(p && p.n, 24);
    const key = cupNameKey(n);
    if (!key || seen.has(key)) return;
    seen.add(key);
    players.push({ n, side: p.side === 1 ? 1 : 0, win: !!p.win, second: !p.win && !!p.second });
  });
  if (players.length < 2) return { error: 'Es braucht mindestens zwei Spieler.' };
  if (players.length > 8) return { error: 'Höchstens acht Spieler pro Spiel.' };
  let ps;
  if (f.team) {
    const a = players.filter(p => p.side === 0).length;
    if (!a || a === players.length) return { error: 'Teile die Spieler auf zwei Teams auf.' };
    if (!['a', 'b', 'draw'].includes(f.result)) return { error: 'Wähle, welches Team gewonnen hat.' };
    const winSide = f.result === 'a' ? 0 : f.result === 'b' ? 1 : -1;
    ps = players.map(p => ({ n: p.n, s: p.side, r: winSide < 0 || p.side === winSide ? 1 : 2 }));
  } else {
    if (!players.some(p => p.win)) return { error: 'Tipp an, wer gewonnen hat.' };
    // Zu dritt (v4.173.0): ein Sieger und ein Zweiter → Plätze 1, 2, 3; sonst alle anderen Platz 2
    const order = players.length === 3 && players.filter(p => p.win).length === 1 && players.filter(p => p.second).length === 1;
    ps = players.map((p, i) => ({ n: p.n, s: i, r: p.win ? 1 : order ? (p.second ? 2 : 3) : 2 }));
  }
  const label = cupCleanName(f.label, 60) || (f.team ? 'Teamspiel' : 'Einzel');
  const group = [...new Set(ps.map(p => cupNameKey(p.n)))].sort().join(',');
  return {
    base: `${date}|${group}`,
    payload: { v: 1, date, course: cupCleanName(f.course, 60) || 'Golfrunde', manual: true, games: [{ label, ps }] }
  };
}

// Freier Schlüssel: base, sonst base#2, #3 … (wenn an dem Tag schon ein Spiel derselben Gruppe im Cup ist)
function cupFreeKey(base, usedKeys) {
  const used = new Set(usedKeys || []);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}#${n}`)) n++;
  return `${base}#${n}`;
}

// Nachgetragene Spiele als Cup-Einträge (für den Abgleich wie Runden aus der App)
function cupManualEntries(state) {
  const m = state && state.manual && typeof state.manual === 'object' ? state.manual : {};
  return Object.keys(m).filter(id => m[id] && m[id].key && m[id].payload).map(id => ({ key: m[id].key, roundId: id, payload: cupFixManualTeam(m[id].payload) }));
}

/* Abgleich planen: was hochladen, was löschen? sent = { roundId: { k, h } } (zuletzt gesendet). */
function cupSyncPlan(entries, sent) {
  const upload = [];
  const remove = [];
  const byRound = new Map(entries.map(e => [e.roundId, e]));
  entries.forEach(e => {
    const old = sent[e.roundId];
    const h = JSON.stringify(e.payload);
    if (old && old.k !== e.key) remove.push({ roundId: e.roundId, key: old.k, keep: true });
    if (!old || old.k !== e.key || old.h !== h) upload.push({ ...e, h });
  });
  Object.keys(sent).forEach(id => { if (!byRound.has(id)) remove.push({ roundId: id, key: sent[id].k }); });
  return { upload, remove, all: entries };
}

/* Saisonwechsel (v4.191.0): Ein Cup gilt für eine Saison. Wer als Erster die neue Saison startet, legt einen
   neuen Cup an und hinterlegt dessen Code im alten Cup unter dem Schlüssel CUP_NEXT_KEY – so landen alle im
   selben Nachfolger, statt dass jeder einen eigenen gründet. Der Eintrag hat kein Datum und keine Spiele und
   zählt deshalb nirgends mit; ältere App-Versionen übersehen ihn einfach. */
const CUP_NEXT_KEY = '#next';

function cupSeasonOver(cup, today) {
  const y = Number(String(today || '').slice(0, 4));
  return !!(cup && Number(cup.season) && y > Number(cup.season));
}

// Nachfolger-Cup aus den Einträgen eines Cups: { code, name, season } oder null
function cupNextOf(entries, season) {
  const e = (entries || []).find(x => x && x.key === CUP_NEXT_KEY);
  const p = e && e.payload;
  if (!p || typeof p !== 'object') return null;
  const code = cupCleanCode(p.next);
  const s = Number(p.season);
  if (code.length !== 8 || !(s > Number(season))) return null;
  return { code, name: cupCleanName(p.name, 40) || 'Cup', season: s };
}

// „Freitagsrunde 2026“ → „Freitagsrunde 2027“; ohne Jahreszahl bleibt der Name
function cupNextName(name, oldSeason, newSeason) {
  const n = cupCleanName(name, 40) || 'Cup';
  return n.includes(String(oldSeason)) ? n.split(String(oldSeason)).join(String(newSeason)) : n;
}

// Wie viele Cups derselben Saison? Bei nur einem gehen alle Runden mit Mitspielern hinein – alte Saisons zählen nicht mit
function cupSeasonCount(cups, season) {
  return (cups || []).filter(c => c && String(c.season) === String(season)).length;
}

/* Gespeicherter Stand (v4.172.0): { device, active, cups: [{ code, name, season, me, sent, alias, manual, entries, syncedAt }] }.
   Bis v4.171 lag genau ein Cup direkt im Objekt ({ device, code, name, … }); der wird hier übernommen. */
function cupMigrateStore(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const store = { device: typeof s.device === 'string' ? s.device : '', active: '', cups: [], picks: {} };
  const list = Array.isArray(s.cups) ? s.cups : s.code ? [s] : [];
  list.forEach(c => {
    if (!c || typeof c !== 'object') return;
    const code = cupCleanCode(c.code);
    if (code.length !== 8 || store.cups.some(x => x.code === code) || store.cups.length >= CUP_MAX) return;
    store.cups.push({
      code,
      name: cupCleanName(c.name, 40) || 'Cup',
      season: Number(c.season) || Number(String(c.syncedAt || '').slice(0, 4)) || new Date().getFullYear(),
      me: cupCleanName(c.me, 24),
      sent: obj(c.sent), alias: obj(c.alias), manual: obj(c.manual),
      distinct: Array.isArray(c.distinct) ? c.distinct.filter(x => typeof x === 'string').slice(0, 50) : [],
      okdiff: obj(c.okdiff),
      entries: Array.isArray(c.entries) ? c.entries : [],
      syncedAt: typeof c.syncedAt === 'string' ? c.syncedAt : null
    });
  });
  // Eigene Wahl je Runde: { roundId: [Cup-Codes] } – nur Codes, in denen du noch bist
  const codes = new Set(store.cups.map(c => c.code));
  Object.entries(obj(s.picks)).forEach(([id, list]) => {
    if (Array.isArray(list)) store.picks[id] = [...new Set(list.map(cupCleanCode))].filter(c => codes.has(c));
  });
  const active = cupCleanCode(s.active);
  store.active = store.cups.some(c => c.code === active) ? active : store.cups.length ? store.cups[0].code : '';
  return store;
}

/* Welche eigenen Runden gehören in welchen Cup? (v4.172.0)
   Hast du bei einer Runde selbst gewählt (picks = { roundId: [Cup-Codes] }), gilt nur deine Wahl – ein, mehrere
   oder kein Cup. Sonst automatisch: Bist du nur in einem Cup, gehen alle Runden mit Mitspielern hinein (wie bisher).
   Bei mehreren Cups eine Runde nur, wenn mindestens ein Mitspieler in diesem Cup schon vorkommt – oder wenn sie dort
   schon eingetragen ist, damit nichts wieder verschwindet. Nachgetragene Ergebnisse gehören immer zu ihrem Cup. */
function cupEntriesForCup(entries, cup, single, picks) {
  const c = cup || {};
  const pk = picks && typeof picks === 'object' ? picks : {};
  const chosen = e => (Array.isArray(pk[e.roundId]) ? pk[e.roundId].includes(c.code) : null);
  if (single) return (entries || []).filter(e => chosen(e) !== false);
  const meKey = cupNameKey(c.me);
  const known = new Set(cupNamesFromEntries([...(c.entries || []), ...cupManualEntries(c)]).map(cupNameKey));
  known.delete(meKey);
  const sent = c.sent && typeof c.sent === 'object' ? c.sent : {};
  return (entries || []).filter(e => {
    const pick = chosen(e);
    if (pick !== null) return pick;
    return !!sent[e.roundId] || e.payload.games.some(g => g.ps.some(p => known.has(cupNameKey(p.n))));
  });
}

/* ---------- App-Teil (Browser) ---------- */

let cupStore = null;
const cupUi = { form: null, pending: null, matches: null, manual: null, logOpen: false, logAll: false, busy: false, error: '' };

function cupConfigured() {
  return typeof CUP_CONFIG !== 'undefined' && /^https:\/\/[a-z0-9.-]+$/i.test(String(CUP_CONFIG.url || '').replace(/\/+$/, '')) && !!CUP_CONFIG.key;
}

function loadCupStore() {
  if (cupStore) return cupStore;
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(CUP_STORE_KEY) || 'null'); } catch (e) { raw = null; }
  cupStore = cupMigrateStore(raw);
  if (!cupStore.device) {
    const a = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.random() * 256; });
    cupStore.device = [...a].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  cupStore.cups.forEach(cupWithDevice);
  return cupStore;
}

// Die Geräte-ID gilt für alle Cups; am Cup-Objekt steht sie nur zum Lesen (wird nicht mitgespeichert)
function cupWithDevice(c) {
  Object.defineProperty(c, 'device', { value: cupStore.device, enumerable: false, configurable: true });
  return c;
}

// Der Cup, der gerade angezeigt wird ({ sent: {} } ohne code, wenn du in keinem Cup bist)
function loadCupState() {
  const st = loadCupStore();
  return st.cups.find(c => c.code === st.active) || cupWithDevice({ sent: {} });
}

function saveCupState() {
  const text = JSON.stringify(loadCupStore());
  let same = false;
  try { same = localStorage.getItem(CUP_STORE_KEY) === text; localStorage.setItem(CUP_STORE_KEY, text); } catch (e) { /* voll – egal */ }
  // Konto (v4.188.0): Beitreten, Verlassen, Zuordnungen kurz danach auf die anderen Geräte
  if (!same && typeof accountNoteChange === 'function') accountNoteChange();
}

function cupSwitch(code) {
  const st = loadCupStore();
  if (!st.cups.some(c => c.code === code)) return;
  st.active = code;
  Object.assign(cupUi, { form: null, pending: null, matches: null, manual: null, logOpen: false, logAll: false, error: '' });
  saveCupState();
  cupRerender();
  cupMaybeAutoSync();
}

async function cupRpc(fn, args) {
  const base = String(CUP_CONFIG.url).replace(/\/+$/, '');
  const res = await fetch(`${base}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: CUP_CONFIG.key, Authorization: `Bearer ${CUP_CONFIG.key}` },
    body: JSON.stringify(args)
  });
  if (!res.ok) {
    let msg = '';
    try { msg = (await res.json()).message || ''; } catch (e) { /* kein JSON */ }
    throw new Error(msg || `HTTP ${res.status}`);
  }
  return res.json();
}

function cupRerender() {
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'standings' && typeof renderRoundsView === 'function') renderRoundsView();
}

/* Runde einem oder mehreren Cups zuordnen (v4.172.0): Karte in der Runden-Ansicht.
   Gezeigt werden die Cups der Saison dieser Runde; „on“ = die Runde zählt dort (eigene Wahl oder automatisch). */
/* Mit Konto (v4.186.0): Kennzeichen für dich und deine Golffreunde mit Konto in diesem Cup */
function cupTags(c) {
  const out = { me: '', byName: {} };
  if (!c || !c.code) return out;
  const meta = typeof accountSignedIn === 'function' && accountSignedIn() && typeof loadAccountMeta === 'function' ? loadAccountMeta() : null;
  if (meta && meta.uid) out.me = cupUidTag(meta.uid, c.code);
  (typeof golfFriends !== 'undefined' && Array.isArray(golfFriends) ? golfFriends : []).forEach(f => {
    const t = f && f.uid ? cupUidTag(f.uid, c.code) : '';
    if (t) out.byName[cupNameKey(f.n)] = t;
  });
  return out;
}

// Zuordnungen eines Cups: automatisch über Konten, darüber deine eigenen aus „Namen zuordnen“ und „Zusammenführen“
function cupAlias(c) {
  const own = c && c.alias && typeof c.alias === 'object' ? c.alias : {};
  if (!c || !c.code) return own;
  return { ...cupAutoAlias([...(c.entries || []), ...cupManualEntries(c)], cupTags(c).byName), ...own };
}

// Beendete Runden plus die, die du gerade nachbearbeitest
function cupRoundsForCup() {
  return (typeof scoredRounds !== 'undefined' ? scoredRounds : []).filter(r => (r.status === 'done' || r.edit) && roundPlayedHoles(r) > 0);
}

// Deine Einträge für diesen Cup – genauso berechnet wie beim Hochladen
function cupOwnEntries(s) {
  const st = loadCupStore();
  return [...cupEntriesForCup(cupEntriesFromRounds(cupRoundsForCup(), s.me, s.season, cupAlias(s), cupTags(s)), s, cupSeasonCount(st.cups, s.season) < 2, st.picks), ...cupManualEntries(s)];
}

/* Neue Saison starten oder dem Nachfolger beitreten (v4.191.0). Name, „du spielst als“ und deine Zuordnungen
   gehen mit. Wer den Nachfolger anlegt, lädt die Golffreunde mit Konto aus dem alten Cup gleich ein. */
async function cupStartNextSeason() {
  const old = loadCupState();
  if (!old.code || cupUi.busy) return;
  const year = Number(localDateKey().slice(0, 4));
  const st = loadCupStore();
  cupUi.busy = true;
  cupUi.error = '';
  cupRerender();
  try {
    let rows = await cupRpc('cup_rounds', { p_code: old.code, p_device: old.device });
    let next = cupNextOf(rows, old.season);
    let created = false;
    if (!next) {
      if (st.cups.length >= CUP_MAX) throw new Error('full');
      const info = await cupRpc('cup_create', { p_name: cupNextName(old.name, old.season, year), p_season: year });
      const res = await cupRpc('cup_submit', { p_code: old.code, p_device: old.device, p_key: CUP_NEXT_KEY, p_payload: { v: 1, next: info.code, name: info.name, season: info.season } });
      if (res === 'exists') {
        // Gleichzeitig hat jemand anderes gestartet – dann gilt seiner
        rows = await cupRpc('cup_rounds', { p_code: old.code, p_device: old.device });
        next = cupNextOf(rows, old.season);
      } else {
        next = { code: info.code, name: info.name, season: info.season };
        created = true;
      }
    }
    if (!next) throw new Error('notfound');
    old.entries = Array.isArray(rows) ? rows.map(x => ({ key: x.key, payload: x.payload, mine: !!x.mine })) : old.entries;
    let c = st.cups.find(x => x.code === next.code);
    if (!c) {
      if (st.cups.length >= CUP_MAX) throw new Error('full');
      c = cupWithDevice({
        code: next.code, name: next.name, season: next.season, me: old.me, sent: {},
        alias: { ...(old.alias || {}) }, manual: {}, distinct: [...(old.distinct || [])], okdiff: {}, entries: [], syncedAt: null
      });
      st.cups.push(c);
    }
    st.active = c.code;
    saveCupState();
    cupUi.busy = false;
    let invited = 0;
    if (created) invited = await cupInviteFromOld(old, c);
    showToast(created
      ? `Saison ${c.season} gestartet: „${c.name}“.${invited ? ` ${invited} ${invited === 1 ? 'Golffreund ist' : 'Golffreunde sind'} eingeladen.` : ''} Den anderen schickst du den Code – oder sie tippen im alten Cup auf „Beitreten“.`
      : `Du bist jetzt in „${c.name}“ (Saison ${c.season}).`, 6000);
    await cupSync(true, c);
  } catch (e) {
    cupUi.error = e.message === 'full' ? `Du bist schon in ${CUP_MAX} Cups – verlass zuerst einen, z. B. eine alte Saison.` : 'Das hat nicht geklappt. Später nochmal versuchen.';
  } finally {
    cupUi.busy = false;
    cupRerender();
  }
}

// Golffreunde mit Konto, die im alten Cup mitgespielt haben, in den neuen einladen
async function cupInviteFromOld(old, c) {
  if (typeof accountRpc !== 'function' || typeof foReady !== 'function' || !foReady()) return 0;
  const tags = new Set(Object.keys(cupTagNames(old.entries)));
  const friends = (typeof golfFriends !== 'undefined' ? golfFriends : []).filter(f => f.uid && tags.has(cupUidTag(f.uid, old.code)));
  let n = 0;
  for (const f of friends) {
    try {
      await accountRpc('cup_invite', { p_uid: f.uid, p_code: c.code, p_name: c.name });
      if (typeof fo !== 'undefined') fo.sent[`${c.code}:${f.uid}`] = true;
      n++;
    } catch (e) { /* einzeln weiter */ }
  }
  return n;
}

function cupSeasonNoteHtml(st, s, y) {
  if (!cupSeasonOver(s, localDateKey())) return '';
  const year = Number(localDateKey().slice(0, 4));
  const top = y.rows.filter(x => x.rank === 1 && x.pts > 0).map(x => x.name);
  const next = cupNextOf(s.entries, s.season);
  const joined = next && st.cups.some(c => c.code === next.code);
  const busy = cupUi.busy ? ' disabled' : '';
  const btn = joined
    ? `<button type="button" class="md-filled-btn" onclick="cupSwitch('${escRound(next.code)}')"><span>Zur Saison ${next.season}</span></button>`
    : `<button type="button" class="md-filled-btn" onclick="cupStartNextSeason()"${busy}><span>${next ? `Saison ${next.season} beitreten` : `Saison ${year} starten`}</span></button>`;
  return `<div class="cup-names-note cup-season-note" role="group" aria-label="Saison vorbei">
      <span class="material-symbols-rounded" aria-hidden="true">emoji_events</span>
      <span>Saison ${s.season} ist vorbei${top.length ? ` – gewonnen hat ${top.map(escRound).join(' & ')}` : ''}. Runden aus ${year} zählen hier nicht mehr.${next && !joined ? ` Die Saison ${next.season} läuft schon („${escRound(next.name)}“).` : ''}</span>
      ${btn}
    </div>`;
}

// „Passt so“: die abweichende Fassung im Cup bestätigen; ändert sie sich später, kommt der Hinweis wieder
function cupDiffOk(key) {
  const s = loadCupState();
  const d = cupResultConflicts(cupOwnEntries(s), s.entries, cupAlias(s), s.okdiff).find(x => x.key === key);
  if (!d) return;
  s.okdiff = { ...(s.okdiff && typeof s.okdiff === 'object' ? s.okdiff : {}), [key]: d.sig };
  saveCupState();
  cupRerender();
}

function cupRoundCups(r) {
  const st = loadCupStore();
  const year = String(r && r.date || '').slice(0, 4);
  if (r && r.status === 'active') {
    // Während der Runde (v4.175.0): alle Cups der Saison; automatisch wie nach dem Beenden – ein Cup: ja,
    // mehrere: Cups, in denen einer der Mitspieler schon vorkommt
    const pick = Array.isArray(st.picks[r.id]) ? st.picks[r.id] : null;
    const names = (r.pl || []).map(p => cupNameKey(p.n)).filter(Boolean);
    return st.cups.filter(c => String(c.season) === year).map(c => {
      const known = new Set(cupNamesFromEntries([...(c.entries || []), ...cupManualEntries(c)]).map(cupNameKey));
      const alias = cupAlias(c);
      const auto = cupSeasonCount(st.cups, c.season) < 2 || names.some(n => known.has(n) || (alias[n] && known.has(cupNameKey(alias[n]))));
      return { cup: c, on: pick ? pick.includes(c.code) : auto, ok: true };
    });
  }
  return st.cups.filter(c => String(c.season) === year).map(c => {
    const entry = cupEntriesFromRounds([r], c.me, c.season, cupAlias(c), cupTags(c));
    return { cup: c, on: entry.length > 0 && cupEntriesForCup(entry, c, cupSeasonCount(st.cups, c.season) < 2, st.picks).length > 0, ok: entry.length > 0 };
  }).filter(x => x.ok);
}

// bare (v4.175.0): nur Auswahl und Hinweis – für die Einstellungen während der Runde
function cupRoundPickHtml(r, bare) {
  if (!cupConfigured() || !r || (r.status !== 'done' && r.status !== 'active')) return '';
  const live = r.status === 'active';
  if (live && !(r.pl && r.pl.length)) return '';
  const list = cupRoundCups(r);
  if (!list.length) {
    // Neues Jahr, Cups nur aus der alten Saison (v4.191.0): sagen, warum die Runde nirgends zählt
    const year = Number(String(r.date || '').slice(0, 4));
    const past = loadCupStore().cups.filter(c => Number(c.season) < year);
    if (!past.length || !(r.pl && r.pl.length) || loadCupStore().cups.some(c => Number(c.season) === year)) return '';
    const hint = `<p class="sc-hint" style="margin: 0;">Deine Cups gelten für ${Math.max(...past.map(c => Number(c.season)))} – diese Runde zählt dort nicht. Starte die Saison ${year} unter Spielen → Cups, dann kommt sie hinein.</p>`;
    return bare ? hint : `<div class="md-home-section">Zählt im Cup</div>
  <article class="md-home-card">${hint}</article>`;
  }
  const own = Array.isArray(loadCupStore().picks[r.id]);
  const n = list.filter(x => x.on).length;
  const where = n ? `in ${n === 1 ? 'einem Cup' : `${n} Cups`}` : 'in keinem Cup';
  const chips = `<div class="sc-chips cup-switch" role="group" aria-label="In welchen Cups zählt diese Runde?">${list.map(x => `<button type="button" class="sc-chip ${x.on ? 'on' : ''}" aria-pressed="${x.on}" onclick="cupToggleRound('${escRound(r.id)}', '${escRound(x.cup.code)}')">${x.on ? '<span class="material-symbols-rounded" style="font-size: 16px;" aria-hidden="true">check</span>' : ''}${escRound(x.cup.name)}</button>`).join('')}</div>
    <p class="sc-hint" style="margin: 0;">${live ? `Zählt nach dem Beenden ${where}.` : `Zählt ${where}.`} ${own
      ? `Deine Auswahl – tipp an, um sie zu ändern. <button type="button" class="cup-link" onclick="cupResetRound('${escRound(r.id)}')">Automatisch</button>`
      : list.length > 1 ? 'Automatisch gewählt: Cups, in denen einer deiner Mitspieler vorkommt. Tipp an, um selbst zu wählen.' : 'Tipp an, wenn diese Runde nicht im Cup zählen soll.'}${live ? ' Einzelne Spielformen nimmst du beim Spiel mit „Nur zum Spaß“ heraus.' : ''}</p>`;
  if (bare) return chips;
  return `<div class="md-home-section">Zählt im Cup</div>
  <article class="md-home-card">
    ${chips}
  </article>`;
}

function cupAfterPick() {
  saveCupState();
  if (typeof renderRoundsView === 'function') renderRoundsView();
  cupAfterRoundChange();
}

function cupToggleRound(roundId, code) {
  const r = typeof scoredRounds !== 'undefined' ? scoredRounds.find(x => x.id === roundId && (x.status === 'done' || x.status === 'active')) : null;
  if (!r) return;
  const st = loadCupStore();
  const now = new Set(cupRoundCups(r).filter(x => x.on).map(x => x.cup.code));
  if (now.has(code)) now.delete(code); else now.add(code);
  st.picks[roundId] = [...now];
  cupAfterPick();
}

function cupResetRound(roundId) {
  delete loadCupStore().picks[roundId];
  cupAfterPick();
}

function cupDefaultName() {
  return typeof userProfile !== 'undefined' && userProfile.n && typeof profileFirstName === 'function' ? profileFirstName(userProfile.n) : '';
}

async function cupSync(quiet, cup) {
  const s = cup || loadCupState();
  if (!cupConfigured() || !s.code || cupUi.busy) return;
  cupUi.busy = true;
  cupUi.error = '';
  cupRerender();
  try {
    const plan = cupSyncPlan(cupOwnEntries(s), s.sent);
    for (const d of plan.remove) {
      await cupRpc('cup_delete', { p_code: s.code, p_device: s.device, p_key: d.key });
      if (!d.keep) delete s.sent[d.roundId];
    }
    for (const u of plan.upload) {
      // 'exists' = ein Freund hat dieselbe Runde schon eingetragen; sie zählt dann über seinen Eintrag
      await cupRpc('cup_submit', { p_code: s.code, p_device: s.device, p_key: u.key, p_payload: u.payload });
      s.sent[u.roundId] = { k: u.key, h: u.h };
    }
    let rows = await cupRpc('cup_rounds', { p_code: s.code, p_device: s.device });
    // Hat ein Freund seinen Eintrag einer gemeinsamen Runde gelöscht, springt meiner ein
    const have = new Set((Array.isArray(rows) ? rows : []).map(x => x.key));
    const missing = plan.all.filter(e => s.sent[e.roundId] && !have.has(e.key));
    if (missing.length) {
      for (const e of missing) await cupRpc('cup_submit', { p_code: s.code, p_device: s.device, p_key: e.key, p_payload: e.payload });
      rows = await cupRpc('cup_rounds', { p_code: s.code, p_device: s.device });
    }
    s.entries = Array.isArray(rows) ? rows.map(x => ({ key: x.key, payload: x.payload, mine: !!x.mine })) : [];
    s.syncedAt = new Date().toISOString();
    saveCupState();
    if (!quiet) showToast('Cup aktualisiert.', 2000);
  } catch (e) {
    // Fehler nur zeigen, wenn es der angezeigte Cup ist (die anderen gleichen still im Hintergrund ab)
    if (s === loadCupState()) cupUi.error = navigator.onLine === false ? 'Offline – du siehst den letzten Stand.' : 'Abgleich hat nicht geklappt. Später nochmal versuchen.';
    saveCupState();
  } finally {
    cupUi.busy = false;
    cupRerender();
  }
}

// Beim Öffnen der Cups-Seite abgleichen, höchstens alle 2 Minuten
function cupMaybeAutoSync() {
  const s = loadCupState();
  if (!cupConfigured() || !s.code || cupUi.busy || cupUi.error || navigator.onLine === false) return;
  if (s.syncedAt && Date.now() - Date.parse(s.syncedAt) < 120000) return;
  setTimeout(() => cupSync(true), 0);
}

// Alle Cups nacheinander abgleichen (der angezeigte zuerst)
async function cupSyncAll() {
  const st = loadCupStore();
  const shown = loadCupState();
  for (const c of [shown, ...st.cups.filter(x => x !== shown)]) {
    if (c.code && st.cups.includes(c)) await cupSync(true, c);
  }
}

// Nach einer beendeten oder geänderten Runde still im Hintergrund abgleichen – in jedem Cup
function cupAfterRoundChange() {
  if (cupConfigured() && loadCupStore().cups.length) setTimeout(() => cupSyncAll(), 300);
}

function cupOpenForm(kind) {
  cupUi.form = kind;
  cupUi.error = '';
  if (kind === 'rename') {
    const s = loadCupState();
    cupUi.pending = { names: cupNamesFromEntries(cupApplyAlias(s.entries, cupAlias(s))), pick: s.me };
  } else if (kind !== 'pick') cupUi.pending = null;
  cupRerender();
}

function cupFormVal(id) {
  return (document.getElementById(id) || {}).value || '';
}

// Name aus der Liste antippen: übernimmt ihn ins Feld (ohne neu zu zeichnen, damit Eingaben bleiben)
function cupPickName(i) {
  const p = cupUi.pending;
  if (!p || !p.names[i]) return;
  p.pick = p.names[i];
  const input = document.getElementById('cupMe');
  if (input) input.value = p.pick;
  document.querySelectorAll('.cup-name-chip').forEach((el, j) => {
    el.classList.toggle('on', j === i);
    el.setAttribute('aria-pressed', String(j === i));
  });
}

async function cupSubmitForm() {
  const kind = cupUi.form;
  const me = cupCleanName(cupFormVal('cupMe'), 24);
  const year = localDateKey().slice(0, 4);
  const cupName = cupCleanName(cupFormVal('cupName'), 40) || `Cup ${year}`;
  const code = cupCleanCode(cupFormVal('cupCode'));
  if (kind !== 'join' && !me) { cupUi.error = 'Wähle deinen Namen oder gib ihn ein – so, wie deine Freunde dich als Mitspieler eintragen.'; cupRerender(); return; }
  if (kind === 'rename') {
    const s = loadCupState();
    if (cupNameKey(me) !== cupNameKey(s.me) || me !== s.me) {
      // v4.179.0: Nur Vorname ↔ voller Name („Peter“ → „Peter Mühleder“): deine nachgetragenen Spiele und die
      // Anzeige ziehen mit. Ein ganz anderer Name (z. B. vertippt beim Beitreten) führt nichts zusammen.
      const a = cupNameKey(s.me), b = cupNameKey(me);
      if (a && a !== b && (b.startsWith(`${a} `) || a.startsWith(`${b} `))) cupMergeInto(s, s.me, me);
      s.me = me;
      s.syncedAt = null;
      saveCupState();
      showToast(`Du spielst jetzt als ${me}.`);
    }
    cupUi.form = null;
    cupUi.pending = null;
    await cupSync(true);
    return;
  }
  cupUi.busy = true;
  cupUi.error = '';
  cupRerender();
  try {
    if (kind === 'join') {
      // Schritt 1: Cup suchen und die Namen auslesen, die dort schon vorkommen
      if (code.length !== 8) throw new Error('notfound');
      const known = loadCupStore().cups.find(c => c.code === code);
      if (known) {
        cupUi.busy = false;
        cupSwitch(code);
        showToast(`Du bist schon im Cup „${known.name}“.`);
        return;
      }
      if (loadCupStore().cups.length >= CUP_MAX) throw new Error('full');
      const info = await cupRpc('cup_info', { p_code: code });
      if (!info) throw new Error('notfound');
      const rows = await cupRpc('cup_rounds', { p_code: info.code, p_device: loadCupState().device });
      const names = cupNamesFromEntries(Array.isArray(rows) ? rows : []);
      cupUi.pending = { info, names, pick: cupGuessName(names, typeof userProfile !== 'undefined' ? userProfile.n : '') };
      cupUi.form = 'pick';
      cupUi.busy = false;
      cupRerender();
      return;
    }
    const st = loadCupStore();
    if (st.cups.length >= CUP_MAX) throw new Error('full');
    const info = kind === 'create' ? await cupRpc('cup_create', { p_name: cupName, p_season: Number(year) }) : cupUi.pending.info;
    let c = st.cups.find(x => x.code === info.code);
    if (!c) {
      c = cupWithDevice({ code: info.code, name: info.name, season: info.season, me, sent: {}, alias: {}, manual: {}, entries: [], syncedAt: null });
      st.cups.push(c);
    }
    st.active = c.code;
    Object.assign(cupUi, { logOpen: false, logAll: false });
    saveCupState();
    cupUi.form = null;
    cupUi.pending = null;
    cupUi.busy = false;
    showToast(kind === 'create' ? `Cup gegründet – Code ${info.code}` : `Du bist im Cup „${info.name}“.`);
    await cupSync(true);
  } catch (e) {
    cupUi.busy = false;
    cupUi.error = e.message === 'notfound' ? 'Diesen Cup-Code gibt es nicht. Bitte prüfen.'
      : e.message === 'full' ? `Du bist schon in ${CUP_MAX} Cups – verlass zuerst einen.`
      : 'Das hat nicht geklappt. Bist du online?';
    cupRerender();
  }
}

// Zuordnung setzen: to = Cup-Name oder der eigene Name (= eigener Spieler im Cup)
function cupSetAlias(i, j) {
  const s = loadCupState();
  const m = (cupUi.matches || [])[i];
  if (!m) return;
  if (!s.alias || typeof s.alias !== 'object') s.alias = {};
  s.alias[m.key] = j < 0 ? m.name : m.options[j];
  saveCupState();
  cupUi.matches = cupNameMatches(playedRounds(), s.season, s.me, s.entries, cupAlias(s));
  cupRerender();
}

// Vorschlag „dieselbe Person?“ beantworten (v4.179.0): how = 'long' | 'short' | 'no'
async function cupMergeNames(i, how) {
  const s = loadCupState();
  const m = cupMergeSuggestions(cupApplyAlias(s.entries, cupAlias(s)), s.distinct)[i];
  if (!m) return;
  if (how === 'no') {
    s.distinct = [...(Array.isArray(s.distinct) ? s.distinct : []), m.key];
    saveCupState();
    cupRerender();
    return;
  }
  const [from, to] = how === 'short' ? [m.long, m.short] : [m.short, m.long];
  cupMergeInto(s, from, to);
  saveCupState();
  showToast(`Zusammengeführt: ${to}`);
  await cupSync(true);
}

function cupOpenNames() {
  const s = loadCupState();
  cupUi.matches = cupNameMatches(playedRounds(), s.season, s.me, s.entries, cupAlias(s));
  cupUi.form = 'names';
  cupUi.error = '';
  cupRerender();
}

async function cupCloseNames() {
  cupUi.form = null;
  cupUi.matches = null;
  await cupSync(true);
}

function cupNamesFormHtml(err, busy) {
  const list = cupUi.matches || [];
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">link</span>Namen zuordnen</div>
    <p class="sc-hint" style="margin: 0;">Diese Mitspieler heißen auf deinem Handy anders als bei den anderen im Cup. Tipp an, wer gemeint ist – sonst stehen sie zweimal in der Tabelle und gemeinsame Runden zählen doppelt. Deine Runden am Handy bleiben, wie sie sind.</p>
    ${list.length ? list.map((m, i) => `<div style="display: flex; flex-direction: column; gap: 0.35rem;">
      <div class="md-today-label">Bei dir „${escRound(m.name)}“ – im Cup:</div>
      <div class="sc-chips" role="group" aria-label="${escRound(m.name)} zuordnen" style="justify-content: flex-start; flex-wrap: wrap;">
        ${m.options.map((n, j) => {
          const on = !m.open && cupNameKey(m.to) === cupNameKey(n);
          return `<button type="button" class="sc-chip ${on ? 'on' : ''}" aria-pressed="${on}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupSetAlias(${i}, ${j})">${escRound(n)}</button>`;
        }).join('')}
        <button type="button" class="sc-chip ${!m.open && cupNameKey(m.to) === m.key ? 'on' : ''}" aria-pressed="${!m.open && cupNameKey(m.to) === m.key}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupSetAlias(${i}, -1)">Eigener Spieler</button>
      </div>
    </div>`).join('') : '<p class="cup-text" style="margin: 0;">Alle deine Mitspieler passen zu den Namen im Cup.</p>'}
    ${err}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupCloseNames()"${busy}><span>Fertig</span></button>
    </div>
  </article>`;
}

// Stand direkt in WhatsApp öffnen (App am Handy, WhatsApp Web am Computer)
function cupShareWhatsApp() {
  const s = loadCupState();
  if (!s.code) return;
  const day = d => { const [, m, dd] = d.split('-'); return `${dd}.${m}.`; };
  const text = cupStandingsText(s, day, location.origin + location.pathname);
  const win = window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  if (win) { try { win.opener = null; } catch (e) { /* egal */ } return; }
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('WhatsApp ging nicht auf – Text ist kopiert, einfach einfügen.')).catch(() => {});
}

function cupShareCode() {
  const s = loadCupState();
  if (!s.code) return;
  const url = location.origin + location.pathname;
  const text = `Mach mit beim „${s.name}“ im Golf Pocket Trainer!\nSpielen → Cups → Beitreten, Code: ${s.code}\n${url}`;
  if (navigator.share) navigator.share({ title: s.name, text }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('Einladung kopiert.')).catch(() => showToast(`Cup-Code: ${s.code}`));
  else showToast(`Cup-Code: ${s.code}`);
}

async function cupLeave() {
  const s = loadCupState();
  if (!s.code) return;
  const mine = Object.keys(s.sent).length;
  // Mit Konto (v4.188.0) verlässt du den Cup auf allen deinen Geräten
  const note = typeof accountSyncNote === 'function' ? accountSyncNote() : '';
  const removeToo = mine && window.confirm(`Cup „${s.name}“ verlassen.\n\nSollen auch deine ${mine} eingetragenen Runden aus dem Cup gelöscht werden?\nOK = löschen, Abbrechen = drin lassen.${note}`);
  if (!removeToo && !window.confirm(`Cup „${s.name}“ wirklich verlassen?${note}`)) return;
  if (removeToo) {
    try {
      for (const id of Object.keys(s.sent)) await cupRpc('cup_delete', { p_code: s.code, p_device: s.device, p_key: s.sent[id].k });
    } catch (e) {
      showToast('Löschen hat nicht geklappt – bist du online?');
      return;
    }
  }
  const st = loadCupStore();
  st.cups = st.cups.filter(c => c !== s);
  Object.values(st.picks).forEach(list => { const i = list.indexOf(s.code); if (i >= 0) list.splice(i, 1); });
  st.active = st.cups.length ? st.cups[0].code : '';
  Object.assign(cupUi, { form: null, logOpen: false, logAll: false, error: '' });
  saveCupState();
  showToast(st.cups.length ? `Cup verlassen. Angezeigt wird jetzt „${st.cups[0].name}“.` : 'Cup verlassen.');
  cupRerender();
}

function cupNameFieldHtml(names, pick, label) {
  const value = pick || cupDefaultName();
  return `${names.length ? `<div class="md-today-label">${label}</div>
    <div class="sc-chips" role="group" aria-label="${label}" style="justify-content: flex-start; flex-wrap: wrap;">${names.map((n, i) => {
      const on = cupNameKey(n) === cupNameKey(pick);
      return `<button type="button" class="sc-chip cup-name-chip ${on ? 'on' : ''}" aria-pressed="${on}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupPickName(${i})">${escRound(n)}</button>`;
    }).join('')}</div>
    <label class="md-today-label" for="cupMe">Nicht dabei? Dann deinen Namen eingeben</label>` : '<label class="md-today-label" for="cupMe">Dein Name im Cup</label>'}
    <input id="cupMe" class="sc-input" maxlength="24" autocomplete="off" value="${escRound(value)}" placeholder="z. B. Peter">`;
}

function cupFormHtml(err, busy) {
  const kind = cupUi.form;
  const p = cupUi.pending || { names: [], pick: '' };
  const year = localDateKey().slice(0, 4);
  const btn = { create: 'Cup gründen', join: 'Weiter', pick: 'Beitreten', rename: 'Speichern' }[kind];
  let body;
  if (kind === 'join') {
    body = `<label class="md-today-label" for="cupCode">Cup-Code</label>
      <input id="cupCode" class="sc-input" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="8 Zeichen" style="text-transform: uppercase; letter-spacing: 0.1em;">
      <p class="sc-hint" style="margin: 0;">Im nächsten Schritt zeigt die App, wer im Cup schon eingetragen ist – du tippst einfach auf deinen Namen.</p>`;
  } else if (kind === 'create') {
    body = `${cupNameFieldHtml([], '', '')}
      <label class="md-today-label" for="cupName">Name des Cups</label>
      <input id="cupName" class="sc-input" maxlength="40" autocomplete="off" placeholder="z. B. Freitagsrunde ${year}">
      <p class="sc-hint" style="margin: 0;">Nimm denselben Namen, mit dem dich deine Freunde als Mitspieler eintragen.</p>`;
  } else {
    body = `${kind === 'pick' ? `<div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">groups</span>${escRound(p.info.name)}</div>` : ''}
      ${cupNameFieldHtml(p.names, p.pick, 'Wer bist du?')}
      <p class="sc-hint" style="margin: 0;">${p.names.length ? 'Die Namen kommen aus den Spielen, die im Cup schon eingetragen sind. Tipp auf deinen, dann zählen deine Runden für denselben Spieler.' : 'Im Cup ist noch nichts eingetragen. Nimm den Namen, mit dem dich deine Freunde als Mitspieler eintragen.'}</p>`;
  }
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    ${body}
    ${err}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" style="flex: 2 1 auto;" onclick="cupSubmitForm()"${busy}><span>${cupUi.busy ? 'Moment …' : btn}</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupOpenForm(null)"${busy}><span>Abbrechen</span></button>
    </div>
  </article>`;
}

function cupOpenManual() {
  const s = loadCupState();
  const today = localDateKey();
  cupUi.manual = {
    date: today.startsWith(String(s.season)) ? today : `${s.season}-12-31` < today ? `${s.season}-12-31` : `${s.season}-01-01`,
    course: '', label: CUP_MANUAL_LABELS[0], team: false, result: '',
    players: [{ n: s.me, side: 0, win: false }]
  };
  cupUi.form = 'manual';
  cupUi.error = '';
  cupRerender();
}

function cupManualSet(field, value) {
  const m = cupUi.manual;
  if (!m) return;
  m[field] = value;
  if (field === 'label' && CUP_TEAM_LABELS.includes(value)) m.team = true;
  if (field === 'label' && CUP_SOLO_LABELS.includes(value)) m.team = false;
  if (cupUi.error) { cupUi.error = ''; cupRerender(); return; }
  if (field === 'team' || field === 'result' || field === 'label') cupRerender();
}

function cupManualToggle(name) {
  const m = cupUi.manual;
  if (!m) return;
  cupUi.error = '';
  const i = m.players.findIndex(p => cupNameKey(p.n) === cupNameKey(name));
  if (i >= 0) m.players.splice(i, 1);
  else m.players.push({ n: name, side: m.players.filter(p => p.side === 0).length > m.players.filter(p => p.side === 1).length ? 1 : 0, win: false });
  cupRerender();
}

function cupManualAdd() {
  const input = document.getElementById('cupManualNew');
  const n = cupCleanName(input && input.value, 24);
  if (!n || !cupUi.manual) return;
  if (!cupUi.manual.players.some(p => cupNameKey(p.n) === cupNameKey(n))) cupManualToggle(n);
}

function cupManualPlayer(i, field) {
  const p = cupUi.manual && cupUi.manual.players[i];
  if (!p) return;
  cupUi.error = '';
  if (field === 'win') {
    // zu dritt: Sieger? → Sieger → Zweiter → Sieger?
    if (cupUi.manual.players.length === 3 && !cupUi.manual.team) {
      if (p.win) { p.win = false; p.second = true; } else if (p.second) p.second = false; else p.win = true;
      if (p.second) cupUi.manual.players.forEach(o => { if (o !== p) o.second = false; });
    } else { p.win = !p.win; p.second = false; }
  } else p.side = p.side ? 0 : 1;
  cupRerender();
}

async function cupSaveManual() {
  const s = loadCupState();
  const res = cupManualPayload(cupUi.manual, s.season);
  if (res.error) { cupUi.error = res.error; cupRerender(); return; }
  const used = (s.entries || []).map(e => e.key).concat(cupManualEntries(s).map(e => e.key));
  if (used.includes(res.base) && !window.confirm('Für diesen Tag und diese Spieler ist schon ein Ergebnis im Cup.\n\nWar das ein weiteres Spiel? Dann OK – sonst Abbrechen, damit nichts doppelt zählt.')) return;
  if (!s.manual || typeof s.manual !== 'object') s.manual = {};
  s.manual[`m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`] = { key: cupFreeKey(res.base, used), payload: res.payload };
  saveCupState();
  cupUi.form = null;
  cupUi.manual = null;
  showToast('Ergebnis eingetragen.');
  await cupSync(true);
}

async function cupDeleteManual(key) {
  const s = loadCupState();
  const id = Object.keys(s.manual || {}).find(k => s.manual[k].key === key);
  if (!id || !window.confirm('Nachgetragenes Ergebnis aus dem Cup löschen?')) return;
  delete s.manual[id];
  saveCupState();
  await cupSync(true);
}

function cupManualFormHtml(err, busy) {
  const s = loadCupState();
  const m = cupUi.manual;
  const chosen = new Set(m.players.map(p => cupNameKey(p.n)));
  const names = cupNamesFromEntries(cupApplyAlias(s.entries, cupAlias(s)));
  if (!names.some(n => cupNameKey(n) === cupNameKey(s.me))) names.unshift(s.me);
  m.players.forEach(p => { if (!names.some(n => cupNameKey(n) === cupNameKey(p.n))) names.push(p.n); });
  const courses = typeof COURSE_PRESETS !== 'undefined' ? COURSE_PRESETS.map(c => c.name) : [];
  const chip = (on, label, click, extra = '') => `<button type="button" class="sc-chip ${on ? 'on' : ''}" aria-pressed="${on}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="${click}"${extra}>${label}</button>`;
  const trio = !m.team && m.players.length === 3;
  const playerRows = m.players.map((p, i) => `<div class="cup-man-row">
      <span class="cup-man-name">${escRound(p.n)}</span>
      ${m.team
        ? `<button type="button" class="sc-chip cup-team ${p.side ? 'cup-team-b' : 'on'}" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupManualPlayer(${i}, 'side')" aria-label="${escRound(p.n)}: ${p.side ? 'Team B' : 'Team A'}, antippen wechselt">${p.side ? 'Team B' : 'Team A'}</button>`
        : chip(p.win || (trio && p.second), p.win ? '🏆 Sieger' : trio && p.second ? '🥈 Zweiter' : 'Sieger?', `cupManualPlayer(${i}, 'win')`)}
    </div>`).join('');
  return `<div class="md-home-section">Gemeinsamer Cup</div>
  <article class="md-home-card">
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">edit_note</span>Ergebnis nachtragen</div>
    <p class="sc-hint" style="margin: 0;">Für Spiele, die nicht mit der App gezählt wurden. Gewertet wird nur, wer gewonnen hat.</p>
    <div class="cup-man-grid">
      <label class="md-today-label" for="cupManDate">Datum</label>
      <input id="cupManDate" class="sc-input" type="date" min="${s.season}-01-01" max="${s.season}-12-31" value="${escRound(m.date)}" onchange="cupManualSet('date', this.value)">
      <label class="md-today-label" for="cupManCourse">Platz</label>
      <input id="cupManCourse" class="sc-input" list="cupManCourses" maxlength="60" autocomplete="off" placeholder="z. B. GC Regau" value="${escRound(m.course)}" oninput="cupManualSet('course', this.value)">
      <datalist id="cupManCourses">${courses.map(n => `<option value="${escRound(n)}"></option>`).join('')}</datalist>
      <label class="md-today-label" for="cupManLabel">Spielform</label>
      <select id="cupManLabel" class="sc-input" onchange="cupManualSet('label', this.value)">${CUP_MANUAL_LABELS.map(l => `<option${l === m.label ? ' selected' : ''}>${escRound(l)}</option>`).join('')}</select>
    </div>
    <div class="sc-chips" role="group" aria-label="Wertung" style="justify-content: flex-start;">
      ${chip(!m.team, 'Jeder für sich', "cupManualSet('team', false)")}
      ${chip(m.team, 'Zwei Teams', "cupManualSet('team', true)")}
    </div>
    <div class="md-today-label">Wer hat mitgespielt?</div>
    <div class="sc-chips" role="group" aria-label="Spieler wählen" style="justify-content: flex-start; flex-wrap: wrap;">
      ${names.map(n => chip(chosen.has(cupNameKey(n)), escRound(n), `cupManualToggle(${escRound(JSON.stringify(n))})`)).join('')}
    </div>
    <div style="display: flex; gap: 0.5rem;">
      <input id="cupManualNew" class="sc-input" maxlength="24" autocomplete="off" placeholder="Weiterer Name" onkeydown="if (event.key === 'Enter') cupManualAdd()">
      <button type="button" class="md-tonal-btn" style="flex: none;" onclick="cupManualAdd()"><span class="material-symbols-rounded" style="font-size: 18px;">person_add</span><span>Dazu</span></button>
    </div>
    ${m.players.length ? `<div class="md-today-label">${m.team ? 'Teams einteilen (antippen wechselt)' : trio ? 'Wer hat gewonnen? (nochmal tippen = Zweiter, bekommt ½)' : 'Wer hat gewonnen? (mehrere = geteilt)'}</div><div class="cup-man-list">${playerRows}</div>` : ''}
    ${m.team ? `<div class="md-today-label">Ergebnis</div>
    <div class="sc-chips" role="group" aria-label="Ergebnis" style="justify-content: flex-start; flex-wrap: wrap;">
      ${chip(m.result === 'a', 'Team A gewinnt', "cupManualSet('result', 'a')")}
      ${chip(m.result === 'b', 'Team B gewinnt', "cupManualSet('result', 'b')")}
      ${chip(m.result === 'draw', 'Unentschieden', "cupManualSet('result', 'draw')")}
    </div>` : ''}
    ${err}
    <div class="md-home-btns">
      <button type="button" class="md-filled-btn" style="flex: 2 1 auto;" onclick="cupSaveManual()"${busy}><span>Eintragen</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupUi.manual = null; cupOpenForm(null)"${busy}><span>Abbrechen</span></button>
    </div>
  </article>`;
}

const CUP_LOG_SHORT = 5;

function cupToggleLog(what) {
  if (what === 'all') cupUi.logAll = !cupUi.logAll;
  else { cupUi.logOpen = !cupUi.logOpen; if (!cupUi.logOpen) cupUi.logAll = false; }
  cupRerender();
}

function cupGameLogHtml(s) {
  const log = cupGameLog(cupApplyAlias(s.entries, cupAlias(s)), s.season);
  if (!log.length) return '';
  const meKey = cupNameKey(s.me);
  const nm = n => (cupNameKey(n) === meKey ? `<b>${escRound(n)}</b>` : escRound(n));
  const day = d => (typeof formatRoundDate === 'function' ? formatRoundDate(d) : d);
  const shown = cupUi.logAll ? log : log.slice(0, CUP_LOG_SHORT);
  const toggle = `<button type="button" class="cup-log-toggle" aria-expanded="${!!cupUi.logOpen}" onclick="cupToggleLog()">
      <span class="material-symbols-rounded" aria-hidden="true">${cupUi.logOpen ? 'expand_less' : 'expand_more'}</span>
      <span>Spiele im Cup (${log.length})</span>
    </button>`;
  if (!cupUi.logOpen) return toggle;
  return `${toggle}
    <ol class="cup-log">${shown.map(g => `<li>
      <div class="cup-log-head"><span>${escRound(day(g.date))} · ${escRound(g.course)}</span>${g.mine ? `<span class="cup-log-mine">${g.manual ? 'von dir nachgetragen' : 'von dir'}</span>` : g.manual ? '<span class="cup-log-mine">nachgetragen</span>' : ''}</div>
      <div class="cup-log-game">${escRound(g.label)}</div>
      <div class="cup-log-res">${g.draw
        ? `<span class="material-symbols-rounded" aria-hidden="true">handshake</span><span>Unentschieden: ${g.winners.map(nm).join(', ')}</span>`
        : `<span class="material-symbols-rounded filled" aria-hidden="true">emoji_events</span><span>${g.winners.map(nm).join(g.team ? ' &amp; ' : ', ')}${g.winners.length > 1 && !g.team ? ' <span class="cup-log-rest">(geteilt)</span>' : ''}${g.others.length ? ` <span class="cup-log-rest">vor ${g.others.map(nm).join(', ')}</span>` : ''}</span>`}</div>
      ${g.mine && g.manual ? `<button type="button" class="cup-link" style="align-self: flex-start; font-size: 0.8rem;" onclick="cupDeleteManual(${escRound(JSON.stringify(g.key))})">löschen</button>` : ''}
    </li>`).join('')}</ol>
    ${log.length > CUP_LOG_SHORT ? `<button type="button" class="cup-link" style="align-self: flex-start;" onclick="cupToggleLog('all')">${cupUi.logAll ? 'Weniger anzeigen' : `Alle ${log.length} anzeigen`}</button>` : ''}`;
}

// Umschalter zwischen den Cups (ab zwei Cups)
function cupSwitcherHtml(st, s) {
  if (st.cups.length < 2) return '';
  return `<div class="sc-chips cup-switch" role="tablist" aria-label="Deine Cups">${st.cups.map(c => {
    const on = c === s;
    return `<button type="button" role="tab" class="sc-chip ${on ? 'on' : ''}" aria-selected="${on}" onclick="cupSwitch('${escRound(c.code)}')">${escRound(c.name)}</button>`;
  }).join('')}</div>`;
}

function cupCardHtml() {
  if (!cupConfigured()) return '';
  const st = loadCupStore();
  const s = loadCupState();
  const multi = st.cups.length > 1;
  const head = `<div class="md-home-section">${multi ? `Gemeinsame Cups (${st.cups.length})` : 'Gemeinsamer Cup'}</div>`;
  const err = cupUi.error ? `<p class="sc-hint" style="margin: 0; color: var(--md-sys-color-error);">${escRound(cupUi.error)}</p>` : '';
  const busy = cupUi.busy ? ' disabled' : '';
  if (['join', 'create', 'pick'].includes(cupUi.form)) return cupFormHtml(err, busy);
  // Einladungen von Golffreunden mit Konto (v4.177.0, js/friends-online.js)
  const invites = typeof foInvitesHtml === 'function' ? foInvitesHtml() : '';
  if (typeof foRefresh === 'function') setTimeout(() => foRefresh(false), 0);
  if (!s.code || cupUi.form === 'add') {
    const adding = !!s.code;
    return `${head}
    <article class="md-home-card">
      ${invites}
      ${adding ? `<div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">add_circle</span>Weiterer Cup</div>
      <p class="cup-text" style="margin: 0;">Du kannst in bis zu ${CUP_MAX} Cups gleichzeitig sein, z. B. einer mit der Freitagsrunde und einer mit dem Club. Eine Runde kommt in jeden Cup, in dem einer deiner Mitspieler vorkommt.</p>`
        : `<p class="cup-text" style="margin: 0;">Spielt mit Freunden einen Cup, bei dem alle denselben Stand sehen. Jeder trägt seine Runden ein, doppelt gezählte Runden werden erkannt.</p>
      <details class="cup-privacy"><summary>Was wird gespeichert?</summary><p class="sc-hint" style="margin: 0.35rem 0 0;">Datum, Platzname, Spielernamen und Platzierungen deiner Spiele dieser Saison – online, für alle im Cup. Keine Schläge, kein Handicap, kein Standort. Ohne Cup sehen die anderen nichts davon.</p></details>`}
      ${st.cups.length >= CUP_MAX ? `<p class="sc-hint" style="margin: 0;">Du bist schon in ${CUP_MAX} Cups – verlass zuerst einen.</p>` : ''}
      <div class="md-home-btns" style="flex-wrap: wrap;">
        <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupOpenForm('join')"${st.cups.length >= CUP_MAX ? ' disabled' : ''}><span class="material-symbols-rounded" style="font-size: 18px;">group_add</span><span>Beitreten</span></button>
        <button type="button" class="md-tonal-btn" style="flex: 1 1 auto;" onclick="cupOpenForm('create')"${st.cups.length >= CUP_MAX ? ' disabled' : ''}><span class="material-symbols-rounded" style="font-size: 18px;">add</span><span>Cup gründen</span></button>
        ${adding ? '<button type="button" class="md-text-btn" style="flex: 1 1 100%;" onclick="cupOpenForm(null)"><span>Abbrechen</span></button>' : ''}
      </div>
    </article>`;
  }
  if (cupUi.form === 'rename') return cupFormHtml(err, busy);
  if (cupUi.form === 'names') return cupNamesFormHtml(err, busy);
  if (cupUi.form === 'manual' && cupUi.manual) return cupManualFormHtml(err, busy);
  const others = (s.entries || []).some(e => !e.mine);
  const openNames = others ? cupNameMatches(playedRounds(), s.season, s.me, s.entries, cupAlias(s)).filter(m => m.open) : [];
  const view = cupApplyAlias(s.entries, cupAlias(s));
  const y = cupStandings(view, s.me, s.season);
  const merges = cupMergeSuggestions(view, s.distinct);
  const diffs = others ? cupResultConflicts(cupOwnEntries(s), s.entries, cupAlias(s), s.okdiff) : [];
  const medal = ['🥇', '🥈', '🥉'];
  const rec = d => `${d.w}–${d.h}–${d.l}`;
  const synced = s.syncedAt ? new Date(s.syncedAt).toLocaleString('de-AT', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const multiHint = multi ? (y.rounds
    ? ' Bei mehreren Cups kommt eine Runde hierher, wenn einer deiner Mitspieler in diesem Cup vorkommt.'
    : ' Bei mehreren Cups kommt eine Runde hierher, sobald einer deiner Mitspieler in diesem Cup vorkommt – also wenn ein Freund beitritt und spielt oder du ein Ergebnis mit ihm nachträgst.') : '';
  return `${head}
  <article class="md-home-card">
    ${invites}
    ${cupSwitcherHtml(st, s)}
    <div class="cup-kicker"><span class="material-symbols-rounded filled" aria-hidden="true">groups</span>${escRound(s.name)}${String(s.name).includes(String(s.season)) ? '' : ` · ${s.season}`}</div>
    <div class="md-today-label">Code <b style="letter-spacing: 0.1em;">${escRound(s.code)}</b> · du spielst als <b>${escRound(s.me)}</b> <button type="button" class="cup-link" onclick="cupOpenForm('rename')">ändern</button> · ${y.rounds} ${y.rounds === 1 ? 'Spiel' : 'Spiele'}</div>
    ${cupSeasonNoteHtml(st, s, y)}
    ${merges.map((m, i) => `<div class="cup-merge" role="group" aria-label="Doppelte Namen">
      <p class="cup-text" style="margin: 0;"><b>${escRound(m.short)}</b> und <b>${escRound(m.long)}</b> – dieselbe Person?</p>
      <div class="sc-chips" style="justify-content: flex-start; flex-wrap: wrap;">
        <button type="button" class="sc-chip on" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupMergeNames(${i}, 'long')">Ja, als „${escRound(m.long)}“</button>
        <button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupMergeNames(${i}, 'short')">Ja, als „${escRound(m.short)}“</button>
        <button type="button" class="sc-chip" style="flex: 0 1 auto; padding: 0 0.85rem;" onclick="cupMergeNames(${i}, 'no')">Nein, zwei Spieler</button>
      </div>
    </div>`).join('')}
    ${y.rows.length ? `<div class="sc-table-wrap"><table class="sc-table sc-lb">
      <tr><th>#</th><th style="text-align: left;">Spieler</th><th>Spiele</th><th title="Siege – geteilt – Niederlagen">S–U–N</th><th>Punkte</th></tr>
      ${y.rows.map(x => `<tr${x.me ? ' class="me"' : ''}>
        <td>${x.rank <= 3 && x.pts ? medal[x.rank - 1] : x.rank}</td>
        <td style="text-align: left; overflow-wrap: anywhere;">${x.me ? `<b>${escRound(x.name)}</b>` : escRound(x.name)}</td>
        <td>${x.rounds}</td>
        <td>${rec(x)}</td>
        <td><b>${formatHalf(x.pts) || '0'}</b></td>
      </tr>`).join('')}
    </table></div>` : `<p class="cup-text" style="margin: 0;">Noch keine Spiele im Cup. Beende eine Runde mit Mitspielern – sie wird automatisch eingetragen.</p>`}
    ${openNames.length ? `<div class="cup-names-note">
      <span class="material-symbols-rounded" aria-hidden="true">help</span>
      <span>${openNames.length === 1 ? `„${escRound(openNames[0].name)}“ kommt` : `${openNames.length} deiner Mitspieler kommen`} bei den anderen im Cup nicht vor. Gleicher Spieler mit anderem Namen?</span>
      <button type="button" class="md-filled-btn" onclick="cupOpenNames()"><span>Zuordnen</span></button>
    </div>` : ''}
    ${diffs.map(d => `<div class="cup-names-note cup-diff" role="group" aria-label="Abweichendes Ergebnis">
      <span class="material-symbols-rounded" aria-hidden="true">rule</span>
      <span><b>${escRound(formatRoundDate(d.date))} · ${escRound(d.course)}:</b> Im Cup zählt ${d.who ? `der Eintrag von ${escRound(d.who)}` : 'der Eintrag eines Mitspielers'}${d.theirs ? ` (Sieger: ${escRound(d.theirs)})` : ''}, bei dir steht ein anderes Ergebnis${d.mine ? ` (Sieger: ${escRound(d.mine)})` : ''}. Stimmt deines, bitte ${d.who ? escRound(d.who) : 'ihn'}, die Runde zu korrigieren – sein Eintrag ändert sich dann von selbst. Stimmt seines, tipp auf „Passt so“.</span>
      <button type="button" class="md-text-btn" onclick="cupDiffOk('${escRound(d.key)}')"><span>Passt so</span></button>
    </div>`).join('')}
    ${cupGameLogHtml(s)}
    <p class="sc-hint" style="margin: 0;">Spielt ihr zusammen und zählen mehrere mit, wird die Runde nur einmal gewertet.${multiHint}${synced ? ` Stand: ${synced}.` : ''}</p>
    ${typeof foCupInviteHtml === 'function' ? foCupInviteHtml(s) : ''}
    ${err}
    <div class="md-home-btns" style="flex-wrap: wrap;">
      <button type="button" class="md-filled-btn" style="flex: 1 1 auto;" onclick="cupSync()"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">sync</span><span>${cupUi.busy ? 'Gleicht ab …' : 'Aktualisieren'}</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 100%;" onclick="cupOpenManual()"${busy}><span class="material-symbols-rounded" style="font-size: 18px;">edit_note</span><span>Ergebnis nachtragen</span></button>
      <button type="button" class="md-tonal-btn cup-wa-btn" style="flex: 1 1 100%;" onclick="cupShareWhatsApp()"><span class="material-symbols-rounded" style="font-size: 18px;">chat</span><span>Stand per WhatsApp</span></button>
      <button type="button" class="md-tonal-btn" style="flex: 1 1 100%;" onclick="cupShareCode()"><span class="material-symbols-rounded" style="font-size: 18px;">share</span><span>Freunde einladen</span></button>
    </div>
    <div class="cup-minor-btns">
      <button type="button" class="cup-minor-btn" onclick="cupOpenForm('add')"${busy}><span class="material-symbols-rounded" aria-hidden="true">add</span><span>Weiterer Cup</span></button>
      ${others ? `<button type="button" class="cup-minor-btn" onclick="cupOpenNames()"${busy}><span class="material-symbols-rounded" aria-hidden="true">link</span><span>Namen</span></button>` : ''}
      <button type="button" class="cup-minor-btn cup-minor-quiet" onclick="cupLeave()"${busy}><span class="material-symbols-rounded" aria-hidden="true">logout</span><span>Verlassen</span></button>
    </div>
  </article>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CUP_NEXT_KEY, cupSeasonOver, cupNextOf, cupNextName, cupSeasonCount, cupResultSig, cupResultConflicts, cupUidTag, cupTagNames, cupAutoAlias, cupAliasName, cupApplyAlias, cupMergeSuggestions, cupMergeInto, cupMigrateStore, cupEntriesForCup, CUP_MAX, cupNameKey, cupCleanCode, cupNamesFromEntries, cupGuessName, cupNameMatches, cupGameLog, cupStandingsText, cupManualPayload, cupFixManualTeam, CUP_TEAM_LABELS, cupFreeKey, cupManualEntries, cupEntriesFromRounds, cupStandings, cupSyncPlan };
}
