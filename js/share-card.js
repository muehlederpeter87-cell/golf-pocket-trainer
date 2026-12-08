/* Golf Pocket Trainer – Ergebnis als Bild teilen (v4.77.0).
   Zeichnet eine Scorekarten-Grafik (1080 px breit) auf ein Canvas und teilt sie als PNG.
   Klassisches Skript (global), geladen vor js/app.js. */

const SHARE_CARD = {
  w: 1080,
  pad: 60,
  font: "Archivo, 'Plus Jakarta Sans', Roboto, -apple-system, sans-serif",
  c: {
    bg: '#F4F1E8', head: '#0B3324', headSub: '#B9D8C4', ink: '#14211A', sub: '#5B6B61', line: '#D9D3C2',
    tile: '#FFFFFF', accent: '#C7A548', good: '#1C7A3E', bad: '#B3261E', me: '#E4EFE7', teamB: '#2F6FED', half: '#EFEBDF'
  }
};

// Höhe der Grafik: hängt von Lochzahl, Mitspielern und Spielform ab
function shareCardLayout(r) {
  const game = shareCardGame(r);
  const hidden = teamBallHiddenPartners(r);
  // Beim Team-Ball nur eine Zeile pro Team (die Mitspieler, die nicht scoren, fallen weg)
  const rowsOf = [0, ...(r.pl || []).map((_, i) => i + 1).filter(i => !hidden.has(i - 1))];
  const players = rowsOf.length;
  const blocks = r.holes === 18 ? 2 : 1;
  const rowH = 62;
  const blockH = (2 + players) * rowH + 24;
  const withLb = !!(r.pl && r.pl.length) && !isTeamBallRound(r);
  const lbH = withLb ? 90 + (1 + r.pl.length) * 62 : 0;
  const boxes = game && (!!game.table || game.sides.length > 1);
  const gameTileH = game ? 100 + (boxes ? 140 : 0) + blocks * 78 + 20 : 0;
  const gameH = game ? 86 + gameTileH : 0;
  const h = 330 + 250 + 190 + blocks * blockH + (lbH ? 40 + lbH : 0) + gameH + 90;
  return { players, rowsOf, blocks, rowH, blockH, lbH, withLb, game, boxes, gameTileH, h };
}

// Ergebnis der Spielform fürs Bild (null = Zählspiel oder passt nicht mehr)
function shareCardGame(r) {
  const g = r.fmt ? roundGame(r, true) : null;
  return g && !g.issue ? g : null;
}

// Spielform-Block: Überschrift, Ergebnis, Teams bzw. Skins-Stand und Ergebnis je Loch
function drawShareGame(ctx, r, g, L, y) {
  const { w, pad, c } = SHARE_CARD;
  scText(ctx, `${g.label} · ${g.net ? 'netto' : 'brutto'}`, pad, y + 40, 32, 800, c.ink);
  y += 70;
  const tileW = w - pad * 2;
  scRoundRect(ctx, pad, y, tileW, L.gameTileH, 26, c.tile);
  ctx.font = `800 40px ${SHARE_CARD.font}`;
  scText(ctx, scFit(ctx, g.headline, tileW - 48), pad + 24, y + 64, 40, 800, g.winner === 0 ? c.good : c.ink);
  let iy = y + 100;
  if (L.boxes) {
    const items = g.table
      ? g.table.map((x, j) => ({ label: g.winner !== null && g.winner !== -1 && j === 0 ? `${g.unit} · Sieger` : g.unit, name: x.name, value: String(x.value), color: j === 0 && x.value && g.winner !== -1 ? c.accent : c.line }))
      : g.sides.map((sd, j) => ({
        label: sd.team ? `${sd.team}${g.winner === j ? ' · Sieger' : g.winner === -1 ? ' · geteilt' : ''}` : g.winner === j ? 'Sieger' : g.winner === -1 ? 'Geteilt' : g.winner === null ? 'Spieler' : 'Zweiter',
        name: sd.name,
        value: g.kind === 'points' ? (formatHalf(g.points[j]) || '0') : '',
        color: j ? c.teamB : c.good
      }));
    const gap = 16;
    const bw = (tileW - 48 - gap * (items.length - 1)) / items.length;
    items.forEach((it, j) => {
      const bx = pad + 24 + j * (bw + gap);
      scRoundRect(ctx, bx, iy, bw, 120, 18, '#F7F5EE');
      ctx.fillStyle = it.color;
      ctx.fillRect(bx, iy + 14, 6, 92);
      scText(ctx, it.label.toUpperCase(), bx + 22, iy + 36, 20, 800, c.sub);
      ctx.font = `700 28px ${SHARE_CARD.font}`;
      scText(ctx, scFit(ctx, it.name, bw - 40 - (it.value ? 70 : 0)), bx + 22, iy + 80, 28, 700, c.ink);
      if (it.value) scText(ctx, it.value, bx + bw - 20, iy + 84, 48, 800, c.ink, 'right');
    });
    iy += 140;
  }
  // Ergebnis je Loch in Reihen zu 9
  const gap = 8;
  const cw = (tileW - 48 - gap * 8) / 9;
  r.h.forEach((_, i) => {
    const hres = g.holes[i];
    const cx = pad + 24 + (i % 9) * (cw + gap);
    const cy = iy + Math.floor(i / 9) * 78;
    const team = g.kind === 'team';
    const fill = !hres ? '#F7F5EE' : team ? c.half : g.kind === 'skins' ? (hres.win >= 0 ? c.good : c.half) : g.kind === 'tally' ? (hres.win === 0 ? c.good : c.half) : hres.win === 0 ? c.good : hres.win === 1 ? c.teamB : c.half;
    const dark = fill === c.good || fill === c.teamB;
    ctx.save();
    if (hres && hres.after) ctx.globalAlpha = 0.4;
    scRoundRect(ctx, cx, cy, cw, 68, 12, fill);
    scText(ctx, i + 1, cx + cw / 2, cy + 22, 17, 600, dark ? '#DDEBE2' : c.sub, 'center');
    ctx.font = `800 24px ${SHARE_CARD.font}`;
    scText(ctx, hres ? scFit(ctx, hres.txt, cw - 8) : '·', cx + cw / 2, cy + 54, 24, 800, dark ? '#FFFFFF' : c.ink, 'center');
    ctx.restore();
  });
}

