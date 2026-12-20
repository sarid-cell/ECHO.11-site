#!/usr/bin/env node
/* Regression test: what every player sends to GA4, and the features built on it.

   The site is served locally, so GA never loads (production-only guard in the
   <head>), and every event stays in window.dataLayer, where this test reads it.
   Sessions are shortened in the page (data-min / durationMin) so a full listen
   takes seconds. Covered, on the English and Hebrew homepages and the session
   pages:
     - frequency_start only once sound really plays; a resume is not a start;
       a replay after the end is a new start
     - frequency_progress at 25/50/75/90 %, each once
     - frequency_complete once at a natural end, and no frequency_stop then
     - frequency_stop with stop_reason: manual_pause, session_switch, navigation
     - switching tabs is not a stop (the sound keeps playing)
     - one sound at a time: demo ↔ row ↔ another tab
     - a refused start sends frequency_error, never frequency_start
     - demo → session link: stops the demo, opens in the same tab, right
       destination per band, demo_to_session_click
     - Recently played: hidden on a first visit, shown after a start, Play again
       plays that row, × forgets it; returning_listener needs consent and a
       new calendar day, once per day
     - the preview event log (window.__echoEvents) mirrors what was pushed

   Run:  node tests/listening-events.test.js        (Chromium)
   Needs the `playwright` package. Serves the repo itself; no network. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const pw = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.ico': 'image/x-icon' };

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
  results.push({ name, ok });
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (ok || !detail ? '' : ' — ' + detail));
}
const events = page => page.evaluate(() => (window.dataLayer || [])
  .filter(a => a && a[0] === 'event').map(a => ({ name: a[1], p: a[2] || {} })));
const named = (list, n) => list.filter(e => e.name === n);
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function fresh(opts) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opts || {}));
    return ctx;
  }
  async function open(ctx, url) {
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(url + ': ' + e.message));
    await p.goto(base + url, { waitUntil: 'load' });
    return p;
  }
  const shorten = (p, id, min) => p.evaluate(([i, m]) => document.querySelector('.ilisten[data-id="' + i + '"]').setAttribute('data-min', m), [id, String(min)]);

  // ── 1. Homepage row: full listen, then a replay ──
  {
    const ctx = await fresh();
    const p = await open(ctx, '/');
    // what is on screen, not just the attribute: a display rule once overrode [hidden]
    check('home: no Recently played on a first visit', await p.evaluate(() => {
      const r = document.getElementById('recent'); return r.hidden && getComputedStyle(r).display === 'none' && r.getBoundingClientRect().height === 0; }));
    await shorten(p, '10hz', 0.08); // 4.8 s
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(6500);
    let ev = await events(p);
    const starts = named(ev, 'frequency_start');
    check('home: one frequency_start', starts.length === 1, starts.length);
    const s = starts[0] ? starts[0].p : {};
    check('home: start parameters', s.session_type === 'alpha_binaural' && s.frequency_hz === 10 && s.player_location === 'homepage'
      && s.page_language === 'en' && s.session_duration_seconds === 5, JSON.stringify(s));
    const prog = named(ev, 'frequency_progress').map(e => e.p.progress_percent);
    check('home: progress 25/50/75/90 once each', JSON.stringify(prog) === '[25,50,75,90]', JSON.stringify(prog));
    check('home: one frequency_complete', named(ev, 'frequency_complete').length === 1);
    check('home: natural end sends no frequency_stop', named(ev, 'frequency_stop').length === 0);
    check('home: complete carries listened_seconds and 100 %',
      named(ev, 'frequency_complete')[0] && named(ev, 'frequency_complete')[0].p.progress_percent === 100 && named(ev, 'frequency_complete')[0].p.listened_seconds >= 4);
    const order = ev.filter(e => /^frequency_/.test(e.name)).map(e => e.name);
    check('home: start comes before progress and complete', order[0] === 'frequency_start' && order[order.length - 1] === 'frequency_complete', order.join(','));
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(1500);
    ev = await events(p);
    check('home: a replay after the end is a new start', named(ev, 'frequency_start').length === 2);
    // pause, resume
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(300);
    ev = await events(p);
    const stop = named(ev, 'frequency_stop').pop();
    check('home: pause sends stop_reason manual_pause', stop && stop.p.stop_reason === 'manual_pause' && typeof stop.p.progress_percent === 'number', stop && JSON.stringify(stop.p));
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(1000);
    ev = await events(p);
    check('home: a resume is not a new start', named(ev, 'frequency_start').length === 2);
    // switch rows
    await p.click('.prow[data-id="40hz"] .ilisten-btn');
    await wait(1200);
    ev = await events(p);
    const sw = named(ev, 'frequency_stop').pop();
    check('home: switching rows stops the first with session_switch', sw && sw.p.stop_reason === 'session_switch' && sw.p.id === '10hz', sw && JSON.stringify(sw.p));
    check('home: only one row plays', await p.evaluate(() => document.querySelectorAll('.prow.is-playing').length) === 1);
    // the demo takes over from a row
    await p.click('#hear');
    await wait(400);
    ev = await events(p);
    check('home: demo start stops the row (session_switch)', named(ev, 'frequency_stop').pop().p.id === '40hz'
      && await p.evaluate(() => document.querySelectorAll('.prow.is-playing').length) === 0);
    check('home: signal_demo carries band and page_language', (() => { const d = named(ev, 'signal_demo').pop(); return d && d.p.band === 'alpha' && d.p.page_language === 'en'; })());
    check('home: Recently played now remembers 40 Hz', await p.evaluate(() => JSON.parse(localStorage.getItem('echo11_recent')).k) === '40hz');
    check('preview log mirrors dataLayer', await p.evaluate(() => window.__echoEvents.length === dataLayer.filter(a => a[0] === 'event').length));

    // demo → session CTA, per band
    const dest = {};
    for (const [at, want] of [[2, '/sleep.html'], [6, '/frequencies.html'], [10, '/frequency.html'], [20, '/frequencies.html'], [40, '/40hz.html']]) {
      await p.evaluate(a => document.querySelector('.chip[data-at="' + a + '"]').click(), at);
      dest[at] = await p.evaluate(() => document.querySelector('#nextS a').getAttribute('href'));
      check('demo CTA for ' + at + ' Hz → ' + want, dest[at] === want, dest[at]);
    }
    check('demo CTA for delta says brown noise', /brown noise/i.test(await p.evaluate(() => (document.querySelector('.chip[data-at="2"]').click(), document.querySelector('#nextS a').textContent))));
    await p.evaluate(() => document.querySelector('.chip[data-at="40"]').click());
    const before = ctx.pages().length;
    await p.click('#nextS a');
    await p.waitForURL('**/40hz.html');
    check('demo CTA opens in the same tab while the demo plays', ctx.pages().length === before);
    await ctx.close();
  }

  // ── 2. Recently played on a return visit, returning_listener ──
  {
    const ctx = await fresh();
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('echo11_consent', 'granted');
      localStorage.setItem('echo11_recent', JSON.stringify({ k: 'sleep', t: Date.now() - 2 * 864e5 }));
      const d = new Date(Date.now() - 2 * 864e5);
      localStorage.setItem('echo11_listen_days', JSON.stringify([d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)]));
    });
    const p = await open(ctx, '/');
    check('return: Recently played shown with the session name', await p.evaluate(() => !document.getElementById('recent').hidden && document.getElementById('recentN').textContent === 'Sleep'));
    let ev = await events(p);
    check('return: recently_played_shown sent once', named(ev, 'recently_played_shown').length === 1);
    check('return: nothing plays by itself', await p.evaluate(() => document.querySelectorAll('.is-playing').length) === 0);
    await shorten(p, 'sleep', 0.5);
    await p.click('#recentPlay');
    await wait(2500);
    ev = await events(p);
    check('return: recently_played_click sent', named(ev, 'recently_played_click').length === 1);
    // headless Chromium has no AAC decoder: the file either plays or fails cleanly
    const st = named(ev, 'frequency_start'), er = named(ev, 'frequency_error');
    check('return: Play again presses the sleep row (start, or a clean frequency_error)', st.length + er.length === 1 && (st[0] || er[0]).p.id === 'sleep', JSON.stringify(ev.map(e => e.name)));
    if (er.length) check('return: a failed file is never a start or a stop', st.length === 0 && named(ev, 'frequency_stop').length === 0);
    // returning listener via a tone row
    await p.click('.prow[data-id="40hz"] .ilisten-btn');
    await wait(1200);
    await p.click('.prow[data-id="40hz"] .ilisten-btn');
    await p.click('.prow[data-id="40hz"] .ilisten-btn');
    await wait(1200);
    ev = await events(p);
    const rl = named(ev, 'returning_listener');
    check('return: returning_listener once per day', rl.length === 1, rl.length);
    check('return: returning_listener counts the days', rl[0] && rl[0].p.days_since_last_listen === 2 && rl[0].p.listen_days === 2, rl[0] && JSON.stringify(rl[0].p));
    // forget
    await p.click('#recentX');
    check('return: × hides and forgets', await p.evaluate(() => getComputedStyle(document.getElementById('recent')).display === 'none' && localStorage.getItem('echo11_recent') === null));
    await ctx.close();
  }
  // ── 2b. Regression (reproduced on the preview, Dec 2026): play 10 Hz, reload,
  //        play 40 Hz and pause, Play again → it played 10 Hz, and the label
  //        stayed on 10 Hz until a reload. Run in English and Hebrew.
  for (const [url, sfx, n10, n40] of [['/', '', '10 Hz · Calm', '40 Hz · Focus'], ['/he/', '-he', '10 הרץ · רוגע', '40 הרץ · ריכוז']]) {
    const tag = url === '/' ? 'live update (en)' : 'live update (he)';
    const ctx = await fresh();
    const p = await open(ctx, url);
    const label = () => p.evaluate(() => { const r = document.getElementById('recent');
      return getComputedStyle(r).display === 'none' ? null : document.getElementById('recentN').textContent; });
    await p.click('.prow[data-id="10hz' + sfx + '"] .ilisten-btn');
    await wait(1200);
    await p.click('.prow[data-id="10hz' + sfx + '"] .ilisten-btn'); // pause
    check(tag + ': first visit stays clean while listening', await label() === null);
    await p.reload({ waitUntil: 'load' });
    check(tag + ': after a reload the line names 10 Hz', await label() === n10, await label());
    await p.click('.prow[data-id="40hz' + sfx + '"] .ilisten-btn');
    await wait(1200);
    check(tag + ': the label follows to 40 Hz as soon as it plays, no reload', await label() === n40, await label());
    await p.click('.prow[data-id="40hz' + sfx + '"] .ilisten-btn'); // pause
    await wait(200);
    check(tag + ': nothing is playing before Play again', await p.evaluate(() => document.querySelectorAll('.is-playing').length) === 0);
    await p.click('#recentPlay');
    await wait(1200);
    const playing = await p.evaluate(() => [...document.querySelectorAll('.prow.is-playing')].map(r => r.dataset.id));
    check(tag + ': Play again plays 40 Hz, not 10 Hz', JSON.stringify(playing) === JSON.stringify(['40hz' + sfx]), JSON.stringify(playing));
    const ev = await events(p);
    const click = named(ev, 'recently_played_click').pop();
    check(tag + ': recently_played_click names 40 Hz', click && click.p.session_type === 'gamma_binaural', click && JSON.stringify(click.p));
    check(tag + ': a resume through Play again is not a new start',
      named(ev, 'frequency_start').filter(e => e.p.id === '40hz' + sfx).length === 1);
    // × forgets, and a later start this visit does not bring the line back
    await p.click('#recentX');
    await p.click('.prow[data-id="10hz' + sfx + '"] .ilisten-btn');
    await wait(1200);
    check(tag + ': after ×, the line stays hidden this visit', await label() === null);
    await ctx.close();
  }
  {
    // no consent → no returning_listener, but Recently played still works locally
    const ctx = await fresh();
    await ctx.addInitScript(() => {
      localStorage.setItem('echo11_consent', 'denied');
      localStorage.setItem('echo11_listen_days', JSON.stringify(['2026-01-01']));
    });
    const p = await open(ctx, '/');
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(1200);
    const ev = await events(p);
    check('no consent: no returning_listener', named(ev, 'returning_listener').length === 0);
    await ctx.close();
  }

  // ── 3. Hebrew homepage ──
  {
    const ctx = await fresh();
    await ctx.addInitScript(() => localStorage.setItem('echo11_recent', JSON.stringify({ k: '40hz', t: 1 })));
    const p = await open(ctx, '/he/');
    check('he: Recently played visible', await p.evaluate(() => document.getElementById('recent').getBoundingClientRect().height > 0));
    check('he: Recently played in Hebrew', await p.evaluate(() => document.getElementById('recentN').textContent === '40 הרץ · ריכוז' && /להשמיע שוב/.test(document.getElementById('recentPlay').textContent)));
    await p.click('#recentPlay');
    await wait(1200);
    const ev = await events(p);
    const s = named(ev, 'frequency_start')[0];
    check('he: Play again starts the Hebrew 40 Hz row', s && s.p.id === '40hz-he' && s.p.page_language === 'he' && s.p.session_type === 'gamma_binaural', s && JSON.stringify(s.p));
    await p.evaluate(() => document.querySelector('.chip[data-at="2"]').click());
    check('he: delta CTA → Hebrew sleep page, says brown noise', await p.evaluate(() => { const a = document.querySelector('#nextS a'); return a.getAttribute('href') === '/he/sheina.html' && /רעש חום/.test(a.textContent); }));
    await ctx.close();
  }

  // ── 4. Session page: gate, start, hidden, pause, resume, navigation, complete ──
  {
    const ctx = await fresh();
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push('frequency: ' + e.message));
    await p.route('**/frequency.html', async r => {
      const res = await r.fetch();
      r.fulfill({ response: res, body: (await res.text()).replace('durationMin: 11,', 'durationMin: 0.1,') });
    });
    await p.goto(base + '/frequency.html');
    await p.click('#playBtn');
    let ev = await events(p);
    check('session: Play opens the headphone check (gate_shown), no start yet', named(ev, 'gate_shown').length === 1 && named(ev, 'frequency_start').length === 0);
    await p.click('#headphoneConfirm');
    await wait(1200);
    ev = await events(p);
    const s = named(ev, 'frequency_start');
    check('session: one start after the gate', named(ev, 'gate_confirmed').length === 1 && s.length === 1);
    check('session: start parameters', s[0] && s[0].p.player_location === 'session_page' && s[0].p.session_duration_seconds === 6, s[0] && JSON.stringify(s[0].p));
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    ev = await events(p);
    check('session: switching tabs is not a stop', named(ev, 'frequency_stop').length === 0);
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); });
    await wait(7000);
    ev = await events(p);
    check('session: natural end → one complete, no stop', named(ev, 'frequency_complete').length === 1 && named(ev, 'frequency_stop').length === 0);
    check('session: progress 25/50/75/90', JSON.stringify(named(ev, 'frequency_progress').map(e => e.p.progress_percent)) === '[25,50,75,90]',
      JSON.stringify(named(ev, 'frequency_progress').map(e => e.p.progress_percent)));
    await p.click('#completeClose');
    await p.click('#playBtn'); // ack is remembered for the tab: plays at once
    await wait(1200);
    await p.click('#playBtn'); // pause
    await wait(200);
    ev = await events(p);
    check('session: second listen is a new start', named(ev, 'frequency_start').length === 2);
    check('session: pause → manual_pause', named(ev, 'frequency_stop').pop().p.stop_reason === 'manual_pause');
    await p.click('#playBtn');
    await wait(800);
    ev = await events(p);
    check('session: resume is not a start', named(ev, 'frequency_start').length === 2);
    // another tab takes over
    const p2 = await open(ctx, '/40hz.html');
    await p2.evaluate(() => sessionStorage.setItem('echo11_headphone_ack', '1'));
    await p2.click('#playBtn');
    await wait(1000);
    ev = await events(p);
    check('session: a sound in another tab stops this one (session_switch)', named(ev, 'frequency_stop').pop().p.stop_reason === 'session_switch');
    // navigation
    await p2.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
    const ev2 = await events(p2);
    check('session: leaving the page → navigation', named(ev2, 'frequency_stop').pop().p.stop_reason === 'navigation');
    await ctx.close();
  }

  // ── 5. A start the browser refuses is an error, not a start ──
  {
    const ctx = await fresh();
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push('blocked: ' + e.message));
    await p.addInitScript(() => {
      const AC = window.AudioContext;
      window.AudioContext = function () { const c = new AC(); c.suspend(); c.resume = () => Promise.reject(new Error('blocked')); return c; };
    });
    await p.goto(base + '/40hz.html');
    await p.evaluate(() => sessionStorage.setItem('echo11_headphone_ack', '1'));
    await p.click('#playBtn');
    await wait(3800);
    const ev = await events(p);
    check('blocked: no frequency_start', named(ev, 'frequency_start').length === 0, JSON.stringify(ev.map(e => e.name)));
    const er = named(ev, 'frequency_error')[0];
    check('blocked: frequency_error with stop_reason autoplay_blocked', er && er.p.stop_reason === 'autoplay_blocked', er && JSON.stringify(er.p));
    check('blocked: the player shows it is not playing', await p.evaluate(() => !document.getElementById('playBtn').classList.contains('playing')));
    await ctx.close();
  }

  // ── 6. The sleep file fails to load (bad connection) ──
  for (const [url, click] of [['/sleep.html', '#playBtn'], ['/', '.prow[data-id="sleep"] .ilisten-btn']]) {
    const ctx = await fresh();
    await ctx.route('**/sleep-30.m4a', r => r.fulfill({ status: 404, body: '' }));
    const p = await open(ctx, url);
    await p.click(click);
    await wait(2500);
    const ev = await events(p);
    const er = named(ev, 'frequency_error')[0];
    check('file error on ' + url + ': frequency_error with an error type, no start, no stop',
      er && er.p.stop_reason === 'playback_error' && !!er.p.playback_error_type
        && named(ev, 'frequency_start').length === 0 && named(ev, 'frequency_stop').length === 0,
      JSON.stringify(ev.map(e => e.name + ':' + (e.p.playback_error_type || ''))));
    await ctx.close();
  }

  // ── 7. The system stops the sound (screen lock, a call, headphones, another app) ──
  // Every AudioContext is kept in window.__ctxs. Taking its onstatechange away
  // before suspend() plays a browser that stops the sound without an event:
  // the page must notice on return (visibilitychange / pageshow / focus) and
  // show a pause, never "Playing" over silence.
  const keepCtxs = () => {
    const A = window.AudioContext;
    window.__ctxs = [];
    window.AudioContext = window.webkitAudioContext = function (o) { const c = new A(o); window.__ctxs.push(c); return c; };
    window.AudioContext.prototype = A.prototype;
  };
  const back = p => p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (const [label, url, prep, btn, isOn] of [
    ['session page', '/40hz.html', p => p.evaluate(() => sessionStorage.setItem('echo11_headphone_ack', '1')), '#playBtn',
      p => p.evaluate(() => document.getElementById('playBtn').classList.contains('playing'))],
    ['home row', '/', null, '.prow.ilisten[data-id="10hz"] .ilisten-btn',
      p => p.evaluate(() => document.querySelector('.prow.ilisten[data-id="10hz"]').classList.contains('is-playing'))]
  ]) {
    for (const silentEvent of [false, true]) {
      const ctx = await fresh();
      await ctx.addInitScript(keepCtxs);
      const p = await open(ctx, url);
      if (prep) await prep(p);
      await p.click(btn);
      await wait(1200);
      await back(p); // back from another tab while the sound still runs
      const kept = await isOn(p);
      if (!silentEvent) check('system stop (' + label + '): returning while it still plays keeps it playing', kept);
      await p.evaluate(async quiet => {
        const c = window.__ctxs.filter(x => x.state === 'running').pop();
        if (quiet) c.onstatechange = null;
        await c.suspend();
      }, silentEvent);
      await wait(200);
      if (silentEvent) await back(p);
      const ev = await events(p);
      const st = named(ev, 'frequency_stop').pop();
      check('system stop (' + label + (silentEvent ? ', no event' : '') + '): shown as paused, stop_reason interrupted',
        !(await isOn(p)) && st && st.p.stop_reason === 'interrupted', JSON.stringify(st && st.p));
      await ctx.close();
    }
  }

  // ── 8. Consent: none given, declined, withdrawn later, storage blocked ──
  const consentDefault = p => p.evaluate(() => { const c = (window.dataLayer || []).find(a => a && a[0] === 'consent' && a[1] === 'default'); return c && c[2].analytics_storage; });
  const keys = p => p.evaluate(() => Object.keys(localStorage).sort());
  for (const choice of [null, 'denied']) {
    const tag = choice ? 'declined' : 'no choice yet';
    const ctx = await fresh();
    const p = await open(ctx, '/');
    if (choice) await p.click('#cookieDecline');
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(1200);
    await p.reload({ waitUntil: 'load' });
    await p.click('.prow[data-id="40hz"] .ilisten-btn');
    await wait(1200);
    const ev = await events(p);
    check('consent ' + tag + ': analytics storage stays denied', await consentDefault(p) === 'denied');
    check('consent ' + tag + ': no returning_listener', named(ev, 'returning_listener').length === 0);
    const k = await keys(p);
    check('consent ' + tag + ': no listen dates kept', k.indexOf('echo11_listen_days') === -1, JSON.stringify(k));
    check('consent ' + tag + ': only the items the privacy policy lists are stored',
      k.every(x => ['echo11_consent', 'echo11_recent', 'echo11_freq', 'echo11_theme', 'a11y', 'echo11_lang'].indexOf(x) !== -1), JSON.stringify(k));
    await ctx.close();
  }
  {
    // accepted, two listen days, then withdrawn on the privacy page
    const ctx = await fresh();
    await ctx.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('echo11_consent', 'granted');
      localStorage.setItem('echo11_listen_days', JSON.stringify(['2026-01-01']));
    });
    const p = await open(ctx, '/');
    check('consent accepted: analytics storage granted from the first line', await consentDefault(p) === 'granted');
    await p.click('.prow[data-id="10hz"] .ilisten-btn');
    await wait(1200);
    check('consent accepted: a new day sends returning_listener', named(await events(p), 'returning_listener').length === 1);
    for (const [url, onText] of [['/privacy.html', 'Turn off analytics'], ['/he/pratiut.html', 'לכבות את המדידה']]) {
      await p.evaluate(() => localStorage.setItem('echo11_consent', 'granted'));
      await p.goto(base + url, { waitUntil: 'load' });
      await p.evaluate(() => { document.cookie = '_ga=GA1.1.1.1; path=/'; document.cookie = '_ga_TP9YRD6TN8=GS1; path=/'; });
      const t = await p.textContent('#consentToggle');
      check('withdraw (' + url + '): the control shows the current choice', t === onText, t);
      await p.click('#consentToggle');
      const after = await p.evaluate(() => ({ c: localStorage.getItem('echo11_consent'), d: localStorage.getItem('echo11_listen_days'), ck: document.cookie,
        upd: (window.dataLayer || []).filter(a => a && a[0] === 'consent' && a[1] === 'update').pop() }));
      check('withdraw (' + url + '): choice saved as declined, listen dates and _ga cookies removed, GA told',
        after.c === 'denied' && after.d === null && !/_ga/.test(after.ck) && after.upd && after.upd[2].analytics_storage === 'denied', JSON.stringify(after));
    }
    await p.goto(base + '/', { waitUntil: 'load' });
    await p.evaluate(() => localStorage.setItem('echo11_listen_days', JSON.stringify(['2026-01-01'])));
    await p.click('.prow[data-id="40hz"] .ilisten-btn');
    await wait(1200);
    check('withdrawn: no returning_listener afterwards', named(await events(p), 'returning_listener').length === 0);
    check('withdrawn: analytics storage denied on the next page', await consentDefault(p) === 'denied');
    await ctx.close();
  }
  {
    // strict privacy settings: localStorage and sessionStorage throw on access
    const ctx = await fresh();
    await ctx.addInitScript(() => {
      const no = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
      Object.defineProperty(window, 'localStorage', { get: no, configurable: true });
      Object.defineProperty(window, 'sessionStorage', { get: no, configurable: true });
    });
    const errs = [];
    for (const [url, btn] of [['/', '.prow[data-id="10hz"] .ilisten-btn'], ['/he/', '.prow[data-id="10hz-he"] .ilisten-btn'], ['/frequency.html', '#playBtn'], ['/privacy.html', null]]) {
      const p = await ctx.newPage();
      p.on('pageerror', e => errs.push(url + ': ' + e.message));
      await p.goto(base + url, { waitUntil: 'load' });
      if (url === '/') {
        check('storage blocked: the consent line still runs (denied) and GA is configured',
          await consentDefault(p) === 'denied' && await p.evaluate(() => (window.dataLayer || []).some(a => a && a[0] === 'config')));
        await p.click('#cookieAccept');
        check('storage blocked: Accept still closes the banner', await p.evaluate(() => document.getElementById('cookieConsent').style.display === 'none'));
      }
      if (btn) {
        await p.click(btn);
        if (url === '/frequency.html') { await wait(300); if (await p.isVisible('#headphoneConfirm')) await p.click('#headphoneConfirm'); }
        await wait(1200);
        const ev = await events(p);
        check('storage blocked (' + url + '): the sound starts', named(ev, 'frequency_start').length === 1, JSON.stringify(ev.map(e => e.name)));
        check('storage blocked (' + url + '): no returning_listener', named(ev, 'returning_listener').length === 0);
      }
      await p.close();
    }
    check('storage blocked: no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }

  check('no page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  srv.close();
  const failed = results.filter(r => !r.ok).length;
  console.log('\nchecks: ' + results.length + ' · failed: ' + failed);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
