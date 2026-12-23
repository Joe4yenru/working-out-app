// 離線快取：安裝時一次抓齊同一版的所有檔案，之後都從快取開啟，健身房沒訊號也能用。
// 新版在背景下載，下次重新開啟 app 時生效。改過檔案後執行 node test/version.mjs 更新版本號。
const VERSION = '8b4d9cb520';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'fonts/barlow-condensed-latin-600-normal.woff2',
  'icons/icon-180.png', 'icons/icon-512.png', ...['catalog', 'chart', 'core', 'demo', 'main', 'store', 'sync', 'views'].map(n => `src/${n}.js`)];
const NAME = `liftlog-${VERSION}`;

self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('liftlog-') && k !== NAME).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
});
