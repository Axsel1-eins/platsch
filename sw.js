// Offline-Betrieb: zuerst das Netz, damit neue Versionen sofort ankommen, sonst der Zwischenspeicher
const CACHE = 'water-sort-832c59ba0fbb', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'engine/', 'engine/platsch-engine.js', 'rennen/', 'waffen/'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('water-sort-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const main = url.origin + url.pathname.replace(/index\.html$/, '').replace(/([^/])$/, '$1/');      // „waffen“ und „waffen/index.html“ meinen „waffen/“
  const saved = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' && main !== url.href ? c.match(main).then(m => m && Response.redirect(main)) : r)));
  // immer nachfragen, ob es Neues gibt: sonst trifft nach einem Update die neue Seite auf die alte Engine
  const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (!r.ok && r.status >= 500) throw new Error('Server');
    return r;
  });
  const slow = new Promise((_, no) => setTimeout(no, 4000)); // sehr schlechtes Netz: lieber die gespeicherte Fassung
  e.respondWith(Promise.race([fresh, slow]).catch(() => saved().then(r => r || fresh)));
});
