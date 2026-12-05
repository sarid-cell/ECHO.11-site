/* ECHO.11 — shared header behavior
   Loaded on every page (single source of truth):
   1. Navigation: a glass capsule + centred panel (edit TOP / PANEL below)
   2. Glassmorphism surface
   3. The bar stays fixed and visible while scrolling, in both directions
   Progressive enhancement over the static header markup in each page —
   with JS disabled the header simply stays fixed and fully functional. */
(function () {
  'use strict';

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

  /* The panel under the capsule: four big links, each section's pages in a
     small row beneath it. */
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
        { href: '/rem-sleep.html',   label: 'REM' } ] },
    { href: '/book.html',  label: 'The Book' },
    { href: '/about.html', label: 'About' }
  ];
  var PANEL_HE = [
    { href: '/he/teder-10hz.html', label: 'הרגעה' },
    { href: '/he/teder-40hz.html', label: 'ריכוז' },
    { href: '/he/sheina.html',     label: 'שינה' },
    { label: 'גלי מוח ושינה', children: [
        { href: '/he/delta-waves.html', label: 'דלתא' },
        { href: '/he/theta-waves.html', label: 'תטא' },
        { href: '/he/alpha-waves.html', label: 'אלפא' },
        { href: '/he/beta-waves.html',  label: 'בטא' },
        { href: '/he/gamma-waves.html', label: 'גמא' },
        { href: '/he/shnat-rem.html',   label: 'REM' } ] }
  ];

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
  var twin = TWINS[location.pathname.replace(/\.html$/, '').replace(/\/$/, '')];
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
      var minor = isHebrew
        ? [link(twin ? twin.href : '/', 'English', '', ' lang="en" hreflang="en"'),
           '<a href="' + APP + '" target="_blank" rel="noopener">האפליקציה&nbsp;&#8599;</a>',
           '<button type="button" class="pm-quiet">מצב שקט</button>']
        : [link('/index.html#insights', 'Field Notes'),
           link('/index.html#vision', 'The Vision'),
           '<a href="' + APP + '" target="_blank" rel="noopener">The App&nbsp;&#8599;</a>',
           '<button type="button" class="pm-quiet">Quiet mode</button>'];
      var card =
        '<a class="pm-card" href="/book.html"' + (isHebrew ? ' lang="en"' : '') + '>' +
          '<span class="pm-card-img"><img alt="" width="88" height="106" decoding="async" data-src="/assets/images/book-cover.webp"></span>' +
          '<span class="pm-card-text">' +
            '<span class="pm-card-k">' + (isHebrew ? '<span lang="he" dir="rtl">הספר · באנגלית</span>' : 'The Book') + '</span>' +
            '<strong>Behind the Scenes, Volume One</strong>' +
            '<span class="pm-card-k">$38&nbsp;&middot; ' + (isHebrew ? '<span lang="he" dir="rtl">לפרטים</span>' : 'See inside') + '&nbsp;&#8599;</span>' +
          '</span>' +
        '</a>';
      nav.innerHTML = '<ul class="pm-list">' + big + '</ul>' +
        '<div class="pm-minor">' + minor.join('') + '</div>' + card;
      sideMenu.setAttribute('aria-label', isHebrew ? 'תפריט' : 'Menu');
      // the cover only downloads the first time the menu opens
      hamburger.addEventListener('click', function () {
        var img = nav.querySelector('img[data-src]');
        if (img) { img.src = img.getAttribute('data-src'); img.removeAttribute('data-src'); }
      });
      nav.addEventListener('click', function (e) {
        if (e.target.closest('.pm-quiet')) {
          var q = document.querySelector('.quiet-toggle');
          if (q) q.click();
          return;
        }
        // page scripts bound their close-toggle to the original anchors;
        // delegate clicks on the rebuilt ones through the hamburger instead
        if (e.target.closest('a') && sideMenu.classList.contains('active')) hamburger.click();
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
    cta.href = isHebrew ? '/he/teder-10hz.html' : '/frequencies.html';
    cta.innerHTML = '<span>' + (isHebrew ? 'להאזנה' : 'Listen') + '</span><i aria-hidden="true">&#8599;</i>';
    right.appendChild(cta);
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
  var headerRight = header.querySelector('.header-right');
  if (twin && headerRight) {
    var langLink = document.createElement('a');
    langLink.className = 'lang-toggle';
    langLink.href = twin.href;
    langLink.hreflang = twin.lang;
    langLink.lang = twin.lang;
    if (twin.lang === 'he') langLink.dir = 'rtl';
    langLink.textContent = twin.label;
    headerRight.insertBefore(langLink, headerRight.querySelector('.pill-cta'));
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
    'html[data-theme="dark"] .header-right .lang-toggle { color: #fff; }',
    // ══ The glass capsule ══
    // the bar itself goes transparent and lets clicks through; only the
    // capsule inside it is a surface
    'html.pill-nav header { background: transparent !important; border: 0 !important;',
    '  -webkit-backdrop-filter: none !important; backdrop-filter: none !important;',
    '  box-shadow: none !important; padding: 12px 12px 0; pointer-events: none; }',
    'html.pill-nav { --header-h: 76px; }',
    'html.pill-nav header .header-inner {',
    '  pointer-events: auto; position: relative;',
    '  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0.5rem;',
    '  width: 100%; max-width: 560px; margin: 0 auto; padding: 6px; min-height: 56px; box-sizing: border-box;',
    '  border-radius: 999px; border: 1px solid rgba(26,26,26,0.08);',
    '  background: rgba(250,250,250,0.66);',
    '  -webkit-backdrop-filter: saturate(160%) blur(18px); backdrop-filter: saturate(160%) blur(18px);',
    '  box-shadow: 0 10px 34px rgba(16,18,22,0.10), inset 0 1px 0 rgba(255,255,255,0.6); }',
    'html.pill-nav header .logo { justify-self: center; font-size: 1rem; letter-spacing: 0.04em; padding: 0 0.5rem; }',
    'html.pill-nav header .header-right { justify-self: end; gap: 0.35rem; }',
    'html.pill-nav header .clock, html.pill-nav header .back-link { display: none; }',
    // round hamburger, two lines
    'html.pill-nav header .hamburger { justify-self: start; width: 44px; height: 44px; border-radius: 50%;',
    '  border: 1px solid rgba(26,26,26,0.14); background: transparent; display: flex; flex-direction: column;',
    '  align-items: center; justify-content: center; gap: 6px; padding: 0; }',
    'html.pill-nav header .hamburger span { width: 16px; height: 1.5px; margin: 0; transform: none; opacity: 1; transition: transform .3s ease; }',
    'html.pill-nav header .hamburger span:nth-child(3) { display: none; }',
    'html.pill-nav header .hamburger.active span:nth-child(1) { transform: translateY(3.75px) rotate(45deg); }',
    'html.pill-nav header .hamburger.active span:nth-child(2) { transform: translateY(-3.75px) rotate(-45deg); opacity: 1; }',
    'html.pill-nav header .hamburger:focus-visible { outline: 2px solid var(--text, #1a1a1a); outline-offset: 2px; }',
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
    'html.pill-nav .header-right .lang-toggle { min-width: 40px; padding: 0 0.4rem; }',
    // desktop: the four links ride inside the capsule
    '@media (min-width: 1024px) {',
    '  html.pill-nav header .header-inner { display: flex; width: auto; max-width: none; width: fit-content; gap: 0.25rem; }',
    '  html.pill-nav header .logo { padding: 0 1.1rem 0 0.75rem; }',
    '  html.pill-nav .header-nav { margin: 0 0.75rem 0 0; gap: 1.6rem; padding-inline-start: 1.25rem;',
    '    border-inline-start: 1px solid rgba(26,26,26,0.12); }',
    '  html.pill-nav .header-nav a { font-size: 0.7rem; min-height: 44px; }',
    '  html.pill-nav body:has(.side-menu.active) .header-nav { opacity: 1; visibility: visible; }',
    '}',
    // phones: the quiet toggle lives in the panel; the capsule keeps three things
    '@media (max-width: 600px) {',
    '  html.pill-nav header .quiet-toggle { display: none; }',
    '  html.pill-nav header .logo { font-size: 0.92rem; padding: 0 0.25rem; }',
    '  html.pill-nav .pill-cta { padding-inline-start: 0.8rem; gap: 0.45rem; }',
    '}',
    '@media (max-width: 380px) { html.pill-nav .pill-cta span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }',
    '  html.pill-nav .pill-cta { padding: 0 4px; border-color: transparent; } }',
    // ══ The panel under the capsule ══
    'html.pill-nav .side-menu {',
    '  position: fixed; top: 80px; left: 50%; right: auto; bottom: auto;',
    '  width: min(560px, calc(100vw - 24px)); height: auto; max-height: calc(100dvh - 96px);',
    '  padding: 2rem 1.25rem 1.25rem; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain;',
    '  display: block; border-radius: 28px; z-index: 1001;',
    '  background: rgba(250,250,250,0.78); border: 1px solid rgba(26,26,26,0.08);',
    '  -webkit-backdrop-filter: saturate(160%) blur(22px); backdrop-filter: saturate(160%) blur(22px);',
    '  box-shadow: 0 24px 60px rgba(16,18,22,0.16);',
    '  opacity: 0; visibility: hidden; transform: translate(-50%, -8px) scale(0.985); transform-origin: top center;',
    '  transition: opacity .28s ease, transform .32s cubic-bezier(.2,.7,.2,1), visibility 0s linear .32s; }',
    'html.pill-nav .side-menu.active { opacity: 1; visibility: visible; transform: translate(-50%, 0) scale(1); transition-delay: 0s; left: 50%; right: auto; }',
    'html.pill-nav .menu-overlay { background: rgba(14,16,19,0.22); z-index: 998; }',
    'html.pill-nav .side-menu nav { display: block; text-align: center; }',
    'html.pill-nav .side-menu .pm-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.35rem; }',
    'html.pill-nav .side-menu .pm-big { display: inline-block; font-size: clamp(1.6rem, 5vw, 2rem); font-weight: 300; line-height: 1.2;',
    '  letter-spacing: -0.01em; color: var(--text, #1a1a1a); text-decoration: none; padding: 0.15rem 0.5rem; transform: none; }',
    'html.pill-nav .side-menu a.pm-big:hover, html.pill-nav .side-menu a.pm-big[aria-current] { opacity: 1; transform: none; text-decoration: underline;',
    '  text-decoration-thickness: 1px; text-underline-offset: 6px; }',
    'html.pill-nav .side-menu .pm-group { cursor: default; }',
    'html.pill-nav .side-menu .pm-sub { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 1rem; margin: 0.1rem 0 0.6rem; }',
    'html.pill-nav .side-menu .pm-sub a, html.pill-nav .side-menu .pm-minor a, html.pill-nav .side-menu .pm-minor button {',
    "  font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.68rem; font-weight: 500; letter-spacing: 0.14em;",
    '  text-transform: uppercase; color: #595959; text-decoration: none; min-height: 40px; display: inline-flex; align-items: center;',
    '  background: none; border: 0; padding: 0; cursor: pointer; transform: none; }',
    'html.pill-nav .side-menu .pm-sub a:hover, html.pill-nav .side-menu .pm-sub a[aria-current],',
    'html.pill-nav .side-menu .pm-minor a:hover, html.pill-nav .side-menu .pm-minor button:hover { color: #1a1a1a; opacity: 1; transform: none; text-decoration: underline; text-underline-offset: 4px; }',
    'html.pill-nav .side-menu .pm-minor { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 1.4rem;',
    '  margin: 1.1rem 0 1rem; padding-top: 0.9rem; border-top: 1px solid rgba(26,26,26,0.1); }',
    'html[lang="he"].pill-nav .side-menu .pm-sub a, html[lang="he"].pill-nav .side-menu .pm-minor button,',
    'html[lang="he"].pill-nav .side-menu .pm-minor a:not([lang="en"]) { font-family: inherit; font-size: 0.92rem; letter-spacing: 0; text-transform: none; }',
    // the book card
    'html.pill-nav .side-menu .pm-card { display: flex; align-items: center; gap: 1rem; text-align: start; text-decoration: none;',
    '  color: var(--text, #1a1a1a); padding: 0.75rem; border-radius: 20px; background: rgba(26,26,26,0.045);',
    '  border: 1px solid rgba(26,26,26,0.06); transition: background-color .25s ease; transform: none; }',
    'html.pill-nav .side-menu .pm-card:hover { background: rgba(26,26,26,0.08); opacity: 1; transform: none; }',
    'html.pill-nav .side-menu .pm-card-img { flex: none; width: 64px; height: 77px; border-radius: 6px; overflow: hidden; background: #d9d9d9;',
    '  box-shadow: 0 6px 16px rgba(0,0,0,0.18); }',
    'html.pill-nav .side-menu .pm-card-img img { width: 100%; height: 100%; object-fit: cover; display: block; }',
    'html.pill-nav .side-menu .pm-card-text { display: flex; flex-direction: column; gap: 0.2rem; }',
    'html.pill-nav .side-menu .pm-card strong { font-size: 1.05rem; font-weight: 500; line-height: 1.3; }',
    "html.pill-nav .side-menu .pm-card-k { font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.66rem;",
    '  letter-spacing: 0.14em; text-transform: uppercase; color: #595959; }',
    'html[lang="he"].pill-nav .side-menu .pm-card-k [lang="he"] { font-family: var(--he-font, inherit); letter-spacing: 0; font-size: 0.85rem; text-transform: none; }',
    // ══ Quiet mode: dark glass ══
    'html[data-theme="dark"].pill-nav header .header-inner { background: rgba(18,20,24,0.58); border-color: rgba(255,255,255,0.10);',
    '  box-shadow: 0 10px 34px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.06); }',
    'html[data-theme="dark"].pill-nav header .hamburger, html[data-theme="dark"].pill-nav .pill-cta { border-color: rgba(255,255,255,0.18); }',
    'html[data-theme="dark"].pill-nav header .hamburger span { background: #fff; }',
    'html[data-theme="dark"].pill-nav .pill-cta { color: #fff; }',
    'html[data-theme="dark"].pill-nav .pill-cta i { background: #fff; color: #0e1013; }',
    'html[data-theme="dark"].pill-nav .header-nav { border-inline-start-color: rgba(255,255,255,0.14); }',
    'html[data-theme="dark"].pill-nav .side-menu { background: rgba(18,20,24,0.80); border-color: rgba(255,255,255,0.10); box-shadow: 0 24px 60px rgba(0,0,0,0.5); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-big, html[data-theme="dark"].pill-nav .side-menu .pm-card { color: #fff; }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-sub a, html[data-theme="dark"].pill-nav .side-menu .pm-minor a,',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor button, html[data-theme="dark"].pill-nav .side-menu .pm-card-k { color: rgba(255,255,255,0.66); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-minor { border-top-color: rgba(255,255,255,0.12); }',
    'html[data-theme="dark"].pill-nav .side-menu .pm-card { background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.08); }',
    // no blur support or a request for less transparency: solid surfaces
    '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {',
    '  html.pill-nav header .header-inner, html.pill-nav .side-menu { background: var(--bg, #fafafa); }',
    '}',
    '@media (prefers-reduced-transparency: reduce) {',
    '  html.pill-nav header .header-inner, html.pill-nav .side-menu { background: var(--bg, #fafafa); -webkit-backdrop-filter: none; backdrop-filter: none; }',
    '}',
    '@media (prefers-reduced-motion: reduce) { html.pill-nav .side-menu { transition: opacity .15s ease, visibility 0s linear .15s; } }',
    'body.a11y-high-contrast.pill-nav .side-menu .pm-sub a, html.pill-nav body.a11y-high-contrast .side-menu .pm-minor a { color: #1a1a1a !important; }'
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
