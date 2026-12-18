/* Golf Pocket Trainer – Schlagtechnik, Profi-Video, Schläger-Vergleich, Video-Schwunganalyse.
   Klassisches Skript (global), geladen vor js/app.js. */

/* ========================================================================
   TAB 1: SCHLAGTECHNIK & 2-COLUMN VISUAL STAGE
   ======================================================================== */
function selectClubDiscipline(clubId) {
  currentClubId = clubId;
  currentVariantIdx = 0;
  renderClubView();
}

function selectSubVariant(idx) {
  currentVariantIdx = idx;
  renderClubView();
}

function switchRightStageView(viewType) {
  currentRightStageView = viewType;
  document.getElementById('btnViewTop')?.classList.toggle('selected', viewType === 'top');
  document.getElementById('btnViewSide')?.classList.toggle('selected', viewType === 'side');
  document.getElementById('svgTopContainer')?.classList.toggle('hidden', viewType !== 'top');
  document.getElementById('svgSideContainer')?.classList.toggle('hidden', viewType !== 'side');

  const disc = GOLF_DISCIPLINES.find(d => d.id === currentClubId) || GOLF_DISCIPLINES[0];
  const variant = disc.variants[currentVariantIdx] || disc.variants[0];
  const noteEl = document.getElementById('rightStageNote');
  if (noteEl && variant) {
    noteEl.textContent = viewType === 'top' ? variant.topNote : variant.sideNote;
  }
}

function replayRightStagePulse() {
  const disc = GOLF_DISCIPLINES.find(d => d.id === currentClubId) || GOLF_DISCIPLINES[0];
  const variant = disc.variants[currentVariantIdx] || disc.variants[0];
  if (!variant) return;
  renderTopViewSVG(variant.svgConfig);
  renderSideViewSVG(variant.svgConfig);
}

function jumpToDrillsForCurrentClub() {
  currentTrainingFilter = DRILL_FILTER_ALIASES[currentClubId] || currentClubId;
  currentDrillPlace = 'any';
  switchMainTab('drills');
}

function renderClubView() {
  const disc = GOLF_DISCIPLINES.find(d => d.id === currentClubId) || GOLF_DISCIPLINES[0];
  const variant = disc.variants[currentVariantIdx] || disc.variants[0];

  const bar = document.getElementById('clubSelectorBar');
  if (bar) {
    bar.innerHTML = GOLF_DISCIPLINES.map(d => {
      const active = d.id === currentClubId;
      return `
        <button type="button" class="md-filter-chip ${active ? 'selected' : ''}" onclick="selectClubDiscipline('${d.id}')">
          ${active ? '<span class="material-symbols-rounded" style="font-size: 16px;">check</span>' : ''}
          <span>${d.chipLabel}</span>
        </button>
      `;
    }).join('');
  }

  document.getElementById('discBadge').textContent = disc.badge;
  document.getElementById('discFocus').textContent = disc.focus;
  document.getElementById('discTitle').textContent = disc.title;
  document.getElementById('discSubtitle').textContent = disc.subtitle;

  const subCtrl = document.getElementById('subModeControl');
  if (subCtrl) {
    subCtrl.innerHTML = disc.variants.map((v, idx) => `
      <button type="button" class="md-segmented-btn ${idx === currentVariantIdx ? 'selected' : ''}" onclick="selectSubVariant(${idx})">
        ${v.label}
      </button>
    `).join('');
  }

  renderGolferPostureCanvas(variant.svgConfig, variant.label);
  renderTopViewSVG(variant.svgConfig);
  renderSideViewSVG(variant.svgConfig);

  document.getElementById('golferNote').textContent = variant.golferNote;
  switchRightStageView(currentRightStageView);

  document.getElementById('kpiGrid').innerHTML = variant.kpis.map(k => `
    <div class="md-kpi-card">
      <div class="md-kpi-icon-circle"><span class="material-symbols-rounded">${k.icon}</span></div>
      <div>
        <div class="md-kpi-label">${k.label}</div>
        <div class="md-kpi-value">${k.value}</div>
      </div>
    </div>
  `).join('');

  document.getElementById('discQuoteText').textContent = disc.quote;
  document.getElementById('discQuoteAuthor').textContent = disc.quoteAuthor;
  document.getElementById('btnJumpDrillsText').textContent = `${disc.chipLabel}-Drills ansehen`;

  document.getElementById('listSetup').innerHTML = variant.setup.map(s => `
    <li class="md-tip-item">
      <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-primary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
      <span>${s}</span>
    </li>
  `).join('');

  document.getElementById('listPosture').innerHTML = variant.posture.map(s => `
    <li class="md-tip-item">
      <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-tertiary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
      <span>${s}</span>
    </li>
  `).join('');

  document.getElementById('listSwing').innerHTML = variant.swing.map(s => `
    <li class="md-tip-item">
      <span class="material-symbols-rounded filled" style="font-size: 18px; color: var(--md-sys-color-secondary); flex-shrink: 0; margin-top: 2px;">check_circle</span>
      <span>${s}</span>
    </li>
  `).join('');

  document.getElementById('mistakesGrid').innerHTML = variant.mistakes.map(m => `
    <div class="md-mistake-item">
      <div>
        <div style="font-weight: 700; font-size: 0.94rem; color: var(--md-sys-color-error);">${m.title}</div>
        <div style="font-size: 0.83rem; color: var(--md-sys-color-on-surface-variant); margin-top: 0.25rem;"><strong>Ursache:</strong> ${m.cause}</div>
      </div>
      <div class="md-pro-fix-box">
        <span class="material-symbols-rounded filled" style="font-size: 18px; flex-shrink: 0;">build</span>
        <span><strong>Sofort-Korrektur:</strong> ${m.fix}</span>
      </div>
    </div>
  `).join('');
}

/* ========================================================================
   PRO-SCHWUNG IM VIDEO (YouTube-Zeitlupe je Schläger)
   Eingebettet über die YouTube-IFrame-API: Zeitlupe, Einzelbild-Schritte
   und eigene Phasen-Marker (lokal gespeichert).
   ======================================================================== */
