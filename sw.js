// 离线缓存：核心文件缓存优先；图片缓存优先（切关即时换图，不依赖网络）
var CACHE = "xyg-github-v2";
var CORE = [
  "./", "./index.html", "./game.css", "./game.js", "./levels.js",
  "./music.js", "./pwa.js", "./imgcache.js", "./manifest.webmanifest"
];
var IMG_DIR = "./imgs/";

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function cacheFirst(req) {
  return caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      var cp = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, cp); });
      return res;
    });
  });
}
function netFirst(req) {
  return fetch(req).then(function (res) {
    var cp = res.clone();
    caches.open(CACHE).then(function (c) { c.put(req, cp); });
    return res;
  }).catch(function () {
    return caches.match(req).then(function (r) { return r || caches.match("./index.html"); });
  });
}

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var u = new URL(e.request.url);
  if (u.origin !== location.origin) return; // 外域（字体等）直连
  if (u.pathname.indexOf(IMG_DIR) !== -1) {
    e.respondWith(cacheFirst(e.request));   // 图片：缓存优先
    return;
  }
  e.respondWith(netFirst(e.request));      // 核心/HTML：网络优先
});