function scText(ctx, text, x, y, size, weight, color, align) {
  ctx.font = `${weight || 600} ${size}px ${SHARE_CARD.font}`;
  ctx.fillStyle = color || SHARE_CARD.c.ink;
  ctx.textAlign = align || 'left';
  ctx.fillText(String(text), x, y);
}

// Text auf maximale Breite kürzen (mit …)
function scFit(ctx, text, maxW) {
  let t = String(text);
  if (ctx.measureText(t).width <= maxW) return t;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

function scRoundRect(ctx, x, y, w, h, rad, fill) {
  scRoundPath(ctx, x, y, w, h, rad);
  ctx.fillStyle = fill;
  ctx.fill();
}

function scRoundPath(ctx, x, y, w, h, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

// Score mit Symbol wie auf der Scorekarte: Kreis = Birdie, Doppelkreis = Eagle, Quadrat = Bogey, Doppelquadrat = Doppelbogey+
function scScore(ctx, s, par, cx, cy) {
  const { c } = SHARE_CARD;
  const kind = scoreClass(s, par);
  const color = kind === 'birdie' || kind === 'eagle' ? c.good : kind === 'double' ? c.bad : c.ink;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = kind === 'bogey' ? c.sub : color;
  const sq = (half) => ctx.strokeRect(cx - half, cy - half, half * 2, half * 2);
  const circ = (rad) => { ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke(); };
  if (kind === 'birdie') circ(22);
  if (kind === 'eagle') { circ(22); circ(28); }
  if (kind === 'bogey') sq(21);
  if (kind === 'double') { sq(21); sq(27); }
  scText(ctx, s, cx, cy + 10, 28, 700, color, 'center');
}

function drawRoundShareCard(canvas, r) {
  const { w, pad, c } = SHARE_CARD;
  const L = shareCardLayout(r);
  canvas.width = w;
  canvas.height = L.h;
  const ctx = canvas.getContext('2d');
  const st = computeRoundStats(r);
  const lb = L.withLb ? roundLeaderboard(r) : null;
  const teamBall = isTeamBallRound(r);
  // Beim Team-Ball gehört der Score dem Team – keine eigene Stableford-Zahl
  const ch = teamBall ? null : roundCourseHcp(r);
  const stb = ch !== null && r.si ? r.h.reduce((a, x, i) => a + holeStableford(x, strokesReceived(ch, r.si[i])), 0) : null;

  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, L.h);

  // Kopf
  ctx.fillStyle = c.head;
  ctx.fillRect(0, 0, w, 300);
  ctx.fillStyle = c.accent;
  ctx.fillRect(0, 300, w, 8);
  scText(ctx, 'GOLF POCKET TRAINER', pad, 92, 26, 800, c.accent);
  ctx.font = `800 64px ${SHARE_CARD.font}`;
  scText(ctx, scFit(ctx, r.course || 'Golfrunde', w - pad * 2), pad, 180, 64, 800, '#FFFFFF');
  const meta = [formatRoundDate(r.date), `${st.played} von ${r.holes} Loch`, L.game ? L.game.label : '', r.tee ? `Abschlag ${r.tee.label}` : ''].filter(Boolean).join('  ·  ');
  ctx.font = `500 30px ${SHARE_CARD.font}`;
  scText(ctx, scFit(ctx, meta, w - pad * 2), pad, 240, 30, 500, c.headSub);

  // Ergebnis
  let y = 330;
  scText(ctx, st.strokes, pad, y + 170, 170, 800, c.ink);
  ctx.font = `800 170px ${SHARE_CARD.font}`;
  const sw = ctx.measureText(String(st.strokes)).width;
  scText(ctx, formatToPar(st.toPar), pad + sw + 30, y + 100, 64, 800, st.toPar <= 0 ? c.good : c.ink);
  scText(ctx, `${teamBall ? 'Team-Score · ' : ''}Par ${st.par}`, pad + sw + 30, y + 160, 34, 600, c.sub);
  if (stb !== null) {
    scText(ctx, stb, w - pad, y + 130, 110, 800, c.good, 'right');
    scText(ctx, 'Stableford-Punkte', w - pad, y + 175, 30, 600, c.sub, 'right');
  }

  // Kennzahlen
  y += 250;
  const kpis = [
    [st.puttHoles ? st.putts : '–', 'Putts'],
    [st.fwHoles ? `${st.fwHit}/${st.fwHoles}` : '–', 'Fairways'],
    [st.girHoles ? `${st.gir}/${st.girHoles}` : '–', 'Grüns in Reg.'],
    [st.eagles + st.birdies, 'Birdies+']
  ];
  const gap = 20;
  const tw = (w - pad * 2 - gap * 3) / 4;
  kpis.forEach(([v, label], i) => {
    const x = pad + i * (tw + gap);
    scRoundRect(ctx, x, y, tw, 150, 26, c.tile);
    scText(ctx, v, x + tw / 2, y + 78, 54, 800, c.ink, 'center');
    scText(ctx, label, x + tw / 2, y + 120, 26, 600, c.sub, 'center');
  });

  // Scorekarte
  y += 190;
  const players = L.rowsOf.map(i => ({
    name: teamBall && L.game ? GAME_TEAM_NAMES[L.game.sides.findIndex(sd => sd.idx.includes(i))] || teamBallLabel(r, i) : i === 0 ? (r.pl && r.pl.length ? myShareName() : 'Score') : r.pl[i - 1].n,
    s: i === 0 ? r.h.map(x => x.s) : r.pl[i - 1].s,
    me: i === 0
  }));
  const labelW = 150;
  // Bei 18 Loch: 9 Löcher + Out/In + Gesamt (nur im zweiten Block); beide Blöcke gleich breit, damit die Spalten fluchten
  const cols = r.holes === 18 ? 11 : 10;
  const colW = (w - pad * 2 - labelW) / cols;
  const blocks = r.holes === 18 ? [[0, 9, 'Out', false], [9, 18, 'In', true]] : [[0, 9, 'Ges.', false]];
  blocks.forEach(([from, to, sumLabel, withTotal]) => {
    const rows = 2 + players.length;
    const tileW = r.holes === 18 && !withTotal ? labelW + colW * 10 : w - pad * 2;
    scRoundRect(ctx, pad, y, tileW, rows * L.rowH, 26, c.tile);
    ctx.save();
    scRoundPath(ctx, pad, y, tileW, rows * L.rowH, 26);
    ctx.clip();
    const colX = (k) => pad + labelW + colW * k + colW / 2;
    const rowY = (k) => y + L.rowH * k + L.rowH / 2;
    // Zeilen-Hintergrund für „Ich“, Trennlinien
    if (players.length > 1) { ctx.fillStyle = c.me; ctx.fillRect(pad, y + L.rowH * 2, tileW, L.rowH); }
    ctx.fillStyle = c.line;
    for (let k = 1; k < rows; k++) ctx.fillRect(pad + 20, y + L.rowH * k, tileW - 40, 2);
    ctx.fillStyle = '#EFEBDF';
    ctx.fillRect(pad + labelW + colW * 9, y, colW * (withTotal ? 2 : 1), rows * L.rowH);
    if (withTotal) { ctx.fillStyle = c.line; ctx.fillRect(pad + labelW + colW * 10, y + 14, 2, rows * L.rowH - 28); }
    ctx.restore();
    scText(ctx, 'Loch', pad + 24, rowY(0) + 9, 26, 700, c.sub);
    scText(ctx, 'Par', pad + 24, rowY(1) + 9, 26, 700, c.sub);
    for (let i = from; i < to; i++) {
      scText(ctx, i + 1, colX(i - from), rowY(0) + 9, 26, 700, c.sub, 'center');
      scText(ctx, r.h[i].par, colX(i - from), rowY(1) + 9, 26, 600, c.ink, 'center');
    }
    scText(ctx, sumLabel, colX(9), rowY(0) + 9, 26, 800, c.sub, 'center');
    scText(ctx, r.h.slice(from, to).reduce((a, x) => a + x.par, 0), colX(9), rowY(1) + 9, 26, 800, c.ink, 'center');
    if (withTotal) {
      scText(ctx, 'Ges.', colX(10), rowY(0) + 9, 26, 800, c.sub, 'center');
      scText(ctx, r.h.reduce((a, x) => a + x.par, 0), colX(10), rowY(1) + 9, 26, 800, c.ink, 'center');
    }
    players.forEach((p, k) => {
      const ry = rowY(2 + k);
      ctx.font = `700 26px ${SHARE_CARD.font}`;
      scText(ctx, scFit(ctx, p.name, labelW - 34), pad + 24, ry + 9, 26, 700, c.ink);
      let sum = 0, any = false;
      for (let i = from; i < to; i++) {
        const s = p.s[i];
        if (s === null || s === undefined) { scText(ctx, '·', colX(i - from), ry + 9, 26, 600, c.sub, 'center'); continue; }
        any = true; sum += s;
        scScore(ctx, s, r.h[i].par, colX(i - from), ry);
      }
      scText(ctx, any ? sum : '·', colX(9), ry + 10, 28, 800, c.ink, 'center');
      if (withTotal) {
        const all = p.s.filter(v => v !== null && v !== undefined);
        scText(ctx, all.length ? all.reduce((a, b) => a + b, 0) : '·', colX(10), ry + 10, 30, 800, c.ink, 'center');
      }
    });
    y += L.blockH;
  });

  // Spielform
  if (L.game) {
    drawShareGame(ctx, r, L.game, L, y + 16);
    y += 16 + 70 + L.gameTileH;
  }

  // Wertung mit Mitspielern
  if (lb) {
    y += 16;
    scText(ctx, lb.byStb ? 'Wertung · Stableford netto' : 'Wertung · Brutto', pad, y + 40, 32, 800, c.ink);
    y += 70;
    scRoundRect(ctx, pad, y, w - pad * 2, lb.rows.length * 62, 26, c.tile);
    lb.rows.forEach((x, k) => {
      const ry = y + k * 62 + 41;
      if (x.me) {
        ctx.save();
        scRoundPath(ctx, pad, y, w - pad * 2, lb.rows.length * 62, 26);
        ctx.clip();
        ctx.fillStyle = c.me;
        ctx.fillRect(pad, y + k * 62, w - pad * 2, 62);
        ctx.restore();
      }
      scText(ctx, x.rank ?? '–', pad + 40, ry, 30, 800, k === 0 ? c.accent : c.sub, 'center');
      ctx.font = `700 30px ${SHARE_CARD.font}`;
      scText(ctx, scFit(ctx, x.me ? myShareName() : x.name, 420), pad + 90, ry, 30, 700, c.ink);
      scText(ctx, x.played ? `${x.strokes} (${formatToPar(x.toPar)})` : '–', w - pad - (x.stb !== null ? 220 : 30), ry, 30, 600, c.sub, 'right');
      if (x.stb !== null) scText(ctx, `${x.stb} Pkt`, w - pad - 30, ry, 30, 800, c.good, 'right');
    });
    y += lb.rows.length * 62;
  }

  // Fuß
  scText(ctx, 'Gescort mit Golf Pocket Trainer', w / 2, L.h - 50, 26, 600, c.sub, 'center');
  return canvas;
}

function roundShareFileName(r) {
  const name = (cleanCourseName(r.course) || 'runde').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '');
  return `${name || 'runde'}-${r.date}.png`;
}

async function shareRoundImage(id) {
  const r = scoredRounds.find(x => x.id === id);
  if (!r) return;
  try { if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load(`800 64px Archivo`), new Promise(res => setTimeout(res, 1500))]); } catch (e) {}
  const canvas = drawRoundShareCard(document.createElement('canvas'), r);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  if (!blob) { showToast('Bild konnte nicht erstellt werden.'); return; }
  const fileName = roundShareFileName(r);
  try {
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `${r.course} · ${formatRoundDate(r.date)}` });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  // Kein Teilen von Dateien möglich (z. B. am Computer): Bild herunterladen
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast('Bild gespeichert – du findest es bei deinen Downloads.', 3000);
}
