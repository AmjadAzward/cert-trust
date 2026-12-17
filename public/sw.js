const cacheName = 'certtrust-shell-1';
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches.open(cacheName).then((c) => c.addAll(['/offline.html', '/offline.js', '/certtrust-192.png'])),
  ),
);
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET') return;
  if (request.mode === 'navigate' && !url.search)
    e.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
  else if (url.pathname === '/offline.js' || url.pathname === '/certtrust-192.png')
    e.respondWith(caches.match(request).then((r) => r || fetch(request)));
});
