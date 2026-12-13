#!/usr/bin/env node
/* Regression test: the aqua thread (#rail) on the English and Hebrew homepages.

   For each browser it scrolls through all eight scenes, forwards and then
   backwards, and checks what is really on screen:
     - the chapter number (#sn) is the scene under the middle of the viewport
     - the glyph state (data-g): 01-02 point, 03-07 waveform, 08 resonance
     - the progress line (#prog) follows real scroll progress (scrollY / max)
     - the rail tone follows the scene (on-light only on light scenes, light theme)
     - English rail on the left, Hebrew on the right
     - reduced motion: no glyph or line transitions, states still update
     - below 1100px the rail stays hidden (existing mobile rule)
   and that the page throws no errors.

   Run:  node tests/aqua-thread.test.js            (all installed browsers)
         BROWSERS=chromium node tests/aqua-thread.test.js
   Needs the `playwright` package. Serves the repo itself; no network. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const pw = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PAGES = [
  { url: '/', file: 'index.html', lang: 'en', side: 'left' },
  { url: '/he/', file: 'he/index.html', lang: 'he', side: 'right' }
].filter(p => fs.existsSync(path.join(ROOT, p.file)));
const GLYPH = { '01': '0', '02': '0', '03': '1', '04': '1', '05': '1', '06': '1', '07': '1', '08': '2' };
const SCENES = Object.keys(GLYPH);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) console.log('  FAIL ' + name + (detail ? ' — ' + detail : ''));
}

// everything the rail shows right now
const READ = () => {
  const rail = document.getElementById('rail');
  const m = getComputedStyle(document.getElementById('prog')).transform;
  const scale = m === 'none' ? 1 : parseFloat(m.split(',')[3]);
  const max = document.documentElement.scrollHeight - innerHeight;
  const mid = innerHeight * 0.5;
  let cur = '01', tone = 'dark';
  for (const s of document.querySelectorAll('[data-scene]')) {
    if (s.getBoundingClientRect().top <= mid) { cur = s.dataset.scene; tone = s.dataset.tone; }
  }
  const r = rail.getBoundingClientRect();
  return { sn: document.getElementById('sn').textContent, g: rail.getAttribute('data-g'),
    scale, expected: max > 0 ? Math.min(1, scrollY / max) : 0, cur, tone,
    onLight: rail.classList.contains('on-light'), visible: rail.getClientRects().length > 0,
    left: r.left, right: r.right, vw: innerWidth };
};

async function settle(page) {
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}
async function scrollTo(page, y) {
  await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), y);
  await settle(page);
  await page.waitForTimeout(60);
  await settle(page);
}
// the scroll position that puts a scene's top just above the middle of the screen
async function targetFor(page, scene) {
  return page.evaluate(sc => {
    const s = document.querySelector('[data-scene="' + sc + '"]');
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.max(0, Math.min(max, Math.round(s.getBoundingClientRect().top + scrollY - innerHeight * 0.5 + 40)));
  }, scene);
}

async function run(browserName, srv) {
  let launcher = pw[browserName], browser;
  try { browser = await launcher.launch(); }
  catch (e) { console.log('skip ' + browserName + ': not installed'); return 'skipped'; }
  const base = 'http://127.0.0.1:' + srv.address().port;
  console.log('\n' + browserName + ' ' + browser.version());

  for (const pg of PAGES) {
    for (const theme of ['light', 'dark']) {
      const tag = browserName + ' ' + pg.lang + ' ' + theme;
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await ctx.addInitScript(t => { try { localStorage.setItem('echo11_theme', t); localStorage.setItem('echo11_consent', 'denied'); } catch (e) {} }, theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(base + pg.url, { waitUntil: 'load' });
      // load every image now so the layout does not move under the test
      await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
      await scrollTo(page, 0);

      let s = await page.evaluate(READ);
      check(tag + ': rail visible at 1440px', s.visible);
      check(tag + ': rail on the ' + pg.side, pg.side === 'left' ? s.left < s.vw * 0.2 : s.right > s.vw * 0.8, 'left=' + s.left + ' right=' + s.right);
      check(tag + ': starts at 01, point', s.sn === '01' && s.g === '0', JSON.stringify(s));

      const order = SCENES.concat(SCENES.slice(0, -1).reverse()); // 01..08..01
      let prev = -1, dir = 1;
      for (let i = 0; i < order.length; i++) {
        const sc = order[i];
        if (i === SCENES.length) dir = -1;
        await scrollTo(page, await targetFor(page, sc));
        s = await page.evaluate(READ);
        const step = tag + ' ' + (dir > 0 ? '→' : '←') + ' ' + sc;
        check(step + ': chapter number', s.sn === sc && s.cur === sc, 'shown ' + s.sn + ', under the middle ' + s.cur);
        check(step + ': glyph', s.g === GLYPH[sc], 'data-g=' + s.g + ' expected ' + GLYPH[sc]);
        check(step + ': progress follows scroll', Math.abs(s.scale - s.expected) < 0.01, 'scaleY ' + s.scale.toFixed(3) + ' vs ' + s.expected.toFixed(3));
        if (prev >= 0) check(step + ': progress moves ' + (dir > 0 ? 'forward' : 'back'), dir > 0 ? s.scale > prev : s.scale < prev, prev.toFixed(3) + ' → ' + s.scale.toFixed(3));
        check(step + ': tone', s.onLight === (theme === 'light' && s.tone === 'light'), 'on-light=' + s.onLight + ' scene tone ' + s.tone);
        prev = s.scale;
      }
      // the very end of the page: last chapter, full line
      await scrollTo(page, 1e7);
      s = await page.evaluate(READ);
      check(tag + ' end of page: 08, resonance, full line', s.sn === '08' && s.g === '2' && s.scale > 0.99, JSON.stringify({ sn: s.sn, g: s.g, scale: s.scale }));
      check(tag + ': no page errors', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }

    // reduced motion: no transitions on the rail, states still update
    {
      const tag = browserName + ' ' + pg.lang + ' reduced-motion';
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await page.goto(base + pg.url, { waitUntil: 'load' });
      const t = await page.evaluate(() => ['.rail', '.rail .gl1', '.rail .trk i'].map(q => getComputedStyle(document.querySelector(q)).transitionDuration));
      check(tag + ': no transitions on rail, glyphs, line', t.every(d => d.split(',').every(x => parseFloat(x) === 0)), t.join(' / '));
      await scrollTo(page, await targetFor(page, '05'));
      const s = await page.evaluate(READ);
      check(tag + ': 05 waveform', s.sn === '05' && s.g === '1', JSON.stringify({ sn: s.sn, g: s.g }));
      await ctx.close();
    }

    // phone and tablet: the rail stays hidden, nothing breaks
    for (const w of [390, 1024]) {
      const tag = browserName + ' ' + pg.lang + ' ' + w + 'px';
      const ctx = await browser.newContext({ viewport: { width: w, height: 844 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(base + pg.url, { waitUntil: 'load' });
      await scrollTo(page, 3000);
      const v = await page.evaluate(() => document.getElementById('rail').getClientRects().length);
      check(tag + ': rail hidden', v === 0);
      check(tag + ': no page errors', errors.length === 0, errors.join(' | '));
      await ctx.close();
    }
  }
  await browser.close();
  return 'ran';
}

(async () => {
  const want = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',').map(s => s.trim());
  const srv = await serve();
  const ran = [];
  for (const b of want) if ((await run(b, srv)) === 'ran') ran.push(b);
  srv.close();
  const failed = results.filter(r => !r.ok);
  console.log('\nBrowsers run: ' + (ran.join(', ') || 'none') + ' · pages: ' + PAGES.map(p => p.url).join(' ') +
    ' · checks: ' + results.length + ' · failed: ' + failed.length);
  process.exit(ran.length && !failed.length ? 0 : 1);
})();
