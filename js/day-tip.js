/* Golf Pocket Trainer – Tagestipp vom Coach (v4.139.0).
   Ist heute nichts geplant, schlägt der Coach auf „Heute“ ein Training vor: passend zu Golf-Form,
   Trainings der letzten Wochen, Schwächen aus den Runden, anstehenden Terminen, Jahreszeit und Wetter.
   Das Wetter kommt von Open-Meteo (ohne Konto) für den Ort des Heimatplatzes – nie für den
   Standort des Handys. Abschaltbar unter „Coach anpassen“.
   Oben reine Funktionen (getestet in tests/day-tip.test.js), unten der App-Teil. */

const DAY_TIP_SWING_FOCUS = ['driver', 'irons', 'shortgame', 'putting'];
const DAY_TIP_FOCUS_LABEL = { driver: 'Abschlag', irons: 'Annäherung', shortgame: 'Kurzspiel', putting: 'Putten', basics: 'Grundlagen', course: 'Platz & Kopf', fitness: 'Fitness', mix: 'Allround' };
// Schwäche aus den Runden (coachLeaks) → Trainingsbereich
const DAY_TIP_LEAK_FOCUS = { putting: 'putting', tee: 'driver', approach: 'irons', penalty: 'course', doubles: 'course' };
const DAY_TIP_LEAK_LABEL = { putting: '3-Putts', tee: 'Abschläge', approach: 'Eisen ins Grün', penalty: 'Strafschläge', doubles: 'Doppel-Bogeys' };

// Jahreszeit aus dem Monat (1–12)
function dayTipSeason(month) {
  if ([12, 1, 2].includes(month)) return 'winter';
  if ([3, 4, 5].includes(month)) return 'spring';
  if ([6, 7, 8].includes(month)) return 'summer';
  return 'autumn';
}

/* Wetter von Open-Meteo vereinfacht: { code, tmax, tmin, rain, wind } → Art und kurze Beschreibung.
   WMO-Codes: 0–3 klar bis bewölkt, 45/48 Nebel, 51–67 Niesel/Regen, 71–77 Schnee, 80–82 Schauer,
   85/86 Schneeschauer, 95–99 Gewitter. */
