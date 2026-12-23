/* NexusGrid AI – animated data-hall illustration. Decorative: it shows the idea, not the product's screens or real data. */
(function () {
  var STAGE_S = 3.6, STAGES = 4;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { v = clamp(v); return v * v * (3 - 2 * v); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgb(c, k, a) { return 'rgba(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ',' + (a == null ? 1 : a) + ')'; }
  var COLD = [38, 116, 150], HOT = [255, 122, 47], OK = [52, 211, 153];
  var COLS = 9, ROWS = 3, GAP = 2.3, H = 2.1, HOTC = 6, HOTR = 1;

  function start(root) {
    var cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
    var steps = [].slice.call(root.querySelectorAll('[data-stage]'));
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 0, Hh = 0, U = 1, ox = 0, oy = 0, raf = 0, t = 0, last = 0, shown = -1, visible = false;
    var air = [], i;
    for (i = 0; i < 90; i++) air.push({ x: (i * 0.618 % 1) * (COLS + 2) - 1, lane: i % (ROWS + 1), off: (i * 0.377 % 1) * 0.8 - 0.4, v: 0.9 + (i * 0.271 % 1) * 0.9, z: 0.1 + (i * 0.733 % 1) * 1.5 });

    function size() {
      var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; Hh = r.height; cv.width = W * d; cv.height = Hh * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      var depth = ROWS * GAP;
      U = Math.min(W / ((COLS + depth) * 0.9), Hh / ((COLS + depth) * 0.5 + H + 1.1));
      ox = W / 2 - (COLS - depth) * U * 0.43; oy = Hh / 2 - (COLS + depth) * U * 0.215 + H * U * 0.42;
    }
    function P(x, y, z) { return [ox + (x - y) * U * 0.86, oy + (x + y) * U * 0.43 - z * U]; }
    function poly(p, fill) { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (var k = 1; k < p.length; k++) ctx.lineTo(p[k][0], p[k][1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    function near(c, r) { var dx = c - HOTC, dy = (r - HOTR) * 1.7; return Math.exp(-(dx * dx + dy * dy) / 2.2); }

    function draw() {
      var stage = Math.floor(t / STAGE_S) % STAGES, p = (t % STAGE_S) / STAGE_S;
      var heat = stage === 0 ? ease(p * 1.6 - 0.6) * 0.75 : stage === 1 ? 0.75 + 0.25 * ease(p * 3) : stage === 2 ? 1 : 1 - ease(p * 1.8);
      var good = stage === 3 ? ease(p * 2 - 0.5) * (1 - ease(p * 8 - 7)) : 0;
      if (stage !== shown) { shown = stage; steps.forEach(function (s, k) { s.classList.toggle('on', k === stage); }); }
      ctx.clearRect(0, 0, W, Hh);
      var r, c, k, D = ROWS * GAP;

      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(94,200,230,.13)';
      for (k = -1; k <= COLS + 1; k++) { var a = P(k, -1, 0), b = P(k, D, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      for (k = -1; k <= D; k++) { a = P(-1, k, 0); b = P(COLS + 1, k, 0); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }

      var g = P(HOTC + 0.5, HOTR * GAP + 0.5, 0.6), gr = ctx.createRadialGradient(g[0], g[1], 0, g[0], g[1], U * 4.6);
      var gc = good > 0.05 ? OK : HOT, ga = Math.max(heat * 0.42, good * 0.34);
      gr.addColorStop(0, rgb(gc, 1, ga)); gr.addColorStop(1, rgb(gc, 1, 0)); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, Hh);

      function drift(lane) {
        air.forEach(function (q) {
          if (q.lane !== lane) return;
          var x = ((q.x + t * q.v + 1) % (COLS + 2)) - 1, y = lane * GAP - 0.65 + q.off, warm = near(x, lane - 0.5) * heat;
          var e = clamp((x + 1) * 1.5) * clamp((COLS + 1 - x) * 1.5), s = P(x, y, q.z), f = P(x - 0.42, y, q.z);
          ctx.strokeStyle = rgb(mix([120, 225, 255], HOT, clamp(warm * 1.6)), 1, 0.55 * e); ctx.lineWidth = Math.max(1, U * 0.05);
          ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(s[0], s[1]); ctx.stroke();
        });
      }
      var scan = stage === 0 ? p * (COLS + 3) - 1 : -9;
      for (r = 0; r < ROWS; r++) {
        drift(r);
        for (c = 0; c < COLS; c++) {
          var y0 = r * GAP, x0 = c + 0.04, x1 = c + 0.96, y1 = y0 + 0.95, n = near(c, r);
          var col = mix(mix(COLD, HOT, clamp(n * heat * 1.25)), OK, clamp(n * good * 1.3));
          var lit = Math.max(0, 1 - Math.abs(scan - c) * 0.9); col = mix(col, [190, 245, 255], lit * 0.6);
          poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, H), P(x0, y1, H)], rgb(col, 0.5));
          poly([P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, H), P(x1, y0, H)], rgb(col, 0.32));
          poly([P(x0, y0, H), P(x1, y0, H), P(x1, y1, H), P(x0, y1, H)], rgb(col, 1));
          for (k = 0; k < 7; k++) {
            var z = 0.25 + k * 0.25, on = (Math.sin(t * (1.3 + (c * 7 + r * 3 + k * 5) % 5) + c * 2.1 + k * 1.7 + r) + 1) / 2;
            a = P(x0 + 0.14, y1, z); b = P(x0 + 0.14 + 0.62 * (0.35 + 0.65 * on), y1, z);
            ctx.strokeStyle = rgb(mix(col, [235, 252, 255], 0.55), 1, 0.35 + 0.5 * on); ctx.lineWidth = Math.max(1, U * 0.055);
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          }
        }
      }
      drift(ROWS);

      /* marker above the hot spot: ring while found and simulated, tick once verified */
      var m = P(HOTC + 0.5, HOTR * GAP + 0.5, H + 1.05), mk = stage === 0 ? 0 : stage === 3 ? 1 - ease(p * 8 - 7) : stage === 1 ? ease(p * 5) : 1;
      if (mk > 0.01) {
        var R = U * 0.5 * (0.6 + 0.4 * mk), done = stage === 3 && good > 0.4, mc = done ? OK : HOT, base = P(HOTC + 0.5, HOTR * GAP + 0.5, H);
        ctx.globalAlpha = mk; ctx.strokeStyle = rgb(mc, 1, 0.9); ctx.lineWidth = Math.max(1.5, U * 0.06);
        ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(m[0], m[1] + R); ctx.stroke();
        ctx.beginPath(); ctx.arc(m[0], m[1], R, 0, 7); ctx.fillStyle = '#07141d'; ctx.fill(); ctx.stroke();
        ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, U * 0.1); ctx.beginPath();
        if (done) { ctx.moveTo(m[0] - R * 0.42, m[1]); ctx.lineTo(m[0] - R * 0.08, m[1] + R * 0.34); ctx.lineTo(m[0] + R * 0.46, m[1] - R * 0.32); }
        else if (stage === 2) { ctx.arc(m[0], m[1], R * 0.5, -1.57, -1.57 + 6.28 * p); }
        else { ctx.moveTo(m[0], m[1] - R * 0.45); ctx.lineTo(m[0], m[1] + R * 0.08); ctx.moveTo(m[0], m[1] + R * 0.42); ctx.lineTo(m[0], m[1] + R * 0.43); }
        ctx.stroke(); ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
      }
    }
    function loop(now) { raf = 0; t += Math.min(0.05, (now - last) / 1000); last = now; draw(); if (visible) raf = requestAnimationFrame(loop); }
    function play() { if (still || raf || !visible) return; last = performance.now(); raf = requestAnimationFrame(loop); }
    steps.forEach(function (s, k) { s.addEventListener('click', function () { t = k * STAGE_S + (still ? STAGE_S * 0.6 : 0); draw(); }); });
    new ResizeObserver(function () { size(); draw(); }).observe(cv);
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; play(); }).observe(cv);
    if (still) t = STAGE_S * 1.6;
    size(); draw();
  }
  document.querySelectorAll('.nx-scene').forEach(start);
})();