const PRO_SWING_VIDEOS = {
  driver:  { id: 'foVZXKXmxsc', player: 'Rory McIlroy', club: 'Driver', view: 'Frontal', channel: "Mike's 3D Life" },
  irons:   { id: 'ro7RZErg7ng', player: 'Rory McIlroy', club: 'Eisen', view: 'Frontal', channel: "Mike's 3D Life" },
  wedges:  { id: 'hKZJYpkG-eg', player: 'Jordan Spieth', club: 'Chip & Pitch', view: 'Zeitlupe, 240 fps', channel: "Mike's 3D Life" },
  bunker:  { id: 'xgc_DtbczoQ', player: 'Rory McIlroy', club: 'Bunkerschlag', view: 'Von hinten & frontal, Super-Zeitlupe', channel: 'Fore Right' },
  putting: { id: 'a762Plp6VeU', player: 'Rory McIlroy', club: 'Putter', view: '300 fps', channel: 'QuinticConsultancy' },
  basics:  { id: '8eXEvgmWB5M', player: 'Lehrvideo', club: 'Neutraler Golfgriff', view: 'Schritt für Schritt erklärt', channel: 'Golfreich', lesson: true },
  align:   { id: 'uHvsrpJpmVU', player: 'Lehrvideo', club: 'Richtig ausrichten', view: 'In vier Schritten erklärt', channel: 'GOLFSTUN.DE', lesson: true },
  shaping: { id: 'JDRiYDebEtw', player: 'Draw vs. Fade', club: 'Schwungvergleich', view: 'Zeitlupe (Englisch)', channel: 'WorldClassGolf – Craig Hanson & Dr. Rob Neal' }
};

const PRO_SWING_PHASES = {
  full: ['Ansprechen', 'Rückschwung', 'Top', 'Übergang', 'Abschwung', 'Treffmoment', 'Durchschwung', 'Finish'],
  chip: ['Ansprechen', 'Rückschwung', 'Treffmoment', 'Finish'],
  putt: ['Ansprechen', 'Rückschwung', 'Treffmoment', 'Durchschwung'],
  bunker: ['Ansprechen', 'Rückschwung', 'Sandkontakt', 'Finish'],
  lesson: []
};

const PRO_SWING_TIPS = {
  full: [
    'Aus der Hüfte nach vorne geneigt, Knie leicht gebeugt, Arme hängen locker unter den Schultern.',
    'Schultern, Arme und Schläger starten gemeinsam. Bei 9 Uhr ist der linke Arm waagrecht und der Schaft zeigt nach oben.',
    'Schultern ca. 90° gedreht, Hüfte ca. 45°. Linker Arm gestreckt, rechter Ellbogen zeigt zum Boden.',
    'Der Abschwung startet unten: Gewicht nach links, während Arme und Schläger noch oben sind.',
    'Schaft parallel zum Boden, Winkel in den Handgelenken (Lag) halten, Hüfte öffnet sich.',
    'Hände vor dem Ball, Hüfte geöffnet, Kopf hinter dem Ball, ca. 80 % Gewicht links.',
    'Beide Arme strecken sich zum Ziel, der Körper dreht weiter, die rechte Ferse löst sich.',
    'Körper zeigt zum Ziel, Gewicht komplett links, rechter Fuß auf der Spitze – Balance halten.'
  ],
  chip: [
    'Schmaler Stand, Gewicht ca. 60–70 % links, Hände vor dem Ball.',
    'Kurzer Rückschwung aus den Schultern, Handgelenke bleiben ruhig.',
    'Hände führen vor dem Schlägerkopf – erst Ball, dann Boden.',
    'Kurzes, tiefes Finish mit flachem linken Handgelenk.'
  ],
  bunker: [
    'Offener Stand und offene Schlagfläche, Ball etwas links der Mitte, Füße leicht in den Sand eingraben.',
    'Voller, lockerer Rückschwung – die Handgelenke winkeln früh ab.',
    'Der Schläger trifft den Sand ca. 3–5 cm vor dem Ball – der Ball fliegt auf einem Sandkissen heraus.',
    'Volles Finish durchschwingen, nicht im Sand abbremsen.'
  ],
  putt: [
    'Augen über dem Ball, Arme hängen locker, Schultern und Arme bilden ein Fünfeck.',
    'Die Schultern schaukeln wie ein Pendel – Hände bleiben passiv.',
    'Der Putter trifft den Ball leicht aufwärts, der Kopf bleibt ruhig.',
    'Durchschwung etwa so lang wie der Rückschwung, erst danach aufschauen.'
  ]
};

const ProVideo = { key: '', player: null, ready: false, speed: 1, editMarkers: false, apiPromise: null, video: null, type: 'full' };

function proVideoLoadApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ProVideo.apiPromise) return ProVideo.apiPromise;
  ProVideo.apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); resolve(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { ProVideo.apiPromise = null; reject(new Error('api')); };
    document.head.appendChild(s);
    setTimeout(() => reject(new Error('timeout')), 12000);
  });
  return ProVideo.apiPromise;
}

function proVideoMarkers() {
  try { return JSON.parse(localStorage.getItem('gpg_video_markers') || '{}'); } catch (e) { return {}; }
}

function proVideoSaveMarkers(all) {
  try { localStorage.setItem('gpg_video_markers', JSON.stringify(all)); } catch (e) {}
}

