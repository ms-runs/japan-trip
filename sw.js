// Offline start for the Japan trip planner.
//
// The page, its icons and the Google Fonts it uses are kept on the phone. Opening the planner with no signal
// (a Shinkansen tunnel, airplane mode, no roaming data) loads the saved copy, and the plan and budget come from
// this phone's own storage as before. With a connection, the newest page always wins: it is fetched first, and the
// saved copy is only used if that fails or takes more than a few seconds.
//
// Nothing about the trip is stored here: no plan, no trip code, no booking files. Those stay in the page's own storage.
const CACHE = 'japan-trip-shell-v2';
// App icons for the Apps page (kept so the tiles look right offline)
const APP_ICONS = ['icons/airalo.jpg', 'icons/docomo-bike.jpg', 'icons/getyourguide.jpg', 'icons/go.jpg', 'icons/google-maps.jpg', 'icons/gurunavi.jpg', 'icons/hello-cycling.jpg', 'icons/jorudan.jpg', 'icons/kkday.jpg', 'icons/klook.jpg', 'icons/luup.jpg', 'icons/navitime.jpg', 'icons/retty.jpg', 'icons/saily.jpg', 'icons/sride.jpg', 'icons/suica.jpg', 'icons/tabelog.jpg', 'icons/uber.jpg', 'icons/ubigi.jpg', 'icons/uniqlo.jpg', 'icons/welcome-suica.jpg'];
const SHELL = ['./', 'index.html', 'icon-192.png', 'apple-touch-icon.png', ...APP_ICONS];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SLOW_MS = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('japan-trip-shell-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const withTimeout = (p, ms) => new Promise((ok, fail) => { const t = setTimeout(() => fail(new Error('slow')), ms); p.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); fail(e); }); });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Fonts: keep the first copy for good.
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;   // the shared plan (Supabase) and everything else goes straight to the network
  // The page and its files: network first, saved copy as the fallback.
  e.respondWith(caches.open(CACHE).then(async c => {
    try {
      const res = await withTimeout(fetch(req), req.mode === 'navigate' ? SLOW_MS : 15000);
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(req, {ignoreSearch: true}) || (req.mode === 'navigate' ? await c.match('index.html') : null);
      if (hit) return hit;
      throw err;
    }
  }));
});
