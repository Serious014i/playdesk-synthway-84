(function () {
  "use strict";

  var canvas = document.getElementById("gameCanvas");
  var ctx = canvas.getContext("2d");

  var scoreVal = document.getElementById("scoreVal");
  var timeVal = document.getElementById("timeVal");
  var speedVal = document.getElementById("speedVal");
  var nitroFill = document.getElementById("nitroFill");
  var muteBtn = document.getElementById("muteBtn");
  var toast = document.getElementById("toast");
  var startOverlay = document.getElementById("startOverlay");
  var overOverlay = document.getElementById("overOverlay");
  var playBtn = document.getElementById("playBtn");
  var retryBtn = document.getElementById("retryBtn");
  var extendBtn = document.getElementById("extendBtn");
  var fScore = document.getElementById("fScore");
  var fBest = document.getElementById("fBest");
  var fStage = document.getElementById("fStage");
  var touchBar = document.getElementById("touchBar");
  var leftBtn = document.getElementById("leftBtn");
  var rightBtn = document.getElementById("rightBtn");
  var nitroTouchBtn = document.getElementById("nitroTouchBtn");

  var THUMB_MODE = window.location.search.indexOf("thumb=1") !== -1;

  if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
    touchBar.classList.remove("hidden");
  }

  /* Audio */
  var audioCtx = null;
  var muted = false;
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume().catch(function () {});
    var t = audioCtx.currentTime;
    var o = audioCtx.createOscillator();
    var g = audioCtx.createGain();
    o.type = type || "sawtooth";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  muteBtn.addEventListener("click", function () {
    muted = !muted;
    muteBtn.textContent = muted ? "SFX OFF" : "SFX ON";
  });

  /* Resize */
  var viewW = 1280;
  var viewH = 720;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || window.innerWidth || 1280;
    viewH = canvas.clientHeight || window.innerHeight || 720;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  /* Storage */
  var BEST_KEY = "synthway_84_best_v1";
  var bestScore = 0;
  try { bestScore = parseInt(window.localStorage.getItem(BEST_KEY) || "0", 10) || 0; } catch (e) {}

  /* State */
  var state = "start";
  var playerX = 0; /* -1 to +1 across road */
  var steer = 0;
  var speed = 0;
  var posZ = 0;
  var score = 0;
  var timeLeft = 35;
  var nitro = 60;
  var nitroActive = false;
  var stage = 1;
  var nextCheckZ = 2200;
  var traffic = [];
  var toastTimer = 0;
  var shake = 0;
  var extendedOnce = false;
  var runs = 0;

  var keys = {};
  var touchState = { left: false, right: false, nitro: false };

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.remove("hidden");
    toastTimer = 1.1;
  }

  function roadCurveAt(z) {
    return Math.sin(z * 0.0012) * 0.75 + Math.sin(z * 0.0029) * 0.4;
  }

  function spawnCar(zPos) {
    var lanes = [-0.62, 0, 0.62];
    var colors = ["#fb7185", "#facc15", "#a78bfa", "#34d399"];
    traffic.push({
      x: lanes[Math.floor(Math.random() * lanes.length)],
      z: zPos,
      spd: 70 + Math.random() * 65,
      col: colors[Math.floor(Math.random() * colors.length)],
      passed: false
    });
  }

  function resetRun() {
    playerX = 0;
    steer = 0;
    speed = 110;
    posZ = 0;
    score = 0;
    timeLeft = 35;
    nitro = 60;
    nitroActive = false;
    stage = 1;
    nextCheckZ = 2200;
    traffic = [];
    shake = 0;
    extendedOnce = false;
    for (var i = 1; i <= 14; i++) {
      spawnCar(320 + i * 240 + Math.random() * 80);
    }
  }

  function startGame() {
    resetRun();
    state = "playing";
    runs += 1;
    startOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    tone(220, 0.2, "sawtooth", 0.1, 440);
  }

  function endGame() {
    state = "over";
    if (Math.floor(score) > bestScore) {
      bestScore = Math.floor(score);
      try { window.localStorage.setItem(BEST_KEY, String(bestScore)); } catch (e) {}
    }
    fScore.textContent = String(Math.floor(score));
    fBest.textContent = String(bestScore);
    fStage.textContent = String(stage);
    extendBtn.classList.toggle("hidden", extendedOnce);
    overOverlay.classList.remove("hidden");
  }

  playBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", function () {
    if (runs % 3 === 0 && window.PlayDeskAds) {
      window.PlayDeskAds.request("interstitial", "restart", startGame);
    } else {
      startGame();
    }
  });
  extendBtn.addEventListener("click", function () {
    if (extendedOnce) return;
    var doExt = function () {
      extendedOnce = true;
      timeLeft = 15;
      nitro = 100;
      state = "playing";
      overOverlay.classList.add("hidden");
      showToast("+15 SECONDS!");
    };
    if (window.PlayDeskAds) window.PlayDeskAds.request("rewarded", "overtime", doExt);
    else doExt();
  });

  window.addEventListener("keydown", function (e) {
    keys[e.code] = true;
    if (e.code === "Space" && state === "start") {
      e.preventDefault();
      startGame();
    }
  });
  window.addEventListener("keyup", function (e) { keys[e.code] = false; });

  function bindTouch(el, prop) {
    el.addEventListener("pointerdown", function (e) { e.preventDefault(); touchState[prop] = true; });
    el.addEventListener("pointerup", function () { touchState[prop] = false; });
    el.addEventListener("pointercancel", function () { touchState[prop] = false; });
    el.addEventListener("pointerleave", function () { touchState[prop] = false; });
  }
  bindTouch(leftBtn, "left");
  bindTouch(rightBtn, "right");
  bindTouch(nitroTouchBtn, "nitro");

  function update(dt) {
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toast.classList.add("hidden");
    }

    if (state !== "playing") return;

    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      endGame();
      return;
    }

    var wantLeft = keys.ArrowLeft || keys.KeyA || touchState.left;
    var wantRight = keys.ArrowRight || keys.KeyD || touchState.right;
    var wantBrake = keys.ArrowDown || keys.KeyS;
    var wantNitro = (keys.Space || keys.ShiftLeft || keys.ShiftRight || touchState.nitro) && nitro > 4;

    nitroActive = wantNitro;
    if (nitroActive) {
      nitro = Math.max(0, nitro - dt * 36);
    } else {
      nitro = Math.min(100, nitro + dt * 5);
    }

    var maxSpd = nitroActive ? 340 : wantBrake ? 120 : 240 + Math.min(50, (stage - 1) * 12);
    if (speed < maxSpd) speed += (nitroActive ? 260 : 120) * dt;
    else speed -= 150 * dt;

    /* Off-road drag */
    if (Math.abs(playerX) > 1.02) {
      speed = Math.max(85, speed - 180 * dt);
    }

    var steerInput = (wantRight ? 1 : 0) - (wantLeft ? 1 : 0);
    steer += (steerInput - steer) * Math.min(1, dt * 10);
    var curve = roadCurveAt(posZ);
    playerX += (steer * 1.9 - curve * (speed / 340) * 0.65) * dt;
    playerX = Math.max(-1.45, Math.min(1.45, playerX));

    posZ += speed * dt * 2.1;
    score += speed * dt * 0.45;

    /* Checkpoint */
    if (posZ >= nextCheckZ) {
      stage += 1;
      timeLeft = Math.min(55, timeLeft + 18);
      nextCheckZ += 2400 + stage * 220;
      score += 500;
      showToast("CHECKPOINT! +18s");
      tone(523, 0.14, "triangle", 0.12, 784);
      setTimeout(function () { tone(784, 0.22, "sine", 0.12, 1046); }, 110);
    }

    /* Traffic */
    var farthestZ = posZ + 400;
    for (var i = traffic.length - 1; i >= 0; i--) {
      var c = traffic[i];
      c.z += c.spd * dt * 1.6;
      if (c.z > farthestZ) farthestZ = c.z;

      var dz = c.z - posZ;
      if (!c.passed && dz < 20 && dz > -15) {
        var dx = Math.abs(c.x - playerX);
        if (dx < 0.28) {
          /* Collision */
          speed = Math.max(70, speed * 0.42);
          shake = 14;
          c.z -= 80;
          c.passed = true;
          showToast("IMPACT!");
          tone(130, 0.28, "sawtooth", 0.15, 45);
        } else if (dx < 0.56 && speed > 170) {
          /* Near miss! */
          c.passed = true;
          score += 150;
          nitro = Math.min(100, nitro + 22);
          showToast("NEAR MISS +150");
          tone(660, 0.12, "sine", 0.1, 990);
        }
      }

      if (c.z < posZ - 120) {
        traffic.splice(i, 1);
      }
    }

    while (traffic.length < 14) {
      farthestZ += 200 + Math.random() * 160;
      spawnCar(farthestZ);
    }

    scoreVal.textContent = String(Math.floor(score));
    timeVal.textContent = timeLeft.toFixed(1) + "s";
    speedVal.textContent = String(Math.floor(speed));
    nitroFill.style.width = Math.floor(nitro) + "%";
  }

  function render() {
    var horizon = viewH * 0.44;
    var sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    var sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;

    ctx.save();
    ctx.translate(sx, sy);

    /* Sky gradient */
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#0b0422");
    sky.addColorStop(0.55, "#2b0c4e");
    sky.addColorStop(1, "#be185d");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, horizon + 2);

    /* Retro Synthwave Sun */
    var sunR = Math.min(viewW, viewH) * 0.15;
    var sunX = viewW * 0.5 - roadCurveAt(posZ) * viewW * 0.08;
    var sunY = horizon - sunR * 0.25;
    var sunG = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunG.addColorStop(0, "#fef08a");
    sunG.addColorStop(0.55, "#fb7185");
    sunG.addColorStop(1, "#c026d3");
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    /* Sun scanline slices */
    ctx.fillStyle = "#2b0c4e";
    for (var sl = 0; sl < 6; sl++) {
      var ly = sunY + sl * (sunR * 0.15);
      ctx.fillRect(sunX - sunR, ly, sunR * 2, 2 + sl * 1.2);
    }

    /* Silhouette Mountains */
    ctx.fillStyle = "#160730";
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (var mx = 0; mx <= viewW + 40; mx += 40) {
      var mh = Math.abs(Math.sin(mx * 0.008 + 1.2)) * viewH * 0.09 + Math.abs(Math.cos(mx * 0.017)) * viewH * 0.04;
      ctx.lineTo(mx, horizon - mh);
    }
    ctx.lineTo(viewW, horizon);
    ctx.closePath();
    ctx.fill();

    /* Ground */
    ctx.fillStyle = "#0e0624";
    ctx.fillRect(0, horizon, viewW, viewH - horizon);

    /* Pseudo-3D Road Strips */
    var curve = roadCurveAt(posZ);
    var roadBottomW = viewW * 0.92;
    var roadTopW = viewW * 0.07;
    var strips = 72;
    var roadH = viewH - horizon;

    for (var i = 0; i < strips; i++) {
      var t0 = i / strips;
      var t1 = (i + 1) / strips;
      var p0 = t0 * t0;
      var p1 = t1 * t1;
      var y0 = horizon + p0 * roadH;
      var y1 = horizon + p1 * roadH;

      var zSlice = posZ * 0.06 + (1 / (t0 + 0.06)) * 3.5;
      var alt = Math.floor(zSlice) % 2 === 0;

      var c0 = viewW * 0.5 + curve * (1 - p0) * (1 - p0) * viewW * 0.24 - playerX * p0 * roadBottomW * 0.36;
      var c1 = viewW * 0.5 + curve * (1 - p1) * (1 - p1) * viewW * 0.24 - playerX * p1 * roadBottomW * 0.36;
      var w0 = (roadTopW + (roadBottomW - roadTopW) * p0) * 0.5;
      var w1 = (roadTopW + (roadBottomW - roadTopW) * p1) * 0.5;

      /* Grid shoulders */
      ctx.fillStyle = alt ? "#140830" : "#1c0b42";
      ctx.fillRect(0, y0, viewW, y1 - y0 + 1);

      /* Rumble curb */
      ctx.fillStyle = alt ? "#f43f5e" : "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(c0 - w0 * 1.09, y0);
      ctx.lineTo(c0 + w0 * 1.09, y0);
      ctx.lineTo(c1 + w1 * 1.09, y1);
      ctx.lineTo(c1 - w1 * 1.09, y1);
      ctx.closePath();
      ctx.fill();

      /* Asphalt */
      ctx.fillStyle = alt ? "#18132d" : "#1f193a";
      ctx.beginPath();
      ctx.moveTo(c0 - w0, y0);
      ctx.lineTo(c0 + w0, y0);
      ctx.lineTo(c1 + w1, y1);
      ctx.lineTo(c1 - w1, y1);
      ctx.closePath();
      ctx.fill();

      /* Lane dividers */
      if (alt) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
        for (var lane = -1; lane <= 1; lane += 2) {
          var lx0 = c0 + lane * w0 * 0.33;
          var lx1 = c1 + lane * w1 * 0.33;
          var lw0 = Math.max(1, w0 * 0.025);
          var lw1 = Math.max(1.5, w1 * 0.025);
          ctx.beginPath();
          ctx.moveTo(lx0 - lw0, y0);
          ctx.lineTo(lx0 + lw0, y0);
          ctx.lineTo(lx1 + lw1, y1);
          ctx.lineTo(lx1 - lw1, y1);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    /* Traffic cars (sorted far to near) */
    var sorted = traffic.slice().sort(function (a, b) { return b.z - a.z; });
    for (var k = 0; k < sorted.length; k++) {
      var car = sorted[k];
      var dz = car.z - posZ;
      if (dz < 8 || dz > 1600) continue;
      var depth = 1 - Math.min(1, dz / 1600);
      var persp = Math.pow(depth, 2.2);
      var cy = horizon + persp * roadH;
      var rc = viewW * 0.5 + curve * (1 - persp) * (1 - persp) * viewW * 0.24 - playerX * persp * roadBottomW * 0.36;
      var rw = (roadTopW + (roadBottomW - roadTopW) * persp) * 0.5;
      var cx = rc + car.x * rw * 0.85;
      var cw = Math.max(10, rw * 0.34);
      var ch = cw * 0.52;

      ctx.fillStyle = "#0b0818";
      ctx.fillRect(cx - cw * 0.5, cy - ch, cw, ch);
      ctx.fillStyle = car.col;
      ctx.fillRect(cx - cw * 0.44, cy - ch * 0.85, cw * 0.88, ch * 0.55);
      /* Taillights */
      ctx.fillStyle = "#ff2e63";
      ctx.fillRect(cx - cw * 0.4, cy - ch * 0.32, cw * 0.22, ch * 0.14);
      ctx.fillRect(cx + cw * 0.18, cy - ch * 0.32, cw * 0.22, ch * 0.14);
    }

    /* Player Supercar */
    var px = viewW * 0.5;
    var py = viewH - Math.min(viewH * 0.14, 96);
    var pw = Math.min(viewW * 0.18, 138);
    var ph = pw * 0.48;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(steer * 0.08);

    /* Underglow */
    var ug = ctx.createRadialGradient(0, ph * 0.3, 6, 0, ph * 0.3, pw * 0.8);
    ug.addColorStop(0, nitroActive ? "rgba(34, 211, 238, 0.75)" : "rgba(244, 114, 182, 0.45)");
    ug.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = ug;
    ctx.fillRect(-pw, -ph * 0.4, pw * 2, ph * 1.4);

    /* Body */
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 10);
    ctx.fill();
    ctx.stroke();

    /* Cabin */
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-pw * 0.32, -ph * 0.82, pw * 0.64, ph * 0.48, 8);
    ctx.fill();

    /* Neon tailbar */
    ctx.fillStyle = "#fb7185";
    ctx.fillRect(-pw * 0.42, -ph * 0.08, pw * 0.84, ph * 0.18);

    /* Nitro flames */
    if (nitroActive) {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(-pw * 0.28, ph * 0.5);
      ctx.lineTo(-pw * 0.14, ph * 0.5);
      ctx.lineTo(-pw * 0.21, ph * 0.95 + Math.random() * 14);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(pw * 0.14, ph * 0.5);
      ctx.lineTo(pw * 0.28, ph * 0.5);
      ctx.lineTo(pw * 0.21, ph * 0.95 + Math.random() * 14);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (!THUMB_MODE) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  if (THUMB_MODE) {
    resetRun();
    state = "playing";
    startOverlay.classList.add("hidden");
    overOverlay.classList.add("hidden");
    posZ = 950;
    speed = 328;
    score = 14820;
    timeLeft = 26.4;
    nitro = 82;
    nitroActive = true;
    traffic = [
      { x: -0.62, z: posZ + 280, col: "#fb7185" },
      { x: 0.62, z: posZ + 480, col: "#facc15" },
      { x: 0, z: posZ + 760, col: "#a78bfa" },
      { x: -0.62, z: posZ + 1120, col: "#34d399" }
    ];
    scoreVal.textContent = "14820";
    timeVal.textContent = "26.4s";
    speedVal.textContent = "328";
    nitroFill.style.width = "82%";
    render();
    window.addEventListener("load", function () { resize(); render(); });
  } else {
    resetRun();
    requestAnimationFrame(loop);
  }
})();
