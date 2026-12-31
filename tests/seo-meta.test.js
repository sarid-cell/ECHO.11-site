#!/usr/bin/env node
/* Search-result metadata on every indexable page.
   One <title>, one meta description, one H1; title and description within the
   lengths Google usually shows; og:title present; every JSON-LD block parses;
   a WebPage name written as a full title (with "|") matches the page title;
   title/description lengths only warn; no medical-relief
   wording ("anxiety relief", "treats", "cures") in structured data.
   Run: node tests/seo-meta.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
let checks = 0, failed = 0, warned = 0;
const warn = (name, ok, detail) => { if (!ok) { warned++; console.log('  WARN ' + name + (detail ? ' — ' + detail : '')); } };
const check = (name, ok, detail) => { checks++; if (!ok) { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); } };
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(path.join(ROOT, d))) {
    const rel = path.join(d, f);
    if (/^(node_modules|tests|tools|audit|essays|mock|assets|\.)/.test(rel)) continue;
    if (fs.statSync(path.join(ROOT, rel)).isDirectory()) walk(rel);
    else if (f.endsWith('.html')) files.push(rel);
  }
})('');
const unescape = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
for (const f of files) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  if (/<meta name="robots" content="[^"]*noindex/.test(s)) continue;
  const head = (s.match(/<head[\s\S]*?<\/head>/) || [''])[0];
  const titles = [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(m => unescape(m[1]));
  const descs = [...s.matchAll(/<meta name="description" content="([^"]*)"/g)].map(m => unescape(m[1]));
  check(f + ': one title', titles.length === 1, titles.length);
  check(f + ': one description', descs.length === 1, descs.length);
  check(f + ': one H1', (s.match(/<h1[\s>]/g) || []).length === 1);
  check(f + ': og:title', /<meta property="og:title" content="[^"]+"/.test(s));
  const t = titles[0] || '', d = descs[0] || '';
  warn(f + ': title 20–70 chars', t.length >= 20 && t.length <= 70, t.length + ' ' + t);
  warn(f + ': description 70–165 chars', d.length >= 70 && d.length <= 165, d.length);
  for (const m of s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]); } catch (e) { check(f + ': JSON-LD parses', false, e.message); continue; }
    check(f + ': JSON-LD parses', true);
    const nodes = j['@graph'] || [j];
    const txt = JSON.stringify(j);
    check(f + ': no relief/cure wording in JSON-LD', !/anxiety relief|\bcures?\b|\btreats (anxiety|insomnia|adhd)/i.test(txt));
    for (const n of nodes) if (n['@type'] === 'WebPage' && n.name && /\|/.test(n.name)) check(f + ': WebPage name = title', n.name === t, n.name + ' ≠ ' + t);
  }
}
console.log(`Pages: ${files.length} · checks: ${checks} · failed: ${failed} · warnings: ${warned}`);
process.exit(failed ? 1 : 0);
