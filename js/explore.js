/* Tabs of the interactive example on each project page. Moves on by itself until the visitor picks a tab. */
document.querySelectorAll('.xp').forEach(function (box) {
  var tabs = [].slice.call(box.querySelectorAll('[role=tab]')), panes = [].slice.call(box.querySelectorAll('.xp-pane')), at = 0, timer = 0;
  if (!tabs.length) return;
  function show(i) {
    at = (i + tabs.length) % tabs.length;
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', String(k === at)); t.tabIndex = k === at ? 0 : -1; });
    panes.forEach(function (p, k) { p.classList.toggle('on', k === at); });
  }
  function stop() { clearInterval(timer); timer = -1; }
  tabs.forEach(function (t, k) {
    t.addEventListener('click', function () { stop(); show(k); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); stop(); show(at + d); tabs[at].focus(); }
    });
  });
  box.addEventListener('pointerenter', stop);
  show(0);
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) new IntersectionObserver(function (e) {
    if (timer === -1) return;
    clearInterval(timer); timer = e[0].isIntersecting ? setInterval(function () { show(at + 1); }, 5500) : 0;
  }, { threshold: .4 }).observe(box);
});
