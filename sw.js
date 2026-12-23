// Offline-Betrieb: zuerst das Netz, damit neue Versionen sofort ankommen, sonst der Zwischenspeicher
const CACHE = 'water-sort-d25d5b54402a', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'engine/', 'engine/platsch-engine.js', 'rennen/', 'waffen/'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('water-sort-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const saved = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  const fresh = fetch(e.request, e.request.mode === 'navigate' ? { cache: 'no-cache' } : {}).then(r => {
    if (!r.ok && r.status >= 500) throw new Error('Server');
    return r;
  });
  const slow = new Promise((_, no) => setTimeout(no, 4000)); // sehr schlechtes Netz: lieber die gespeicherte Fassung
  e.respondWith(Promise.race([fresh, slow]).catch(() => saved().then(r => r || fresh)));
});
