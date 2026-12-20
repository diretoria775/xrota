/* XROTA · service worker: deixa o app abrir sem internet.
   Os mapas são guardados pelo próprio app (cache "xr-mapa-v1"). */
const VERSAO = 'xr-app-v15';
const APP = ['./', 'index.html', 'styles.css', 'config.js', 'engine.js', 'app.js', 'manifest.webmanifest', 'assets/x-logo.webp', 'assets/icon-192.png', 'assets/icon-512.png',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => Promise.all(APP.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('xr-app-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const ehApp = u.origin === location.origin || u.hostname === 'unpkg.com' || u.hostname === 'cdn.jsdelivr.net';
  if (!ehApp) return; // rotas, Supabase, Overpass e mapas passam direto
  // rede primeiro (pega atualização), cache se estiver sem internet
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
