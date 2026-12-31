// Glow dashboard offline support. Network first (so updates arrive by themselves), saved copy as fallback.
const CACHE = 'glow-88e5556a59';
// ai.js is not saved here: the AI helper needs internet anyway, so it only loads when it is used.
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const SLOW = 3000; // on a weak connection, open the saved copy after 3 seconds
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/ai.js')) return;
  const key = e.request.mode === 'navigate' || url.pathname.endsWith('/index.html') ? './' : e.request;
  const saved = () => caches.open(CACHE).then(c => c.match(key));
  const fresh = fetch(e.request).then(async r => {
    if (!r.ok) return r;
    const copy = r.clone(), c = await caches.open(CACHE), old = await c.match(key), tag = r.headers.get('etag') || r.headers.get('last-modified');
    // same file as the saved one: don't write it again
    if (!old || !tag || tag !== (old.headers.get('etag') || old.headers.get('last-modified'))) await c.put(key, copy);
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  const slow = new Promise(res => setTimeout(res, SLOW)).then(saved).then(r => r || fresh);
  e.respondWith(Promise.race([fresh, slow]).catch(() => saved().then(r => r || Response.error())));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./')));
});
