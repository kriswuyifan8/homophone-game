/* 背景音乐：Web Audio 实时合成，柔和的马林巴/八音盒风格循环，无外部音频文件 */
(function () {
  "use strict";

  var STORE_KEY = "xyg_music_off";
  var BPM = 84;
  var STEP = 60 / BPM / 2; // 八分音符时长
  var LOOP_STEPS = 32; // 4 小节 × 8 步

  // C - Am - F - G
  var CHORDS = [
    [60, 64, 67],
    [57, 60, 64],
    [53, 57, 60],
    [55, 59, 62]
  ];
  var ROOTS = [48, 45, 41, 43];
  var MELODY = [
    [72, 76, 79, 76, 72, 0, 74, 72],
    [69, 72, 76, 72, 69, 0, 71, 69],
    [65, 69, 72, 69, 65, 0, 67, 65],
    [67, 71, 74, 71, 67, 0, 69, 67]
  ];
  // 轻点的铃铛装饰
  var SPARKLE = [
    [0, 0, 0, 0, 84, 0, 0, 0],
    [0, 0, 81, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 84, 0, 86, 0],
    [0, 0, 83, 0, 0, 0, 0, 0]
  ];

  var ctx = null;
  var master = null;
  var noiseBuffer = null;
  var timer = null;
  var step = 0;
  var nextTime = 0;
  var running = false;
  var muted = false;

  try {
    muted = localStorage.getItem(STORE_KEY) === "1";
  } catch (e) {
    muted = false;
  }

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0;

    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 5200;

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;

    master.connect(lp);
    lp.connect(comp);
    comp.connect(ctx.destination);

    // 预先做好一段噪声，用作轻柔的沙锤
    var len = Math.floor(ctx.sampleRate * 0.08);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    return ctx;
  }

  function tone(freq, when, dur, type, gain) {
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  function mallet(midi, when, dur, gain) {
    var f = midiToFreq(midi);
    tone(f, when, dur, "sine", gain);
    tone(f * 2, when, dur * 0.45, "triangle", gain * 0.28);
  }

  function shaker(when, gain) {
    if (!noiseBuffer) return;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 6400;
    bp.Q.value = 1.2;
    var g = ctx.createGain();
    g.gain.value = gain;
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(when);
  }

  function scheduleStep(i, when) {
    var bar = Math.floor(i / 8) % 4;
    var k = i % 8;

    var note = MELODY[bar][k];
    if (note) mallet(note, when, 0.9, 0.085);

    var spark = SPARKLE[bar][k];
    if (spark) mallet(spark, when, 0.7, 0.03);

    if (k === 0 || k === 4) {
      tone(midiToFreq(ROOTS[bar]), when, 1.5, "sine", 0.1);
    }

    if (k === 0) {
      CHORDS[bar].forEach(function (n, idx) {
        tone(midiToFreq(n + 12), when + idx * 0.03, 2.8, "sine", 0.016);
      });
    }

    if (k % 2 === 1) shaker(when, 0.012);
  }

  function pump() {
    if (!ctx || !running) return;
    while (nextTime < ctx.currentTime + 0.6) {
      scheduleStep(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % LOOP_STEPS;
    }
  }

  function start() {
    if (muted) return;
    if (!ensureCtx()) return;
    if (ctx.state === "suspended") ctx.resume();

    if (!running) {
      running = true;
      step = 0;
      nextTime = ctx.currentTime + 0.12;
      pump();
      timer = setInterval(pump, 120);
    }
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(0.5, now + 1.4);
  }

  function stop() {
    running = false;
    clearInterval(timer);
    timer = null;
    if (ctx && master) {
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.5);
    }
  }

  function syncUI() {
    var btns = document.querySelectorAll(".music-btn, .music-fab");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("muted", muted);
      btns[i].setAttribute("aria-pressed", muted ? "false" : "true");
      btns[i].setAttribute("title", muted ? "打开背景音乐" : "关闭背景音乐");
    }
  }

  function setMuted(value) {
    muted = !!value;
    try {
      localStorage.setItem(STORE_KEY, muted ? "1" : "0");
    } catch (e) {
      /* 忽略 */
    }
    if (muted) stop();
    else start();
    syncUI();
  }

  function toggle() {
    setMuted(!muted);
    return !muted;
  }

  // 首次用户手势后开始播放（浏览器自动播放策略）
  function unlock() {
    if (muted || running) return;
    start();
  }

  document.addEventListener(
    "pointerdown",
    function () {
      unlock();
    },
    { passive: true }
  );

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (running) {
        running = false;
        clearInterval(timer);
        timer = null;
      }
    } else if (!muted) {
      start();
    }
  });

  window.BGM = {
    start: start,
    stop: stop,
    toggle: toggle,
    setMuted: setMuted,
    isMuted: function () {
      return muted;
    },
    syncUI: syncUI
  };

  if (document.readyState !== "loading") syncUI();
  else document.addEventListener("DOMContentLoaded", syncUI);
})();
