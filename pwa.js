/* PWA：注册 Service Worker + 安装到桌面引导 */
(function () {
  "use strict";

  var root = document.documentElement;
  var btn = document.getElementById("btn-install");
  var overlay = document.getElementById("install-overlay");
  var closeBtn = document.getElementById("btn-install-close");
  var deferred = null;

  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      (window.matchMedia && window.matchMedia("(display-mode: fullscreen)").matches) ||
      navigator.standalone === true
    );
  }

  function syncMode() {
    root.classList.toggle("standalone", isStandalone());
    if (isStandalone() && btn) btn.hidden = true;
  }

  syncMode();

  if (btn && !isStandalone()) btn.hidden = false;

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    if (btn) btn.hidden = false;
  });

  window.addEventListener("appinstalled", function () {
    deferred = null;
    if (btn) btn.hidden = true;
    if (overlay) overlay.hidden = true;
    toastInstallDone();
  });

  function toastInstallDone() {
    var note = document.getElementById("preload-note");
    if (!note) return;
    note.textContent = "已添加到桌面，可以在桌面直接打开";
    note.classList.add("ready");
  }

  // ?install=1 直接把安装说明打开，方便分享给朋友
  if (/[?&]install=1/.test(location.search) && overlay) overlay.hidden = false;

  if (btn) {
    btn.addEventListener("click", function () {
      /* 已安装：不再弹引导 */
      if (isStandalone()) return;
      if (deferred) {
        deferred.prompt();
        var choice = deferred.userChoice;
        if (choice && choice.then) {
          choice.then(function () {
            deferred = null;
          });
        }
        return;
      }
      if (overlay) overlay.hidden = false;
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      if (overlay) overlay.hidden = true;
    });
  }

  if (overlay) {
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) overlay.hidden = true;
    });
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {
        /* 预览环境不支持时静默跳过 */
      });
    });
  }
})();
