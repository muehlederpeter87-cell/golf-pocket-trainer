/* Golf Pocket Trainer – Spielformen einer Runde (v4.84.0).
   Zählspiel, Matchplay, Vierball-Bestball, Bestball-Aggregat, Vierer (Foursome), Greensome,
   Texas Scramble und Skins. Spieler 0 bin ich (r.h[].s), 1–3 sind die Mitspieler (r.pl[].s).
   r.fmt = { k: Spielform, t: Team je Spieler (0 = A, 1 = B), gross: true = ohne Vorgabe }.
   Bei Team-Ball-Formen steht der Team-Score beim ersten Spieler des Teams.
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
  { k: 'foursome', label: 'Vierer (Foursome)', short: 'Vierer', icon: 'handshake', desc: 'Ein Ball pro Team, abwechselnd geschlagen. Ihr tragt nur den Team-Score ein.' },
  { k: 'greensome', label: 'Greensome', short: 'Greensome', icon: 'call_split', desc: 'Beide schlagen ab, ihr wählt den besseren Drive und spielt abwechselnd weiter. Ein Team-Score pro Loch.' },
  { k: 'scramble', label: 'Texas Scramble', short: 'Scramble', icon: 'diversity_3', desc: 'Alle schlagen, der beste Ball wird gewählt – von dort spielen wieder alle. Ein Team-Score pro Loch.' },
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

function sanitizeGameFormat(raw, n) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !GAME_MODE_KEYS.includes(raw.k) || raw.k === 'stroke') return null;
  const def = defaultGameTeams(n);
  const t = def.map((d, i) => (Array.isArray(raw.t) && (raw.t[i] === 0 || raw.t[i] === 1) ? raw.t[i] : d));
  t[0] = 0; // ich bin immer in Team A
  return { k: raw.k, t, gross: raw.gross === true };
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

/* Ergebnis der Spielform einer Runde. names: Anzeigenamen je Spieler (Index 0 = ich). */
function gameResult(r, names) {
  const fmt = r.fmt;
  if (!fmt || fmt.k === 'stroke') return null;
  const players = [{ s: r.h.map(x => x.s), hi: r.hi }, ...(r.pl || []).map(p => ({ s: p.s, hi: p.hi }))];
  const n = players.length;
  const nm = (i) => (names && names[i]) || (i ? `Spieler ${i + 1}` : 'Ich');
  const info = gameModeInfo(fmt.k);
  const t = Array.from({ length: n }, (_, i) => (fmt.t && fmt.t[i] === 1 ? 1 : 0));
  const issue = gameSetupIssue(fmt.k, t, n);
  if (issue) return { k: fmt.k, label: info.label, issue };

  const sides = gameSides(fmt.k, t, n);
  const vs = sides.length > 1;
  const teamBall = isTeamBallMode(fmt.k);
  const isTeam = GAME_TEAM_MODES.includes(fmt.k);
  const sideName = (s) => (isTeam ? s.map(nm).join(' & ') : nm(s[0]));
  const chs = players.map(p => gmLib.playerCourseHcp(r, p.hi));
  const net = !fmt.gross && Array.isArray(r.si) && chs.every(c => c !== null);
  const hc = net ? gameHandicaps(fmt.k, chs, sides) : null;
  const si = (i) => (Array.isArray(r.si) ? r.si[i] : null);
  const recPlayer = (p, i) => (net && hc.pp ? gmLib.strokesReceived(hc.pp[p], si(i)) : 0);
  const recSide = (sIdx, i) => (net && hc.sp ? gmLib.strokesReceived(hc.sp[sIdx], si(i)) : 0);
  const gross = (p, i) => { const v = players[p].s[i]; return v === null || v === undefined ? null : v; };
  const moved = (i) => r.status !== 'active' || i < r.cur;
  // Loch fertig: alle haben einen Score – oder man ist schon weitergegangen und jede Seite hat einen
  const holeReady = (i) => {
    const lists = teamBall ? sides.map(s => [s[0]]) : sides;
    if (lists.every(s => s.every(p => gross(p, i) !== null))) return true;
    return moved(i) && lists.every(s => s.some(p => gross(p, i) !== null));
  };
  // Netto-Schläge der Spieler einer Seite auf Loch i (fehlende Scores = null)
  const sideNets = (sIdx, i) => (teamBall
    ? [gross(sides[sIdx][0], i) === null ? null : gross(sides[sIdx][0], i) - recSide(sIdx, i)]
    : sides[sIdx].map(p => (gross(p, i) === null ? null : gross(p, i) - recPlayer(p, i))));
  const bestNet = (arr) => { const v = arr.filter(x => x !== null); return v.length ? Math.min(...v) : null; };

  const strokeList = [];
  if (net) {
    if (hc.sp) sides.forEach((s, j) => { if (hc.sp[j]) strokeList.push(`${sideName(s)} ${hc.sp[j] > 0 ? '+' : ''}${hc.sp[j]}`); });
    else players.forEach((_, p) => { if (hc.pp[p]) strokeList.push(`${nm(p)} ${hc.pp[p] > 0 ? '+' : ''}${hc.pp[p]}`); });
  }
  const base = {
    k: fmt.k,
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

  const holeIdx = r.h.map((_, i) => i);

  // Lochspiel zwischen zwei Seiten: Matchplay, Vierball, Vierer, Greensome, Scramble (2 gegen 2)
  if (vs && fmt.k !== 'bba' && fmt.k !== 'skins' && fmt.k !== 'p420') {
    const results = holeIdx.map(i => {
      if (!holeReady(i)) return null;
      const a = bestNet(sideNets(0, i)), b = bestNet(sideNets(1, i));
      if (a === null && b === null) return 0;
      if (a === null) return -1;
      if (b === null) return 1;
      return a < b ? 1 : a > b ? -1 : 0;
    });
    const st = matchStatus(results, r.holes);
    const [A, B] = base.sides.map(s => s.name);
    return {
      ...base,
      kind: 'match',
      status: st,
      headline: matchStatusText(st, A, B),
      holes: results.map((res, i) => (res === null ? null : {
        win: res === 1 ? 0 : res === -1 ? 1 : -1,
        after: st.closedAt !== null && i > st.closedAt,
        txt: res === 0 ? '½' : res === 1 ? 'A' : 'B'
      })),
      winner: st.over ? (st.up > 0 ? 0 : st.up < 0 ? 1 : -1) : null
    };
  }

  if (fmt.k === 'bba') {
    const pts = [0, 0];
    let played = 0;
    const holes = holeIdx.map(i => {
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
    const over = played === r.holes;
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
    const nets = holeIdx.map(i => (holeReady(i)
      ? players.map((_, p) => (gross(p, i) === null ? Infinity : gross(p, i) - recPlayer(p, i)))
      : null));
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
          : played === r.holes
            ? `${leaders.length > 1 ? `${leaders.map(nm).join(' & ')} teilen sich den Sieg` : gmVerb(nm(leaders[0]), 'gewinnt', 'gewinne', 'gewinnen')} mit ${top} Skin${top > 1 ? 's' : ''}`
            : `${leaders.length > 1 ? `${leaders.map(nm).join(' & ')} vorn` : gmVerb(nm(leaders[0]), 'führt', 'führe', 'führen')} mit ${top} Skin${top > 1 ? 's' : ''} nach ${played} Loch`,
      unit: 'Skins',
      table: order.map(p => ({ name: nm(p), value: tally[p] })),
      holes: sk.holes.map(h => (h === null ? null : h.w === null ? { win: -1, txt: '→' } : { win: h.w, txt: `${h.value}`, who: nm(h.w) })),
      winner: played === r.holes ? (leaders.length === 1 ? leaders[0] : -1) : null
    };
  }

  if (fmt.k === 'p420') {
    const tally = players.map(() => 0);
    let played = 0;
    const holes = holeIdx.map(i => {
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
    const over = played === r.holes;
    const stand = order.map(p => `${nm(p)} ${tally[p]}`).join(' · ');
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
    const holes = holeIdx.map(i => {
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
        : net ? `Bester Ball: ${stb} Stableford-Punkte${played < r.holes ? ` nach ${played} Loch` : ''}`
          : `Bester Ball: ${strokes} Schläge (${formatGamePar(strokes - par)})${played < r.holes ? ` nach ${played} Loch` : ''}`,
      holes,
      winner: null
    };
  }

  let strokes = 0, netStrokes = 0, par = 0, played = 0;
  const holes = holeIdx.map(i => {
    const g = gross(sides[0][0], i);
    if (g === null) return null;
    played++;
    strokes += g;
    par += r.h[i].par;
    const rec = recSide(0, i);
    netStrokes += g - rec;
    return { win: 0, txt: String(g - rec) };
  });
  const rest = played < r.holes ? ` nach ${played} Loch` : '';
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

/* Jahreswertung (v4.84.0): Wer hat eine Runde gewonnen? Sieg = 1 Punkt, geteilt = ½.
   Lochspiel-Formen nach dem Spielergebnis, Skins nach gewonnenen Skins, Zählspiel nach der Wertung
   (alle mit gleich vielen Löchern, mindestens 9). Spieler werden über den Namen erkannt, ich = ''. */
function roundStandings(r) {
  const pl = r.pl || [];
  if (r.status !== 'done' || !pl.length) return null;
  const names = ['Ich', ...pl.map(p => p.n)];
  const n = names.length;
  let side, rank;
  if (r.fmt && r.fmt.k !== 'stroke') {
    const g = gameResult(r, names);
    if (!g || g.issue || g.winner === null || g.winner === undefined) return null;
    if (g.kind === 'skins' || g.kind === 'tally') {
      side = names.map((_, i) => i);
      rank = g.tally.map(v => 1 + g.tally.filter(o => o > v).length);
    } else {
      side = names.map((_, i) => g.sides.findIndex(sd => sd.idx.includes(i)));
      rank = side.map(sd => (g.winner === -1 || sd === g.winner ? 1 : 2));
    }
  } else {
    const lb = gmLib.roundLeaderboard(r);
    const most = Math.max(...lb.rows.map(x => x.played));
    if (most < 9 || lb.rows.some(x => x.played !== most)) return null;
    side = names.map((_, i) => i);
    rank = Array(n).fill(null);
    lb.rows.forEach(x => { rank[x.me ? 0 : x.idx + 1] = x.rank; });
  }
  return names.map((name, i) => ({ key: i ? name.toLowerCase() : '', name, side: side[i], rank: rank[i] }));
}

function yearStandings(rounds, year) {
  const table = new Map();
  const duels = new Map();
  let count = 0;
  rounds.filter(r => r.date.startsWith(year)).forEach(r => {
    const ps = roundStandings(r);
    if (!ps) return;
    count++;
    ps.forEach(p => {
      const res = p.rank !== 1 ? 'l' : ps.some(q => q.side !== p.side && q.rank === 1) ? 'h' : 'w';
      const row = table.get(p.key) || { key: p.key, name: p.name, me: !p.key, rounds: 0, w: 0, h: 0, l: 0 };
      row[res]++;
      row.rounds++;
      table.set(p.key, row);
    });
    const me = ps[0];
    ps.slice(1).forEach(q => {
      if (q.side === me.side) return;
      const d = duels.get(q.key) || { name: q.name, w: 0, h: 0, l: 0 };
      d[me.rank < q.rank ? 'w' : me.rank > q.rank ? 'l' : 'h']++;
      duels.set(q.key, d);
    });
  });
  const rows = [...table.values()].map(x => ({ ...x, pts: x.w + x.h / 2 }));
  rows.sort((a, b) => b.pts - a.pts || b.pts / b.rounds - a.pts / a.rounds || (a.me ? -1 : b.me ? 1 : a.name.localeCompare(b.name)));
  rows.forEach((x, i) => { x.rank = i && x.pts === rows[i - 1].pts && x.pts / x.rounds === rows[i - 1].pts / rows[i - 1].rounds ? rows[i - 1].rank : i + 1; });
  const duelRows = [...duels.values()].sort((a, b) => b.w + b.h + b.l - (a.w + a.h + a.l) || a.name.localeCompare(b.name));
  return { year, rounds: count, rows, duels: duelRows };
}

// Jahre mit mindestens einer gewerteten Runde, neuestes zuerst
function standingsYears(rounds) {
  return [...new Set(rounds.filter(r => roundStandings(r)).map(r => r.date.slice(0, 4)))].sort().reverse();
}

function formatGamePar(n) {
  return n === 0 ? '±0' : n > 0 ? `+${n}` : `−${-n}`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    GAME_MODES,
    GAME_MODE_KEYS,
    GAME_TEAM_MODES,
    gameModeInfo,
    isTeamBallMode,
    defaultGameTeams,
    gameSetupIssue,
    sanitizeGameFormat,
    gameSides,
    teamBallHandicap,
    gameHandicaps,
    matchStatus,
    matchStatusText,
    skinsResult,
    points420,
    gameResult,
    formatHalf,
    roundStandings,
    yearStandings,
    standingsYears
  };
}
