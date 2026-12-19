#!/usr/bin/env node
/* Hebrew navigation and language consistency.
   Static (every page): Hebrew logo, footer mark and breadcrumb home go to /he/;
   canonicals match the URL; hreflang pairs are reciprocal; the sitemap lists
   every indexable page with the same alternates.
   In the browser (Chromium): the menu's language link on each page with a twin
   goes to that twin, and the twin links back.
   Run: node tests/hebrew-nav.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://echo11.app';
const results = [];
const check = (name, ok, detail) => { results.push(ok); if (!ok) console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); };

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(path.join(ROOT, d))) {
    const rel = path.join(d, f);
    if (/^(node_modules|tests|tools|audit|essays|mock|assets|\.)/.test(rel)) continue;
    if (fs.statSync(path.join(ROOT, rel)).isDirectory()) walk(rel);
    else if (f.endsWith('.html')) files.push(rel);
  }
})('');
const urlOf = f => '/' + f.replace(/(^|\/)index\.html$/, '$1');
const pages = {};
for (const f of files) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const g = re => (s.match(re) || [])[1];
  pages[urlOf(f)] = {
    file: f, s,
    lang: g(/<html[^>]*\blang="([^"]+)"/),
    noindex: /<meta name="robots" content="[^"]*noindex/.test(s),
    canonical: g(/<link rel="canonical" href="([^"]+)"/),
    alt: Object.fromEntries([...s.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2]]))
  };
}

// 1. Hebrew pages: every home link is the Hebrew homepage
for (const [u, p] of Object.entries(pages)) {
  if (p.lang !== 'he') continue;
  const logo = (p.s.match(/<a href="([^"]+)" class="logo"/) || [])[1];
  check(u + ': header logo → /he/', logo === '/he/', logo);
  const mark = (p.s.match(/<a class="sf-mark" href="([^"]+)"/) || [])[1];
  check(u + ': footer logo → /he/', mark === '/he/', mark);
  const crumbs = [...p.s.matchAll(/"item": "([^"]+)"/g)].map(m => m[1]);
  if (crumbs.length) check(u + ': breadcrumb home → /he/', crumbs[0] === SITE + '/he/', crumbs[0]);
}

// 1b. Hebrew pages stay in Hebrew: lang + dir, and no link to an English page
// unless it is the language switch (hreflang="en")
for (const [u, p] of Object.entries(pages)) {
  if (p.lang !== 'he') continue;
  check(u + ': dir="rtl"', /<html[^>]*\bdir="rtl"/.test(p.s));
  const body = p.s.slice(p.s.indexOf('</head>'));
  for (const m of body.matchAll(/<a\b([^>]*)>/g)) {
    const h = (m[1].match(/href="([^"]*)"/) || [])[1];
    if (!h || /hreflang="en"/.test(m[1])) continue;
    const local = h.replace(SITE, '');
    if (/^\/(?!he\/|assets\/|_vercel|#)/.test(local)) check(u + ': links only to Hebrew pages', false, h);
  }
}

// 1c. every indexable English page has a Hebrew twin
for (const [u, p] of Object.entries(pages)) {
  if (p.lang === 'he' || p.noindex) continue;
  check(u + ': has a Hebrew twin', !!p.alt.he && p.alt.he !== SITE + u, JSON.stringify(p.alt));
}

// 1d. a language link (<a hreflang="x">) really goes to a page in that
// language. Regression: Hebrew "English" links pointed back to the same
// Hebrew page, so the switch went nowhere and was still counted (and
// remembered) as a switch to English.
const pageAt = href => {
  let local = href.replace(SITE, '').split('#')[0].split('?')[0];
  if (!local.startsWith('/')) return null;
  local = local.replace(/\.html$/, '').replace(/\/index$/, '/');
  return Object.entries(pages).find(([u]) => u.replace(/\.html$/, '') === local);
};
for (const [u, p] of Object.entries(pages)) {
  const body = p.s.slice(p.s.indexOf('</head>'));
  for (const m of body.matchAll(/<a\b([^>]*)>/g)) {
    const hl = (m[1].match(/hreflang="([a-z]+)/) || [])[1];
    const h = (m[1].match(/href="([^"]*)"/) || [])[1];
    if (!hl || !h || h.includes("'")) continue;
    const t = pageAt(h);
    if (!t) continue;
    check(u + ': hreflang="' + hl + '" link goes to a page in that language', t[1].lang.slice(0, 2) === hl, h + ' is ' + t[1].lang);
  }
}

// 2. canonicals and reciprocal hreflang
for (const [u, p] of Object.entries(pages)) {
  if (p.noindex) continue;
  check(u + ': canonical is its own URL', p.canonical === SITE + u || p.canonical === SITE + u.replace(/\.html$/, ''), p.canonical);
  for (const [lang, href] of Object.entries(p.alt)) {
    const other = pages[href.replace(SITE, '')];
    check(u + ': hreflang ' + lang + ' target exists', !!other, href);
    if (other && lang !== 'x-default') {
      const back = Object.values(other.alt).includes(SITE + u);
      check(u + ': hreflang ' + lang + ' is reciprocal', back, href);
    }
  }
}

// 3. sitemap: every indexable page, same alternates (order does not matter)
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const entries = {};
for (const m of sm.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const loc = m[1].match(/<loc>([^<]+)<\/loc>/)[1];
  entries[loc] = Object.fromEntries([...m[1].matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(x => [x[1], x[2]]));
}
for (const [u, p] of Object.entries(pages)) {
  if (p.noindex) { check(u + ': noindex page not in sitemap', !entries[SITE + u]); continue; }
  check(u + ': in sitemap', !!entries[p.canonical], p.canonical);
  if (entries[p.canonical]) check(u + ': sitemap alternates match the page', same(entries[p.canonical], p.alt),
    JSON.stringify(entries[p.canonical]) + ' vs ' + JSON.stringify(p.alt));
}

// 4. the menu's language link, in a browser
(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { pw = null; }
  if (pw) {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + srv.address().port;
    const b = await pw.chromium.launch();
    const pg = await b.newPage();
    pg.on('pageerror', e => check('page error', false, e.message));
    for (const [u, p] of Object.entries(pages)) {
      const twinHe = p.alt.he, twinEn = p.alt.en;
      const twin = p.lang === 'he' ? twinEn : (twinHe && twinHe !== SITE + u ? twinHe : null);
      if (!twin || twin === SITE + u) continue;
      await pg.goto(base + u, { waitUntil: 'domcontentloaded' });
      await pg.waitForFunction(() => document.querySelector('.pm-minor'), null, { timeout: 5000 }).catch(() => {});
      const href = await pg.evaluate(l => { const a = document.querySelector('.pm-minor a[hreflang="' + l + '"]'); return a && a.getAttribute('href'); }, p.lang === 'he' ? 'en' : 'he');
      const want = twin.replace(SITE, '');
      check(u + ': menu language link → ' + want, href === want || href === want.replace(/\.html$/, ''), String(href));
    }
    // the language choice is remembered: choose Hebrew on an English page,
    // then an English page offers its Hebrew twin (and never redirects)
    {
      const ctx = await b.newContext();
      const p2 = await ctx.newPage();
      await p2.goto(base + '/about.html', { waitUntil: 'domcontentloaded' });
      await p2.waitForFunction(() => document.querySelector('.pm-minor a[hreflang="he"]'), null, { timeout: 5000 }).catch(() => {});
      await Promise.all([
        p2.waitForURL('**/he/odot.html'),
        p2.evaluate(() => document.querySelector('.pm-minor a[hreflang="he"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })))
      ]);
      check('language choice stored', await p2.evaluate(() => localStorage.getItem('echo11_lang')) === 'he');
      await p2.goto(base + '/app.html', { waitUntil: 'load' });
      const hint = await p2.evaluate(() => { const a = document.querySelector('.lang-hint a'); return a && a.getAttribute('href'); });
      check('English page offers its Hebrew twin', hint === '/he/aplikatzia.html', String(hint));
      check('no redirect', new URL(p2.url()).pathname === '/app.html', p2.url());
      await p2.goto(base + '/he/odot.html', { waitUntil: 'load' });
      check('no hint on a page in the chosen language', await p2.evaluate(() => !document.querySelector('.lang-hint')));
      await ctx.close();
    }
    await b.close(); srv.close();
  } else console.log('playwright not installed: browser checks skipped');
  const failed = results.filter(x => !x).length;
  console.log('\nPages: ' + Object.keys(pages).length + ' · checks: ' + results.length + ' · failed: ' + failed);
  process.exit(failed ? 1 : 0);
})();
