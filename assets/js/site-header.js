/* ECHO.11 — shared header behavior
   Loaded on every page (single source of truth):
   1. Navigation: a glass capsule (menu · accessibility · logo · Listen) + centred panel (edit PANEL below)
   2. Glassmorphism surface
   3. The capsule steps aside while reading down and returns on any scroll up
   Progressive enhancement over the static header markup in each page —
   with JS disabled the header simply stays fixed and fully functional. */

/* ── 0. Listening analytics and history, shared by every player ──
   session.js (the session pages), listen-inline.js (the homepage and article
   rows) and the homepage demo all describe a listen the same way, so one GA4
   report covers every player.

   EchoTrack.dims(o, extra): the parameters every listening event carries.
     o = { id, hz, total (seconds), location ('session_page' | 'homepage' | 'article') }
   EchoTrack.stopReason(r): the player's internal reason → the reported stop_reason.
   EchoTrack.started(o): call once a listen has really started (sound is
     playing). Remembers it as "Recently played" (this browser only) and, when
     analytics cookies were accepted, reports a returning_listener once per new
     calendar day.
   EchoTrack.recent() / EchoTrack.forget(): read or clear that memory.

   Preview and local copies never load GA (see the <head> snippet), so on any
   host other than echo11.app every event is also printed to the console and
   kept in window.__echoEvents. Add ?events=1 to the URL to see them on screen,
   which is how to check the event sequence on a real phone. Nothing reaches GA
   from there. ── */
