/* Leis em Tabelas — funciona sem internet depois da primeira visita.
   Arquivos do site: rede primeiro, conferindo com o servidor (para receber as correções na hora), cópia guardada se estiver sem conexão.
   Textos das leis ficam no próprio aplicativo (IndexedDB). */
const CACHE = 'leis-em-tabelas-v66';
const BASE = ['./', 'index.html', 'css/app.css', 'css/mapas.css', 'js/frases.js', 'js/abreviaturas.js', 'js/parser.js', 'js/partes.js', 'js/fundo.js', 'js/fundo-w.js', 'js/app.js', 'js/lugar.js', 'js/folga.js', 'js/editor.js', 'js/canetas.js', 'js/mapas.js', 'js/vinculos.js', 'js/voz.js', 'js/config.js', 'js/institutos.js', 'js/remissoes.js', 'js/tjsc-pdf.js', 'js/precedentes.js', 'js/etiquetas.js', 'js/assuntos.js', 'js/painel-lei.js', 'js/etq-acervo.js', 'js/nav.js', 'js/estrutura.js', 'js/rapida.js', 'js/previa.js', 'js/emendas-mapa.js', 'js/emendas.js', 'js/vincular.js', 'js/nuvem.js', 'js/abas.js', 'js/imagens.js', 'dados/catalogo.json', 'dados/remissoes.json', 'dados/emendas.json', 'manifest.webmanifest', 'icone.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/dados\/leis\//.test(u.pathname)) return; // o aplicativo guarda os textos por conta própria
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: /catalogo\.json/.test(u.pathname) }).then(r => r || caches.match('index.html'))));
});
