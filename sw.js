/* Golf Pocket Trainer – Service Worker
   Strategie:
   - App-Shell (index.html, CSS, JS, Inhaltsdaten, Manifest, Icons): beim Installieren zwischengespeichert.
     Seitenaufrufe, CSS und JS sind "network-first" (Updates kommen sofort und passend zueinander an),
     offline greift der Cache. Icons und Manifest: cache-first.
   - Google Fonts (CSS + Schriftdateien) und YouTube-Vorschaubilder:
     "stale-while-revalidate" in einem Laufzeit-Cache. Nach dem ersten Online-Besuch sind sie offline da.
   - Bewegungserkennung der Schwunganalyse (jsdelivr + Google-Modell, feste Version): cache-first.
   - Alles andere (z. B. YouTube-Player) wird nicht angefasst.
   Bei jedem Release VERSION erhöhen, damit der Shell-Cache erneuert wird. */
const VERSION = 'v4.242.0';
const SHELL_CACHE = `gpg-shell-${VERSION}`;
const RUNTIME_CACHE = 'gpg-runtime-v1';
const RUNTIME_MAX_ENTRIES = 80;
const NAVIGATION_TIMEOUT_MS = 4000;

const SHELL_FILES = [
  './',
  './index.html',
  './css/app.css',
  './data/changelog.js',
  './data/mental.js',
  './data/technique.js',
  './data/warmups.js',
  './data/drills.js',
  './data/course-drills.js',
  './data/rules.js',
  './data/scratch.js',
  './data/challenge.js',
  './data/courses.js',
  './data/cup-config.js',
  './js/round-stats.js',
  './js/game-modes.js',
  './js/round-kind.js',
  './js/course-training.js',
  './js/rounds.js',
  './js/cup-sync.js',
  './js/account-sync.js',
  './js/courses.js',
  './js/bag.js',
  './js/friends.js',
  './js/friends-online.js',
  './js/round-share.js',
  './js/live-round.js',
  './js/kudos.js',
  './js/form-share.js',
  './js/avatars.js',
  './js/profile.js',
  './js/share-card.js',
  './js/gps.js',
  './js/hcp.js',
  './js/challenge.js',
  './js/calendar.js',
  './js/coach.js',
  './js/coach-log.js',
  './js/backup-guard.js',
  './js/hcp-forecast.js',
  './js/technique.js',
  './js/swing-pose.js',
  './js/swing-tracer.js',
  './js/newcomer.js',
  './js/training.js',
  './js/rules.js',
  './js/progress.js',
  './js/checkin.js',
  './js/day-tip.js',
  './js/today.js',
  './js/performance.js',
  './js/shots.js',
  './js/celebrate.js',
  './js/tee-shot.js',
  './js/session-timer.js',
  './js/start-sheet.js',
  './js/metronome.js',
  './js/data-manage.js',
  './js/whats-new.js',
  './js/feedback.js',
  './js/features.js',
  './js/tour.js',
  './js/setup-check.js',
  './js/strategy-minute.js',
  './js/theme-colors.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-48.png',
  './img/avatars/golfer-1.webp',
  './img/avatars/golfer-2.webp',
  './img/avatars/golfer-3.webp',
  './img/avatars/golfer-4.webp',
  './img/avatars/golfer-5.webp',
  './img/avatars/golfer-6.webp',
  './img/avatars/golfer-7.webp',
  './img/avatars/golfer-8.webp',
  './img/avatars/golfer-9.webp',
  './img/avatars/golfer-10.webp',
  './img/avatars/golfer-11.webp',
  './img/avatars/golfer-12.webp',
  './img/avatars/golfer-13.webp',
  './img/avatars/golfer-14.webp',
  './img/avatars/golfer-15.webp',
  './img/avatars/golfer-16.webp',
  './img/avatars/golfer-17.webp',
  './img/avatars/golfer-18.webp',
  './img/avatars/golfer-19.webp',
  './img/avatars/golfer-20.webp',
  './img/avatars/golfer-21.webp',
  './img/avatars/golfer-22.webp',
  './img/avatars/golfer-23.webp',
  './img/avatars/golfer-24.webp',
  './img/avatars/golfer-25.webp',
  './img/avatars/golfer-26.webp',
  './img/avatars/golfer-27.webp',
  './img/avatars/golfer-28.webp',
  './img/avatars/golfer-29.webp',
  './img/avatars/golfer-30.webp',
  './img/avatars/golfer-31.webp',
  './img/avatars/golfer-32.webp',
  './img/avatars/golfer-33.webp',
  './img/avatars/golfer-34.webp',
  './img/avatars/golfer-35.webp',
  './img/avatars/golfer-36.webp',
  './img/avatars/golfer-37.webp',
  './img/avatars/golfer-38.webp',
  './img/avatars/golfer-39.webp',
  './img/avatars/golfer-40.webp',
  './img/avatars/golfer-41.webp',
  './img/avatars/golfer-42.webp',
  './img/avatars/golfer-43.webp',
  './img/avatars/golfer-44.webp'
];