function proVideoFmt(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function proVideoStart() {
  const v = ProVideo.video;
  const frame = document.getElementById('pvFrame');
  if (!v || !frame) return;
  frame.innerHTML = '<div id="pvPlayer"></div><div class="pv-loading">Video wird geladen …</div>';
  proVideoLoadApi().then(() => {
    if (!document.getElementById('pvPlayer')) return;
    ProVideo.player = new YT.Player('pvPlayer', {
      videoId: v.id,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { rel: 0, playsinline: 1, modestbranding: 1, autoplay: 1, controls: 1 },
      events: {
        onReady: e => {
          ProVideo.ready = true;
          frame.querySelector('.pv-loading')?.remove();
          try { e.target.setPlaybackRate(ProVideo.speed); e.target.playVideo(); } catch (err) {}
          proVideoSyncControls();
        },
        onStateChange: () => proVideoSyncControls(),
        onError: () => proVideoFallback()
      }
    });
  }).catch(() => proVideoFallback());
}

function proVideoFallback() {
  const v = ProVideo.video;
  const frame = document.getElementById('pvFrame');
  if (!frame || !v) return;
  ProVideo.player = null;
  ProVideo.ready = false;
  frame.innerHTML = `<div class="pv-offline">
      <span class="material-symbols-rounded" style="font-size: 32px;">wifi_off</span>
      <div>Das Video braucht eine Internetverbindung.</div>
      <a class="md-tonal-btn" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener noreferrer" style="text-decoration: none;">Auf YouTube öffnen</a>
    </div>`;
  proVideoSyncControls();
}

function proVideoToggle() {
  const p = ProVideo.player;
  if (!p || !ProVideo.ready) { proVideoStart(); return; }
  const st = p.getPlayerState();
  if (st === 1 || st === 3) p.pauseVideo(); else p.playVideo();
}

function proVideoStep(dir) {
  const p = ProVideo.player;
  if (!p || !ProVideo.ready) return;
  p.pauseVideo();
  const t = Math.max(0, (p.getCurrentTime() || 0) + dir / 30);
  p.seekTo(t, true);
  setTimeout(proVideoSyncControls, 120);
}

function proVideoSpeed(s) {
  ProVideo.speed = s;
  if (ProVideo.player && ProVideo.ready) { try { ProVideo.player.setPlaybackRate(s); } catch (e) {} }
  proVideoSyncControls();
}

function proVideoToggleEdit() {
  ProVideo.editMarkers = !ProVideo.editMarkers;
  proVideoSyncControls();
}

function proVideoPhase(i) {
  const v = ProVideo.video;
  if (!v) return;
  const all = proVideoMarkers();
  const mine = all[v.id] || {};
  const p = ProVideo.player;
  if (ProVideo.editMarkers) {
    if (!p || !ProVideo.ready) { proVideoToast('Starte zuerst das Video und pausiere an der passenden Stelle.'); return; }
    p.pauseVideo();
    mine[i] = Math.round((p.getCurrentTime() || 0) * 100) / 100;
    all[v.id] = mine;
    proVideoSaveMarkers(all);
    proVideoToast(`Marker „${PRO_SWING_PHASES[ProVideo.type][i]}“ bei ${proVideoFmt(mine[i])} gesetzt.`);
  } else if (mine[i] != null) {
    if (!p || !ProVideo.ready) { proVideoStart(); setTimeout(() => proVideoPhase(i), 1800); return; }
    p.pauseVideo();
    p.seekTo(mine[i], true);
  }
  proVideoShowTip(i);
  proVideoSyncControls();
}

function proVideoShowTip(i) {
  const box = document.getElementById('pvTip');
  if (!box) return;
  const name = PRO_SWING_PHASES[ProVideo.type][i];
  box.innerHTML = `<span class="pv-tip-num">${i + 1}</span><div><strong>${name}</strong><div>${PRO_SWING_TIPS[ProVideo.type][i]}</div></div>`;
  box.dataset.idx = String(i);
}

function proVideoToast(msg) {
  if (typeof showToast === 'function') { showToast(msg); return; }
  const box = document.getElementById('pvHint');
  if (box) box.textContent = msg;
}

function proVideoSyncControls() {
  const root = document.getElementById('proVideoRoot');
  if (!root || !ProVideo.video) return;
  const p = ProVideo.player;
  let playing = false;
  try { playing = !!(p && ProVideo.ready && [1, 3].includes(p.getPlayerState())); } catch (e) {}
  const icon = root.querySelector('.pv-play-icon');
  if (icon) icon.textContent = playing ? 'pause' : 'play_arrow';
  root.querySelectorAll('.pv-speed').forEach(b => b.classList.toggle('selected', +b.dataset.speed === ProVideo.speed));
  const mine = proVideoMarkers()[ProVideo.video.id] || {};
  const tipIdx = +(document.getElementById('pvTip')?.dataset.idx ?? -1);
  root.querySelectorAll('.pv-phase').forEach((b, i) => {
    const has = mine[i] != null;
    b.classList.toggle('has-marker', has);
    b.classList.toggle('selected', i === tipIdx);
    const t = b.querySelector('.pv-phase-time');
    if (t) t.textContent = has ? proVideoFmt(mine[i]) : '';
  });
  const edit = root.querySelector('.pv-edit');
  if (edit) {
    edit.classList.toggle('selected', ProVideo.editMarkers);
    edit.querySelector('.pv-edit-label').textContent = ProVideo.editMarkers ? 'Fertig' : 'Marker setzen';
  }
  const hint = document.getElementById('pvHint');
  if (hint) {
    const count = Object.keys(mine).length;
    hint.textContent = ProVideo.editMarkers
      ? 'Video an der Stelle pausieren (Einzelbild-Tasten helfen) und dann die Phase antippen.'
      : count ? 'Phase antippen: springt zu deinem Marker und zeigt den Tipp.' : 'Tipp: Mit „Marker setzen“ legst du einmalig fest, wo jede Phase im Video ist.';
  }
}

function proVideoPause() {
  try { if (ProVideo.player && ProVideo.ready) ProVideo.player.pauseVideo(); } catch (e) {}
}

function renderGolferPostureCanvas(cfg, subLabel) {
  const container = document.getElementById('svgGolferContainer');
  if (!container) return;
  const clubId = typeof currentClubId !== 'undefined' ? currentClubId : 'driver';
  const l = (subLabel || '').toLowerCase();
  const vKey = clubId === 'wedges' && l.includes('bunker') ? 'bunker'
    : clubId === 'basics' && l.includes('ausrichtung') ? 'align'
    : clubId;
  const v = PRO_SWING_VIDEOS[vKey] || PRO_SWING_VIDEOS.irons;
  const type = v.lesson ? 'lesson' : vKey === 'bunker' ? 'bunker' : cfg.clubType === 'putter' ? 'putt' : l.includes('chip') ? 'chip' : 'full';
  const key = v.id + '|' + type;
  if (key === ProVideo.key && document.getElementById('proVideoRoot')) return;
  if (ProVideo.player) { try { ProVideo.player.destroy(); } catch (e) {} }
  ProVideo.player = null;
  ProVideo.ready = false;
  ProVideo.editMarkers = false;
  ProVideo.key = key;
  ProVideo.video = v;
  ProVideo.type = type;
  const phases = PRO_SWING_PHASES[type];
  container.innerHTML = `
    <div id="proVideoRoot" class="pv-root">
      <div id="pvFrame" class="pv-frame">
        <button type="button" class="pv-poster" onclick="proVideoStart()" aria-label="Video abspielen">
          <img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="${v.player} – ${v.club}" loading="lazy" onerror="this.style.display='none'">
          <span class="pv-poster-play"><span class="material-symbols-rounded filled">play_arrow</span></span>
        </button>
      </div>
      <div class="pv-meta">
        <strong>${v.player} · ${v.club}</strong>
        <span>${v.view} · Video: ${v.channel} (YouTube)</span>
      </div>
      <div class="pv-controls">
        <button type="button" class="md-icon-btn" onclick="proVideoStep(-1)" aria-label="Ein Bild zurück" title="Ein Bild zurück"><span class="material-symbols-rounded">skip_previous</span></button>
        <button type="button" class="md-filled-btn pv-play" onclick="proVideoToggle()" aria-label="Abspielen / Pause"><span class="material-symbols-rounded pv-play-icon">play_arrow</span></button>
        <button type="button" class="md-icon-btn" onclick="proVideoStep(1)" aria-label="Ein Bild vor" title="Ein Bild vor"><span class="material-symbols-rounded">skip_next</span></button>
        <div class="md-segmented-group pv-speeds" role="group" aria-label="Geschwindigkeit">
          ${[1, 0.5, 0.25].map(s => `<button type="button" class="md-segmented-btn pv-speed" data-speed="${s}" onclick="proVideoSpeed(${s})">${s === 1 ? '1×' : s === 0.5 ? '½×' : '¼×'}</button>`).join('')}
        </div>
      </div>
      ${type === 'lesson' ? `<div class="pv-hint">Tipp: Zeitlupe und Einzelbild nutzen.</div>` : `
      <div class="pv-phase-head">
        <span>Schwungphasen</span>
        <button type="button" class="md-filter-chip pv-edit" onclick="proVideoToggleEdit()"><span class="material-symbols-rounded" style="font-size: 16px;">bookmark_add</span><span class="pv-edit-label">Marker setzen</span></button>
      </div>
      <div class="pv-phases">
        ${phases.map((n, i) => `<button type="button" class="pv-phase" onclick="proVideoPhase(${i})"><span class="pv-phase-num">${i + 1}</span><span class="pv-phase-name">${n}</span><span class="pv-phase-time"></span></button>`).join('')}
      </div>
      <div id="pvHint" class="pv-hint"></div>
      <div id="pvTip" class="pv-tip" data-idx="-1"></div>`}
    </div>`;
  if (type !== 'lesson') {
    proVideoShowTip(0);
    document.getElementById('pvTip').dataset.idx = '-1';
  }
  proVideoSyncControls();
}

/* ========================================================================
   RIGHT STAGE SVGs: TOP VIEW (STANCE) & SIDE VIEW (SWING PATH)
   ======================================================================== */
function renderTopViewSVG(cfg) {
  const el = document.getElementById('svgTopContainer');
  if (!el) return;
  const cx = 240;
  const half = (cfg.stanceWidth || 132) * 0.55;
  const leftX = cx - half;
  const rightX = cx + half;
  const ballX = cx + (cfg.ballOffset || 0) * 0.9;
  const alignOff = cfg.alignmentOffset || 0;

  el.innerHTML = `
    <svg viewBox="0 0 480 280" role="img" aria-label="Draufsicht Stand und Ausrichtung">
      <text x="16" y="24" fill="var(--svg-text-main)" font-size="12" font-weight="800" font-family="Roboto, sans-serif">DRAUFSICHT (Stand &amp; Ziel-Linie)</text>
      <text x="16" y="40" fill="var(--svg-text-sub)" font-size="10.5" font-family="Roboto, sans-serif">Zielrichtung: Links ← | Eisenbahnschienen-Ausrichtung</text>

      <line x1="28" y1="86" x2="452" y2="${86 + alignOff * 0.35}" stroke="var(--svg-turf-stroke)" stroke-width="2.2" stroke-dasharray="7 5" class="animate-swing" />
      <polygon points="28,86 38,81 38,91" fill="var(--svg-turf-stroke)" />
      <text x="44" y="76" fill="var(--svg-turf-stroke)" font-size="10" font-weight="700">ZIEL-LINIE</text>

      <line x1="48" y1="${178 - alignOff * 0.35}" x2="432" y2="${178 + alignOff * 0.35}" stroke="var(--svg-overlay-spine)" stroke-width="2" stroke-dasharray="5 5" />
      <text x="48" y="168" fill="var(--svg-overlay-spine)" font-size="10" font-weight="700">KÖRPERLINIE (Füße / Schultern)</text>

      <line x1="${leftX}" y1="242" x2="${rightX}" y2="242" stroke="var(--svg-line-muted)" stroke-width="1.5" />
      <line x1="${leftX}" y1="236" x2="${leftX}" y2="248" stroke="var(--svg-line-muted)" stroke-width="1.5" />
      <line x1="${rightX}" y1="236" x2="${rightX}" y2="248" stroke="var(--svg-line-muted)" stroke-width="1.5" />
      <text x="${cx}" y="258" text-anchor="middle" fill="var(--svg-text-sub)" font-size="10" font-weight="700">Standbreite (${Math.round((cfg.stanceWidth || 132) * 0.42)} cm)</text>

      <g transform="translate(${leftX}, 205) rotate(${cfg.leftFootAngle || -15})">
        <rect x="-11" y="-22" width="22" height="44" rx="10" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.8" />
        <text x="0" y="34" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Links</text>
      </g>

      <g transform="translate(${rightX}, 205) rotate(${cfg.rightFootAngle || 0})">
        <rect x="-11" y="-22" width="22" height="44" rx="10" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.8" />
        <text x="0" y="34" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Rechts</text>
      </g>

      <line x1="${ballX}" y1="86" x2="${ballX}" y2="210" stroke="var(--svg-overlay-shaft)" stroke-width="1.6" stroke-dasharray="3 3" />
      <circle cx="${ballX}" cy="86" r="8" fill="var(--svg-ball-fill)" stroke="var(--svg-ball-stroke)" stroke-width="2" />
      <text x="${ballX}" y="66" text-anchor="middle" fill="var(--svg-text-main)" font-size="10" font-weight="800">BALL</text>
    </svg>
  `;
}

function renderSideViewSVG(cfg) {
  const el = document.getElementById('svgSideContainer');
  if (!el) return;
  const groundY = 212;
  const ballX = 240 + (cfg.ballOffset || 0) * 0.65;
  const lowX = ballX + (cfg.lowPointOffset || -20);
  const ballY = groundY - 7 - (cfg.teeHeight || 0) * 0.65;
  const trajRad = ((cfg.ballTrajectoryAngle || -16) * Math.PI) / 180;
  const endX = 48;
  const endY = Math.max(46, ballY + Math.tan(trajRad) * (ballX - endX));

  el.innerHTML = `
    <svg viewBox="0 0 480 280" role="img" aria-label="Seitenansicht Schwungbahn und Tiefpunkt">
      <text x="16" y="24" fill="var(--svg-text-main)" font-size="12" font-weight="800" font-family="Roboto, sans-serif">SCHWUNGBAHN &amp; TIEFPUNKT (Low Point)</text>
      <text x="16" y="40" fill="var(--svg-text-sub)" font-size="10.5" font-family="Roboto, sans-serif">Zielrichtung: Links ← | Eintreffwinkel: ${cfg.attackAngle > 0 ? '+' : ''}${cfg.attackAngle}°</text>

      <rect x="24" y="${groundY}" width="432" height="36" rx="10" fill="var(--svg-turf-fill)" />
      <line x1="24" y1="${groundY}" x2="456" y2="${groundY}" stroke="var(--svg-turf-stroke)" stroke-width="2.5" />

      ${cfg.showDivot ? `
        <path d="M ${ballX - 4} ${groundY} Q ${(ballX + lowX) / 2} ${groundY + 14} ${lowX - 18} ${groundY}" fill="#78350F" opacity="0.85" />
        <text x="${(ballX + lowX) / 2 - 9}" y="${groundY + 46}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Divot nach dem Ball</text>
      ` : ''}

      <path d="M ${lowX + 125} 98 Q ${lowX} ${groundY + 16} ${lowX - 125} 102" fill="none" stroke="var(--svg-overlay-spine)" stroke-width="2.6" stroke-dasharray="7 5" class="animate-swing" />
      <circle r="7" fill="var(--svg-text-main)" opacity="0.85">
        <animateMotion dur="1.6s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.55 0 0.35 1" path="M ${lowX + 125} 98 Q ${lowX} ${groundY + 16} ${lowX - 125} 102" />
      </circle>

      <circle cx="${lowX}" cy="${groundY + 3}" r="5.5" fill="var(--svg-overlay-spine)" />
      <text x="${lowX}" y="${groundY + 26}" text-anchor="middle" fill="var(--svg-overlay-spine)" font-size="10" font-weight="800">Tiefpunkt</text>

      <line x1="${ballX}" y1="${ballY}" x2="${endX}" y2="${endY}" stroke="var(--svg-turf-stroke)" stroke-width="2.5" stroke-dasharray="5 4" />
      <polygon points="${endX},${endY} ${endX + 10},${endY - 4} ${endX + 8},${endY + 6}" fill="var(--svg-turf-stroke)" />

      ${cfg.teeHeight > 0 ? `<line x1="${ballX}" y1="${groundY}" x2="${ballX}" y2="${ballY + 6}" stroke="#D97706" stroke-width="3" />` : ''}
      <circle cx="${ballX}" cy="${ballY}" r="7" fill="var(--svg-ball-fill)" stroke="var(--svg-ball-stroke)" stroke-width="2" />
    </svg>
  `;
}

/* ========================================================================
   TAB 4: INTERACTIVE BALL POSITION & ATTACK ANGLE COMPARATOR
   ======================================================================== */
const compSliderEl = document.getElementById('compSlider');
if (compSliderEl) {
  compSliderEl.addEventListener('input', (e) => {
    setComparator(parseInt(e.target.value, 10));
  });
}

function setComparatorGhost(idx) {
  compGhostIdx = idx;
  document.querySelectorAll('#compGhostPills .md-filter-chip').forEach(btn => {
    btn.classList.toggle('selected', parseInt(btn.dataset.ghost, 10) === idx);
  });
  const currentIdx = parseInt(document.getElementById('compSlider')?.value || '2', 10);
  setComparator(currentIdx);
}

function triggerComparatorSwing() {
  const idx = parseInt(document.getElementById('compSlider')?.value || '2', 10);
  setComparator(idx, true);
}

function setComparator(idx, playAnimation = false) {
  const c = COMPARATOR_CLUBS[idx] || COMPARATOR_CLUBS[2];
  const slider = document.getElementById('compSlider');
  if (slider) slider.value = String(idx);

  document.querySelectorAll('.md-comp-tick').forEach(t => {
    t.classList.toggle('active', parseInt(t.dataset.idx, 10) === idx);
  });

  document.getElementById('compClubName').textContent = c.name;
  document.getElementById('compBallPos').textContent = c.ballPos;
  document.getElementById('compAttack').textContent = c.attack;
  document.getElementById('compAngles').textContent = c.angles;
  document.getElementById('compTip').textContent = c.tip;
  document.getElementById('compLaunchAngle').textContent = c.launch;
  document.getElementById('compSpinRate').textContent = c.spin;
  document.getElementById('compCarryDist').textContent = c.carry;

  const svgEl = document.getElementById('compSvgContainer');
  if (!svgEl) return;

  const groundY = 198;
  const centerX = 250;
  const leftFoot = centerX - c.stanceHalf;
  const rightFoot = centerX + c.stanceHalf;
  const ballY = groundY - 7 - c.teeH;
  const ghost = compGhostIdx >= 0 && compGhostIdx !== idx ? COMPARATOR_CLUBS[compGhostIdx] : null;

  svgEl.innerHTML = `
    <svg viewBox="0 0 500 250" role="img" aria-label="Ballpositions- und Eintreffwinkel-Vergleich">
      <text x="16" y="22" fill="var(--svg-text-main)" font-size="11.5" font-weight="800" font-family="Roboto, sans-serif">VERGLEICH: ${c.name.toUpperCase()} ${ghost ? `vs. ${ghost.shortName.toUpperCase()}` : ''}</text>
      <text x="16" y="37" fill="var(--svg-text-sub)" font-size="10">Zielrichtung: Links ← | Standbreite, Ballposition &amp; Tiefpunkt im Direktvergleich</text>

      <rect x="20" y="${groundY}" width="460" height="32" rx="10" fill="var(--svg-turf-fill)" />
      <line x1="20" y1="${groundY}" x2="480" y2="${groundY}" stroke="var(--svg-turf-stroke)" stroke-width="2.2" />

      <line x1="${centerX}" y1="62" x2="${centerX}" y2="${groundY}" stroke="var(--svg-line-dashed)" stroke-width="1.5" stroke-dasharray="4 4" />
      <text x="${centerX}" y="55" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Standmitte</text>

      <rect x="${leftFoot - 12}" y="${groundY - 12}" width="24" height="12" rx="5" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.5" />
      <text x="${leftFoot}" y="${groundY + 18}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Linke Ferse</text>

      <rect x="${rightFoot - 12}" y="${groundY - 12}" width="24" height="12" rx="5" fill="var(--svg-golfer-shoe)" stroke="var(--svg-text-main)" stroke-width="1.5" />
      <text x="${rightFoot}" y="${groundY + 18}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9.5" font-weight="700">Rechte Ferse</text>

      ${ghost ? `
        <path d="M ${ghost.lowPointX + 135} 82 Q ${ghost.lowPointX} ${groundY + 14} ${ghost.lowPointX - 135} 82" fill="none" stroke="var(--svg-overlay-tertiary, #3A6470)" stroke-width="2" stroke-dasharray="4 4" opacity="0.55" />
        <circle cx="${ghost.ballX}" cy="${groundY - 7 - ghost.teeH}" r="6.5" fill="none" stroke="var(--svg-tertiary, #3A6470)" stroke-width="2" stroke-dasharray="2 2" opacity="0.8" />
        <text x="${ghost.ballX}" y="${groundY - 22 - ghost.teeH}" text-anchor="middle" fill="var(--svg-text-sub)" font-size="9" font-weight="700" opacity="0.85">${ghost.shortName}</text>
      ` : ''}

      ${c.divot ? `<path d="M ${c.ballX - 3} ${groundY} Q ${(c.ballX + c.lowPointX) / 2} ${groundY + 12} ${c.lowPointX - 16} ${groundY}" fill="#78350F" opacity="0.85" />` : ''}

      <path d="M ${c.lowPointX + 140} 78 Q ${c.lowPointX} ${groundY + 15} ${c.lowPointX - 140} 78" fill="none" stroke="var(--svg-overlay-spine)" stroke-width="2.8" stroke-dasharray="7 5" class="comp-animated-path" />

      <circle cx="${c.lowPointX}" cy="${groundY + 3}" r="5.5" fill="var(--svg-overlay-spine)" />
      <text x="${c.lowPointX}" y="${groundY + 28}" text-anchor="middle" fill="var(--svg-overlay-spine)" font-size="9.5" font-weight="800">Tiefpunkt</text>

      <line x1="${c.ballX}" y1="${ballY}" x2="${c.ballX + c.launchDx}" y2="${ballY + c.launchDy}" stroke="var(--svg-turf-stroke)" stroke-width="2.2" stroke-dasharray="5 4" />

      ${c.teeH > 0 ? `<line x1="${c.ballX}" y1="${groundY}" x2="${c.ballX}" y2="${ballY + 6}" stroke="#D97706" stroke-width="3" />` : ''}
      <circle cx="${c.ballX}" cy="${ballY}" r="7.5" fill="var(--svg-ball-fill)" stroke="var(--svg-ball-stroke)" stroke-width="2" />

      ${playAnimation ? `
        <circle cx="${c.ballX}" cy="${ballY}" r="7" fill="var(--svg-turf-stroke)" style="--launch-dx: ${c.launchDx}px; --launch-dy: ${c.launchDy}px;" class="comp-ball-flying" />
      ` : ''}
    </svg>
  `;
}

/* ========================================================================
   TAB 7: TOOL – VIDEO-SCHWUNGANALYSE (UPLOAD, KAMERA, ZEITLUPE & LINIEN)
   ======================================================================== */
// v4.208.0: Werkzeuge erst zeigen, wenn ein Clip geladen ist (Linien auch bei der Live-Kamera)
function swingUpdateVideoState() {
  const sec = document.getElementById('tabVideo');
  const video = document.getElementById('swingVideoPlayer');
  if (!sec || !video) return;
  const live = !!swingCameraStream;
  const clip = !live && !!video.getAttribute('src');
  sec.classList.toggle('vid-live', live);
  sec.classList.toggle('vid-empty', !live && !clip);
}

function renderVideoSwingTool() {
  swingUpdateVideoState();
  renderSwingKeyframesGrid();
  renderSwingAutoPanel();
  renderSwingTracerPanel();
  drawSwingOverlayCanvas();
}

function handleSwingVideoUpload(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  stopSwingCamera(false);

  if (swingObjectUrl) {
    URL.revokeObjectURL(swingObjectUrl);
  }
  swingObjectUrl = URL.createObjectURL(file);
  swingRecordedBlob = null;
  setSwingSaveButtonVisible(false);
  const video = document.getElementById('swingVideoPlayer');
  const placeholder = document.getElementById('swingViewportPlaceholder');
  const statusText = document.getElementById('swingCameraStatusText');

  if (video) {
    video.srcObject = null;
    video.src = swingObjectUrl;
    video.load();
  }
  if (placeholder) placeholder.classList.add('hidden');
  if (statusText) statusText.textContent = `Clip geladen: ${file.name}`;
  swingUpdateVideoState();
  swingKeyframes = { setup: null, top: null, impact: null, finish: null };
  renderSwingKeyframesGrid();
  resetSwingPose();
  resetSwingTracer();
}

function onSwingVideoLoaded() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video) return;
  const dur = Number.isFinite(video.duration) ? video.duration : 0;
  document.getElementById('swingDurationReadout').textContent = `${dur.toFixed(2).replace('.', ',')} s`;
  fitSwingViewportToVideo();
  swingUpdateVideoState();
  updateSwingScrubberUI();
  drawSwingOverlayCanvas();
}

