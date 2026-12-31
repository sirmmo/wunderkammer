// Service worker: makes Wunderkammer installable and playable offline.
//
// The page, its code, the game's rules and the works' data are kept when the worker installs, and
// fetched from the network first afterwards, so a new deploy shows up on the next load (and the
// copy is used when offline). The works' images and raw records come in packs
// (data/packs/img-<hash>.bin, raw-<hash>.json; tools/pack-assets.mjs), named by their content: they
// are kept as they are first fetched, across builds, and served from the cache from then on; the
// page can also ask for all of them at once (the menu's "Keep every work for offline play").
// Unpacked single images (data/img/*.webp, in development) are kept the same way. Other sites and
// non-GET requests are never touched. The long campaign's works (data/artworks-long.json) are not
// kept at install: they are kept when the long campaign is first opened, or with the rest.

const BUILD = '__BUILD__';            // replaced with the commit id when deploying
const CACHE = `wunderkammer-${BUILD}`;
const IMAGES = 'wunderkammer-images'; // kept across builds: the images do not change with the code
const CORE = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  // The terms and the privacy policy, readable offline too (js/legal.js picks their language).
  'terms.html', 'privacy.html', 'js/legal.js',
  'js/main.js', 'js/util.js', 'js/install.js', 'js/wavedash.js', 'js/assets.js', 'js/campaign.js', 'js/online.js', 'js/net.js',
  'js/cabinets.js', 'js/table-ui.js', 'js/export.js', 'js/finds.js', 'js/finds-ui.js', 'js/guide.js', 'js/guide-ui.js', 'js/titles.js', 'vendor/opencurator/src/export.js',
  'vendor/opencurator/src/browser.js', 'vendor/opencurator/src/index.js', 'vendor/opencurator/src/engine.js',
  'vendor/opencurator/src/game.js', 'vendor/opencurator/src/rules.js', 'vendor/opencurator/src/glassbox.js',
  'vendor/opencurator/src/toml.js', 'vendor/opencurator/src/params.js', 'vendor/opencurator/src/rng.js',
  'vendor/opencurator/src/campaign.js', 'vendor/opencurator/src/campaign-game.js', 'vendor/opencurator/src/script.js',
  'vendor/opencurator/src/table.js', 'vendor/opencurator/src/simulate.js', 'vendor/opencurator/src/simulate-campaign.js',
  'game/game.toml', 'game/params.toml', 'game/taste.gbx', 'data/artworks.json',
  'game/campaign.toml', 'game/campaign.gbx', 'game/history.cur', 'game/museum.cur', 'game/campaign.json',
  // The long campaign's rules (small); its works (data/artworks-long.json, four megabytes) are kept
  // when it is first played, or with the menu's "Keep every work", not by every visitor.
  'vendor/opencurator/src/long.js', 'game/long.toml', 'game/long-campaign.toml', 'game/long.gbx', 'game/history-modern.cur',
  'game/museum-long.cur', 'game/future.cur', 'game/long.json',
  'fonts/im-fell-english.woff2', 'fonts/im-fell-english-italic.woff2', 'fonts/im-fell-english-sc.woff2',
  'fonts/im-fell-dw-pica.woff2', 'fonts/im-fell-dw-pica-italic.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
];
const STATIC = /\.(png|jpe?g|webp|woff2?)$/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    await cache.add('data/packs/index.json').catch(() => {});   // absent before packing, in development
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('wunderkammer-') && key !== CACHE && key !== IMAGES) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

const inScope = (url) => {
  const scope = new URL(self.registration.scope);
  return url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
};
// The packs and single images: named by content (or by work), so kept across builds.
const isImage = (url) => /\/data\/(img\/[^/]+\.webp|packs\/(img|raw)-[0-9a-f]+\.(bin|json))$/.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || !inScope(url)) return;
  if (isImage(url)) event.respondWith(cacheFirst(req, IMAGES));
  else event.respondWith(STATIC.test(url.pathname) ? cacheFirst(req, CACHE) : networkFirst(req));
});

// Files to keep: those the page loaded before this worker controlled it, or every image.
self.addEventListener('message', (event) => {
  const urls = event.data && event.data.keep;
  if (!Array.isArray(urls)) return;
  event.waitUntil((async () => {
    const todo = urls.filter((u) => typeof u === 'string' && inScope(new URL(u)));
    let done = 0;
    const next = async () => {
      for (let u = todo.pop(); u; u = todo.pop()) {
        const cache = await caches.open(isImage(new URL(u)) ? IMAGES : CACHE);
        try {
          if (!(await cache.match(u))) {
            const res = await fetch(u);
            if (res.ok && res.type === 'basic') await cache.put(u, res);
          }
        } catch { /* it will be cached when it is next used */ }
        done++;
        if (event.source && done % 100 === 0) event.source.postMessage({ kept: done });
      }
    };
    await Promise.all([next(), next(), next(), next(), next(), next()]);
    if (event.source) event.source.postMessage({ kept: done, finished: true });
  })());
});

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  return hit || refresh(req, name);
}

async function networkFirst(req) {
  try {
    return await refresh(req, CACHE);
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    throw err;
  }
}

async function refresh(req, name) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(name).then((c) => c.put(req, copy));
  }
  return res;
}