function dayTipWeather(wx) {
  if (!wx || typeof wx.code !== 'number') return null;
  const c = wx.code;
  const sky = c === 0 ? 'sonnig' : c <= 2 ? 'heiter' : c === 3 ? 'bewölkt' : c <= 48 ? 'Nebel'
    : c <= 67 || (c >= 80 && c <= 82) ? 'Regen' : c <= 77 || c === 85 || c === 86 ? 'Schnee' : c >= 95 ? 'Gewitter' : 'wechselhaft';
  const wet = (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || (typeof wx.rain === 'number' && wx.rain >= 2);
  const snow = (c >= 71 && c <= 77) || c === 85 || c === 86;
  const storm = c >= 95 || (typeof wx.wind === 'number' && wx.wind >= 45);
  const cold = typeof wx.tmax === 'number' && wx.tmax < 5;
  const nice = !wet && !snow && !storm && !cold && c <= 3 && typeof wx.tmax === 'number' && wx.tmax >= 12;
  const temp = typeof wx.tmax === 'number' ? `${Math.round(wx.tmax)} °C` : '';
  return { sky, temp, outdoor: !wet && !snow && !storm && !cold, nice, wet, snow, storm, cold, label: [temp, sky].filter(Boolean).join(' · ') };
}

/* Der Vorschlag. ctx:
   month (1–12), daysSince (Tage seit dem letzten Training, null = noch nie), trainedToday,
   recent { [Fokus]: Anzahl Einheiten in den letzten 14 Tagen }, lastFocusDays { [Fokus]: Tage seit zuletzt },
   leak (Schlüssel aus coachLeaks oder null), event { type: 'tournament'|'round', inDays, title } oder null,
   challengeTomorrow (true, wenn morgen eine Challenge-Einheit fällig ist), wx (Open-Meteo, vereinfacht) oder null,
   place (Ortsname fürs Wetter).
   Ergebnis: { title, text, chips: [{ icon, label }], focus, placeKey, minutes } */
function dayTipSuggest(ctx) {
  const season = dayTipSeason(ctx.month);
  const w = dayTipWeather(ctx.wx);
  const chips = [];
  if (w) chips.push({ icon: w.wet ? 'rainy' : w.snow ? 'weather_snowy' : w.storm ? 'thunderstorm' : w.nice ? 'sunny' : 'partly_cloudy_day', label: w.label });
  chips.push({ icon: { winter: 'ac_unit', spring: 'local_florist', summer: 'wb_sunny', autumn: 'eco' }[season], label: { winter: 'Winter', spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst' }[season] });
  // Draußen trainieren? Wetter hat Vorrang, sonst die Jahreszeit
  const outdoor = w ? w.outdoor : season !== 'winter';
  const weatherWhy = w
    ? (w.outdoor ? `${w.label}${ctx.place ? ` in ${ctx.place}` : ''} – gutes Wetter zum Üben draußen.` : `${w.label}${ctx.place ? ` in ${ctx.place}` : ''} – heute lieber drinnen.`)
    : season === 'winter' ? 'Winterzeit – drinnen lässt sich viel fürs Frühjahr tun.' : '';
  const indoorPlace = (focus) => (focus === 'fitness' ? 'gym' : 'home');
  const outdoorPlace = (focus) => (focus === 'putting' || focus === 'shortgame' ? 'green' : focus === 'fitness' ? 'gym' : focus === 'driver' || focus === 'irons' ? 'range' : 'both');
  const placeFor = (focus) => (outdoor ? outdoorPlace(focus) : indoorPlace(focus));
  const placeWord = (key) => ({ home: 'zuhause', gym: 'im Fitnessstudio', green: 'am Übungsgrün', range: 'auf der Range', both: 'auf Range und Übungsgrün' }[key]);
  const done = (focus, minutes, title, why) => {
    const placeKey = placeFor(focus);
    return { title, text: [why, weatherWhy].filter(Boolean).join(' '), chips, focus, placeKey, minutes, placeLabel: placeWord(placeKey) };
  };

  // 1) Turnier oder Runde in den nächsten Tagen: Gefühl statt Technik
  if (ctx.event && ctx.event.inDays >= 1 && ctx.event.inDays <= 3) {
    const when = ctx.event.inDays === 1 ? 'morgen' : `in ${ctx.event.inDays} Tagen`;
    chips.push({ icon: ctx.event.type === 'tournament' ? 'emoji_events' : 'golf_course', label: `${ctx.event.type === 'tournament' ? 'Turnier' : 'Runde'} ${when}` });
    const focus = ctx.event.inDays === 1 ? 'putting' : 'shortgame';
    return done(focus, ctx.event.inDays === 1 ? 15 : 30, `${DAY_TIP_FOCUS_LABEL[focus]} fürs Gefühl`,
      `${ctx.event.title || (ctx.event.type === 'tournament' ? 'Dein Turnier' : 'Deine Runde')} ist ${when}. Jetzt nichts Neues ausprobieren – Gefühl und Vertrauen rund ums Grün holen.`);
  }
  // 2) Morgen steht eine Challenge-Einheit an: heute locker
  if (ctx.challengeTomorrow) {
    chips.push({ icon: 'calendar_month', label: 'Challenge morgen' });
    return done(outdoor ? 'putting' : 'fitness', 15, 'Locker bleiben', 'Morgen ist deine nächste Challenge-Einheit. Heute nur kurz und locker – Beweglichkeit oder ein paar Putts.');
  }
  // 3) Heute schon trainiert: nur ein kleiner Zusatz
  if (ctx.trainedToday) {
    return done('putting', 15, 'Kleiner Bonus', 'Du hast heute schon trainiert. Wenn du Lust hast: 15 Minuten Putten, ganz ohne Druck.');
  }
  // 4) Lange Pause: sanft wieder einsteigen
  if (ctx.daysSince === null) {
    return done('mix', 30, 'Leg los', 'Noch kein Training eingetragen. Starte mit einer Allround-Einheit – danach weiß ich besser, was dir guttut.');
  }
  if (ctx.daysSince >= 7) {
    chips.push({ icon: 'history', label: `${ctx.daysSince} Tage Pause` });
    return done(outdoor ? 'mix' : 'basics', 30, 'Sanft wieder einsteigen', `${ctx.daysSince} Tage ohne Training. Keine Rekorde heute – ${outdoor ? 'eine ruhige Allround-Einheit' : 'Grundlagen und Schwunggefühl'} bringt dich zurück in den Rhythmus.`);
  }
  // 5) Bereich wählen: Schwäche aus den Runden, sonst der am längsten vernachlässigte Bereich
  const leakFocus = ctx.leak && DAY_TIP_LEAK_FOCUS[ctx.leak];
  const recent = ctx.recent || {};
  const last = ctx.lastFocusDays || {};
  const neglected = DAY_TIP_SWING_FOCUS.slice().sort((a, b) => (recent[a] || 0) - (recent[b] || 0) || (last[b] ?? 999) - (last[a] ?? 999))[0];
  let focus = leakFocus || neglected;
  let why;
  if (leakFocus && (recent[leakFocus] || 0) < 3) {
    chips.push({ icon: 'troubleshoot', label: `Schwäche: ${DAY_TIP_LEAK_LABEL[ctx.leak]}` });
    why = `Deine Runden zeigen: ${DAY_TIP_LEAK_LABEL[ctx.leak]} kosten dich die meisten Schläge.`;
  } else {
    focus = neglected;
    const d = last[focus];
    chips.push({ icon: 'balance', label: `${DAY_TIP_FOCUS_LABEL[focus]} kam zu kurz` });
    why = d == null ? `${DAY_TIP_FOCUS_LABEL[focus]} hast du in letzter Zeit gar nicht trainiert.` : `${DAY_TIP_FOCUS_LABEL[focus]} hast du seit ${d} Tagen nicht trainiert.`;
  }
  // Drinnen geht nicht alles gleich gut: Abschlag/Annäherung zuhause = Schwungtechnik vor dem Spiegel
  if (!outdoor && (focus === 'driver' || focus === 'irons')) why += ' Zuhause heißt das: Schwungtechnik vor dem Spiegel, langsam und sauber.';
  if (!outdoor && season === 'winter' && focus === 'course') focus = 'basics';
  const minutes = ctx.daysSince <= 1 ? 30 : 45;
  return done(focus, minutes, `Heute: ${DAY_TIP_FOCUS_LABEL[focus]}`, why);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { dayTipSeason, dayTipWeather, dayTipSuggest };
}

/* ---------- App-Teil ---------- */

const DAY_TIP_WX_KEY = 'gpg_wx';
const DAY_TIP_WX_MAX_AGE = 3 * 3600 * 1000;
let dayTipWxLoading = false;
let dayTipWxTried = 0;   // letzter Versuch: nach einem Fehler höchstens alle 10 Minuten neu

// Ort fürs Wetter: Heimatplatz, sonst der zuletzt gespielte hinterlegte Platz
function dayTipWeatherSpot() {
  const names = [typeof userProfile !== 'undefined' ? userProfile.home : '', ...(typeof scoredRounds !== 'undefined' ? scoredRounds.map(r => r.course) : [])];
  for (const n of names) {
    const pre = n && presetFor(n);
    if (pre && pre.loc) return { key: pre.id, lat: pre.loc.lat, lon: pre.loc.lon, place: pre.loc.place };
  }
  return null;
}

function dayTipWeatherOn() {
  return typeof coachState === 'undefined' || coachState.wx !== false;
}

function dayTipCachedWeather(spot) {
  try {
    const c = JSON.parse(localStorage.getItem(DAY_TIP_WX_KEY) || 'null');
    if (c && c.key === spot.key && c.d === localDateKey()) return c;
  } catch (e) { /* ignorieren */ }
  return null;
}

// Wetter für heute holen (höchstens alle 3 Stunden); danach die Karte neu zeichnen
function dayTipFetchWeather(spot) {
  if (dayTipWxLoading || Date.now() - dayTipWxTried < 10 * 60 * 1000 || typeof fetch !== 'function' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  dayTipWxLoading = true;
  dayTipWxTried = Date.now();
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=auto&forecast_days=1`;
  fetch(url).then(r => (r.ok ? r.json() : null)).then(j => {
    const d = j && j.daily;
    if (!d || !Array.isArray(d.weather_code)) return;
    const wx = { code: d.weather_code[0], tmax: d.temperature_2m_max[0], tmin: d.temperature_2m_min[0], rain: d.precipitation_sum[0], wind: d.wind_speed_10m_max[0] };
    try { localStorage.setItem(DAY_TIP_WX_KEY, JSON.stringify({ key: spot.key, d: localDateKey(), at: Date.now(), wx })); } catch (e) { /* ignorieren */ }
    if (typeof currentMainTab !== 'undefined' && currentMainTab === 'stats' && typeof renderTodayFocusCard === 'function') renderTodayFocusCard();
  }).catch(() => { /* offline oder gesperrt: Tipp ohne Wetter */ }).finally(() => { dayTipWxLoading = false; });
}

function dayTipWeatherNow() {
  if (!dayTipWeatherOn()) return { wx: null, place: '' };
  const spot = dayTipWeatherSpot();
  if (!spot) return { wx: null, place: '' };
  const c = dayTipCachedWeather(spot);
  if (!c || Date.now() - (c.at || 0) > DAY_TIP_WX_MAX_AGE) dayTipFetchWeather(spot);
  return { wx: c ? c.wx : null, place: spot.place };
}

// Was der Tipp über dich weiß
function dayTipContext() {
  const today = localDateKey();
  const form = todayGolfForm();
  const recent = {};
  const lastFocusDays = {};
  Object.values(dailyCheckins || {}).forEach(e => {
    if (!e || !Array.isArray(e.focusKeys) || !isValidIsoDate(e.date) || e.date > today) return;
    const ago = daysBetweenKeys(e.date, today);
    const keys = e.focusKeys.includes('mix') ? DAY_TIP_SWING_FOCUS : e.focusKeys.map(k => (k === 'shaping' ? 'irons' : k));
    keys.forEach(k => {
      if (ago <= 14) recent[k] = (recent[k] || 0) + 1;
      if (lastFocusDays[k] === undefined || ago < lastFocusDays[k]) lastFocusDays[k] = ago;
    });
  });
  let leak = null;
  if (typeof coachProfile === 'function' && typeof statRounds === 'function') {
    const p = coachProfile(statRounds());
    if (p.n >= 2 && p.leaks.length) leak = p.leaks[0].key;
  }
  let event = null;
  if (typeof plannedEvents !== 'undefined') {
    const up = plannedEvents.filter(e => (e.type === 'tournament' || e.type === 'round') && e.date > today && daysBetweenKeys(today, e.date) <= 3)
      .sort((a, b) => (a.date < b.date ? -1 : 1) || (a.type === 'tournament' ? -1 : 1))[0];
    if (up) event = { type: up.type, inDays: daysBetweenKeys(today, up.date), title: up.title };
  }
  let challengeTomorrow = false;
  if (typeof challengeStatus !== 'undefined' && challengeStatus !== 'none' && !isChallengePaused()) {
    const next = getChallengeSessions().find(s => !completedChallengeDays.has(s.day));
    const iso = next ? getChallengeIsoForDay(challengeStartDate, next.day) : '';
    challengeTomorrow = !!iso && daysBetweenKeys(today, iso) === 1;
  }
  const { wx, place } = dayTipWeatherNow();
  return { month: new Date().getMonth() + 1, daysSince: form.daysSince, trainedToday: form.daysSince === 0, recent, lastFocusDays, leak, event, challengeTomorrow, wx, place };
}

let dayTipLast = null;

// Inhalt der Karte „Heute ist nichts geplant“: Coach-Tipp mit Knopf, der das Training vorbereitet
function dayTipHtml() {
  const tip = dayTipSuggest(dayTipContext());
  dayTipLast = tip;
  const avatar = typeof coachAvatarInner === 'function' ? `<span class="coach-avatar small${coachAvatarCls()}" aria-hidden="true">${coachAvatarInner()}</span>` : '';
  const name = typeof coachLabel === 'function' ? coachLabel() : 'Dein Coach';
  // v4.140.0: als grüne Sprechblase wie auf der Runde – Coach links, Blase eingerückt daneben
  return `<div class="coach-tip td-tip" role="status">
    ${avatar}
    <div class="coach-bubble td-tip-bubble">
      <div class="coach-kicker">${escRound(name)} · Tipp für heute</div>
      <strong class="td-tip-title font-display">${escRound(tip.title)}</strong>
      <p>${escRound(tip.text)}</p>
      <div class="td-tip-chips">${tip.chips.map(c => `<span class="td-tip-chip"><span class="material-symbols-rounded" aria-hidden="true">${c.icon}</span>${escRound(c.label)}</span>`).join('')}</div>
      <div class="td-focus-btns">
        <button type="button" class="md-filled-btn" onclick="startDayTip()"><span class="material-symbols-rounded" style="font-size: 18px;">play_arrow</span><span>${escRound(DAY_TIP_FOCUS_LABEL[tip.focus])} · ${tip.minutes} Min. ${escRound(tip.placeLabel)}</span></button>
        <button type="button" class="md-tonal-btn" onclick="openSpontanSheet()"><span class="material-symbols-rounded" style="font-size: 18px;">tune</span><span>Selbst wählen</span></button>
        <button type="button" class="md-text-btn" onclick="openCalendarAt()"><span class="material-symbols-rounded" style="font-size: 18px;">event</span><span>Planen</span></button>
      </div>
    </div>
  </div>`;
}

// Tipp übernehmen: Fokus, Ort und Dauer im Trainingsplan vorwählen und das Blatt öffnen
function startDayTip() {
  const tip = dayTipLast;
  if (!tip || typeof checkinUi === 'undefined') { openSpontanSheet(); return; }
  checkinUi.focus = [tip.focus];
  checkinUi.place = tip.placeKey;
  checkinUi.minutes = CHECKIN_MINUTES.includes(tip.minutes) ? tip.minutes : CHECKIN_MINUTES.reduce((a, m) => (Math.abs(m - tip.minutes) < Math.abs(a - tip.minutes) ? m : a));
  checkinUi.touched = true;
  checkinUi.editing = false;
  openSpontanSheet();
}