// Passt das Videofeld dem Seitenverhältnis an (Hochformat-Clips füllen so das Bild statt eines schmalen Streifens).
// Die Höhe wird auf ca. 62 % der Bildschirmhöhe begrenzt, damit die Bedienelemente erreichbar bleiben.
function fitSwingViewportToVideo() {
  const viewport = document.getElementById('swingViewport');
  const video = document.getElementById('swingVideoPlayer');
  if (!viewport || !video) return;
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) { resetSwingViewportFit(); return; }
  const ratio = Math.min(2.4, Math.max(0.4, w / h));
  viewport.style.aspectRatio = `${w} / ${h}`;
  viewport.style.width = `min(100%, ${(62 * ratio).toFixed(2)}vh)`;
}

function resetSwingViewportFit() {
  const viewport = document.getElementById('swingViewport');
  if (!viewport) return;
  viewport.style.aspectRatio = '';
  viewport.style.width = '';
}

function setSwingSaveButtonVisible(visible) {
  document.getElementById('btnSaveSwingClip')?.classList.toggle('hidden', !visible);
}

function saveSwingClip() {
  if (!swingRecordedBlob) return;
  const ext = /mp4/i.test(swingRecordedMime) ? 'mp4' : 'webm';
  const d = new Date();
  const stamp = `${localDateKey(d)}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const url = URL.createObjectURL(swingRecordedBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `golf-schwung-${stamp}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  showToast('Clip gespeichert.');
}

