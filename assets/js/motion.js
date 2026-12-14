/* ECHO.11 — quiet scroll reveal.
   Only content that starts below the fold is ever hidden, and only once
   this script runs: with no JS (or reduced motion) every element is simply
   visible. Nothing is scroll-jacked; each element reveals once.
   Homepage: headlines 450ms, paragraphs 300ms, cards staggered 80ms (max 6),
   images settle from 1.04, waveform lines draw in.
   Every other page (science, long-form): headings and figures only.
   Never touched: the hero, the primary CTA, audio players, header, footer. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root = document.documentElement;
  var home = root.classList.contains('vq-home');
  // band pages run their own (same-timing) reveal inside the essay body
  var SKIP = 'header, footer, .side-menu, .hero, .ilisten, .row, [data-no-motion], .a11y-widget, #headphoneModal, #completeModal, .band-page--editorial .essay-body';

  var sel = home
    ? ['main h2', 'main section:not(.hero) p:not(.lbl):not(.spec)', 'main .tile', 'main .bidx li', 'main .fig', 'main .tr svg']
    : ['main h2', 'article h2', 'main figure', '.essay-body h2', '.band-page h2'];
  var kind = function (el) {
    if (/^H\d$/.test(el.tagName)) return 'mv-h';
    if (el.tagName === 'svg') return 'mv-draw';
    if (el.tagName === 'FIGURE') return 'mv-img';
    if (el.tagName === 'P') return 'mv-p';
    return 'mv-card';
  };

  var fold = window.innerHeight;
  var seen = [];
  var els = document.querySelectorAll(sel.join(','));
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    if (seen.indexOf(el) > -1 || el.closest(SKIP)) continue;
    if (el.getBoundingClientRect().top < fold) continue; // already on screen: leave it be
    seen.push(el);
  }
  if (!seen.length) return;

  // cards that share a parent are staggered 80ms apart, at most 6 steps
  seen.forEach(function (el) {
    var k = kind(el);
    el.classList.add('mv', k);
    if (k === 'mv-card') {
      var sib = Array.prototype.filter.call(el.parentNode.children, function (c) { return seen.indexOf(c) > -1; });
      el.style.setProperty('--mv-i', Math.min(sib.indexOf(el), 5));
    }
    if (k === 'mv-draw') {
      Array.prototype.forEach.call(el.querySelectorAll('path'), function (p) { p.setAttribute('pathLength', '1'); });
    }
  });
  root.classList.add('motion');

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('mv-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
  seen.forEach(function (el) { io.observe(el); });

  // printing or jumping via find-in-page: show everything
  window.addEventListener('beforeprint', function () { root.classList.remove('motion'); });
})();