const RUNTIME_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'i.ytimg.com'];
// Bewegungserkennung für die Schwunganalyse (Bibliothek + Modell, ca. 25 MB): einmal laden, dann offline.
// Die Adressen enthalten eine feste Version – ein neuer Stand bekommt eine neue Adresse.
const POSE_CACHE = 'gpg-pose-v1';
function isPoseAsset(url) {
  return (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/npm/@mediapipe/tasks-vision@'))
    || (url.hostname === 'storage.googleapis.com' && url.pathname.startsWith('/mediapipe-models/'));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Einzeln laden: eine fehlende Datei (z. B. Icon) verhindert nicht die Offline-Fähigkeit.
    await Promise.allSettled(
      SHELL_FILES.map((url) => cache.add(new Request(url, { cache: 'reload' })))
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('gpg-shell-') && k !== SHELL_CACHE)
        .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(
      (res) => { clearTimeout(timer); resolve(res); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

async function handleNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetchWithTimeout(request, NAVIGATION_TIMEOUT_MS);
    if (fresh && fresh.ok) cache.put('./index.html', fresh.clone());
    return fresh;
  } catch (e) {
    const cached = (await cache.match('./index.html')) || (await cache.match('./'));
    if (cached) return cached;
    return new Response('Offline – Golf Pocket Trainer wurde noch nicht vollständig geladen.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

// CSS/JS: network-first, damit HTML, Code und Daten nie aus verschiedenen Versionen stammen
async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetchWithTimeout(request, NAVIGATION_TIMEOUT_MS);
    if (fresh && fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (e) {
    const cached = await cache.match(request, { ignoreSearch: true });
    return cached || Response.error();
  }
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - maxEntries; i++) {
    await cache.delete(keys[i]);
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((res) => {
      // Opaque Antworten (Cross-Origin <link>/<img>) sind für Anzeige und Cache in Ordnung.
      if (res && (res.ok || res.type === 'opaque')) {
        cache.put(request, res.clone()).then(() => trimCache(cache, RUNTIME_MAX_ENTRIES));
      }
      return res;
    })
    .catch(() => null);
  if (cached) return cached;
  const res = await network;
  return res || Response.error();
}

async function poseCacheFirst(request) {
  const cache = await caches.open(POSE_CACHE);
  const cached = await cache.match(request.url);
  if (cached) return cached;
  const res = await fetch(request);
  if (res && res.ok) cache.put(request.url, res.clone());
  return res;
}

async function cacheFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const res = await fetch(request);
  if (res && res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.origin === self.location.origin && /\.(js|css)$/.test(url.pathname)) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (RUNTIME_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (isPoseAsset(url)) {
    event.respondWith(poseCacheFirst(request));
  }
});