(function () {
  'use strict';
  var PROD = /(^|\.)echo11\.app$/.test(location.hostname);
  var LANG = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  var TYPES = { '10hz': 'alpha_binaural', '40hz': 'gamma_binaural', 'sleep': 'brown_noise' };
  var REASONS = { pause: 'manual_pause', other: 'session_switch', other_tab: 'session_switch',
    pagehide: 'navigation', interrupted: 'interrupted', error: 'playback_error', blocked: 'autoplay_blocked' };
  var RECENT = 'echo11_recent', DAYS = 'echo11_listen_days';

  function baseId(id) { return String(id || '').replace(/-he$/, ''); }
  function ga() { if (typeof window.gtag === 'function') window.gtag.apply(null, arguments); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function store() { try { return window.localStorage; } catch (e) { return null; } }

  window.EchoTrack = {
    dims: function (o, extra) {
      var id = baseId(o.id), d = {
        session_type: TYPES[id] || id,
        session_duration_seconds: Math.round(o.total || 0),
        player_location: o.location,
        page_language: LANG,
        // kept from the earlier event design so existing reports keep working
        hz: o.hz ? String(o.hz) : o.id,
        id: o.id,
        placement: o.location === 'session_page' ? 'session' : 'inline',
        page: location.pathname
      };
      if (o.hz) d.frequency_hz = Number(o.hz);
      for (var k in extra) if (extra[k] !== undefined) d[k] = extra[k];
      return d;
    },
    stopReason: function (r) { return REASONS[r] || r; },
    started: function (o) {
      var ls = store(), key = baseId(o.id);
      if (!ls || !TYPES[key]) return;
      try { ls.setItem(RECENT, JSON.stringify({ k: key, t: Date.now() })); } catch (e) {}
      // lets a "Recently played" line on this page follow along without a reload
      try { window.dispatchEvent(new CustomEvent('echo:recent', { detail: { k: key } })); } catch (e) {}
      // returning listener: only with analytics consent, at most once per calendar day
      if (ls.getItem('echo11_consent') !== 'granted') return;
      var days = [];
      try { days = JSON.parse(ls.getItem(DAYS) || '[]'); if (!Array.isArray(days)) days = []; } catch (e) { days = []; }
      var t = today();
      if (days.indexOf(t) !== -1) return;
      if (days.length) {
        var last = days[days.length - 1];
        var gap = Math.round((new Date(t + 'T12:00:00') - new Date(last + 'T12:00:00')) / 864e5);
        ga('event', 'returning_listener', window.EchoTrack.dims(o, {
          days_since_last_listen: gap, listen_days: days.length + 1 }));
      }
      days.push(t);
      try { ls.setItem(DAYS, JSON.stringify(days.slice(-60))); } catch (e) {}
    },
    recent: function () {
      var ls = store();
      if (!ls) return null;
      try { var r = JSON.parse(ls.getItem(RECENT) || 'null'); return r && TYPES[r.k] ? r : null; } catch (e) { return null; }
    },
    forget: function () { var ls = store(); if (ls) try { ls.removeItem(RECENT); } catch (e) {} }
  };

  if (PROD) return;
  /* preview / local: show what would have been sent */
  var log = window.__echoEvents = window.__echoEvents || [];
  var panel = null, show = /[?&]events=1\b/.test(location.search);
  function paint() {
    if (!show) return;
    if (!panel) {
      panel = document.createElement('ol');
      panel.setAttribute('aria-label', 'Analytics events (preview only)');
      panel.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:100000;max-height:38vh;overflow:auto;margin:0;' +
        'padding:8px 8px 8px 28px;background:rgba(10,12,14,.92);color:#bff3fb;font:11px/1.45 ui-monospace,monospace;border-radius:8px;direction:ltr;text-align:left';
      (document.body || document.documentElement).appendChild(panel);
    }
    panel.innerHTML = log.slice(-12).map(function (e) {
      return '<li><b>' + e.name + '</b> ' + JSON.stringify(e.params).replace(/</g, '&lt;') + '</li>';
    }).join('');
    panel.scrollTop = panel.scrollHeight;
  }
  function record(args) {
    if (!args || args[0] !== 'event') return;
    var e = { name: args[1], params: args[2] || {}, t: Math.round(performance.now()) };
    log.push(e);
    try { console.info('[GA preview · not sent]', e.name, e.params); } catch (x) {}
    paint();
  }
  var dl = window.dataLayer = window.dataLayer || [];
  for (var i = 0; i < dl.length; i++) record(dl[i]);
  var push = dl.push;
  dl.push = function () {
    for (var j = 0; j < arguments.length; j++) record(arguments[j]);
    return push.apply(dl, arguments);
  };
  if (show && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paint);
})();

(function () {
  'use strict';

  /* The panel under the capsule: the big links, each section's pages in a
     small row beneath it. Sessions are things to play; The Science is the
     brainwave and sleep reading, band by band. */
  var PANEL = [
    { href: '/frequencies.html', label: 'Sessions', children: [
        { href: '/frequency.html', label: '10 Hz · Calm' },
        { href: '/40hz.html',      label: '40 Hz · Focus' },
        { href: '/sleep.html',     label: 'Sleep' } ] },
    { href: '/bands/', label: 'The Science', children: [
        { href: '/bands/delta.html', label: 'Delta' },
        { href: '/bands/theta.html', label: 'Theta' },
        { href: '/bands/alpha.html', label: 'Alpha' },
        { href: '/bands/beta.html',  label: 'Beta' },
        { href: '/bands/gamma.html', label: 'Gamma' },
        { href: '/rem-sleep.html',   label: 'REM sleep' },
        { href: '/archive.html',     label: 'From the Archive' } ] },
    { href: '/app.html',   label: 'The App' },
    { href: '/#insights',  label: 'Field Notes' },
    { href: '/book.html',  label: 'The Book' },
    { href: '/about.html', label: 'About' }
  ];
  var PANEL_HE = [
    { href: '/he/tedarim.html', label: 'סשנים', children: [
        { href: '/he/teder-10hz.html', label: '10 הרץ · רוגע' },
        { href: '/he/teder-40hz.html', label: '40 הרץ · ריכוז' },
        { href: '/he/sheina.html',     label: 'שינה' } ] },
    { href: '/he/galei-moach.html', label: 'המדע', children: [
        { href: '/he/delta-waves.html', label: 'דלתא' },
        { href: '/he/theta-waves.html', label: 'תטא' },
        { href: '/he/alpha-waves.html', label: 'אלפא' },
        { href: '/he/beta-waves.html',  label: 'בטא' },
        { href: '/he/gamma-waves.html', label: 'גמא' },
        { href: '/he/shnat-rem.html',   label: 'שנת REM' },
        { href: '/he/archion.html',     label: 'מהארכיון' } ] },
    { href: '/he/aplikatzia.html', label: 'האפליקציה' },
    { href: '/he/#insights',       label: 'Field Notes' },
    { href: '/he/hasefer.html',    label: 'הספר' },
    { href: '/he/odot.html',       label: 'אודות' }
  ];

  /* Language twins: every page names its twin in <head> (the reciprocal
     hreflang links that search engines read too), so the menu and footer
     language links always go to the same page in the other language, and a
     page without a twin simply shows no toggle. */
  function twinOf(lang) {
    var l = document.querySelector('link[rel="alternate"][hreflang="' + lang + '"]');
    if (!l) return null;
    var u;
    try { u = new URL(l.getAttribute('href'), location.href); } catch (e) { return null; }
    var path = u.pathname;
    var self = location.pathname.replace(/\.html$/, '').replace(/\/$/, '');
    if (path.replace(/\.html$/, '').replace(/\/$/, '') === self) return null;
    return path + u.hash;
  }

  var header    = document.querySelector('header');
  var sideMenu  = document.getElementById('sideMenu');
  var hamburger = document.getElementById('hamburger');
  if (!header) return;

  /* ── 1. The menu: a glass capsule at the top, a panel that opens under it ──
     The page scripts still own open/close (.active, inert, Escape, overlay);
     this only rebuilds what is inside the panel and moves the hamburger to
     the start of the capsule. */
  var isHebrew = document.documentElement.lang === 'he';
  document.documentElement.classList.add('pill-nav');
  var here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/$/, '$1');
  function norm(h) { return h.split('#')[0].replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/$/, '$1'); }
  function cur(h) { return norm(h) === here ? ' aria-current="page"' : ''; }
  function link(h, label, cls, extra) {
    return '<a href="' + h + '"' + (cls ? ' class="' + cls + '"' : '') + cur(h) + (extra || '') + '>' + label + '</a>';
  }
  var twinHref = twinOf(isHebrew ? 'en' : 'he');
  var twin = twinHref ? { href: twinHref } : null;
  var APP = 'https://www.echo11.space/?utm_source=echo11.app&utm_medium=referral&utm_content=menu';

  if (sideMenu && hamburger) {
    var nav = sideMenu.querySelector('nav');
    if (nav) {
      var big = (isHebrew ? PANEL_HE : PANEL).map(function (item) {
        var head = item.href ? link(item.href, item.label, 'pm-big') : '<span class="pm-big pm-group">' + item.label + '</span>';
        var sub = item.children ? '<div class="pm-sub">' + item.children.map(function (c) {
          return link(c.href, c.label);
        }).join('') + '</div>' : '';
        return '<li>' + head + sub + '</li>';
      }).join('');
      // theme: Light · Dark · System (System is the default; see quiet-mode.js)
      var T = isHebrew ? ['ערכת צבע', 'בהיר', 'כהה', 'מערכת'] : ['Theme', 'Light', 'Dark', 'System'];
      var themeCtl = '<div class="pm-theme" role="group" aria-label="' + T[0] + '">' +
        ['light', 'dark', 'system'].map(function (m, i) {
          return '<button type="button" data-theme-set="' + m + '" aria-pressed="false">' + T[i + 1] + '</button>';
        }).join('') + '</div>';
      var a11yBtn = '<button type="button" class="pm-a11y">' + (isHebrew ? 'נגישות' : 'Accessibility') + '</button>';
      var minor = isHebrew
        ? [link(twin ? twin.href : '/', 'English', '', ' lang="en" hreflang="en"'), a11yBtn, themeCtl]
        : (twin ? [link(twin.href, 'עברית', '', ' lang="he" hreflang="he" dir="rtl"')] : [])
            .concat([a11yBtn, themeCtl]);
      // the free app leads (dark, full width); YouTube and the book share a row
      var YT = 'https://www.youtube.com/@shira_sarid';
      var cards =
        '<div class="pm-cards">' +
          '<a class="pm-card pm-card--feature" href="' + APP + '" target="_blank" rel="noopener">' +
            '<span class="pm-card-img pm-app-icon" aria-hidden="true" dir="ltr"><svg viewBox="0 -16 550 726" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="65" cy="638" r="65"/><rect x="250" y="0" width="80" height="694" rx="40"/><rect x="470" y="0" width="80" height="694" rx="40"/></svg></span>' +
            '<span class="pm-card-text">' +
              '<strong>' + (isHebrew ? 'האפליקציה החינמית&nbsp;&#8599;' : 'The free app&nbsp;&#8599;') + '</strong>' +
              '<span class="pm-card-k">' + (isHebrew ? '22 תדרים · בלי הרשמה' : '22 frequencies · No signup') + '</span>' +
            '</span>' +
          '</a>' +
          '<a class="pm-card" href="' + YT + '" target="_blank" rel="noopener">' +
            '<span class="pm-card-img pm-yt-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>' +
            '<span class="pm-card-text">' +
              '<strong>YouTube&nbsp;&#8599;</strong>' +
              '<span class="pm-card-k">' + (isHebrew ? 'סשנים' : 'Full sessions') + '</span>' +
            '</span>' +
          '</a>' +
          '<a class="pm-card" href="' + (isHebrew ? '/he/hasefer.html' : '/book.html') + '">' +
            '<span class="pm-card-img"><img alt="" width="88" height="88" decoding="async" data-src="/assets/images/menu-book.webp"></span>' +
            '<span class="pm-card-text">' +
              '<strong>' + (isHebrew ? 'הספר' : 'The Book') + '</strong>' +
              '<span class="pm-card-k">$38</span>' +
            '</span>' +
          '</a>' +
        '</div>';
      var clock = '<p class="pm-clock" aria-hidden="true"><b></b>' + (isHebrew ? 'השעה אצלך' : 'Your time') + '</p>';
      nav.innerHTML = clock + '<ul class="pm-list">' + big + '</ul>' +
        '<div class="pm-minor">' + minor.join('') + '</div>' + cards;
      sideMenu.setAttribute('aria-label', isHebrew ? 'תפריט' : 'Menu');
      if (window.EchoTheme) window.EchoTheme.sync();
      else {
        var stored = null; try { stored = localStorage.getItem('echo11_theme'); } catch (e) {}
        var cur = stored === 'light' || stored === 'dark' ? stored : 'system';
        Array.prototype.forEach.call(nav.querySelectorAll('[data-theme-set]'), function (b) {
          b.setAttribute('aria-pressed', b.getAttribute('data-theme-set') === cur ? 'true' : 'false');
        });
      }
      // on open: fetch the thumbnail (first time only), set the clock, move
      // focus into the panel; on close: focus goes back to the menu button
      var clockEl = nav.querySelector('.pm-clock b'), tick = null;
      function setClock() {
        var d = new Date();
        clockEl.textContent = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      }
      var wasOpen = false, byPointer = false;
      // keyboard users land on the first link; a tap or click moves nothing
      hamburger.addEventListener('pointerdown', function () { byPointer = true; });
      hamburger.addEventListener('keydown', function () { byPointer = false; });
      new MutationObserver(function () {
        var open = sideMenu.classList.contains('active');
        if (open === wasOpen) return;
        wasOpen = open;
        if (open) {
          var img = nav.querySelector('img[data-src]');
          if (img) { img.src = img.getAttribute('data-src'); img.removeAttribute('data-src'); }
          setClock(); tick = setInterval(setClock, 15000);
          if (!byPointer) setTimeout(function () { var f = nav.querySelector('.pm-big[href]'); if (f) f.focus({ preventScroll: true }); }, 60);
        } else {
          clearInterval(tick);
          if (sideMenu.contains(document.activeElement) || document.activeElement === document.body) hamburger.focus({ preventScroll: true });
        }
      }).observe(sideMenu, { attributes: true, attributeFilter: ['class'] });
      nav.addEventListener('click', function (e) {
        if (e.target.closest('[data-theme-set]')) return; // quiet-mode.js handles it
        if (e.target.closest('.pm-a11y')) {
          if (sideMenu.classList.contains('active')) hamburger.click();
          setTimeout(openA11y, 80);
          return;
        }
        // page scripts bound their close-toggle to the original anchors;
        // delegate clicks on the rebuilt ones through the hamburger instead
        var a = e.target.closest('a');
        if (a && typeof gtag === 'function') gtag('event', 'menu_click', { link_text: a.textContent.trim(), link_url: a.href, page: location.pathname });
        if (a && sideMenu.classList.contains('active')) hamburger.click();
      });
    }
  }

  /* the capsule: hamburger first, logo, (desktop links), then the actions */
  var inner = header.querySelector('.header-inner');
  var right = header.querySelector('.header-right');
  if (inner && hamburger && hamburger.parentNode !== inner) inner.insertBefore(hamburger, inner.firstChild);
  if (right) {
    var cta = document.createElement('a');
    cta.className = 'pill-cta';
    cta.href = isHebrew ? '/he/tedarim.html' : '/frequencies.html';
    cta.innerHTML = '<span>' + (isHebrew ? 'להאזנה' : 'Listen') + '</span><i aria-hidden="true">&#8599;</i>';
    right.appendChild(cta);
  }

  /* ── 2. Header surface + hide-on-scroll styles ──
     Over a hero the bar is transparent, so nothing scrolls visibly
     through it; past the hero it becomes the opaque page ground with
     its hairline. Pages without a hero keep the opaque bar from the
     first pixel. */
  var css = [
    'header {',
    '  background: var(--bg, #fafafa);',
    '  border-bottom: 1px solid rgba(26,26,26,0.07);',
    '  transition: background-color .35s ease, border-color .35s ease, opacity 1.8s ease;',
    '}',
    'header.over-hero:not(.scrolled) {',
    '  background: transparent;',
    '  border-bottom-color: transparent;',
    '  -webkit-backdrop-filter: none;',
    '  backdrop-filter: none;',
    '}',
    // anchor targets clear the fixed bar instead of hiding behind it
    'html { scroll-padding-top: calc(var(--header-h, 78px) + 1rem); }',
    '@media (max-width: 768px) { html { --header-h: 67px; } }',
    '@media (prefers-reduced-motion: reduce) {',
    '  html { scroll-behavior: auto; }',
    '  header { transition: none; }',
    '}',
    // dark glass follows Quiet Mode (data-theme is set before first paint
    // by the bootstrap script in every page head)
    'html[data-theme="dark"] header { background: var(--bg, #0e1013); border-bottom-color: rgba(255,255,255,0.08); }',
    'html[data-theme="dark"] header.over-hero:not(.scrolled) { background: transparent; border-bottom-color: transparent; }',
    '@media (prefers-reduced-motion: reduce) {',
    '  header { transition-duration: .15s, 1.8s; }',
    '}',
    // ── the drawer on a short window ──
    // every page centres the drawer's list in a 100vh column; when the list
    // is taller than the window, centring pushed its top out of reach. Let
    // the drawer scroll instead, start below the fixed bar, and size to the
    // visible viewport on phones. Unchanged whenever the list fits.
    '.side-menu {',
    '  justify-content: safe center;',
    '  overflow-y: auto;',
    '  overscroll-behavior: contain;',
    '  height: 100vh; height: 100dvh;',
    '  padding-top: calc(var(--header-h, 78px) + 1rem);',
    '}',
    // ── menu list + the direct session links nested under The Sessions ──
    '.side-menu nav .menu-list,',
    '.side-menu nav .menu-sublist { list-style: none; margin: 0; padding: 0; }',
    '.side-menu nav .menu-list { display: flex; flex-direction: column; gap: 2rem; }',
    '.side-menu nav .menu-list > li { display: flex; flex-direction: column; }',
    '.side-menu nav .menu-sublist > li { display: flex; flex-direction: column; }',
    '.side-menu nav .menu-sublist { margin-top: 1.1rem; padding-inline-start: 1.1rem;',
    '  border-inline-start: 1px solid rgba(26,26,26,0.12); display: flex; flex-direction: column; gap: 0.3rem; }',
    '.side-menu nav .menu-group { cursor: default; }',
    'html[dir="rtl"] .side-menu nav .menu-link { text-align: right; }',
    'html[lang="he"] .side-menu nav .menu-sublink { font-family: inherit; font-size: 0.95rem; letter-spacing: 0; text-transform: none; min-height: 40px; padding: 0.2rem 0; }',
    '.side-menu nav .menu-sublink {',
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace;",
    '  font-size: 0.72rem; letter-spacing: 0.14em; text-transform: uppercase;',
    '  font-weight: 400; color: #595959; text-decoration: none;',
    '  display: inline-flex; align-items: center; padding: 0.35rem 0; min-height: 44px;',
    '}',
    '.side-menu nav .menu-sublink:hover,',
    '.side-menu nav .menu-sublink:focus-visible { color: #1a1a1a; }',
    '.side-menu nav .menu-sublink.current { color: #1a1a1a; font-weight: 500; }',
    'html[data-theme="dark"] .side-menu nav .menu-sublist { border-inline-start-color: rgba(255,255,255,0.16); }',
    'html[data-theme="dark"] .side-menu nav .menu-sublink { color: rgba(255,255,255,0.62); }',
    'html[data-theme="dark"] .side-menu nav .menu-sublink:hover,',
    'html[data-theme="dark"] .side-menu nav .menu-sublink:focus-visible,',
    'html[data-theme="dark"] .side-menu nav .menu-sublink.current { color: #fff; }',
    'body.a11y-high-contrast .side-menu nav .menu-sublink { color: #1a1a1a !important; }',
    // secondary "in Hebrew" link under each session
    '.side-menu nav .menu-sublink-he {',
    "  font-family: 'Outfit', system-ui, sans-serif; font-size: 0.8rem; color: #595959;",
    '  text-decoration: none; align-self: flex-start; padding: 0.1rem 0 0.5rem; min-height: 24px;',
    '}',
    '.side-menu nav .menu-sublink-he:hover, .side-menu nav .menu-sublink-he:focus-visible { color: #1a1a1a; text-decoration: underline; }',
    'html[data-theme="dark"] .side-menu nav .menu-sublink-he { color: rgba(255,255,255,0.62); }',
    'html[data-theme="dark"] .side-menu nav .menu-sublink-he:hover { color: #fff; }',
    // the app teaser is a link now: keep the teaser look, add a focus cue
    'a.menu-app { text-decoration: none; }',
    'a.menu-app:hover .menu-app-title, a.menu-app:focus-visible .menu-app-title { text-decoration: underline; text-underline-offset: 4px; }',
    // ══ The glass capsule ══
    // the bar itself goes transparent and lets clicks through; only the
    // capsule inside it is a surface
    'html.pill-nav header { background: transparent !important; border: 0 !important;',
    '  -webkit-backdrop-filter: none !important; backdrop-filter: none !important;',
    '  box-shadow: none !important; padding: 12px 12px 0; }',
    // click-through and tucking belong to the site bar only (body > header):
    // a bare "header" also matched the band pages' hero <header>, which made
    // its "Play on this page" link unclickable and slid the hero up on scroll
    'html.pill-nav body > header { pointer-events: none; }',
    'html.pill-nav { --header-h: 76px; }',
    'html.pill-nav header .header-inner {',
    '  pointer-events: auto; position: relative;',
    '  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0.5rem;',
    '  width: 100%; max-width: 560px; margin: 0 auto; padding: 6px; min-height: 56px; box-sizing: border-box;',
    '  border-radius: 999px; border: 1px solid rgba(26,26,26,0.08);',
    '  background: rgba(250,250,250,0.82);',
    '  -webkit-backdrop-filter: saturate(160%) blur(18px); backdrop-filter: saturate(160%) blur(18px);',
    '  box-shadow: 0 10px 34px rgba(16,18,22,0.10), inset 0 1px 0 rgba(255,255,255,0.6); }',
    'html.pill-nav header .logo { justify-self: center; font-size: 1rem; letter-spacing: 0.04em; padding: 0 0.5rem; }',
    'html.pill-nav header .header-right { justify-self: end; gap: 0.35rem; }',
    // the capsule holds three things: menu, logo, Listen. Everything else is in the panel
    'html.pill-nav header .clock, html.pill-nav header .back-link, html.pill-nav header .quiet-toggle,',
    'html.pill-nav header .header-nav, html.pill-nav header .lang-toggle { display: none !important; }',
    // round hamburger, two lines
    'html.pill-nav header .hamburger { justify-self: start; width: 44px; height: 44px; border-radius: 50%;',
    '  border: 1px solid rgba(26,26,26,0.14); background: transparent; display: flex; flex-direction: column;',
    '  align-items: center; justify-content: center; gap: 6px; padding: 0; }',
    'html.pill-nav header .hamburger span { width: 16px; height: 1.5px; margin: 0; transform: none; opacity: 1; transition: transform .3s ease; }',
    'html.pill-nav header .hamburger span:nth-child(3) { display: none; }',
    'html.pill-nav header .hamburger.active span:nth-child(1) { transform: translateY(3.75px) rotate(45deg); }',
    'html.pill-nav header .hamburger.active span:nth-child(2) { transform: translateY(-3.75px) rotate(-45deg); opacity: 1; }',
    'html.pill-nav header .hamburger:focus-visible { outline: 2px solid var(--text, #1a1a1a); outline-offset: 2px; }',
    // the accessibility button sits in the capsule, beside the menu: never over the page
    'html.pill-nav header .header-inner { grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr); }',
    'html.pill-nav header .cap-l { justify-self: start; display: flex; align-items: center; gap: 6px; }',
    'html.pill-nav header .a11y-widget.a11y-widget { position: relative; inset: auto; z-index: auto; opacity: 1; visibility: visible; }',
    'html.pill-nav header .a11y-toggle.a11y-toggle { width: 44px; height: 44px; border-radius: 50%; padding: 0;',
    '  border: 1px solid rgba(26,26,26,0.14); background: transparent; color: var(--text, #1a1a1a); box-shadow: none; transform: none; }',
    'html.pill-nav header .a11y-toggle.a11y-toggle:hover { transform: none; box-shadow: none; background: rgba(26,26,26,0.05); }',
    'html.pill-nav header .a11y-toggle svg { width: 20px; height: 20px; }',
    'html.pill-nav header .a11y-toggle:focus-visible { outline: 2px solid var(--text, #1a1a1a); outline-offset: 2px; }',
    'html.pill-nav header .a11y-menu.a11y-menu { bottom: auto; top: calc(100% + 14px); left: -6px; right: auto; text-align: start; max-height: calc(100vh - 110px); overflow-y: auto; }',
    'html[dir="rtl"].pill-nav header .a11y-menu.a11y-menu { left: auto; right: -6px; }',
    'html[data-theme="dark"].pill-nav header .a11y-toggle.a11y-toggle { border-color: rgba(255,255,255,0.18); }',
    'html[data-theme="dark"].pill-nav header .a11y-toggle.a11y-toggle:hover { background: rgba(255,255,255,0.08); }',
    'body.a11y-high-contrast header .a11y-toggle.a11y-toggle { background: #fff; color: #000; }',
    // tucking away: transform only, so nothing on the page moves
    'html.pill-nav body > header { transition: transform .4s cubic-bezier(.2,.7,.2,1); }',
    'html.pill-nav.cap-tuck body > header { transform: translateY(calc(-100% - 20px)); }',
    '@media (prefers-reduced-motion: reduce) { html.pill-nav body > header { transition: none; } }',
    // the call to action: label + round arrow
    'html.pill-nav .pill-cta { display: inline-flex; align-items: center; gap: 0.6rem; min-height: 44px;',
    '  padding: 0 4px 0 1rem; border-radius: 999px; border: 1px solid rgba(26,26,26,0.14);',
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.72rem; font-weight: 500;",
    '  letter-spacing: 0.12em; text-transform: uppercase; color: var(--text, #1a1a1a); text-decoration: none;',
    '  transition: background-color .25s ease; }',
    'html.pill-nav .pill-cta i { font-style: normal; width: 34px; height: 34px; border-radius: 50%; display: inline-flex;',
    '  align-items: center; justify-content: center; background: #1a1a1a; color: #fff; font-size: 0.95rem; line-height: 1; }',
    'html.pill-nav .pill-cta:hover { background: rgba(26,26,26,0.05); }',
    'html.pill-nav .pill-cta:focus-visible { outline: 2px solid var(--text, #1a1a1a); outline-offset: 2px; }',
    'html[lang="he"].pill-nav .pill-cta { font-family: inherit; font-size: 0.9rem; letter-spacing: 0; padding: 0 1rem 0 4px; }',
    'html[dir="rtl"].pill-nav .pill-cta i { transform: scaleX(-1); }',
    // phones: a slightly tighter capsule
    '@media (max-width: 600px) {',
    '  html.pill-nav header .logo { font-size: 0.92rem; padding: 0 0.25rem; }',
    '  html.pill-nav .pill-cta { padding-inline-start: 0.8rem; gap: 0.45rem; }',
    '}',
    '@media (max-width: 380px) { html.pill-nav .pill-cta span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }',
    '  html.pill-nav .pill-cta { padding: 0 4px; border-color: transparent; } }',
    // ══ The panel under the capsule ══
    // type: one size for the four links (21px Outfit 400), one for every
    // small label (12px Plex Mono 500). Surfaces are opaque enough that the
    // grey text keeps 7:1 even over the darkest hero image.
    'html.pill-nav .side-menu {',
    '  position: fixed; top: 80px; left: 50%; right: auto; bottom: auto;',
    '  width: min(440px, calc(100vw - 24px)); height: auto; max-height: calc(100dvh - 96px);',
    '  padding: 1.5rem 1rem 1rem; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain;',
    '  display: block; border-radius: 24px; z-index: 1001;',
    '  background: rgba(250,250,250,0.92); border: 1px solid rgba(26,26,26,0.08);',
    '  -webkit-backdrop-filter: saturate(160%) blur(22px); backdrop-filter: saturate(160%) blur(22px);',
    '  box-shadow: 0 24px 60px rgba(16,18,22,0.16);',
    '  opacity: 0; visibility: hidden; transform: translate(-50%, -8px) scale(0.985); transform-origin: top center;',
    '  transition: opacity .28s ease, transform .32s cubic-bezier(.2,.7,.2,1), visibility 0s linear .32s; }',
    'html.pill-nav .side-menu.active { opacity: 1; visibility: visible; transform: translate(-50%, 0) scale(1); transition-delay: 0s; left: 50%; right: auto; }',
    'html.pill-nav .menu-overlay { background: rgba(14,16,19,0.22); z-index: 998; }',
    'html.pill-nav .side-menu nav { display: block; text-align: center; }',
    "html.pill-nav .side-menu .pm-clock { margin: 0 0 1rem; font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.75rem;",
    '  font-weight: 500; letter-spacing: 0.1em; text-transform: uppercase; color: #474747; }',
    'html.pill-nav .side-menu .pm-clock b { display: block; font-size: 1rem; letter-spacing: 0.04em; color: #1a1a1a; font-weight: 500; margin-bottom: 0.1rem; }',
    'html[lang="he"].pill-nav .side-menu .pm-clock { font-family: inherit; font-size: 0.85rem; letter-spacing: 0; }',
    'html[lang="he"].pill-nav .side-menu .pm-clock b { font-family: \'IBM Plex Mono\', ui-monospace, monospace; }',
    'html.pill-nav .side-menu .pm-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.1rem; }',
    'html.pill-nav .side-menu .pm-big { display: inline-flex; align-items: center; min-height: 44px; font-family: inherit;',
    '  font-size: 1.3125rem; font-weight: 400; line-height: 1.25; letter-spacing: 0;',
    '  color: #1a1a1a; text-decoration: none; padding: 0 0.5rem; transform: none; }',
    'html[lang="he"].pill-nav .side-menu .pm-big { font-size: 1.375rem; }',
    'html.pill-nav .side-menu a.pm-big:hover, html.pill-nav .side-menu a.pm-big[aria-current] { opacity: 1; transform: none; text-decoration: underline;',
    '  text-decoration-thickness: 1px; text-underline-offset: 6px; }',
    'html.pill-nav .side-menu .pm-group { cursor: default; }',
    'html.pill-nav .side-menu .pm-sub { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 1.1rem; margin: -0.35rem 0 0.35rem; }',
    'html.pill-nav .side-menu .pm-sub a, html.pill-nav .side-menu .pm-minor a, html.pill-nav .side-menu .pm-minor button {',
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.75rem; font-weight: 500; letter-spacing: 0.1em;",
    '  text-transform: uppercase; color: #474747; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center;',
    '  background: none; border: 0; padding: 0; cursor: pointer; transform: none; }',
    'html.pill-nav .side-menu .pm-sub a:hover, html.pill-nav .side-menu .pm-sub a[aria-current],',
    'html.pill-nav .side-menu .pm-minor a:hover, html.pill-nav .side-menu .pm-minor button:hover { color: #1a1a1a; opacity: 1; transform: none; text-decoration: underline; text-underline-offset: 4px; }',
    'html.pill-nav .side-menu .pm-minor { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 1.5rem;',
    '  margin: 0.75rem 0 0.75rem; padding-top: 0.5rem; border-top: 1px solid rgba(26,26,26,0.1); }',
    'html[lang="he"].pill-nav .side-menu .pm-sub a, html[lang="he"].pill-nav .side-menu .pm-minor button,',
    'html[lang="he"].pill-nav .side-menu .pm-minor a:not([lang="en"]), html.pill-nav .side-menu .pm-minor a[lang="he"] {',
    '  font-family: inherit; font-size: 0.9375rem; font-weight: 500; letter-spacing: 0; text-transform: none; }',
    // two product cards: thumbnail, a small label, one line
    'html.pill-nav .side-menu .pm-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; }',
    'html.pill-nav .side-menu .pm-card { display: flex; align-items: center; gap: 0.75rem; text-align: start; text-decoration: none;',
    '  color: #1a1a1a; padding: 0.5rem 0.9rem 0.5rem 0.5rem; min-height: 60px; border-radius: 16px; background: rgba(26,26,26,0.05);',
    '  border: 1px solid rgba(26,26,26,0.06); transition: background-color .25s ease; transform: none; }',
    'html.pill-nav .side-menu .pm-card:hover { background: rgba(26,26,26,0.09); opacity: 1; transform: none; }',
    'html.pill-nav .side-menu .pm-card:focus-visible, html.pill-nav .side-menu a:focus-visible, html.pill-nav .side-menu button:focus-visible {',
    '  outline: 2px solid #1a1a1a; outline-offset: 2px; border-radius: 8px; }',
    'html.pill-nav .side-menu .pm-card-img { flex: none; width: 44px; height: 44px; border-radius: 10px; overflow: hidden; background: #d9d9d9; }',
    'html.pill-nav .side-menu .pm-card-img img { width: 100%; height: 100%; object-fit: cover; display: block; }',
    "html.pill-nav .side-menu .pm-app-icon { background: #1a1a1a; color: #fafafa; display: flex; align-items: center; justify-content: center;",
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.875rem; font-weight: 600; }",
    'html.pill-nav .side-menu .pm-card-text { display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }',
    'html.pill-nav .side-menu .pm-card strong { font-size: 0.9375rem; font-weight: 500; line-height: 1.3; white-space: nowrap; }',
    "html.pill-nav .side-menu .pm-card-k { white-space: nowrap; font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.6875rem; font-weight: 500;",
    '  letter-spacing: 0.08em; text-transform: uppercase; color: #474747; }',
    'html[lang="he"].pill-nav .side-menu .pm-card-k, html.pill-nav .side-menu .pm-card-k [lang="he"] { font-family: inherit; letter-spacing: 0; font-size: 0.8125rem; text-transform: none; }',
    'html[lang="he"].pill-nav .side-menu .pm-card strong { font-family: inherit; }',
    
    // a calm entrance: items fade up one after another
    '@keyframes pm-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }',
    'html.pill-nav .side-menu.active .pm-clock, html.pill-nav .side-menu.active .pm-list > li,',
    'html.pill-nav .side-menu.active .pm-minor, html.pill-nav .side-menu.active .pm-cards { animation: pm-in .45s cubic-bezier(.2,.7,.2,1) both; }',
    'html.pill-nav .side-menu.active .pm-list > li:nth-child(1) { animation-delay: .04s; }',
    'html.pill-nav .side-menu.active .pm-list > li:nth-child(2) { animation-delay: .08s; }',
    'html.pill-nav .side-menu.active .pm-list > li:nth-child(3) { animation-delay: .12s; }',
    'html.pill-nav .side-menu.active .pm-list > li:nth-child(4) { animation-delay: .16s; }',
    'html.pill-nav .side-menu.active .pm-list > li:nth-child(5) { animation-delay: .2s; }',
    'html.pill-nav .side-menu.active .pm-list > li:nth-child(6) { animation-delay: .24s; }',
    'html.pill-nav .side-menu.active .pm-minor { animation-delay: .26s; }',
    'html.pill-nav .side-menu.active .pm-cards { animation-delay: .3s; }',
    // a mouse click on the menu button shows no ring; the keyboard still does
    'html.pill-nav header .hamburger:focus:not(:focus-visible) { outline: none; box-shadow: none; }',
    // ══ Quiet mode: dark glass ══
    'html[data-theme="dark"].pill-nav header .header-inner { background: rgba(18,20,24,0.78); border-color: rgba(255,255,255,0.10);',
    '  box-shadow: 0 10px 34px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06); }',
    'html[data-theme="dark"].pill-nav header .hamburger, html[data-theme="dark"].pill-nav .pill-cta { border-color: rgba(255,255,255,0.18); }',
    'html[data-theme="dark"].pill-nav header .hamburger span { background: #fff; }',
    'html[data-theme="dark"].pill-nav .pill-cta { color: #fff; }',
    'html[data-theme="dark"].pill-nav .pill-cta i { background: #fff; color: #0e1013; }',
    'html[data-theme="dark"].pill-nav .side-menu { background: rgba(18,20,24,0.92); border-color: rgba(255,255,255,0.10); box-shadow: 0 24px 60px rgba(0,0,0,0.5); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-big, html[data-theme="dark"].pill-nav .side-menu .pm-card,',
    'html[data-theme="dark"].pill-nav .side-menu .pm-clock b { color: #fff; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-sub a, html[data-theme="dark"].pill-nav .side-menu .pm-minor a,',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor button, html[data-theme="dark"].pill-nav .side-menu .pm-card-k,',
    'html[data-theme="dark"].pill-nav .side-menu .pm-clock { color: rgba(255,255,255,0.74); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-sub a:hover, html[data-theme="dark"].pill-nav .side-menu .pm-minor a:hover,',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor button:hover { color: #fff; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor { border-top-color: rgba(255,255,255,0.12); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-card { background: rgba(255,255,255,0.07); border-color: rgba(255,255,255,0.08); }',
    'html[data-theme="dark"].pill-nav .side-menu a:focus-visible, html[data-theme="dark"].pill-nav .side-menu button:focus-visible { outline-color: #fff; }',
    // the featured app card and the YouTube mark (after the generic card rules)
    'html.pill-nav .side-menu .pm-card--feature { grid-column: 1 / -1; background: #1a1a1a; border-color: #1a1a1a; color: #fafafa; }',
    'html.pill-nav .side-menu .pm-card--feature:hover { background: #2a2a2a; }',
    'html.pill-nav .side-menu .pm-card--feature .pm-card-k { color: rgba(250,250,250,0.78); }',
    'html.pill-nav .side-menu .pm-card--feature .pm-app-icon { background: #fafafa; color: #1a1a1a; }',
    'html.pill-nav .side-menu .pm-yt-icon { background: #1a1a1a; color: #fafafa; display: flex; align-items: center; justify-content: center; border-radius: 50%; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-card--feature { background: #fafafa; border-color: #fafafa; color: #0e1013; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-card--feature .pm-card-k { color: rgba(14,16,19,0.72); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-card--feature .pm-app-icon { background: #0e1013; color: #fafafa; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-yt-icon { background: #fafafa; color: #0e1013; }',
    // ══ Now playing: the Listen pill becomes the session's own control ══
    'html.pill-nav .np-btn { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 44px; padding: 0 4px 0 0.85rem;',
    '  border-radius: 999px; border: 1px solid #0B6F80; background: transparent; color: var(--text, #1a1a1a); cursor: pointer;',
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.72rem; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; }",
    'html.pill-nav .np-btn[hidden], html.np-on.pill-nav .pill-cta { display: none; }',
    'html.pill-nav .np-btn i { font-style: normal; width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: #1a1a1a; color: #fff; }',
    'html.pill-nav .np-btn .np-dot { width: 6px; height: 6px; border-radius: 50%; background: #0B6F80; flex: none; }',
    'html.pill-nav .np-btn .np-t { font-variant-numeric: tabular-nums; }',
    'html.pill-nav .np-btn .np-a { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }',
    'html.pill-nav .np-btn .np-n { max-width: 9.5em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    'html.pill-nav .np-btn:hover { background: rgba(26,26,26,0.05); }',
    'html.pill-nav .np-btn:focus-visible { outline: 2px solid var(--text, #1a1a1a); outline-offset: 2px; }',
    'html.np-playing .np-btn .np-dot { animation: np-breathe 2.4s ease-in-out infinite; }',
    '@keyframes np-breathe { 0%, 100% { box-shadow: 0 0 0 0 rgba(45,212,240,0.55); } 50% { box-shadow: 0 0 0 5px rgba(45,212,240,0); } }',
    'html[lang="he"].pill-nav .np-btn { padding: 0 0.85rem 0 4px; }',
    'html[lang="he"].pill-nav .np-btn .np-n { font-family: inherit; letter-spacing: 0; text-transform: none; font-size: 0.85rem; }',
    'html[data-theme="dark"].pill-nav .np-btn { color: #fff; border-color: #2DD4F0; }',
    'html[data-theme="dark"].pill-nav .np-btn .np-dot { background: #2DD4F0; }',
    'html[data-theme="dark"].pill-nav .np-btn i { background: #fff; color: #0e1013; }',
    '@media (max-width: 600px) { html.pill-nav .np-btn .np-n { display: none; } }',
    '@media (max-width: 380px) { html.pill-nav .np-btn .np-dot { display: none; } html.pill-nav .np-btn { padding-inline-start: 0.6rem; } }',
    '@media (prefers-reduced-motion: reduce) { html.np-playing .np-btn .np-dot { animation: none; } }',
    '.echo-toast { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 100000; max-width: calc(100vw - 32px);',
    "  margin: 0; background: rgba(14,16,19,0.94); color: #ececea; font: 500 12px/1.5 'IBM Plex Mono', ui-monospace, monospace; letter-spacing: 0.06em;",
    '  padding: 12px 18px; border-radius: 999px; text-align: center; opacity: 0; transition: opacity .3s ease; pointer-events: none; }',
    'html[lang="he"] .echo-toast { font-family: inherit; font-size: 14px; letter-spacing: 0; }',
    '.echo-toast.on { opacity: 1; }',
    // no blur support or a request for less transparency: solid surfaces
    '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {',
    '  html.pill-nav header .header-inner, html.pill-nav .side-menu { background: var(--bg, #fafafa); }',
    '}',
    '@media (prefers-reduced-transparency: reduce) {',
    '  html.pill-nav header .header-inner, html.pill-nav .side-menu { background: var(--bg, #fafafa); -webkit-backdrop-filter: none; backdrop-filter: none; }',
    '}',
    '@media (prefers-reduced-motion: reduce) { html.pill-nav .side-menu { transition: opacity .15s ease, visibility 0s linear .15s; }',
    '  html.pill-nav .side-menu.active * { animation: none !important; } }',
    'body.a11y-high-contrast.pill-nav .side-menu .pm-sub a, html.pill-nav body.a11y-high-contrast .side-menu .pm-minor a { color: #1a1a1a !important; }',
    // theme control: one quiet segmented row (Light · Dark · System)
    'html.pill-nav .side-menu .pm-minor .pm-theme { display: inline-flex; align-items: center; gap: 2px; padding: 3px; margin: 6px 0; border-radius: 999px;',
    '  border: 1px solid rgba(14,16,19,0.14); }',
    'html.pill-nav .side-menu .pm-minor .pm-theme button { min-height: 36px; padding: 0 12px; border-radius: 999px; font-size: 0.6875rem; color: #41474C; }',
    'html.pill-nav .side-menu .pm-minor .pm-theme button:hover { text-decoration: none; color: #0E1013; }',
    'html.pill-nav .side-menu .pm-minor .pm-theme button[aria-pressed="true"] { background: #0E1013; color: #F7F7F7; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor .pm-theme { border-color: rgba(255,255,255,0.18); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor .pm-theme button { color: #CDD2D5; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor .pm-theme button[aria-pressed="true"] { background: #F7F7F7; color: #0E1013; }',
    'html[lang="he"].pill-nav .side-menu .pm-minor .pm-theme button { font-size: 0.875rem; }',
    'html.pill-nav .side-menu .pm-minor { align-items: center; }',
    // the app card carries the brand mark (dot + two slim bars)
    'html.pill-nav .side-menu .pm-app-icon svg { height: 20px; width: auto; display: block; }',
    // small phones: cards never run off the panel edge
    'html.pill-nav .side-menu .pm-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
    'html.pill-nav .side-menu .pm-card { min-width: 0; }',
    '@media (max-width: 420px) { html.pill-nav .side-menu .pm-card strong, html.pill-nav .side-menu .pm-card-k { white-space: normal; }',
    '  html.pill-nav .side-menu .pm-card { padding-inline-end: 0.6rem; gap: 0.6rem; } }'
  ].join('\n');
  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* ── 3. Transparent over the hero, opaque past it ──
     An IntersectionObserver on the hero, not a scroll listener: the
     browser reports the crossing itself, so there is no per-frame work
     and no threshold to keep in sync with the hero's height. */
  /* Opt-in, not automatic: a transparent bar puts the ink logo straight
     onto the hero image, and the session-page plates have dark regions
     at the top where it measures under 4.5:1. A page marks its hero
     data-hero="light" only when the whole strip under the bar is light. */
  var hero = document.querySelector('.hero[data-hero="light"]');
  if (hero && 'IntersectionObserver' in window) {
    header.classList.add('over-hero');
    // Shrink the observation box down by the bar's own height, so the
    // hero stops intersecting exactly when its last pixel slides under
    // the bar — the moment the bar needs a background.
    var mark = function () {
      var h = Math.round(header.getBoundingClientRect().height) || 78;
      document.documentElement.style.setProperty('--header-h', h + 'px');
      return h;
    };
    var heroObs = new IntersectionObserver(function (entries) {
      header.classList.toggle('scrolled', !entries[0].isIntersecting);
    }, { rootMargin: '-' + mark() + 'px 0px 0px 0px', threshold: 0 });
    heroObs.observe(hero);
  }

  /* ── 4. The capsule steps aside while the reader scrolls down, so it never
     covers values, headings or controls, and returns on any scroll up.
     It stays put near the top, while the menu or the accessibility panel is
     open, while focus is inside it, and just after a jump to a section.
     One passive listener, at most one check per frame; transform only. ── */
  (function () {
    var root = document.documentElement;
    var last = window.scrollY, run = 0, ticking = false, hold = 0;
    var show = function () { run = 0; root.classList.remove('cap-tuck'); };
    // keyboard focus in the capsule keeps it; a mouse click that leaves focus on a button does not
    var focusVisibleIn = function (el) {
      var a = document.activeElement;
      if (!a || !el.contains(a)) return false;
      try { return a.matches(':focus-visible'); } catch (e) { return true; }
    };
    var keep = function () {
      return window.scrollY < 160 || Date.now() < hold ||
        focusVisibleIn(header) ||
        (sideMenu && sideMenu.classList.contains('active')) ||
        document.querySelector('.a11y-menu.active') ||
        root.classList.contains('np-on');
    };
    var tick = function () {
      ticking = false;
      var y = window.scrollY, d = y - last; last = y;
      if (keep()) return show();
      if (d > 0) { run += d; if (run > 32) root.classList.add('cap-tuck'); }
      else if (d < 0) show();
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(tick); }
    }, { passive: true });
    header.addEventListener('focusin', function () { if (focusVisibleIn(header)) show(); });
    var jump = function () { hold = Date.now() + 900; show(); };
    window.addEventListener('hashchange', jump);
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a[href^="#"], a[href*=".html#"]')) jump();
    }, true);
    window.EchoCapsule = { show: function () { hold = Date.now() + 900; show(); } };
  })();

  /* ── 5. Where listeners go next: one event for every way off the site that
     matters (the app beta, Instagram, YouTube, Substack), with where on the
     page the link sat. YouTube links that report themselves (data-yt-out)
     are skipped so they are not counted twice. ── */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || typeof gtag !== 'function' || a.hasAttribute('data-yt-out')) return;
    var host = a.hostname.replace(/^www\./, '');
    var dest = host === 'echo11.space' ? 'app'
      : host === 'instagram.com' ? 'instagram'
      : (host === 'youtube.com' || host === 'youtu.be') ? 'youtube'
      : /(^|\.)substack\.com$/.test(host) ? 'substack' : '';
    if (!dest) return;
    var tagged = a.closest('[data-ga-placement]');
    var place = tagged ? tagged.getAttribute('data-ga-placement')
      : a.closest('#completeModal') ? 'session_complete'
      : a.closest('.side-menu') ? 'menu'
      : a.closest('footer') ? 'footer' : 'page';
    gtag('event', 'outbound_click', { destination: dest, placement: place, link_url: a.href, page: location.pathname });
  }, true);

  /* language_switch: a link to this site in the other language (any a[hreflang]
     whose language differs from the page's). Only the two language codes and
     where the link sat are sent. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[hreflang]');
    if (!a || a.origin !== location.origin) return;
    var from = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    var to = a.getAttribute('hreflang').slice(0, 2).toLowerCase();
    if (!to || to === from) return;
    // remember the choice (see the language hint below)
    try { localStorage.setItem('echo11_lang', to); } catch (x) {}
    if (typeof gtag !== 'function') return;
    var tagged = a.closest('[data-ga-placement]');
    var place = tagged ? tagged.getAttribute('data-ga-placement')
      : a.closest('.side-menu') ? 'menu'
      : a.closest('footer') ? 'footer' : 'page';
    gtag('event', 'language_switch', { from: from, to: to, placement: place });
  }, true);

  /* ── 5b. The visitor's language, kept across the site ──
     Choosing a language in the menu or footer is remembered (echo11_lang).
     Every link on a Hebrew page stays in Hebrew, so the choice holds while
     browsing. If a visitor who chose one language lands on a page in the
     other (from a search result or a shared link), a small dismissible note
     offers the same page in their language. It never redirects: search
     engines and people who want the other language still get this page. */
  (function () {
    var pref = null;
    try { pref = localStorage.getItem('echo11_lang'); if (sessionStorage.getItem('echo11_lang_hint')) return; } catch (e) { return; }
    var lang = isHebrew ? 'he' : 'en';
    if (!pref || pref === lang || (pref !== 'he' && pref !== 'en') || !twin) return;
    var he = pref === 'he';
    var box = document.createElement('div');
    box.className = 'lang-hint';
    box.setAttribute('role', 'note');
    box.setAttribute('lang', pref);
    box.dir = he ? 'rtl' : 'ltr';
    box.innerHTML = '<a href="' + twin.href + '" hreflang="' + pref + '" data-ga-placement="lang_hint">' +
      (he ? 'העמוד הזה קיים גם בעברית&nbsp;&larr;' : 'This page in English&nbsp;&rarr;') + '</a>' +
      '<button type="button" aria-label="' + (he ? 'סגירה' : 'Close') + '">&times;</button>';
    box.querySelector('button').addEventListener('click', function () {
      box.remove();
      try { sessionStorage.setItem('echo11_lang_hint', '1'); } catch (e) {}
    });
    var st = document.createElement('style');
    st.textContent = '.lang-hint{position:fixed;inset-inline-start:16px;bottom:18px;z-index:9990;display:flex;align-items:center;gap:2px;' +
      'background:rgba(14,16,19,.94);color:#ececea;border-radius:999px;padding:4px 4px 4px 16px;font:500 14px/1.3 Heebo,Outfit,system-ui,sans-serif;' +
      'box-shadow:0 8px 28px rgba(0,0,0,.18)}.lang-hint[dir=rtl]{padding:4px 16px 4px 4px}' +
      '.lang-hint a{color:inherit;text-decoration:underline;text-underline-offset:3px;min-height:44px;display:inline-flex;align-items:center}' +
      '.lang-hint button{background:none;border:0;color:inherit;font-size:20px;line-height:1;width:44px;height:44px;border-radius:50%;cursor:pointer}' +
      '.lang-hint a:focus-visible,.lang-hint button:focus-visible{outline:2px solid #2DD4F0;outline-offset:2px}' +
      'html[data-theme=dark] .lang-hint{background:#f2f2f0;color:#0e1013}';
    document.head.appendChild(st);
    function show() { document.body.appendChild(box); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
  })();

  /* ── 7. One sound at a time, and a now-playing control in the capsule ──
     Every player on the site (the inline rows, the session pages, the
     homepage demo) registers here as it starts: EchoAudio.claim(owner),
     where owner = { name, isPlaying(), remaining() (seconds or null),
     pause(reason), resume() }. Starting one pauses whatever else plays, in
     this tab and, through a BroadcastChannel, in any other ECHO.11 tab.
     While a session is on, the capsule's Listen pill becomes a pause/resume
     button with the session's name and the time left. And while sound
     plays, a link that would replace this page opens in a new tab instead,
     with a short notice, so navigating never cuts the sound off. ── */
  (function () {
    var root = document.documentElement;
    var L = isHebrew
      ? { pause: 'השהיית', resume: 'המשך', toast: 'הצליל ממשיך כאן · העמוד נפתח בלשונית חדשה', other: 'הושהה כאן: צליל התחיל בלשונית אחרת' }
      : { pause: 'Pause', resume: 'Resume', toast: 'Sound keeps playing here · the page opened in a new tab', other: 'Paused here: sound started in another tab' };
    var ICON_PAUSE = '<svg viewBox="0 0 12 14" width="11" height="12" fill="currentColor"><path d="M2 1h3v12H2zM7 1h3v12H7z"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 12 14" width="11" height="12" fill="currentColor"><path d="M2 1l9 6-9 6z"/></svg>';
    var cur = null, tickT = null, btn = null, toastEl = null, lastState = '';
    var TAB = Math.random().toString(36).slice(2);
    var bc = null;
    try { bc = new BroadcastChannel('echo11-audio'); } catch (e) {}

    function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
    function toast(msg) {
      if (!toastEl) {
        toastEl = document.createElement('p');
        toastEl.className = 'echo-toast';
        toastEl.setAttribute('role', 'status');
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = msg;
      toastEl.classList.add('on');
      clearTimeout(toastEl.t);
      toastEl.t = setTimeout(function () { toastEl.classList.remove('on'); }, 4500);
    }
    function ensureBtn() {
      if (btn) return btn;
      var right = header.querySelector('.header-right');
      if (!right) return null;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'np-btn';
      btn.hidden = true;
      btn.innerHTML = '<span class="np-dot" aria-hidden="true"></span><span class="np-a"></span><span class="np-n"></span><span class="np-t" aria-hidden="true"></span><i aria-hidden="true"></i>';
      right.insertBefore(btn, right.querySelector('.pill-cta'));
      btn.addEventListener('click', function () {
        if (!cur) return;
        if (cur.isPlaying()) cur.pause('pause'); else cur.resume();
        render();
      });
      return btn;
    }
    function render() {
      var b = ensureBtn();
      var on = !!cur, playing = on && cur.isPlaying();
      root.classList.toggle('np-on', on);
      root.classList.toggle('np-playing', playing);
      if (!b) return;
      b.hidden = !on;
      if (!on) { clearInterval(tickT); tickT = null; lastState = ''; return; }
      var left = cur.remaining ? cur.remaining() : null;
      b.querySelector('.np-t').textContent = left != null ? fmt(left) : '';
      var state = (playing ? 'p' : 's') + cur.name;
      if (state !== lastState) {
        lastState = state;
        b.querySelector('.np-n').textContent = cur.name;
        b.querySelector('i').innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
        // the action word is read out but not shown; the name stays the visible words (WCAG 2.5.3)
        b.querySelector('.np-a').textContent = (playing ? L.pause : L.resume) + ' ';
        b.classList.toggle('is-paused', !playing);
      }
    }
    window.EchoAudio = {
      claim: function (o) {
        var prev = cur;
        cur = o;
        if (prev && prev !== o && prev.isPlaying()) { try { prev.pause('other'); } catch (e) {} }
        if (bc) { try { bc.postMessage({ t: 'claim', id: TAB }); } catch (e) {} }
        if (!tickT) tickT = setInterval(render, 1000);
        render();
      },
      update: function () { render(); },
      release: function (o) { if (cur === o) cur = null; render(); },
      current: function () { return cur; }
    };
    if (bc) bc.onmessage = function (e) {
      if (!e.data || e.data.t !== 'claim' || e.data.id === TAB) return;
      if (cur && cur.isPlaying()) { cur.pause('other_tab'); render(); toast(L.other); }
    };
    // while sound plays, links that would replace this page open in a new tab
    document.addEventListener('click', function (e) {
      if (!cur || !cur.isPlaying()) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.hasAttribute('download')) return;
      var t = a.getAttribute('target');
      if (t && t !== '_self') return;
      if (/^\s*(mailto:|tel:|javascript:|#)/i.test(a.getAttribute('href'))) return;
      var u;
      try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin === location.origin && u.pathname === location.pathname && u.search === location.search && u.hash) return;
      a.setAttribute('target', '_blank');
      if (!/\bnoopener\b/.test(a.rel)) a.rel = (a.rel ? a.rel + ' ' : '') + 'noopener';
      setTimeout(function () { a.removeAttribute('target'); }, 0);
      toast(L.toast);
    }, true);
  })();

  /* ── 6. Accessibility settings, reachable from anywhere: the button in the
     capsule (beside the menu), the menu entry and the footer button all open
     the same panel. The widget is moved into the capsule from wherever the
     page put it (inline, or injected by a11y-widget.js), so it never sits
     over the page. With no JS it simply stays where the page put it. ── */
  function dockA11y() {
    var w = document.querySelector('.a11y-widget');
    var t = document.getElementById('a11yToggle');
    var m = document.getElementById('a11yMenu');
    var inner = header.querySelector('.header-inner');
    if (!w || !t || !hamburger || !inner || w.closest('header')) return;
    var cap = document.createElement('div');
    cap.className = 'cap-l';
    hamburger.parentNode.insertBefore(cap, hamburger);
    cap.appendChild(hamburger);
    cap.appendChild(w);
    t.setAttribute('aria-label', isHebrew ? 'הגדרות נגישות' : 'Accessibility options');
    if (m) {
      t.setAttribute('aria-controls', 'a11yMenu');
      var sync = function () { t.setAttribute('aria-expanded', m.classList.contains('active') ? 'true' : 'false'); };
      sync();
      new MutationObserver(sync).observe(m, { attributes: true, attributeFilter: ['class'] });
      w.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && m.classList.contains('active')) { m.classList.remove('active'); t.focus(); }
      });
    }
  }
  function openA11y() {
    var t = document.getElementById('a11yToggle');
    var m = document.getElementById('a11yMenu');
    if (!t) return;
    if (window.EchoCapsule) window.EchoCapsule.show();
    if (!m || !m.classList.contains('active')) t.click();
    var first = m && m.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }
  function wireFooter() {
    var fb = document.querySelector('.sf-a11y');
    if (!fb || !document.getElementById('a11yToggle')) return;
    fb.hidden = false;
    fb.addEventListener('click', function (e) { e.stopPropagation(); openA11y(); });
  }
  dockA11y();
  // a11y-widget.js runs after this file and adds its widget then: dock it once the page is parsed
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', dockA11y);
  window.addEventListener('load', dockA11y);
  if (document.readyState === 'complete') wireFooter();
  else window.addEventListener('load', wireFooter);
})();
