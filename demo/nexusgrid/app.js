/* NexusGrid AI – simplified public demo.
   A small made-up data hall, simulated hour by hour in this tab. Written for this page only:
   it contains no code, data or analysis method from the private product. Detection here is a plain
   "unusual for four hours in a row" rule, and the check of a saving is a plain before/after comparison. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var N = 30, LIMIT = 27, TARIFF = 0.55, HISTORY = 28 * 24, AFTER = 14 * 24, START = Date.UTC(2026, 0, 5);
  var LABELS = { air: 'The airflow is blocked around a few racks.', fan: 'A cooling unit is wearing out.', sensor: 'One temperature sensor is frozen.' };
  var FLOW = ['New', 'Approved', 'Done on site', 'Measuring', 'Result'];
  var S, view = 'dash', timer = 0;

  function gauss() { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); }
  function f0(n) { return Math.round(n).toLocaleString('en-US'); }
  function f1(n) { return n.toFixed(1); }
  function mean(a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }
  function money(kwh) { return '₪' + f0(kwh * TARIFF); }
  function when(h) { return new Date(START + h * 36e5).toLocaleString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }

  function fresh() {
    S = { h: 0, log: [], set: 20, effect: 0.02 + Math.random() * 0.02, dayNoise: 0, fault: null, alerts: [], recs: [], strange: 0, playing: true, done: {}, off: [] };
    for (var i = 0; i < N; i++) S.off.push(0.8 + Math.random() * 1.6);
    while (S.h < HISTORY) step();
  }

  /* one simulated hour */
  function step() {
    var h = S.h, hr = h % 24;
    if (hr === 0) S.dayNoise = gauss() * 0.02;
    var out = 17 + 6 * Math.sin((hr - 9) / 24 * 6.2832) + gauss() * 0.5;
    var it = 300 * (1 + 0.07 * Math.sin((hr - 8) / 24 * 6.2832)) + gauss() * 3;
    var f = S.fault, grow = f ? Math.min(1, (h - f.start) / 5) : 0;
    var share = (0.32 + 0.006 * (out - 17)) * (1 - S.effect * (S.set - 20)) * (1 + S.dayNoise + gauss() * 0.01);
    if (f && f.kind === 'fan') share *= 1 + 0.24 * grow;
    if (f && f.kind === 'air') share *= 1 + 0.04 * grow;
    var t = S.off.map(function (o, i) {
      var x = S.set + o + (it - 300) / 60 + gauss() * 0.18;
      if (f && f.kind === 'air' && f.racks.indexOf(i) >= 0) x += 5.2 * grow;
      if (f && f.kind === 'sensor' && f.racks[0] === i) x = f.value;
      return x;
    });
    S.log.push({ h: h, it: it, cool: it * share, other: it * 0.08, share: share, out: out, t: t, fault: !!f });
    S.h++;
    if (S.h > HISTORY) { detect(); measure(); }
  }

  /* expected cooling share at a given outdoor temperature: a straight line through ordinary hours */
  function line(rows) {
    var mx = mean(rows.map(function (r) { return r.out; })), my = mean(rows.map(function (r) { return r.share; })), a = 0, b = 0;
    rows.forEach(function (r) { a += (r.out - mx) * (r.share - my); b += (r.out - mx) * (r.out - mx); });
    return function (out) { return my + a / b * (out - mx); };
  }

  function detect() {
    var f = S.fault; if (!f || f.alerted) return;
    var r = S.log[S.log.length - 1], odd = false;
    if (f.kind === 'air') odd = Math.max.apply(null, r.t.map(function (x, i) { return x - S.set - S.off[i]; })) > 3;
    if (f.kind === 'fan') { if (!f.expect) f.expect = line(S.log.filter(function (x) { return !x.fault; }).slice(-14 * 24)); odd = r.share > f.expect(r.out) * 1.1; }
    if (f.kind === 'sensor') { var k = f.racks[0], n = S.log.length; odd = n > 1 && S.log[n - 2].t[k] === r.t[k]; }
    S.strange = odd ? S.strange + 1 : 0;
    if (S.strange < 4) return;
    f.alerted = true; S.strange = 0;
    var from = S.h - 48, names = f.racks.map(rack).join(', ');
    var A = {
      air: { title: 'High temperature at ' + names, sev: 'High', facts: ['These racks are about 5 °C warmer than usual.', 'The rest of the hall looks normal.', 'Cooling is using slightly more power.'], causes: ['Blocked or recirculating air near the racks', 'More work running on these servers'], act: 'Check the floor vents and the panels around these racks.', fixed: 'Airflow cleared' },
      fan: { title: 'Cooling is using more power than expected', sev: 'Medium', facts: ['Cooling uses over 10% more power than usual for this weather.', 'Rack temperatures are still normal, so nobody would notice.'], causes: ['A worn fan or a dirty filter in a cooling unit', 'A setting that was changed by hand'], act: 'Schedule maintenance for the cooling unit.', fixed: 'Cooling unit serviced' },
      sensor: { title: 'No change in the reading of ' + names, sev: 'Low', facts: ['The reading has been exactly the same for hours.', 'Real temperatures always move a little.'], causes: ['A frozen or disconnected sensor'], act: 'Replace the sensor. Don’t trust this reading until then.', fixed: 'Sensor replaced' }
    }[f.kind];
    A.h = S.h; A.kind = f.kind; A.rack = f.racks[0]; A.from = from; A.open = true; S.alerts.unshift(A);
  }
  function rack(i) { return 'ABC'[Math.floor(i / 10)] + (i % 10 + 1); }

  function estimate(dt) {
    var days = S.log.filter(function (r) { return !r.fault; }).slice(-HISTORY), coolYear = mean(days.map(function (r) { return r.cool; })) * 8760;
    var hot = days.slice(-168).map(function (r) { return Math.max.apply(null, r.t); }).sort(function (a, b) { return a - b; });
    var peak = hot[Math.floor(hot.length * 0.95)];
    return { lo: coolYear * dt * 0.02, hi: coolYear * dt * 0.04, mid: coolYear * dt * 0.03, peak: peak, after: peak + dt, cool: coolYear };
  }

  /* before/after comparison on whole days, corrected for weather and server load */
  function measure() {
    S.recs.forEach(function (r) {
      if (r.stage !== 3) return;
      var after = S.log.filter(function (x) { return x.h >= r.at && !x.fault; });
      r.hours = after.length; if (after.length < AFTER) return;
      var before = S.log.filter(function (x) { return x.h < r.at && !x.fault; }).slice(-HISTORY), fit = line(before);
      function daily(rows) { var d = {}; rows.forEach(function (x) { var k = Math.floor(x.h / 24); (d[k] = d[k] || []).push(1 - x.share / fit(x.out)); }); return Object.keys(d).filter(function (k) { return d[k].length > 11; }).map(function (k) { return mean(d[k]); }); }
      function vr(a) { var m = mean(a); return a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1) / a.length; }
      var A = daily(after), B = daily(before), save = mean(A) - mean(B), err = 2 * Math.sqrt(vr(A) + vr(B)), year = mean(before.map(function (x) { return x.cool; })) * 8760;
      r.got = save * year; r.err = err * year; r.ok = save > err; r.stage = 4; S.done.verify = true;
    });
  }

  /* ---------- drawing ---------- */
  function color(t) { var k = Math.max(0, Math.min(1, (t - 20) / 8)), c = k < 0.5 ? [[134, 205, 224], [255, 226, 138], k * 2] : [[255, 226, 138], [240, 112, 84], k * 2 - 1]; return 'rgb(' + c[0].map(function (x, i) { return Math.round(x + (c[1][i] - x) * c[2]); }).join(',') + ')'; }
  function plot(rows, lines, unit) {
    var small = window.innerWidth < 700, W = small ? 420 : 900, H = 250, L = 52, all = []; lines.forEach(function (l) { rows.forEach(function (r) { all.push(l.get(r)); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
    var X = function (i) { return L + i * (W - L - 8) / Math.max(1, rows.length - 1); }, Y = function (v) { return 14 + (hi - v) / (hi - lo) * (H - 48); }, s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + lines.map(function (l) { return l.name; }).join(' and ') + ' over time">';
    for (var k = 0; k < 4; k++) { var v = lo + (hi - lo) * (k + 0.4) / 4; s += '<line x1="' + L + '" x2="' + W + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#e1e8eb"/><text x="' + (L - 8) + '" y="' + (Y(v) + 5) + '" text-anchor="end" font-size="15" fill="#50646f">' + (hi - lo > 12 ? Math.round(v) : f1(v)) + '</text>'; }
    var nx = small ? 3 : 4; for (k = 0; k < nx; k++) { var i = Math.floor((k + 0.08) * rows.length / nx); s += '<text x="' + X(i) + '" y="' + (H - 8) + '" font-size="15" fill="#50646f">' + when(rows[i].h).split(',').slice(0, 2).join(' ').replace(/ \d\d:\d\d$/, '') + '</text>'; }
    lines.forEach(function (l) { s += '<polyline fill="none" stroke="' + l.c + '" stroke-width="2.6" stroke-linejoin="round" points="' + rows.map(function (r, i) { return X(i).toFixed(1) + ',' + Y(l.get(r)).toFixed(1); }).join(' ') + '"/>'; });
    return s + '</svg><div class="key">' + lines.map(function (l) { return '<span><i style="background:' + l.c + '"></i>' + l.name + ' (' + unit + ')</span>'; }).join('') + '</div>';
  }
  function dl(rows) { return '<dl>' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>'; }

  function draw() {
    var last = S.log[S.log.length - 1], day = S.log.slice(-24), prev = S.log.slice(-48, -24), tot = function (r) { return r.it + r.cool + r.other; };
    var open = S.alerts.filter(function (a) { return a.open; }).length, todo = S.recs.filter(function (r) { return r.stage < 4; }).length;
    $('clock').textContent = when(S.h); $('nAlerts').textContent = open || ''; $('nRecs').textContent = todo || ''; $('play').textContent = S.playing ? 'Pause' : 'Play';
    var next = false; [].forEach.call($('tour').children, function (li) { var d = !!S.done[li.dataset.k]; li.classList.toggle('done', d); li.classList.toggle('next', !d && !next); if (!d) next = true; });
    [].forEach.call(document.querySelectorAll('[data-go]'), function (b) { var on = b.dataset.go === view; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    [].forEach.call(document.querySelectorAll('.view'), function (v) { v.classList.toggle('on', v.id === view); });
    if (view === 'dash') {
      var e = mean(day.map(tot)) * 24, p = mean(prev.map(tot)) * 24, pue = mean(day.map(tot)) / mean(day.map(function (r) { return r.it; })), ch = (e / p - 1) * 100;
      $('kpis').innerHTML = [['Energy, last 24 hours', f0(e) + ' kWh', (ch >= 0 ? '+' : '') + f1(ch) + '% on the day before'], ['Estimated cost', money(e), 'at an assumed ₪' + TARIFF + ' per kWh'], ['Energy efficiency (PUE)', pue.toFixed(2), '1.00 would mean no overhead'], ['Open alerts', open, open ? 'needs a look' : 'all quiet']].map(function (k) { return '<div class="kpi"><span>' + k[0] + '</span><b>' + k[1] + '</b><small>' + k[2] + '</small></div>'; }).join('');
      var s = ''; for (var i = 0; i < N; i++) { if (i % 10 === 0) s += '<div class="row">'; var t = last.t[i]; s += '<div class="rk' + (t > LIMIT ? ' hot' : '') + '" style="background:' + color(t) + '" title="Rack ' + rack(i) + ': ' + f1(t) + ' °C">' + f1(t) + '</div>'; if (i % 10 === 9) s += '</div>'; } $('hall').innerHTML = s;
      [].forEach.call(document.querySelectorAll('[data-f]'), function (b) { b.disabled = !!S.fault; });
      $('faultNow').textContent = S.fault ? LABELS[S.fault.kind] + (S.fault.alerted ? ' An alert is open.' : ' Waiting for the readings to confirm it…') : '';
      $('chart').innerHTML = plot(S.log.slice(-168), [{ name: 'Whole site', c: '#0b5a70', get: tot }, { name: 'Servers', c: '#e07b1f', get: function (r) { return r.it; } }], 'kW');
    }
    if (view === 'report') {
      var est = 0, ver = 0, nv = 0, inc = 0; S.recs.forEach(function (r) { if (r.stage < 4) est += r.est.mid; else if (r.ok) { ver += r.got; nv++; } else inc++; });
      $('rep').innerHTML = '<div class="cols"><div class="card"><span class="tag t-b">Estimated</span><h2 style="margin-top:10px">Possible savings, not proven yet</h2><div class="kpi" style="border:0;padding:0"><b>' + f0(est) + ' kWh a year</b><small>' + money(est) + ' · ' + todo + ' open recommendation' + (todo === 1 ? '' : 's') + '</small></div></div><div class="card"><span class="tag t-g">Verified</span><h2 style="margin-top:10px">Savings that were measured</h2><div class="kpi" style="border:0;padding:0"><b>' + f0(ver) + ' kWh a year</b><small>' + money(ver) + ' · ' + nv + ' verified, ' + inc + ' inconclusive</small></div></div></div><div class="card"><h2>Why two numbers?</h2><p class="mut" style="margin:0">Estimates and measured results are never added together, so nobody mistakes a promise for a result.</p></div><div class="card"><h2>What happened</h2>' + dl([['Alerts raised', S.alerts.length], ['Alerts handled', S.alerts.length - open], ['Energy, last 7 days', f0(mean(S.log.slice(-168).map(tot)) * 168) + ' kWh']]) + '</div>';
    }
  }

  function drawAlerts() {
    $('alertList').innerHTML = S.alerts.length ? S.alerts.map(function (a, i) {
      var rows = S.log.filter(function (r) { return r.h >= a.from && r.h <= a.h + 6; });
      var ln = a.kind === 'fan' ? [{ name: 'Cooling power', c: '#b3431e', get: function (r) { return r.cool; } }] : [{ name: 'Rack ' + rack(a.rack), c: '#b3431e', get: function (r) { return r.t[a.rack]; } }, { name: 'Hall average', c: '#5d7a88', get: function (r) { return mean(r.t); } }];
      return '<div class="card"><p style="margin:0 0 8px"><span class="tag ' + (a.sev === 'High' ? 't-r' : a.sev === 'Medium' ? 't-y' : 't-b') + '">' + a.sev + '</span><span class="tag ' + (a.open ? 't-b' : 't-g') + '">' + (a.open ? 'Open' : a.fixed) + '</span></p><h2>' + a.title + '</h2><p class="mut">Detected ' + when(a.h) + '</p>' + plot(rows, ln, a.kind === 'fan' ? 'kW' : '°C') + '<div class="cols" style="margin-top:16px"><div><h3>What the data shows</h3><ul class="plain"><li>' + a.facts.join('</li><li>') + '</li></ul></div><div><h3>Possible causes</h3><ul class="plain"><li>' + a.causes.join('</li><li>') + '</li></ul></div></div><p><b>Suggested step:</b> ' + a.act + '</p>' + (a.open ? '<button class="b1" type="button" data-fix="' + i + '">Record: fixed on site</button>' : '') + '</div>';
    }).join('') : '<div class="card empty"><h2>All quiet</h2><p>Go to the dashboard and cause a problem, then give it a few simulated hours.</p><button class="b1" type="button" data-to="dash">Open the dashboard</button></div>';
  }
  function drawSim() {
    var dt = +$('dt').value, e = estimate(dt), over = e.after > LIMIT, busy = S.recs.some(function (r) { return r.stage < 4; }); $('dtv').textContent = f1(dt) + ' °C';
    $('simNow').innerHTML = dl([['Supply air now', f1(S.set) + ' °C'], ['Supply air proposed', f1(S.set + dt) + ' °C'], ['Warmest rack now', f1(e.peak) + ' °C'], ['Warmest rack expected', f1(e.after) + ' °C']]);
    $('simOut').innerHTML = (over ? '<p><span class="tag t-r">Too warm</span></p><p>The warmest rack would pass the site’s limit of ' + LIMIT + ' °C, so this change can’t be recommended. Try a smaller one.</p>' : '<p><span class="tag t-g">Within the limit</span><span class="tag t-b">Simulated</span></p><div class="kpi" style="border:0;padding:0"><b>' + f0(e.lo) + ' – ' + f0(e.hi) + ' kWh a year</b><small>' + money(e.lo) + ' – ' + money(e.hi) + ' a year, or ' + f1(e.lo / e.cool * 100) + '–' + f1(e.hi / e.cool * 100) + '% of the cooling energy</small></div><p class="mut" style="margin-top:12px">It’s a range because nobody knows the exact answer before trying. That is why the last step is to measure.</p>') + '<button class="b1" type="button" id="mk"' + (over || busy ? ' disabled' : '') + '>Create a recommendation</button>' + (busy ? '<p class="mut" style="margin-top:10px">Finish the open recommendation first, so that two changes don’t get mixed up in the measurement.</p>' : '');
  }
  function drawRecs() {
    $('recList').innerHTML = S.recs.length ? S.recs.map(function (r, i) {
      var h = '<div class="card"><h2>Raise the cooling air by ' + f1(r.dt) + ' °C</h2><p class="mut">Expected: ' + f0(r.est.lo) + ' – ' + f0(r.est.hi) + ' kWh a year (estimated)</p><ol class="flow">' + FLOW.map(function (n, k) { return '<li class="' + (k < r.stage ? 'd' : k === r.stage ? 'c' : '') + '">' + (k === 4 && r.stage === 4 ? (r.ok ? 'Verified' : 'Inconclusive') : n) + '</li>'; }).join('') + '</ol>';
      if (r.stage === 0) h += '<div class="acts"><button class="b1" type="button" data-rec="' + i + '">Approve</button><button class="b2" type="button" data-drop="' + i + '">Reject</button></div>';
      if (r.stage === 1) h += '<p>The system never changes the equipment. Someone on site does it, and then records it here.</p><button class="b1" type="button" data-rec="' + i + '">Record: done on site</button>';
      if (r.stage === 2) h += '<p>The cooling air is now ' + f1(S.set) + ' °C. Compare the next 14 days with the days before, corrected for weather and server load.</p><button class="b1" type="button" data-rec="' + i + '">Start measuring</button>';
      if (r.stage === 3) h += '<p>Measuring: <b>' + Math.floor((r.hours || 0) / 24) + ' of 14 days</b>.' + (S.fault ? ' Hours with an open problem don’t count, so fix it first.' : '') + '</p><button class="b1" type="button" data-skip="' + i + '"' + (S.fault ? ' disabled' : '') + '>Skip to the result</button>';
      if (r.stage === 4) {
        var top = Math.max(r.est.hi, r.got + r.err) * 1.15, pc = function (v) { return Math.max(0, Math.min(100, v / top * 100)); };
        h += '<p><span class="tag ' + (r.ok ? 't-g">The saving is real' : 't-y">Can’t tell yet') + '</span></p><div class="range"><i style="left:' + pc(r.est.lo) + '%;width:' + (pc(r.est.hi) - pc(r.est.lo)) + '%"></i><u style="left:' + pc(r.got) + '%"></u></div><div class="key"><span><i style="background:#8cc4d6"></i>Estimated range</span><span><i style="background:#0c7a45"></i>Measured</span></div>' + dl([['Measured saving', f0(r.got) + ' kWh a year'], ['Margin of error', '± ' + f0(r.err) + ' kWh'], ['Worth', r.ok ? money(r.got) + ' a year' : 'Not counted']]) + '<p class="mut" style="margin:0">' + (r.ok ? 'The result is larger than the margin of error, so it counts as verified.' : 'The change is smaller than the normal day-to-day variation. An honest answer is “inconclusive”. A larger change is easier to measure.') + '</p>';
      }
      return h + '</div>';
    }).join('') : '<div class="card empty"><h2>No recommendations yet</h2><p>Simulate a change first, and turn it into a recommendation.</p><button class="b1" type="button" data-to="sim">Open the simulator</button></div>';
  }
  function refresh() { draw(); if (view === 'alerts') { drawAlerts(); if (S.alerts.length) { S.done.open = true; draw(); } } if (view === 'sim') drawSim(); if (view === 'recs') drawRecs(); }
  function go(v) { view = v; refresh(); window.scrollTo(0, 0); }
  function run(n) { for (var i = 0; i < n; i++) step(); if (S.log.length > 24 * 150) S.log.splice(0, S.log.length - 24 * 120); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset, r;
    if (d.go) return go(d.go); if (d.to) return go(d.to);
    if (d.f) { var c = Math.floor(Math.random() * 3) * 10 + 2 + Math.floor(Math.random() * 5); S.fault = { kind: d.f, start: S.h, racks: d.f === 'air' ? [c, c + 1, c + 2] : [c], value: S.log[S.log.length - 1].t[c] }; S.done.break = true; }
    if (d.fix != null) { S.alerts[d.fix].open = false; S.fault = null; }
    if (b.id === 'mk') { var dt = +$('dt').value; S.recs.unshift({ dt: dt, est: estimate(dt), stage: 0 }); S.done.simulate = true; return go('recs'); }
    if (d.rec != null) { r = S.recs[d.rec]; r.stage++; if (r.stage === 2) { S.set += r.dt; r.at = S.h; S.done.apply = true; } }
    if (d.drop != null) S.recs.splice(+d.drop, 1);
    if (d.skip != null) { r = S.recs[d.skip]; for (var i = 0; i < 400 && r.stage === 3; i++) step(); }
    if (b.id === 'play') S.playing = !S.playing; if (b.id === 'day') run(24); if (b.id === 'reset') { fresh(); view = 'dash'; }
    refresh();
  });
  $('dt').addEventListener('input', drawSim);
  fresh(); refresh();
  setInterval(function () {
    if (!S.playing || document.hidden) return;
    var n = S.alerts.length, st = S.recs.map(function (r) { return r.stage + ':' + Math.floor((r.hours || 0) / 24); }).join(); run(1); draw();
    if (view === 'alerts' && S.alerts.length !== n) refresh();
    if (view === 'recs' && S.recs.map(function (r) { return r.stage + ':' + Math.floor((r.hours || 0) / 24); }).join() !== st) drawRecs();
  }, 900);
})();
