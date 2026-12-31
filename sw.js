// 離線快取。每次發布都要改 V，並和 js/version.js 的版本一致。
const V = 'gymquest-1.10.0';
const FILES = ["./", "index.html", "css/style.css", "css/skins.css", "js/i18n.js", "js/lang/zh-Hans.js", "js/lang/en.js", "js/lang/ja.js", "js/lang/ko.js", "js/lang/es.js", "js/lang/fr.js", "js/lang/de.js", "js/lang/pt.js", "js/skin.js", "js/version.js", "js/exercises.js", "js/exercises2.js", "js/exercises3.js", "js/figure.js", "js/health.js", "js/plan.js", "js/game.js", "js/ai.js", "js/art.js", "js/yokai.js", "js/worlds.js", "js/online.js", "js/store.js", "js/app.js", "js/vendor/peerjs.min.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
// cache: 'reload' 略過瀏覽器快取，避免剛發布時存到舊檔
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); }); // 使用者按「更新」才換版
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('gymquest-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
