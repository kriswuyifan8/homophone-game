/* 谐音梗大挑战 —— 20 关 / 三档难度 / 关卡地图（原生 JS，回合制事件驱动） */
(function () {
  "use strict";

  var RETRY_TIME = 40;
  var TIER_BONUS = { easy: 0, mid: 30, hard: 60 };
  var HEART_SVG =
    '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 20.2s-7.6-4.7-7.6-9.6A4.4 4.4 0 0112 7.6a4.4 4.4 0 017.6 3c0 4.9-7.6 9.6-7.6 9.6z" ' +
    'fill="#E4574C" stroke="#46341F" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  var el = {
    start: document.getElementById("screen-start"),
    select: document.getElementById("screen-select"),
    game: document.getElementById("screen-game"),
    btnStart: document.getElementById("btn-start"),
    btnSelect: document.getElementById("btn-select"),
    btnSelectBack: document.getElementById("btn-select-back"),
    startProgress: document.getElementById("start-progress"),
    selectCount: document.getElementById("select-count"),
    tierList: document.getElementById("tier-list"),
    bestLine: document.getElementById("best-line"),
    preloadNote: document.getElementById("preload-note"),
    btnBack: document.getElementById("btn-back"),
    btnSkip: document.getElementById("btn-skip"),
    levelLabel: document.getElementById("level-label"),
    tierChip: document.getElementById("tier-chip"),
    timer: document.getElementById("timer"),
    timerText: document.getElementById("timer-text"),
    hearts: document.getElementById("hearts"),
    progressFill: document.getElementById("progress-fill"),
    progressText: document.getElementById("progress-text"),
    cardAImg: document.getElementById("card-a-img"),
    cardACap: document.getElementById("card-a-cap"),
    cardBImg: document.getElementById("card-b-img"),
    cardBCap: document.getElementById("card-b-cap"),
    slots: document.getElementById("slots"),
    tiles: document.getElementById("tiles"),
    btnHint: document.getElementById("btn-hint"),
    btnTime: document.getElementById("btn-time"),
    overlay: document.getElementById("overlay"),
    panel: document.getElementById("panel"),
    toast: document.getElementById("toast")
  };

  var state = {
    level: 0,
    startAt: 0,
    hearts: 3,
    score: 0,
    correctCount: 0,
    time: 0,
    limit: 75,
    hintUsed: false,
    boostUsed: false,
    solved: false,
    playing: false,
    slots: [],
    tiles: [],
    tick: null,
    locked: false
  };

  var best = readNum("xyg_best");
  var cleared = readCleared();
  var toastTimer = null;

  /* ---------- 存储 ---------- */
  function readNum(key) {
    try {
      var v = parseInt(localStorage.getItem(key) || "0", 10);
      return isNaN(v) ? 0 : v;
    } catch (e) {
      return 0;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      /* 隐私模式下忽略 */
    }
  }

  function readCleared() {
    try {
      var raw = JSON.parse(localStorage.getItem("xyg_cleared") || "[]");
      return Array.isArray(raw)
        ? raw.filter(function (n) {
            return typeof n === "number" && n >= 0 && n < LEVELS.length;
          })
        : [];
    } catch (e) {
      return [];
    }
  }

  function saveCleared() {
    write("xyg_cleared", JSON.stringify(cleared));
  }

  function isCleared(i) {
    return cleared.indexOf(i) !== -1;
  }

  function isUnlocked(i) {
    return i === 0 || isCleared(i - 1) || isCleared(i);
  }

  function clearedCount() {
    return cleared.length;
  }

  function firstUncleared() {
    for (var i = 0; i < LEVELS.length; i++) {
      if (!isCleared(i)) return i;
    }
    return 0;
  }

  /* ---------- 工具 ---------- */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove("show");
    }, 2000);
  }

  function replayAnim(node) {
    node.style.animation = "none";
    void node.offsetWidth;
    node.style.animation = "";
  }

  function show(screen) {
    el.start.hidden = screen !== "start";
    el.select.hidden = screen !== "select";
    el.game.hidden = screen !== "game";
  }

  /* ---------- 首页 ---------- */
  function paintHome() {
    var n = firstUncleared();
    el.btnStart.textContent = clearedCount() > 0 ? "继续挑战 · 第 " + (n + 1) + " 关" : "开始挑战";
    el.bestLine.textContent = best > 0 ? "最高分 " + best : "还没有成绩，先来一局";
    el.startProgress.textContent = "已通关 " + clearedCount() + " / " + LEVELS.length + " 关";
  }

  /* ---------- 关卡地图 ---------- */
  function paintSelect() {
    el.selectCount.textContent = clearedCount() + "/" + LEVELS.length;
    el.tierList.innerHTML = "";

    TIERS.forEach(function (tier) {
      var items = [];
      LEVELS.forEach(function (lv, i) {
        if (lv.tier === tier.id) items.push(i);
      });
      if (!items.length) return;

      var block = document.createElement("section");
      block.className = "tier-block " + tier.id;

      var head = document.createElement("div");
      head.className = "tier-head";
      var range = "第 " + (items[0] + 1) + "–" + (items[items.length - 1] + 1) + " 关";
      head.innerHTML =
        '<div class="tier-name">' +
        tier.name +
        '<span class="lv-dots"><i></i><i></i><i></i></span>' +
        "</div>" +
        '<div class="tier-desc">' +
        range +
        " · " +
        items.length +
        " 题 · " +
        tier.time +
        " 秒/关<br>" +
        tier.desc +
        "</div>";
      block.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "level-grid";
      items.forEach(function (i) {
        var unlocked = isUnlocked(i);
        var b = document.createElement("button");
        b.type = "button";
        b.className = "lv-btn" + (isCleared(i) ? " cleared" : "") + (unlocked ? "" : " locked");
        b.dataset.level = String(i);
        if (!unlocked) b.disabled = true;
        b.innerHTML =
          (i + 1) +
          (isCleared(i) ? '<span class="tick">✓</span>' : "") +
          (unlocked ? "" : "");
        grid.appendChild(b);
      });
      block.appendChild(grid);
      el.tierList.appendChild(block);
    });
  }

  /* ---------- 状态条 ---------- */
  function paintHearts(breakingIndex) {
    el.hearts.innerHTML = "";
    for (var i = 0; i < 3; i++) {
      var wrap = document.createElement("div");
      wrap.innerHTML = HEART_SVG;
      var svg = wrap.firstChild;
      if (i >= state.hearts) {
        svg.classList.add("lost");
        if (i === breakingIndex) svg.classList.add("breaking");
      }
      el.hearts.appendChild(svg);
    }
  }

  function paintProgress() {
    var pct = ((state.level + 1) / LEVELS.length) * 100;
    el.progressFill.style.width = Math.max(4, pct) + "%";
    el.progressText.textContent = state.level + 1 + "/" + LEVELS.length;
  }

  function paintTimer() {
    var t = Math.max(0, Math.ceil(state.time));
    var m = Math.floor(t / 60);
    var s = t % 60;
    el.timerText.textContent = m + ":" + (s < 10 ? "0" + s : s);
    el.timer.classList.toggle("urgent", t <= 10 && state.playing);
  }

  /* ---------- 计时 ---------- */
  function startTimer() {
    stopTimer();
    state.playing = true;
    state.tick = setInterval(function () {
      if (!state.playing) return;
      state.time -= 1;
      paintTimer();
      if (state.time <= 0) {
        stopTimer();
        timeUp();
      }
    }, 1000);
    paintTimer();
  }

  function stopTimer() {
    clearInterval(state.tick);
    state.tick = null;
    state.playing = false;
    el.timer.classList.remove("urgent");
  }

  function timeUp() {
    state.hearts -= 1;
    paintHearts(state.hearts);
    if (state.hearts <= 0) {
      showFail("时间用完了，心也用完了");
      return;
    }
    toast("时间到，扣掉一颗心，再给你 " + RETRY_TIME + " 秒");
    state.time = RETRY_TIME;
    startTimer();
  }

  /* ---------- 关卡 ---------- */
  function loadLevel(index) {
    var lv = LEVELS[index];
    if (!lv) return;
    var tier = levelTier(lv);

    state.level = index;
    state.solved = false;
    state.hintUsed = false;
    state.boostUsed = false;
    state.locked = false;
    state.limit = tier.time;
    state.time = tier.time;
    state.slots = [];
    state.tiles = [];

    el.levelLabel.textContent = "第 " + (index + 1) + " 关";
    el.tierChip.textContent = tier.name;
    el.tierChip.className = "chip" + (tier.id === "easy" ? "" : " " + tier.id);
    el.btnSkip.disabled = false;
    el.btnSkip.style.opacity = "1";
    el.btnHint.disabled = false;
    el.btnTime.disabled = false;

    var answerChars = lv.answer.split("");
    answerChars.forEach(function () {
      state.slots.push({ tileId: null, locked: false });
    });

    var extras = lv.tiles.filter(function (ch) {
      return answerChars.indexOf(ch) === -1;
    });
    // 字块总数固定 8 个，正好两行四列
    var extraCount = Math.max(2, 8 - answerChars.length);
    var pool = answerChars.concat(extras.slice(0, extraCount));
    state.tiles = shuffle(pool).map(function (ch) {
      return { char: ch, used: false };
    });

    el.cardAImg.alt = lv.setup.replace(/（.*?）/g, "");
    el.cardACap.innerHTML = lv.setup.replace(/（(.*?)）/g, "（<em>$1</em>）");
    el.cardBImg.alt = lv.ask;
    el.cardBCap.textContent = lv.ask;
    setCardImage(lv.img);

    paintHearts();
    paintProgress();
    paintSlots();
    paintTiles();
    paintTimer();

    var cards = el.game.querySelectorAll(".card");
    for (var c = 0; c < cards.length; c++) replayAnim(cards[c]);

    startTimer();
  }

  /* 图片优先用内置缓存，命中就直接显示，不用再走网络 */
  function setCardImage(url) {
    el.cardAImg.dataset.src = url;
    el.cardBImg.dataset.src = url;
    var cached = window.IMG ? window.IMG.get(url) : "";
    el.cardAImg.src = cached || url;
    el.cardBImg.src = cached || url;
    if (!window.IMG || cached) return;
    window.IMG.load(url).then(function (data) {
      if (data && el.cardAImg.dataset.src === url) {
        el.cardAImg.src = data;
        el.cardBImg.src = data;
      }
    });
  }

  function paintPreload() {
    if (!el.preloadNote || !window.IMG) return;
    var p = window.IMG.progress();
    if (!p.total) return;
    if (p.done >= p.total) {
      el.preloadNote.textContent = p.total + " 张图已内置，切关秒开";
      el.preloadNote.classList.add("ready");
      return true;
    }
    el.preloadNote.textContent = "正在内置图片 " + p.done + " / " + p.total;
    return false;
  }

  function paintSlots(verdict) {
    el.slots.innerHTML = "";
    el.slots.classList.remove("shake");
    for (var i = 0; i < state.slots.length; i++) {
      var slot = state.slots[i];
      var d = document.createElement("button");
      d.type = "button";
      d.className = "slot";
      d.dataset.index = String(i);
      if (slot.tileId !== null) {
        d.textContent = state.tiles[slot.tileId].char;
        d.classList.add("filled");
      }
      if (verdict === "pos") d.classList.add("positive");
      if (verdict === "neg") d.classList.add("negative");
      el.slots.appendChild(d);
    }
    // 4 字答案在小屏上收窄一点
    el.slots.classList.toggle("narrow", state.slots.length >= 4);
  }

  function paintTiles() {
    el.tiles.innerHTML = "";
    for (var i = 0; i < state.tiles.length; i++) {
      var t = state.tiles[i];
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tile" + (t.used ? " used" : "");
      b.textContent = t.char;
      b.dataset.index = String(i);
      el.tiles.appendChild(b);
    }
  }

  /* ---------- 交互 ---------- */
  function onTileClick(e) {
    var btn = e.target.closest(".tile");
    if (!btn || state.locked || state.solved) return;
    var ti = parseInt(btn.dataset.index, 10);
    if (state.tiles[ti].used) return;

    var target = null;
    for (var i = 0; i < state.slots.length; i++) {
      if (state.slots[i].tileId === null && !state.slots[i].locked) {
        target = state.slots[i];
        break;
      }
    }
    if (!target) return;

    target.tileId = ti;
    state.tiles[ti].used = true;
    paintSlots();
    paintTiles();

    var full = state.slots.every(function (s) {
      return s.tileId !== null;
    });
    if (full) setTimeout(checkAnswer, 180);
  }

  function onSlotClick(e) {
    var btn = e.target.closest(".slot");
    if (!btn || state.locked || state.solved) return;
    var si = parseInt(btn.dataset.index, 10);
    var slot = state.slots[si];
    if (slot.tileId === null || slot.locked) return;
    state.tiles[slot.tileId].used = false;
    slot.tileId = null;
    paintSlots();
    paintTiles();
  }

  function checkAnswer() {
    if (state.solved) return;
    var lv = LEVELS[state.level];
    var guess = state.slots
      .map(function (s) {
        return state.tiles[s.tileId].char;
      })
      .join("");

    if (guess === lv.answer) {
      state.solved = true;
      state.locked = true;
      stopTimer();
      paintSlots("pos");

      var left = Math.ceil(state.time);
      var tier = levelTier(lv);
      var gained = 100 + left * 2 + (state.hintUsed ? 0 : 30) + (TIER_BONUS[tier.id] || 0);
      state.score += gained;
      state.correctCount += 1;

      if (!isCleared(state.level)) {
        cleared.push(state.level);
        saveCleared();
      }
      if (state.score > best) {
        best = state.score;
        write("xyg_best", String(best));
      }
      paintProgress();

      setTimeout(function () {
        showSuccess(gained, left);
      }, 460);
    } else {
      state.hearts -= 1;
      state.locked = true;
      paintHearts(state.hearts);
      paintSlots("neg");
      el.slots.classList.add("shake");
      if (state.hearts <= 0) {
        stopTimer();
        setTimeout(function () {
          showFail("三颗心都没了");
        }, 700);
        return;
      }
      setTimeout(function () {
        for (var i = 0; i < state.slots.length; i++) {
          var s = state.slots[i];
          if (!s.locked && s.tileId !== null) {
            state.tiles[s.tileId].used = false;
            s.tileId = null;
          }
        }
        state.locked = false;
        paintSlots();
        paintTiles();
      }, 620);
    }
  }

  function useHint() {
    if (state.solved || state.hintUsed || state.locked) return;
    var lv = LEVELS[state.level];
    var chars = lv.answer.split("");
    var si = -1;
    for (var i = 0; i < state.slots.length; i++) {
      if (state.slots[i].tileId === null) {
        si = i;
        break;
      }
    }
    if (si === -1) si = 0;
    var needed = chars[si];

    var ti = -1;
    for (var k = 0; k < state.tiles.length; k++) {
      if (state.tiles[k].char === needed) {
        ti = k;
        break;
      }
    }
    if (ti === -1) return;

    for (var s = 0; s < state.slots.length; s++) {
      if (state.slots[s].tileId === ti) state.slots[s].tileId = null;
    }
    state.tiles[ti].used = true;
    state.slots[si].tileId = ti;
    state.slots[si].locked = true;

    state.hintUsed = true;
    el.btnHint.disabled = true;
    paintSlots();
    paintTiles();
    toast("帮你填上一个字（本关不再有「无提示」奖励）");
  }

  function addTime() {
    if (state.boostUsed || state.solved) return;
    state.boostUsed = true;
    state.time += 20;
    el.btnTime.disabled = true;
    paintTimer();
    toast("时间 +20 秒");
  }

  /* ---------- 面板 ---------- */
  function showPanel(html) {
    el.panel.innerHTML = html;
    el.overlay.hidden = false;
  }

  function hidePanel() {
    el.overlay.hidden = true;
    el.panel.innerHTML = "";
  }

  function showSuccess(gained, left) {
    var lv = LEVELS[state.level];
    var last = state.level === LEVELS.length - 1;
    showPanel(
      '<h2>答对啦</h2>' +
        '<p class="lead">' + levelTier(lv).name + " · 本题 +" + gained + " 分</p>" +
        '<div class="answer-word">' + lv.answer + "</div>" +
        '<div class="pun-box"><b>谐音小课堂</b>' + lv.pun + "</div>" +
        '<div class="score-row">' +
          '<div class="score-cell"><span>本题用时</span><strong>' + (state.limit - left) + "s</strong></div>" +
          '<div class="score-cell"><span>累计得分</span><strong>' + state.score + "</strong></div>" +
        "</div>" +
        '<button class="btn-main" data-act="' + (last ? "finish" : "next") + '" type="button">' +
          (last ? "看看总成绩" : "下一关") +
        "</button>" +
        '<button class="link-btn" data-act="map" type="button">回到关卡地图</button>'
    );
  }

  function showFail(reason) {
    stopTimer();
    showPanel(
      '<h2>差一点点</h2>' +
        '<p class="lead">' + reason + "，答案是「" + LEVELS[state.level].answer + "」</p>" +
        '<div class="pun-box"><b>谐音小课堂</b>' + LEVELS[state.level].pun + "</div>" +
        '<div class="score-row">' +
          '<div class="score-cell"><span>本次得分</span><strong>' + state.score + "</strong></div>" +
          '<div class="score-cell"><span>最高分</span><strong>' + best + "</strong></div>" +
        "</div>" +
        '<button class="btn-main" data-act="restart" type="button">再来一局</button>' +
        '<button class="link-btn" data-act="map" type="button">回到关卡地图</button>'
    );
  }

  function showFinish() {
    stopTimer();
    var all = clearedCount() === LEVELS.length;
    var total = LEVELS.length;
    showPanel(
      '<h2>' + (all ? "谐音大师" : "这一段通关") + "</h2>" +
        '<p class="lead">' +
        (all ? total + " 道题全部拿下，你的耳朵已经自带翻译器" : "走到最后一关了，选关地图里还有没点亮的格子") +
        "</p>" +
        '<div class="score-row">' +
          '<div class="score-cell"><span>本次得分</span><strong>' + state.score + "</strong></div>" +
          '<div class="score-cell"><span>最高分</span><strong>' + best + "</strong></div>" +
          '<div class="score-cell"><span>总通关</span><strong>' + clearedCount() + "/" + total + "</strong></div>" +
        "</div>" +
        '<div class="pun-box"><b>本局路线</b>' +
        "从第 " + (state.startAt + 1) + " 关出发，一共答对 " + state.correctCount +
        " 题。谐音梗的尽头，是笑着记住一个词。</div>" +
        '<div style="height:16px"></div>' +
        '<button class="btn-main" data-act="restart" type="button">再玩一局</button>' +
        '<button class="link-btn" data-act="map" type="button">回到关卡地图</button>'
    );
  }

  /* ---------- 流程 ---------- */
  function startGame(fromIndex) {
    var idx = typeof fromIndex === "number" ? fromIndex : firstUncleared();
    if (idx < 0 || idx >= LEVELS.length) idx = 0;
    state.level = idx;
    state.startAt = idx;
    state.hearts = 3;
    state.score = 0;
    state.correctCount = 0;
    hidePanel();
    show("game");
    loadLevel(idx);
    if (levelTier(LEVELS[idx]).id !== "easy") {
      toast(levelTier(LEVELS[idx]).name + "难度 · 本关限时 " + levelTier(LEVELS[idx]).time + " 秒");
    }
  }

  function nextLevel() {
    hidePanel();
    if (state.level + 1 >= LEVELS.length) {
      showFinish();
      return;
    }
    loadLevel(state.level + 1);
  }

  function goHome() {
    stopTimer();
    state.locked = true;
    hidePanel();
    paintHome();
    show("start");
  }

  function goMap() {
    stopTimer();
    state.locked = true;
    hidePanel();
    paintSelect();
    show("select");
  }

  function skipLevel() {
    if (state.locked) return;
    stopTimer();
    state.locked = true;
    state.solved = true;
    toast("已跳过，这关不算通关");
    setTimeout(function () {
      if (state.level + 1 >= LEVELS.length) {
        goMap();
      } else {
        loadLevel(state.level + 1);
      }
    }, 420);
  }

  /* ---------- 绑定 ---------- */
  el.btnStart.addEventListener("click", function () {
    startGame(firstUncleared());
  });
  el.btnSelect.addEventListener("click", function () {
    paintSelect();
    show("select");
  });
  el.btnSelectBack.addEventListener("click", goHome);
  el.btnBack.addEventListener("click", goHome);
  el.btnSkip.addEventListener("click", skipLevel);
  el.btnHint.addEventListener("click", useHint);
  el.btnTime.addEventListener("click", addTime);
  el.tiles.addEventListener("click", onTileClick);
  el.slots.addEventListener("click", onSlotClick);

  // 背景音乐开关（首页圆钮 + 关卡内小按钮）
  Array.prototype.forEach.call(document.querySelectorAll(".music-btn, .music-fab"), function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (!window.BGM) return;
      var on = window.BGM.toggle();
      toast(on ? "背景音乐：开" : "背景音乐：关");
    });
  });

  el.tierList.addEventListener("click", function (e) {
    var btn = e.target.closest(".lv-btn");
    if (!btn || btn.disabled) return;
    startGame(parseInt(btn.dataset.level, 10));
  });

  el.overlay.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.dataset.act;
    if (act === "next") nextLevel();
    else if (act === "finish") showFinish();
    else if (act === "restart") startGame(state.startAt);
    else if (act === "map") goMap();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (state.tick) {
        clearInterval(state.tick);
        state.tick = null;
        state.playing = false;
      }
    } else if (!state.tick && !state.solved && !el.game.hidden && state.time > 0) {
      state.playing = true;
      state.tick = setInterval(function () {
        if (!state.playing) return;
        state.time -= 1;
        paintTimer();
        if (state.time <= 0) {
          stopTimer();
          timeUp();
        }
      }, 1000);
    }
  });

  paintHome();
  paintHearts();

  // 内置图片：启动就把 50 张图拉到本地缓存（并发 3，不堵首屏）
  if (window.IMG) {
    window.IMG.preload(
      LEVELS.map(function (lv) {
        return lv.img;
      })
    );
    window.IMG.onReady(function () {
      paintPreload();
    });
    var preloadWatch = setInterval(function () {
      if (paintPreload()) clearInterval(preloadWatch);
    }, 600);
    paintPreload();
  }

  // 直链体验：?play=1 直接进第一关
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get("play") === "1") startGame(0);
    else if (params.get("map") === "1") {
      paintSelect();
      show("select");
    }
  } catch (e) {
    /* 忽略 */
  }
})();