function updateSwingScrubberUI() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video) return;
  const cur = video.currentTime || 0;
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
  document.getElementById('swingCurrentTimeReadout').textContent = `${cur.toFixed(2).replace('.', ',')} s`;
  const scrubber = document.getElementById('swingScrubber');
  if (scrubber && !video.srcObject) {
    scrubber.value = String(Math.min(1000, Math.max(0, Math.round((cur / dur) * 1000))));
  }
  const icon = document.getElementById('swingPlayPauseIcon');
  const lbl = document.getElementById('swingPlayPauseLabel');
  if (icon && lbl) {
    if (video.paused) {
      icon.textContent = 'play_arrow';
      lbl.textContent = 'Abspielen';
    } else {
      icon.textContent = 'pause';
      lbl.textContent = 'Pause';
    }
  }
  drawSwingOverlayCanvas();
}

function scrubSwingVideo(sliderVal) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject || !Number.isFinite(video.duration) || video.duration <= 0) return;
  const ratio = parseInt(sliderVal, 10) / 1000;
  video.currentTime = ratio * video.duration;
  updateSwingScrubberUI();
}

function stepSwingTime(deltaSec) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject || !Number.isFinite(video.duration)) return;
  video.pause();
  video.currentTime = Math.min(video.duration, Math.max(0, (video.currentTime || 0) + deltaSec));
  updateSwingScrubberUI();
}

