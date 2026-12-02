/* 图片内置缓存：IndexedDB + 内存双缓存，启动后台预载全部图片，切关即时换图 */
(function () {
  "use strict";
  var DB_NAME = "xyg-imgcache", DB_VER = 1, STORE = "imgs";
  var MEM = {}, db = null, dbBroken = false;
  var queue = [], pumping = 0, MAX = 3;
  var prog = { done: 0, total: 0 }, ready = false, cbs = [];

  function idbOpen() {
    return new Promise(function (res) {
      if (dbBroken || !window.indexedDB) { dbBroken = true; res(null); return; }
      try {
        var rq = window.indexedDB.open(DB_NAME, DB_VER);
        rq.onupgradeneeded = function (e) {
          var d = e.target.result;
          if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
        };
        rq.onsuccess = function (e) { db = e.target.result; res(db); };
        rq.onerror = function () { dbBroken = true; res(null); };
        rq.onblocked = function () { res(null); };
      } catch (e) { dbBroken = true; res(null); }
    });
  }

  function idbGet(key) {
    return new Promise(function (res) {
      if (!db || dbBroken) { res(null); return; }
      try {
        var tx = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
        tx.onsuccess = function () { res(tx.result || null); };
        tx.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }

  function idbPut(key, val) {
    if (!db || dbBroken) return;
    try {
      var tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(val, key);
    } catch (e) {}
  }

  function toDataURL(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.blob();
    }).then(function (b) {
      return new Promise(function (res, rej) {
        var f = new FileReader();
        f.onload = function () { res(f.result); };
        f.onerror = function () { rej(new Error("read fail")); };
        f.readAsDataURL(b);
      });
    });
  }

  /* 命中内存/IndexedDB 直接返回，否则抓取后双写 */
  function ensure(url, save) {
    if (MEM[url]) return Promise.resolve(MEM[url]);
    return idbGet(url).then(function (v) {
      if (v) { MEM[url] = v; return v; }
      return toDataURL(url).then(function (d) {
        MEM[url] = d;
        if (save) idbPut(url, d);
        return d;
      }).catch(function () { return null; });
    });
  }

  function tick() {
    while (pumping < MAX && queue.length) {
      pumping++;
      (function (url) {
        ensure(url, true).then(function () {
          prog.done++;
          pumping--;
          if (prog.done >= prog.total && !ready) {
            ready = true;
            cbs.forEach(function (cb) { try { cb(); } catch (e) {} });
            cbs = [];
          }
          tick();
        });
      })(queue.shift());
    }
  }

  window.IMG = {
    get: function (url) { return MEM[url] || ""; },
    load: function (url) {
      return ensure(url, true).then(function (d) { return d || null; });
    },
    preload: function (urls) {
      if (!urls || !urls.length) return;
      var fresh = [];
      urls.forEach(function (u) {
        prog.total++;
        if (MEM[u]) prog.done++; else fresh.push(u);
      });
      queue = queue.concat(fresh);
      idbOpen().then(function () { tick(); });
    },
    onReady: function (cb) {
      if (ready) { try { cb(); } catch (e) {} return; }
      cbs.push(cb);
    },
    progress: function () { return prog; }
  };
})();
