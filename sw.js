// Service worker de La Esencia (raíz). Cachea la web para abrir sin conexión.
const CACHE = 'laesencia-app-v4';
const SHELL = ['./', './index.html', './esencia.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './studio/index.html', './studio/studio.css', './studio/motor/core.js', './studio/motor/universal.js', './studio/motor/home.js', './studio/editores/ropa.html', './studio/editores/cromos.html', './studio/editores/comics.html', './studio/editores/logos.html', './studio/editores/carteles.html', './studio/editores/personajes.html', './studio/editores/fotografia.html', './studio/editores/portadas.html', './studio/editores/animacion.html', './studio/editores/editorial.html', './studio/editores/3d.html'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))));
});