function toggleSwingPlayPause() {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || !video.src) return;
  if (video.paused) {
    video.play().catch(() => {});
  } else {
    video.pause();
  }
  updateSwingScrubberUI();
}

function setSwingPlaybackRate(rate) {
  const video = document.getElementById('swingVideoPlayer');
  if (video) video.playbackRate = rate;
  document.querySelectorAll('.swing-speed-btn').forEach(btn => {
    btn.classList.toggle('selected', parseFloat(btn.dataset.rate) === rate);
  });
}

async function toggleSwingCamera() {
  if (swingCameraStream) {
    stopSwingCamera(true);
    return;
  }

  const statusText = document.getElementById('swingCameraStatusText');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (statusText) statusText.textContent = 'Kamera wird von diesem Browser nicht unterstützt.';
    return;
  }

  if (swingTracer.picking !== null) cancelTracerPick();
  try {
    swingCameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
    const video = document.getElementById('swingVideoPlayer');
    const placeholder = document.getElementById('swingViewportPlaceholder');
    const recBtn = document.getElementById('btnRecordSwing');
    const camLabel = document.getElementById('btnCameraLabel');

    if (video) {
      video.src = '';
      video.srcObject = swingCameraStream;
      video.muted = true;
      await video.play();
    }
    if (placeholder) placeholder.classList.add('hidden');
    if (recBtn) recBtn.classList.remove('hidden');
    if (camLabel) camLabel.textContent = 'Kamera stoppen';
    if (statusText) statusText.textContent = 'Live-Kamera aktiv (Bereit für Aufnahme)';
    swingUpdateVideoState();
    drawSwingOverlayCanvas();
  } catch (err) {
    if (statusText) statusText.textContent = 'Kamerazugriff verweigert oder nicht verfügbar.';
  }
}

