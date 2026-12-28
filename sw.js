// Funciona sem internet. Código: rede primeiro (sempre a versão nova). Imagens e fontes: guardadas no aparelho.
// Ao trocar uma imagem por outra com o mesmo nome, aumente o número de IMAGENS aqui e em js/main.js.
const CODIGO = 'ec-codigo-5', IMAGENS = 'ec-imagens-1';
const ARQ = ['./', 'index.html', 'css/style.css', 'js/main.js', 'js/cards.js', 'js/cards-hp.js', 'js/cards-jp.js', 'js/engine.js', 'js/icons.js', 'js/sound.js', 'js/online.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CODIGO).then(c => c.addAll(ARQ.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ec-') && k !== CODIGO && k !== IMAGENS) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(img|fonts)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) { const c = n.clone(); caches.open(IMAGENS).then(q => q.put(e.request, c)); } return n; })));
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CODIGO);
    try {
      const n = await Promise.race([fetch(e.request, { cache: 'no-cache' }), new Promise((_, x) => setTimeout(x, 4000, new Error('lenta')))]);
      if (n.ok) c.put(e.request, n.clone());
      return n;
    } catch { return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error()); }
  })());
});
