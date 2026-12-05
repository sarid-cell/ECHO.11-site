/* ECHO.11 — shared header behavior
   Loaded on every page (single source of truth):
   1. Journey-ordered navigation (edit NAV below to change all pages at once)
   2. Glassmorphism surface
   3. The bar stays fixed and visible while scrolling, in both directions
   Progressive enhancement over the static header markup in each page —
   with JS disabled the header simply stays fixed and fully functional. */
(function () {
  'use strict';

  /* ── 1. Navigation — the conversion journey, in order ──
     Items may carry `children`: direct links rendered as an indented
     mono sub-list, so a visitor reaches a session without the hub hop.
     hrefs are root-absolute so the same array works from /he/ too. */
  var NAV = [
    { href: '/frequencies.html',    label: 'Sessions', children: [
        { href: '/frequency.html',  label: '10 Hz · Calm',  he: '/he/teder-10hz.html' },
        { href: '/40hz.html',       label: '40 Hz · Focus', he: '/he/teder-40hz.html' },
        { href: '/sleep.html',      label: 'Delta · Sleep', he: '/he/sheina.html' }
      ] },
    { href: '/bands/index.html',    label: 'The Science', children: [
        { href: '/bands/delta.html', label: 'Delta · Deep sleep' },
        { href: '/bands/theta.html', label: 'Theta · Drift' },
        { href: '/bands/alpha.html', label: 'Alpha · Calm' },
        { href: '/bands/beta.html',  label: 'Beta · Alert' },
        { href: '/bands/gamma.html', label: 'Gamma · Focus' },
        { href: '/rem-sleep.html',   label: 'REM sleep' }
      ] },
    { href: '/book.html',           label: 'The Book' },
    { href: '/index.html#insights', label: 'Field Notes' },
    { href: '/index.html#vision',   label: 'The Vision' },
    { href: '/about.html',          label: 'About' }
  ];

  /* The Hebrew pages run the same drawer, all in Hebrew (Google: one
     language per page, navigation included). Two groups, then a single
     way back to the English site. Group headings without href are labels. */
  var NAV_HE = [
    { label: 'סשנים', children: [
        { href: '/he/teder-10hz.html', label: '10 הרץ · הרגעה' },
        { href: '/he/teder-40hz.html', label: '40 הרץ · ריכוז' },
        { href: '/he/sheina.html',     label: 'שינה · 30 דקות' }
      ] },
    { label: 'גלי מוח ושינה', children: [
        { href: '/he/delta-waves.html', label: 'גלי דלתא' },
        { href: '/he/theta-waves.html', label: 'גלי תטא' },
        { href: '/he/alpha-waves.html', label: 'גלי אלפא' },
        { href: '/he/beta-waves.html',  label: 'גלי בטא' },
        { href: '/he/gamma-waves.html', label: 'גלי גמא' },
        { href: '/he/shnat-rem.html',   label: 'שנת REM' }
      ] },
    { href: '/', label: 'English', lang: 'en' }
  ];

  /* Desktop top bar: the four links the homepage already shows, now on every
     page. The Hebrew bar leads with the three Hebrew sessions. */
  var TOP = [
    { href: '/frequencies.html', label: 'Sessions' },
    { href: '/bands/',           label: 'The Science' },
    { href: '/book.html',        label: 'The Book' },
    { href: '/about.html',       label: 'About' }
  ];
  var TOP_HE = [
    { href: '/he/teder-10hz.html', label: 'הרגעה' },
    { href: '/he/teder-40hz.html', label: 'ריכוז' },
    { href: '/he/sheina.html',     label: 'שינה' }
  ];

  /* App link pinned under the links — the free open beta lives at echo11.space */
  var APP_TEASER =
    '<a class="menu-app" href="https://www.echo11.space/?utm_source=echo11.app&utm_medium=referral&utm_content=menu" target="_blank" rel="noopener">' +
      '<span class="menu-app-title">The App ' +
        '<span class="menu-app-badge">Free beta</span>' +
      '</span>' +
      '<span class="menu-app-desc">22 frequencies, open to everyone.</span>' +
    '</a>';

  var APP_TEASER_HE =
    '<a class="menu-app" href="https://www.echo11.space/?utm_source=echo11.app&utm_medium=referral&utm_content=menu" target="_blank" rel="noopener">' +
      '<span class="menu-app-title">האפליקציה ' +
        '<span class="menu-app-badge">בטא חינמית</span>' +
      '</span>' +
      '<span class="menu-app-desc">22 תדרים, פתוחה לכולם.</span>' +
    '</a>';

  /* Language twins — the header toggle only appears on pages that
     have one, so there is never a dead link. Keys are paths without
     .html so clean URLs match too. */
  var TWINS = {
    '/frequency':        { href: '/he/teder-10hz.html', label: 'עברית',   lang: 'he' },
    '/40hz':             { href: '/he/teder-40hz.html', label: 'עברית',   lang: 'he' },
    '/he/teder-10hz':    { href: '/frequency.html',     label: 'English', lang: 'en' },
    '/he/teder-40hz':    { href: '/40hz.html',          label: 'English', lang: 'en' },
    '/sleep':            { href: '/he/sheina.html',     label: 'עברית',   lang: 'he' },
    '/he/sheina':        { href: '/sleep.html',         label: 'English', lang: 'en' },
    // every page with a twin shows the toggle in the same place, top of the bar
    '/he/alpha-waves':   { href: '/bands/alpha.html',   label: 'English', lang: 'en' },
    '/he/delta-waves':   { href: '/bands/delta.html',   label: 'English', lang: 'en' },
    '/he/shnat-rem':     { href: '/rem-sleep.html',     label: 'English', lang: 'en' },
    '/he/theta-waves':   { href: '/bands/theta.html',   label: 'English', lang: 'en' },
    '/he/beta-waves':    { href: '/bands/beta.html',    label: 'English', lang: 'en' },
    '/he/gamma-waves':   { href: '/bands/gamma.html',   label: 'English', lang: 'en' },
    '/bands/alpha':      { href: '/he/alpha-waves.html', label: 'עברית',  lang: 'he' },
    '/bands/delta':      { href: '/he/delta-waves.html', label: 'עברית',  lang: 'he' },
    '/bands/theta':      { href: '/he/theta-waves.html', label: 'עברית',  lang: 'he' },
    '/bands/beta':       { href: '/he/beta-waves.html',  label: 'עברית',  lang: 'he' },
    '/bands/gamma':      { href: '/he/gamma-waves.html', label: 'עברית',  lang: 'he' },
    '/rem-sleep':        { href: '/he/shnat-rem.html',   label: 'עברית',  lang: 'he' }
  };

  var header    = document.querySelector('header');
  var sideMenu  = document.getElementById('sideMenu');
  var hamburger = document.getElementById('hamburger');
  if (!header) return;

  if (sideMenu && hamburger) {
    var nav = sideMenu.querySelector('nav');
    if (nav) {
      var here = location.pathname.replace(/\/$/, '/index.html');
      function isHere(href) { return href.split('#')[0] === here; }
      var isHebrew = document.documentElement.lang === 'he';
      var items = isHebrew ? NAV_HE : NAV;
      var teaser = isHebrew ? APP_TEASER_HE : APP_TEASER;
      nav.innerHTML = '<ul class="menu-list">' + items.map(function (item) {
        var link = !item.href
          ? '<span class="menu-link menu-group">' + item.label + '</span>'
          : '<a href="' + item.href + '" class="menu-link' +
                   (isHere(item.href) ? ' current' : '') + '"' +
                   (item.lang ? ' lang="' + item.lang + '" hreflang="' + item.lang + '"' : '') +
                   '>' + item.label + '</a>';
        var sub = '';
        if (item.children) {
          sub = '<ul class="menu-sublist">' + item.children.map(function (child) {
            var he = child.he ? '<a href="' + child.he + '" class="menu-sublink-he" lang="he" dir="rtl" hreflang="he">בעברית ←</a>' : '';
            return '<li><a href="' + child.href + '" class="menu-sublink' +
                   (isHere(child.href) ? ' current' : '') + '">' + child.label + '</a>' + he + '</li>';
          }).join('') + '</ul>';
        }
        return '<li>' + link + sub + '</li>';
      }).join('') + '</ul>' + teaser;
      // page scripts bound their close-toggle to the original anchors;
      // delegate clicks on the rebuilt ones through the hamburger instead
      nav.addEventListener('click', function (e) {
        if (e.target.closest('a') && sideMenu.classList.contains('active')) hamburger.click();
      });
    }
  }

  /* ── 1a. Desktop top bar (hidden under 1024px; the drawer stays) ── */
  if (!header.querySelector('.header-nav')) {
    var logo = header.querySelector('.logo');
    if (logo) {
      var isHe = document.documentElement.lang === 'he';
      var path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
      var top = document.createElement('nav');
      top.className = 'header-nav';
      top.setAttribute('aria-label', isHe ? 'ראשי' : 'Main');
      top.innerHTML = (isHe ? TOP_HE : TOP).map(function (t) {
        var tp = t.href.replace(/\.html$/, '');
        var cur = path === tp || (tp === '/bands/' && (path.indexOf('/bands/') === 0 || path === '/rem-sleep')) ||
                  (tp === '/frequencies' && /^\/(frequency|40hz|sleep)$/.test(path));
        return '<a href="' + t.href + '"' + (cur ? ' aria-current="page"' : '') + '>' + t.label + '</a>';
      }).join('');
      logo.parentNode.insertBefore(top, logo.nextSibling);
    }
  }

  /* ── 1b. Language toggle, at the far end of the bar (before the menu) ── */
  var twin = TWINS[location.pathname.replace(/\.html$/, '').replace(/\/$/, '')];
  var headerRight = header.querySelector('.header-right');
  if (twin && headerRight) {
    var langLink = document.createElement('a');
    langLink.className = 'lang-toggle';
    langLink.href = twin.href;
    langLink.hreflang = twin.lang;
    langLink.lang = twin.lang;
    if (twin.lang === 'he') langLink.dir = 'rtl';
    langLink.textContent = twin.label;
    headerRight.insertBefore(langLink, hamburger && hamburger.parentNode === headerRight ? hamburger : null);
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
    // desktop top bar on the pages that get it from this script
    '.header-nav { display: none; }',
    '@media (min-width: 1024px) {',
    '  .header-nav { display: flex; align-items: center; gap: 2.25rem; margin-inline-start: auto; margin-inline-end: 1.75rem; }',
    '  .header-nav a { display: inline-flex; align-items: center; min-height: 44px;',
    "    font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.75rem; font-weight: 500;",
    '    letter-spacing: 0.12em; text-transform: uppercase; color: var(--text, #1a1a1a);',
    '    text-decoration: none; text-underline-offset: 5px; }',
    '  .header-nav a:hover, .header-nav a[aria-current="page"] { text-decoration: underline; }',
    '  .header-nav a:focus-visible { outline: 2px solid var(--text, #1a1a1a); outline-offset: 3px; }',
    '  html[lang="he"] .header-nav a { font-family: inherit; font-size: 0.95rem; letter-spacing: 0.02em; }',
    '  html[data-theme="dark"] .header-nav a { color: #fff; }',
    '  .header-nav { transition: opacity .25s ease, visibility 0s linear 0s; }',
    '  body:has(.side-menu.active) .header-nav { opacity: 0; visibility: hidden; transition: opacity .2s ease, visibility 0s linear .2s; }',
    '}',
    // header language toggle
    '.header-right .lang-toggle {',
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.75rem; letter-spacing: 0.08em;",
    '  color: var(--text, #1a1a1a); text-decoration: none; display: inline-flex; align-items: center;',
    '  min-height: 44px; min-width: 44px; justify-content: center; padding: 0 0.5rem; opacity: 0.75;',
    '  transition: opacity .2s ease;',
    '}',
    '.header-right .lang-toggle:hover, .header-right .lang-toggle:focus-visible { opacity: 1; text-decoration: underline; }',
    'html[data-theme="dark"] .header-right .lang-toggle { color: #fff; }'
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

  /* ── 4. No hide-on-scroll: the menu stays in view as the reader scrolls down. ── */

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
    var place = a.closest('#completeModal') ? 'session_complete'
      : a.closest('.side-menu') ? 'menu'
      : a.closest('footer') ? 'footer' : 'page';
    gtag('event', 'outbound_click', { destination: dest, placement: place, link_url: a.href, page: location.pathname });
  }, true);
})();
