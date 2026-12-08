// Offline: keep the whole site on the phone after the first visit (patchy data in the Haram).
// Bump VERSION on every upload so phones fetch the new content.
const VERSION = 'umrah-v7'
const FILES = ['./', 'index.html', 'lock.js', 'app.js', 'data.enc', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-512.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()))  // 'reload': skip the browser's HTTP cache (GitHub Pages keeps files 10 min)
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
// saved copy first, so slow data in the Haram never makes a page wait; the network refreshes it in the background
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  const net = fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)) }
    return r
  })
  e.waitUntil(net.catch(() => {}))
  e.respondWith(caches.match(e.request, { ignoreSearch: true })
    .then((hit) => hit || net.catch(() => caches.match('index.html'))))
})
