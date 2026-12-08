// Service worker do Obras Conceito: deixa o app instalável e abre as telas já visitadas mesmo sem internet.
// Os dados (Firebase) nunca passam por aqui: só arquivos do próprio site.
const CACHE = 'obras-conceito-v1';
const BASE = ['./', './index.html', './admin/', './admin/index.html', './manifest.webmanifest',
  './assets/icons/icon-192.png', './assets/img/logo.svg', './assets/img/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rede primeiro (sempre a versão mais nova); sem internet, usa a cópia guardada.
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match(req.mode === 'navigate' && url.pathname.includes('/admin') ? './admin/' : './'))));
});
