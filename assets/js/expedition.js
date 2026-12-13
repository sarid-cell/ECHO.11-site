/* ECHO.11 — The Human Expedition: shared page behaviour (homepage, /app, /archive)
   1. Motion: each [data-m] element arrives once, as it enters the screen.
      Motion is opt-in: the page head adds html.js, and if this file never
      runs the head's 2.5 s fallback removes it, so nothing stays hidden.
      Reduced motion (system setting) shows everything at once.
   2. The capsule takes the tone of the scene under it (html.cap-light).
   3. The aqua thread (#rail, homepage only): progress and the scene number. */
(function () {
  'use strict';
  window.__xpm = 1;
  var root = document.documentElement;
  var $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };

  /* 1. motion */
  var RM = matchMedia('(prefers-reduced-motion: reduce)');
  var setRM = function () { root.classList.toggle('rm', RM.matches); };
  setRM();
  if (RM.addEventListener) RM.addEventListener('change', setRM);
  var els = $$('[data-m]');
  var show = function (el) { el.classList.add('in'); };
  if ('IntersectionObserver' in window && !RM.matches) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    els.forEach(function (el) { io.observe(el); });
    // the first screen arrives on load
    requestAnimationFrame(function () { $$('[data-first] [data-m], [data-first][data-m]').forEach(show); });
  } else els.forEach(show);
  addEventListener('beforeprint', function () { els.forEach(show); });
  // keyboard focus never lands on something still waiting to arrive
  document.addEventListener('focusin', function (e) {
    var m = e.target.closest && e.target.closest('[data-m]');
    while (m) { m.classList.add('now'); show(m); m = m.parentElement && m.parentElement.closest('[data-m]'); }
  });

  /* 2 + 3. capsule tone and the thread */
  var toned = $$('[data-tone]'), scenes = $$('[data-scene]');
  var rail = document.getElementById('rail');
  var prog = document.getElementById('prog'), sn = document.getElementById('sn');
  var G = { '01': 0, '02': 0, '03': 1, '04': 1, '05': 1, '06': 1, '07': 1, '08': 2 };
  var rq = 0;
  function frame() {
    rq = 0;
    var dark = root.getAttribute('data-theme') === 'dark';
    var cap = toned.length ? toned[0].getAttribute('data-tone') : 'dark', i, r;
    for (i = 0; i < toned.length; i++) {
      r = toned[i].getBoundingClientRect();
      if (r.top <= 40 && r.bottom > 40) { cap = toned[i].getAttribute('data-tone'); break; }
    }
    root.classList.toggle('cap-light', cap === 'light' && !dark);
    // the rail is position:fixed, so offsetParent is always null; it is
    // hidden (display:none) below 1100px, where it has no client rects
    if (!rail || !prog || !sn || !rail.getClientRects().length) return;
    var h = root.scrollHeight - innerHeight;
    prog.style.transform = 'scaleY(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')';
    var cur = '01', light = false, mid = innerHeight * 0.5;
    for (i = 0; i < scenes.length; i++) {
      r = scenes[i].getBoundingClientRect();
      if (r.top <= mid) { cur = scenes[i].getAttribute('data-scene'); light = scenes[i].getAttribute('data-tone') === 'light' && !dark; }
    }
    if (rail.getAttribute('data-g') !== String(G[cur])) rail.setAttribute('data-g', G[cur]);
    if (sn.textContent !== cur) sn.textContent = cur;
    rail.classList.toggle('on-light', light);
  }
  var ask = function () { if (!rq) rq = requestAnimationFrame(frame); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  new MutationObserver(ask).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  // the page can grow under a still reader (images, late content): keep the line true
  if (rail && 'ResizeObserver' in window) new ResizeObserver(ask).observe(document.body);
  frame();
})();
