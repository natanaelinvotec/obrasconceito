// Service worker do Obras Conceito: cache em três camadas.
// 1) Fotos, ícones, fontes e o SDK do Firebase: guardados uma vez, servidos na hora (não mudam; o nome muda quando mudam).
// 2) Páginas, CSS e JS do site: abre a cópia guardada na hora e busca a versão nova por trás.
// 3) Dados da obra (Firestore, login): nunca passam por aqui, sempre ao vivo.
const V = 'v3';
const FIXO = 'oc-fixo-' + V, PAGINAS = 'oc-paginas-' + V;
const BASE = ['./', './admin/', './manifest.webmanifest', './assets/js/firebase-config.js',
  './assets/img/render-s.webp', './assets/img/app-cliente-l.webp', './assets/img/app-cliente-d.webp', './assets/img/alvenaria-s.webp',
  './assets/img/logo.svg', './assets/img/favicon.svg', './assets/icons/icon-192.png'];
const SDK = ['firebase-app', 'firebase-auth', 'firebase-firestore', 'firebase-firestore-lite'].map(n => `https://www.gstatic.com/firebasejs/10.12.4/${n}.js`);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const p = await caches.open(PAGINAS), f = await caches.open(FIXO);
    await Promise.allSettled(BASE.map(u => (/\.(webp|png|svg)$/.test(u) ? f : p).add(u)));
    Promise.allSettled(SDK.map(u => f.add(u)));   // por trás: o painel abre rápido já na primeira vez
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== FIXO && k !== PAGINAS) await caches.delete(k);
    if (self.registration.navigationPreload) await self.registration.navigationPreload.disable();
    await self.clients.claim();
  })());
});

const ehFixo = (url) =>
  (url.origin === location.origin && /\.(webp|jpg|jpeg|png|svg|gif|woff2?)$/i.test(url.pathname)) ||
  url.hostname === 'fonts.gstatic.com' || (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'));
const ehPagina = (url) => url.origin === location.origin || url.hostname === 'fonts.googleapis.com';

async function fixo(req) {
  const c = await caches.open(FIXO), ja = await c.match(req);
  if (ja) return ja;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}
async function pagina(req, e) {
  const url = new URL(req.url), navega = req.mode === 'navigate';
  // Navegação: a chave ignora ?v= e #, para /admin/?app=1 e /admin/ serem a mesma página
  const chave = navega ? url.origin + url.pathname : req;
  const c = await caches.open(PAGINAS), ja = await c.match(chave);
  const rede = fetch(req).then(async (res) => {
    if (res.ok) {
      const mudou = navega && ja && ja.headers.get('etag') && ja.headers.get('etag') !== res.headers.get('etag');
      await c.put(chave, res.clone());
      if (mudou) (await self.clients.matchAll()).forEach(cl => cl.postMessage('nova-versao'));
    }
    return res;
  });
  if (ja) { e.waitUntil(rede.catch(() => {})); return ja; }
  return rede.catch(async () => (await c.match(url.pathname.includes('/admin') ? './admin/' : './')) || Response.error());
}
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (ehFixo(url)) e.respondWith(fixo(req));
  else if (ehPagina(url)) e.respondWith(pagina(req, e));
});
