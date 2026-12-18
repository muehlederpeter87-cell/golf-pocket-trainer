/* Golf Pocket Trainer – Daten & Backup (v4.95.0, bis v4.155.0 „Daten verwalten“).
   Sichern, Wiederherstellen und Zurücksetzen an einem Ort (Menü ⋮ → Einstellungen → Daten & Backup).
   Der einzige Ort, an dem sich Fortschritt im Ganzen zurücksetzen lässt.
   Vorher standen diese Knöpfe auf den Seiten Drills, Challenge, Weg zu Scratch (heute Spielstrategie) und Activity –
   zu nah an Knöpfen, die man täglich benutzt. Jeder Punkt sagt, was genau gelöscht wird. */

function dataManageItems() {
  const drillIds = TRAINING_DRILLS.filter(d => repDates('drill', d.id).length).map(d => d.id);
  const drillDays = drillIds.reduce((a, id) => a + repDates('drill', id).length, 0);
  const items = [{
    key: 'drills',
    icon: 'fitness_center',
    title: 'Drill-Fortschritt',
    what: 'Trainingstage, Stufen und XP aller Drills.',
    count: drillIds.length ? `${drillIds.length} ${drillIds.length === 1 ? 'Drill' : 'Drills'} · ${drillDays} ${drillDays === 1 ? 'Trainingstag' : 'Trainingstage'}` : '',
    action: 'resetCompletedDrills'
  }];
  if (challengeStatus !== 'none') {
    const done = completedChallengeDays.size;
    items.push({
      key: 'challenge',
      icon: 'flag',
      title: 'Challenge-Fortschritt',
      what: 'Erledigte Einheiten, Testergebnisse und Packliste. Der Kalender der Challenge startet heute neu.',
      count: done ? `${challengeDisplayName()} · ${done} von ${challengeTotal()} Einheiten` : '',
      action: 'resetChallenge40Progress'
    });
  }
  // Spielstrategie (bis v4.154.1 zum Abhaken): Zurücksetzen nur noch, solange es alte Häkchen gibt
  const sp = masteredScratchPillars.size;
  if (sp) items.push({
    key: 'scratch',
    icon: 'workspace_premium',
    title: 'Spielstrategie (früher abgehakt)',
    what: 'Deine früheren Häkchen bei den Prinzipien samt ihrer XP.',
    count: `${sp} von ${SCRATCH_PILLARS.length} Prinzipien`,
    action: 'resetScratchMastered'
  });
  items.push({
    key: 'activity',
    icon: 'history',
    title: 'Aktivitäten-Verlauf',
    what: 'Alle Einträge im Zeitverlauf. XP, Drill-Stufen und Wiederholungen bleiben erhalten.',
    count: activityLog.length ? `${activityLog.length} ${activityLog.length === 1 ? 'Eintrag' : 'Einträge'}` : '',
    action: 'clearActivityLogHistory'
  }, {
    key: 'coachlog',
    icon: 'assignment',
    title: 'Coach-Verlauf',
    what: 'Gespeicherte Empfehlungen, angenommene Vorschläge und Runden-Zusammenfassungen. Fazits und Reports bleiben, weil sie aus deinen Runden entstehen.',
    count: coachLog.length ? `${coachLog.length} ${coachLog.length === 1 ? 'Eintrag' : 'Einträge'}` : '',
    action: 'clearCoachLog'
  });
  return items;
}

function runDataReset(action) {
  const fn = window[action];
  if (typeof fn === 'function') fn();
  // Die Reset-Funktionen zeichnen ihre eigene Seite neu – hier bleibt „Daten & Backup“ offen
  if (currentMainTab === 'data') {
    ['tabDrills', 'tabChallenge', 'tabScratch'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('tabData')?.classList.remove('hidden');
    renderDataManageView();
  }
}

function renderDataManageView() {
  const root = document.getElementById('dataRoot');
  if (!root) return;
  const items = dataManageItems();
  root.innerHTML = `
  ${typeof accountCardHtml === 'function' ? accountCardHtml() : ''}
  <article class="md-home-card">
    <div class="md-home-row">
      <span class="md-today-icon"><span class="material-symbols-rounded filled">download</span></span>
      <span class="md-today-text">
        <span class="md-today-label">Erst sichern</span>
        <span class="md-today-title">Backup deiner Daten</span>
      </span>
    </div>
    ${typeof backupStatusHtml === 'function' ? backupStatusHtml() : ''}
    <p class="sc-hint" style="margin: 0;">Das Backup ist eine Datei mit all deinen Daten. Speichere sie zum Beispiel in deiner Cloud – mit „Wiederherstellen“ holst du alles zurück, auch auf einem neuen Handy.</p>
    <div class="dm-backup-btns">
      <button type="button" class="md-filled-btn" style="justify-content: center;" onclick="exportBackup()">
        <span class="material-symbols-rounded" style="font-size: 18px;">download</span><span>Sichern</span>
      </button>
      <button type="button" class="md-outlined-btn" style="justify-content: center;" onclick="triggerImportBackup()">
        <span class="material-symbols-rounded" style="font-size: 18px;">upload_file</span><span>Wiederherstellen</span>
      </button>
    </div>
  </article>

  <div class="md-home-section">Fremddaten einbinden</div>
  <article class="md-home-card hub-list">
    <button type="button" class="hub-row" onclick="triggerRoundsImport()">
      <span class="material-symbols-rounded hub-row-icon" aria-hidden="true">upload_file</span>
      <span class="hub-row-text">Runden aus anderen Apps</span><span class="md-menu-badge">${ROUND_IMPORT_APPS.join(', ')}</span>
      <span class="material-symbols-rounded hub-go" aria-hidden="true">chevron_right</span>
    </button>
  </article>
  <p class="sc-hint" style="margin: -0.4rem 0.25rem 0;">Unterstützt: ${roundImportAppsText()}. Fügt Runden hinzu, ersetzt nichts. ${typeof GARMIN_GUIDE_URL !== 'undefined' ? `<a href="${GARMIN_GUIDE_URL}" target="_blank" rel="noopener">Garmin-Runden: so geht’s</a>` : ''}</p>

  <div class="md-home-section">Zurücksetzen</div>
  <p class="sc-hint" style="margin: -0.4rem 0.25rem 0;">Lässt sich nicht rückgängig machen – sichere vorher ein Backup.${typeof accountSignedIn === 'function' && accountSignedIn() ? ' Mit deinem Konto gilt das auch auf deinen anderen Geräten.' : ''}</p>
  <article class="md-home-card dm-list">
    ${items.map(it => `
    <div class="dm-item">
      <span class="material-symbols-rounded dm-icon" aria-hidden="true">${it.icon}</span>
      <div class="dm-text">
        <strong>${it.title}</strong>
        <span>${it.what}</span>
        <span class="dm-count">${it.count || 'Nichts gespeichert'}</span>
      </div>
      <button type="button" class="md-outlined-btn dm-btn" ${it.count ? '' : 'disabled'} onclick="runDataReset('${it.action}')" aria-label="${it.title} zurücksetzen">Zurücksetzen</button>
    </div>`).join('')}
  </article>
  <p class="sc-hint" style="margin: 0 0.25rem;">Runden, Plätze, Termine, Schläger und Golffreunde löschst du einzeln dort, wo du sie siehst.</p>`;
}