function stopSwingCamera(showPlaceholder = true) {
  if (isSwingRecording && swingMediaRecorder) {
    try { swingMediaRecorder.stop(); } catch (e) {}
    isSwingRecording = false;
  }
  if (swingCameraStream) {
    swingCameraStream.getTracks().forEach(t => t.stop());
    swingCameraStream = null;
  }
  const video = document.getElementById('swingVideoPlayer');
  if (video && video.srcObject) {
    video.srcObject = null;
  }
  const recBtn = document.getElementById('btnRecordSwing');
  const camLabel = document.getElementById('btnCameraLabel');
  const statusText = document.getElementById('swingCameraStatusText');
  if (recBtn) recBtn.classList.add('hidden');
  const recLabel = document.getElementById('btnRecordLabel');
  if (recLabel) recLabel.textContent = 'Aufnahme starten';
  if (camLabel) camLabel.textContent = 'Kamera starten';
  if (showPlaceholder) {
    resetSwingViewportFit();
    document.getElementById('swingViewportPlaceholder')?.classList.remove('hidden');
    if (statusText) statusText.textContent = 'Kamera beendet';
  }
  swingUpdateVideoState();
  drawSwingOverlayCanvas();
}

function toggleSwingRecording() {
  if (!swingCameraStream) return;
  const statusText = document.getElementById('swingCameraStatusText');
  const recLabel = document.getElementById('btnRecordLabel');

  if (!isSwingRecording) {
    if (typeof MediaRecorder === 'undefined') {
      if (statusText) statusText.textContent = 'MediaRecorder wird in diesem Browser nicht unterstützt.';
      return;
    }
    swingRecordedChunks = [];
    swingRecordedBlob = null;
    setSwingSaveButtonVisible(false);
    try {
      swingMediaRecorder = new MediaRecorder(swingCameraStream);
      swingMediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) swingRecordedChunks.push(e.data);
      };
      swingMediaRecorder.onstop = () => {
        swingRecordedMime = swingMediaRecorder.mimeType || 'video/webm';
        const blob = new Blob(swingRecordedChunks, { type: swingRecordedMime });
        swingRecordedBlob = blob;
        if (swingObjectUrl) URL.revokeObjectURL(swingObjectUrl);
        swingObjectUrl = URL.createObjectURL(blob);
        stopSwingCamera(false);
        const video = document.getElementById('swingVideoPlayer');
        if (video) {
          video.muted = false;
          video.src = swingObjectUrl;
          video.load();
        }
        swingUpdateVideoState();
        setSwingSaveButtonVisible(true);
        swingKeyframes = { setup: null, top: null, impact: null, finish: null };
        renderSwingKeyframesGrid();
        resetSwingPose();
        resetSwingTracer();
        if (statusText) statusText.textContent = 'Aufnahme bereit für Zeitlupe & Analyse – mit „Clip speichern“ sicherst du sie.';
      };
      swingMediaRecorder.start();
      isSwingRecording = true;
      if (recLabel) recLabel.textContent = 'Aufnahme stoppen';
      if (statusText) statusText.textContent = 'Aufnahme läuft… Schwung ausführen!';
    } catch (err) {
      if (statusText) statusText.textContent = 'Aufnahme konnte nicht gestartet werden.';
    }
  } else {
    try { swingMediaRecorder.stop(); } catch (e) {}
    isSwingRecording = false;
    if (recLabel) recLabel.textContent = 'Aufnahme starten';
  }
}

