#!/usr/bin/env node
/* Regression test: the "Play on this page ↓" / "להשמעה כאן בעמוד ↓" link on
   the brainwave pages (EN + HE), and every other link in the band hero.

   Background: a site-header rule meant for the floating bar ("header" instead
   of "body > header") also matched the hero <header class="band-hero">, so
   its links ignored clicks. This test makes real clicks (mouse, touch-sized
   viewport, keyboard) and checks what is on screen afterwards:
     - every link in the hero is the top element at its own centre (clickable)
     - clicking #play lands on the inline player: fully inside the viewport,
       not under the floating bar, URL hash is #play
     - the jump does NOT start playback (aria-pressed stays false)
     - the player's button is then visible, hit-testable and toggles play/pause
     - reduced motion: the jump is instant (no smooth scroll)
   Desktop 1280×800 and phone 390×844, light theme, in each browser.

   Run:  node tests/play-link.test.js               (all installed browsers)
         BROWSERS=chromium node tests/play-link.test.js
   Needs the `playwright` package. Serves the repo itself; no network. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const pw = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const BAND_FILES = ['bands/alpha.html', 'bands/beta.html', 'bands/theta.html', 'bands/delta.html', 'bands/gamma.html',
  'rem-sleep.html', 'he/alpha-waves.html', 'he/beta-waves.html', 'he/theta-waves.html', 'he/delta-waves.html',
  'he/gamma-waves.html', 'he/shnat-rem.html'].filter(f => fs.existsSync(path.join(ROOT, f)));
const PLAY_FILES = BAND_FILES.filter(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes('href="#play"'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.json': 'application/json', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ico': 'image/x-icon' };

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

// Is el the element a pointer would hit at its own centre?
const HITTABLE = el => {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (y < 0 || y > innerHeight) return 'offscreen';
  const top = document.elementFromPoint(x, y);
  return top && (top === el || el.contains(top)) ? 'ok' : (top ? top.tagName + '.' + top.className : 'none');
};

// Where the player sits against the viewport and the floating bar
const WHERE = () => {
  const p = document.getElementById('play').getBoundingClientRect();
  const bar = document.querySelector('body > header .header-inner');
  const br = bar ? bar.getBoundingClientRect() : null;
  const barBottom = br && br.bottom > 0 ? br.bottom : 0;
  return { top: Math.round(p.top), bottom: Math.round(p.bottom), vh: innerHeight, barBottom: Math.round(barBottom),
    hash: location.hash, y: Math.round(scrollY) };
};

// Wait for the jump to finish. A smooth scroll can start late on a busy
// machine (seen in Firefox on CI), so first wait for the page to leave y0,
// then for it to hold still. A link that never scrolls still fails the checks.
async function settle(page, y0) {
  await page.waitForFunction(y => Math.abs(scrollY - y) > 1, y0, { timeout: 3000 }).catch(() => {});
  let last = -1, still = 0;
  for (let i = 0; i < 60 && still < 3; i++) {
    const y = await page.evaluate(() => scrollY);
    still = y === last ? still + 1 : 0;
    last = y;
    await page.waitForTimeout(100);
  }
}

async function run(browserName, srv) {
  let browser;
  try { browser = await pw[browserName].launch(); } catch (e) { console.log('skip ' + browserName + ': not installed'); return 'skipped'; }
  console.log(browserName + ' ' + browser.version());
  const base = 'http://127.0.0.1:' + srv.address().port;
  const VIEWS = [
    { name: 'desktop', viewport: { width: 1280, height: 800 } },
    { name: 'phone', viewport: { width: 390, height: 844 }, mobile: true }
  ];

  for (const view of VIEWS) {
    for (const motion of ['no-preference', 'reduce']) {
      const opts = { viewport: view.viewport, reducedMotion: motion };
      if (view.mobile && browserName !== 'firefox') Object.assign(opts, { isMobile: true, hasTouch: true });
      const ctx = await browser.newContext(opts);
      await ctx.addInitScript(() => {
        try { localStorage.setItem('echo11_consent', 'denied'); localStorage.setItem('echo11_theme', 'light'); } catch (e) {}
      });

      // every hero link must take a pointer (one pass per view is enough)
      if (motion === 'no-preference') {
        for (const file of BAND_FILES) {
          const page = await ctx.newPage();
          await page.goto(base + '/' + file, { waitUntil: 'load' });
          const links = await page.$$('.band-hero a');
          for (let i = 0; i < links.length; i++) {
            await links[i].evaluate(a => a.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await page.waitForTimeout(80);
            const hit = await links[i].evaluate(HITTABLE);
            const label = await links[i].evaluate(a => a.textContent.trim().slice(0, 30));
            check(browserName + ' ' + view.name + ' ' + file + ': hero link "' + label + '" clickable', hit === 'ok', hit);
          }
          await page.close();
        }
      }

      for (const file of PLAY_FILES) {
        for (const how of ['click', 'keyboard']) {
          if (how === 'keyboard' && view.mobile) continue;
          const tag = browserName + ' ' + view.name + ' ' + motion + ' ' + how + ' ' + file;
          const page = await ctx.newPage();
          const errors = [];
          page.on('pageerror', e => errors.push(e.message));
          await page.goto(base + '/' + file, { waitUntil: 'load' });
          await page.waitForTimeout(300);
          const link = page.locator('.band-hero a[href="#play"]').first();
          await link.evaluate(a => a.scrollIntoView({ block: 'center', behavior: 'instant' }));
          await page.waitForTimeout(150);
          const y0 = await page.evaluate(() => scrollY);
          if (how === 'click') await link.click({ timeout: 5000 }).catch(e => check(tag + ': link takes the click', false, e.message.split('\n')[0]));
          else { await link.focus(); await page.keyboard.press('Enter'); }

          if (motion === 'reduce') {
            await page.waitForTimeout(120);
            const w = await page.evaluate(WHERE);
            check(tag + ': instant jump (reduced motion)', w.top >= 0 && w.top < w.vh, JSON.stringify(w));
          }
          await settle(page, y0);
          const w = await page.evaluate(WHERE);
          check(tag + ': page scrolled', w.y > y0 + 50, 'from ' + y0 + ' to ' + w.y);
          check(tag + ': hash is #play', w.hash === '#play', w.hash);
          check(tag + ': player fully in viewport', w.top >= 0 && w.bottom <= w.vh, JSON.stringify(w));
          check(tag + ': player not under the floating bar', w.top >= w.barBottom, JSON.stringify(w));

          const btn = page.locator('#play .ilisten-btn');
          check(tag + ': no autoplay', (await btn.getAttribute('aria-pressed')) === 'false');
          check(tag + ': play button clickable', (await btn.evaluate(HITTABLE)) === 'ok');

          // functional: generated tones everywhere; the file player in Chromium
          // (Playwright's Firefox/WebKit builds lack the AAC codec for .m4a)
          const isFile = await page.evaluate(() => !!document.getElementById('play').dataset.src);
          if (how === 'click' && (!isFile || browserName === 'chromium')) {
            await btn.click();
            await page.waitForTimeout(400);
            check(tag + ': button starts playback', (await btn.getAttribute('aria-pressed')) === 'true');
            await btn.click();
            await page.waitForTimeout(300);
            check(tag + ': button pauses', (await btn.getAttribute('aria-pressed')) === 'false');
          }
          check(tag + ': no page errors', errors.length === 0, errors.join(' | '));
          await page.close();
        }
      }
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
  console.log('\nBrowsers run: ' + (ran.join(', ') || 'none') + ' · band pages: ' + BAND_FILES.length +
    ' · with #play: ' + PLAY_FILES.length + ' · checks: ' + results.length + ' · failed: ' + failed.length);
  process.exit(ran.length && !failed.length ? 0 : 1);
})();
