const CACHE = 'kyanite-chat-v72';
const ASSETS = [
  './modules/onion-transport.js',
  './icon-192.png',
  './icon-512.png',
  './message.wav',
  './connected.wav', './alert.wav', './key.wav', './sent.wav',
  './strings.js',
  './', './index.html', './app.js', './i18n.js',
  './manifest.json', './icon-maskable-512.png',
  './modules/crypto.worker.js', './modules/sas.js', './modules/session.js', './invite.js', './admin.js', './presets.js', './modules/vault.js', './modules/identity.js', './desktop.css', './wallpaper.jpg',
  './modules/trystero-torrent.js',
  './modules/trystero-nostr.js',
  './modules/trystero-mqtt.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS).catch(()=>{})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).pathname.startsWith('/api/')) return; // kyanite-onion, never cached
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(request, copy)).catch(()=>{});
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