function toggleSwingOverlayLine(lineKey) {
  swingOverlayLines[lineKey] = !swingOverlayLines[lineKey];
  const btnId = lineKey === 'spine' ? 'btnLineSpine' : lineKey === 'plane' ? 'btnLinePlane' : 'btnLineHip';
  const btn = document.getElementById(btnId);
  if (btn) {
    btn.classList.toggle('selected', swingOverlayLines[lineKey]);
    const icon = btn.querySelector('.material-symbols-rounded');
    if (icon) icon.style.display = swingOverlayLines[lineKey] ? 'inline-flex' : 'none';
  }
  drawSwingOverlayCanvas();
}

function updateSwingOverlayParams() {
  const xVal = document.getElementById('spineXSlider')?.value || '52';
  const tVal = document.getElementById('spineTiltSlider')?.value || '-18';
  document.getElementById('spineXVal').textContent = `${xVal}%`;
  document.getElementById('spineTiltSliderVal').textContent = `${parseInt(tVal, 10) > 0 ? '+' : ''}${tVal}°`;
  drawSwingOverlayCanvas();
}

function resetSwingOverlayLines() {
  swingOverlayLines = { spine: true, plane: true, hip: true };
  document.getElementById('spineXSlider').value = '52';
  document.getElementById('spineTiltSlider').value = '-18';
  updateSwingOverlayParams();
  ['spine', 'plane', 'hip'].forEach(k => {
    const btnId = k === 'spine' ? 'btnLineSpine' : k === 'plane' ? 'btnLinePlane' : 'btnLineHip';
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.classList.add('selected');
      const icon = btn.querySelector('.material-symbols-rounded');
      if (icon) icon.style.display = 'inline-flex';
    }
  });
  drawSwingOverlayCanvas();
}

function drawSwingOverlayCanvas() {
  const viewport = document.getElementById('swingViewport');
  const canvas = document.getElementById('swingOverlayCanvas');
  if (!viewport || !canvas) return;

  const rect = viewport.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const spineXPct = (parseInt(document.getElementById('spineXSlider')?.value || '52', 10)) / 100;
  const spineTiltDeg = parseInt(document.getElementById('spineTiltSlider')?.value || '-18', 10);

  if (swingOverlayLines.hip) {
    ctx.strokeStyle = 'rgba(134, 216, 157, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    const hipY = h * 0.56;
    const ballY = h * 0.82;
    ctx.beginPath();
    ctx.moveTo(w * 0.15, hipY);
    ctx.lineTo(w * 0.85, hipY);
    ctx.moveTo(w * 0.15, ballY);
    ctx.lineTo(w * 0.85, ballY);
    ctx.stroke();
  }

  if (swingOverlayLines.spine) {
    const hipX = w * spineXPct;
    const hipY = h * 0.56;
    const len = h * 0.34;
    const rad = (spineTiltDeg * Math.PI) / 180;
    const topX = hipX + Math.sin(rad) * len;
    const topY = hipY - Math.cos(rad) * len;

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(topX, topY);
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(hipX, hipY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (swingOverlayLines.plane) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(w * 0.24, h * 0.82);
    ctx.lineTo(w * 0.78, h * 0.24);
    ctx.stroke();
  }

  drawSwingPoseOverlay(ctx, w, h);
  drawSwingTracerOverlay(ctx, w, h);
  ctx.restore();
}

function setSwingKeyframe(key) {
  const video = document.getElementById('swingVideoPlayer');
  if (!video || video.srcObject) return;
  swingKeyframes[key] = video.currentTime || 0;
  renderSwingKeyframesGrid();
}

function jumpToSwingKeyframe(key) {
  const timeSec = swingKeyframes[key];
  const video = document.getElementById('swingVideoPlayer');
  if (timeSec === null || timeSec === undefined || !video || video.srcObject) return;
  video.pause();
  video.currentTime = timeSec;
  updateSwingScrubberUI();
}

function renderSwingKeyframesGrid() {
  const grid = document.getElementById('swingKeyframesGrid');
  if (!grid) return;

  const phases = [
    { key: 'setup', label: '1. Setup' },
    { key: 'top', label: '2. Top (Umkehr)' },
    { key: 'impact', label: '3. Impact' },
    { key: 'finish', label: '4. Finish' }
  ];

  grid.innerHTML = phases.map(p => {
    const val = swingKeyframes[p.key];
    const hasVal = val !== null && val !== undefined;
    return `
      <div class="md-keyframe-tile">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.35rem;">
          <strong style="font-size: 0.82rem;">${p.label}</strong>
          <span class="font-mono" style="font-size: 0.75rem; font-weight: 700; color: var(--md-sys-color-primary); white-space: nowrap;">
            ${hasVal ? `${val.toFixed(2).replace('.', ',')} s` : '--:--'}
          </span>
        </div>
        <div style="display: flex; gap: 0.35rem; margin-top: 0.15rem;">
          <button type="button" onclick="setSwingKeyframe('${p.key}')" class="md-outlined-btn" style="flex: 1; min-width: 0; height: 2.5rem; padding: 0 0.35rem; font-size: 0.72rem;">Markieren</button>
          <button type="button" onclick="jumpToSwingKeyframe('${p.key}')" class="md-tonal-btn" style="flex: 1; min-width: 0; height: 2.5rem; padding: 0 0.35rem; font-size: 0.72rem;${hasVal ? '' : ' opacity: 0.45; cursor: not-allowed;'}" ${hasVal ? '' : 'disabled'}>Springen</button>
        </div>
      </div>
    `;
  }).join('');
}

window.addEventListener('resize', () => {
  if (typeof currentMainTab !== 'undefined' && currentMainTab === 'video') { fitSwingViewportToVideo(); drawSwingOverlayCanvas(); }
});
