// Netz zuerst, damit News aktuell sind. Offline kommt der letzte Stand.
const C = 'v10';
const SHELL = ['./', 'style.css', 'app.js', 'entdecken.js', 'interessen.js', 'news.json', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(C);
    try { const r = await fetch(e.request); if (r.ok) await cache.put(e.request, r.clone()); return r; }
    catch { return (await cache.match(e.request)) ?? Response.error(); }
  })());
});
