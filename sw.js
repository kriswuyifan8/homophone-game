// 离线缓存：网络优先、失败回退缓存（适配 GitHub Pages 子路径部署）
var CACHE = "xyg-github-v1";
var CORE = [
  "./",
  "./index.html",
  "./game.css",
  "./game.js",
  "./levels.js",
  "./music.js",
  "./pwa.js",
  "./manifest.webmanifest"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var cp = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, cp); });
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (r) { return r || caches.match("./index.html"); });
    })
  );
});
