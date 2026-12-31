const CACHE_NAME = 'kbys-v42';
// Ata 3D modeli: dosya adı değişmedikçe yeniden inmez
const MODEL = 'kbys3d-ata-2';
const modelMi = u => /\/ata3d\/ata-\d+\.(glb|json)$/.test(u) || u.startsWith('https://cdn.jsdelivr.net/npm/three@0.180.0/');
// Firebase kütüphanesi: sürümü adresinde yazılı, değişmez; internetsiz açılışta da çalışsın
const KUTUP = 'kbys3d-kutup-1';
const STATIC_ASSETS = [
  'index.html',
  'manifest.json',
  'leaflet.js',
  'leaflet.css',
  'mahalleler.json',
  'harita3d.js',
  'tema/b-bl.webp',
  'tema/b-br.webp',
  'tema/b-tl.webp',
  'tema/b-tr.webp',
  'tema/k-bl.webp',
  'tema/k-br.webp',
  'tema/k-tl.webp',
  'tema/k-tr.webp',
  'tema/levha.webp',
  'tema/metal.css',
  'tema/percin.webp',
  'tema/sablon-ek.woff2',
  'tema/sablon.woff2'
];

// Kurulum: statik dosyaları önbellekle
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Aktivasyon: eski önbellekleri temizle
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('kbys') && k !== CACHE_NAME && k !== MODEL && k !== KUTUP).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: önce ağ, başarısız olursa önbellekten sun
self.addEventListener('fetch', event => {
  // Firebase ve API isteklerini bypass et (her zaman ağdan)
  const url = event.request.url;
  if (event.request.method === 'GET' && url.startsWith('https://www.gstatic.com/firebasejs/')) {
    event.respondWith(caches.open(KUTUP).then(c => c.match(event.request, { ignoreVary: true }).then(h => h || fetch(event.request).then(r => { event.waitUntil(c.put(event.request, r.clone())); return r; }))));
    return;
  }
  if (
    url.includes('firebase') ||
    url.includes('googleapis') ||
    url.includes('open-meteo') ||
    url.includes('openstreetmap') ||
    url.includes('gstatic')
  ) {
    return; // Tarayıcı normal şekilde işlesin
  }

  if (event.request.method === 'GET' && modelMi(url)) {
    event.respondWith(caches.open(MODEL).then(c => c.match(event.request, { ignoreVary: true }).then(h => h || fetch(event.request).then(r => {
      if (r.ok && r.type !== 'opaque') { const k = r.clone(); event.waitUntil(c.put(event.request, k)); }
      return r;
    }))));
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Başarılı yanıtı önbellekle
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        // Ağ yoksa önbellekten sun
        return caches.match(event.request);
      })
  );
});
