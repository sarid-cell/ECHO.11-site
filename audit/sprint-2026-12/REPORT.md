# ECHO.11: Optimization & Growth Sprint, December 2026

**Branch:** `claude/pensive-edison-qg3jlh` · **Base:** `main` @ `e742715` (production) · **Date:** 19 Dec 2026
**Scope:** echo11.app only (repo `sarid-cell/ECHO.11-site`). echo11.space was not touched.
**Status:** preview only. Nothing merged, nothing deployed to production. Sprint 2 (same branch) is in §15.

**How this was tested.** Every browser check ran in **Chromium (Playwright) on a local copy** of the site. Phone sizes were **viewport simulation** (touch + mobile emulation), not real devices. **No physical iPhone or Android device was available.** Anything about iOS Safari or Android Chrome audio comes from the code plus known browser behaviour, and is listed under "Needs a real device" (§11). This sandbox cannot reach echo11.app or echo11.space, so live HTTP codes and redirects were not checked (§11).

---

## 1. Executive summary

1. **The listening numbers in GA4 were distorted by the site's own code, not only by the small sample.** The homepage rows, where 5 of the 8 recorded starts happened, (a) never sent `frequency_progress`, (b) logged every natural finish as a `frequency_stop` *and* a `frequency_complete`, and (c) sent `frequency_start` on the press, before any sound. The session pages logged a `frequency_stop` every time the visitor switched tabs, even though the sound kept playing. That explains "7 stops for 8 starts" and "2 progress events from 1 user". All four are fixed and covered by a new browser test (54 checks).
2. **Most of the 17 language switches were probably a bug, not 3 curious people.** A regression in #88 (already live) pointed 13 "English" links on Hebrew pages back to Hebrew pages. Tapping "In English → Calm" on the Hebrew homepage kept you in Hebrew, logged a `language_switch`, and saved "English" as your language. Fixed, and a test now checks every language link (it finds 13 failures on `main`).
3. **The app (echo11.space) reports into the same GA4 property, with the same event names** (`frequency_start`, `frequency_complete`), so the December listening numbers may mix site and app. Split them by Hostname (§10). **Previews of this site already send nothing to GA** (production-only guard on all 43 pages, one GA tag and one config per page, no duplicate tags). The Vercel referrals are most likely your own clicks on "Visit" in the Vercel dashboard. That is a GA4 admin fix (§10), not a code fix.
4. **New, as requested:** a band-aware link from the homepage demo to the matching full session, and a quiet "Recently played · Play again" line for returning visitors (EN + HE), plus `returning_listener` (consent-based, once per new day).
5. **Technical SEO is clean** on all 18 priority pages (EN + HE). The English Sleep page is indexable, canonical, in the sitemap and linked from 21 pages, so its missing impressions are a ranking/intent question, not a block. Metadata was sharpened for listening intent on Sleep, 10 Hz and the sessions hub. One honesty fix: the Sleep page's structured data called the brown-noise session a "Delta Wind-Down".
6. **Speed is unchanged** (§9): no new library, no new file, no new request on page load.

## 2. Verified bugs and their causes

| # | Bug | Where | Cause | How it was verified | Status |
|---|---|---|---|---|---|
| B1 | Natural finish counted as a stop | Homepage + article rows (`listen-inline.js`) | `finish()` called `pause('complete')`, which always sent `frequency_stop` | Chromium: shortened row played to the end, both events logged | Fixed |
| B2 | No progress events from the rows | `listen-inline.js` | No progress code at all | Same run: zero `frequency_progress` | Fixed |
| B3 | Replay after the end was not a start | `listen-inline.js` | `started` was never reset after the end | Same run: second play sent nothing | Fixed |
| B4 | `frequency_start` before any sound | Both players | Sent on the press; a refused or failed start still counted | Code reading + test with a blocked AudioContext and a 404 audio file | Fixed: start fires on real playback; failures send `frequency_error` |
| B5 | Tab switch logged as a stop | Session pages (10/40 Hz) | `visibilitychange → hidden` sent `frequency_stop`, though Web Audio keeps playing in a background tab. It also blocked the later real stop (one stop per segment) | Chromium: hidden tab, state still "Session active", stop logged | Fixed: no stop on tab switch |
| B6 | Failed sleep file reported as a manual pause | `session.js` file mode | `play()` rejection called `pauseSession()` with the default reason | Code reading; test with a 404 file | Fixed: `frequency_error` + `playback_error_type` |
| B7 | Rows kept saying "Playing" in silence after an interruption | `listen-inline.js` tone rows, homepage demo | No `AudioContext.onstatechange` handler (the session pages already had one) | Code reading (needs a real iPhone to see it happen) | Fixed: pauses and shows Paused |
| B8 | Hebrew "English" links went to Hebrew pages | 6 Hebrew band/REM pages, Hebrew homepage, Hebrew sleep page | Regression in #88: a link rewrite also caught the language switch | Static link check: 13 mismatches | Fixed + test |
| B9 | Two Hebrew links tagged as English | Hebrew homepage ("מהארכיון", "מה יש בפנים") | Leftover `hreflang="en"` | Same check; each tap logged a switch and stored `echo11_lang=en` | Fixed |
| B10 | Sleep page structured data said "Delta Wind-Down" | `sleep.html` JSON-LD | Old naming | Read | Fixed (brown noise ≠ delta beat) |

Found and fixed during this sprint, in new code before it shipped: the "Recently played" line showed empty on a first visit (CSS `display:flex` overrode `hidden`). Caught by the viewport QA; the test now checks what is on screen.

## 3. Changes implemented (one commit each)

| Commit | What |
|---|---|
| `b595ffb` Players: report a listen only once sound starts | B1–B7. Shared parameter builder `EchoTrack` in `site-header.js` (already on every page). Script versions bumped. |
| `16caff7` Preview event inspector | On any host other than echo11.app, events go to the console and `window.__echoEvents`, and appear on screen with `?events=1`. Production unchanged. |
| `cb58ceb` Homepage demo → session link | §5. EN + HE. |
| `63b3e9a` Recently played + returning listener | §6. EN + HE. Privacy pages updated. New test added to CI. |
| `4a228a6` Hebrew language links | B8, B9 + test. |
| `1e07545` SEO: Sleep, 10 Hz, REM | §7. |
| `18e4a6e` Recently played hidden on first visit | Fix to new code, see above. |
| `180047d` SEO: sessions hub | §7. |

Not changed: frequencies, carrier tones, levels, fades, session lengths, the audio file, the single-session architecture and the cross-tab protection (kept; the new events go through it), the hero, headline, typography, colours, animations, cookie banner mechanism, safety text, references and disclaimers. `vercel.json` not touched.

### Demo → full session (§5 of the brief)
Under "Hear it", one line in the demo's existing link style (`.deep`), updated as the band changes:

| Band | English | Hebrew | Goes to |
|---|---|---|---|
| Delta | For sleep: 30 minutes of brown noise → | לשינה: 30 דקות של רעש חום ← | Sleep session (named as brown noise, not a delta beat) |
| Theta | Listen to the three full sessions → | לשלושת הסשנים המלאים ← | Sessions hub (no theta session exists) |
| Alpha | Continue with the 11-minute Alpha session → | להמשיך לסשן אלפא של 11 דקות ← | 10 Hz session |
| Beta | Listen to the three full sessions → | לשלושת הסשנים המלאים ← | Sessions hub (no beta session exists) |
| Gamma | Start an 11-minute Focus session → | להתחיל סשן ריכוז של 11 דקות ← | 40 Hz session |

Pressing it stops the demo first, so the link opens in the same tab (otherwise the site's "keep sound playing" rule would open it in a new tab beside the demo). The session page keeps its headphone check and never plays before its own Play press. The band's "in depth" link is unchanged.

### Recently played (§6 of the brief)
- Stored: `echo11_recent = {k: '10hz'|'40hz'|'sleep', t}`, written only when a full session really starts (homepage rows, article rows, session pages). The demo never writes it.
- Shown: in the player header, next to "Choose your signal", only when a record exists: `RECENTLY PLAYED: 40 HZ · FOCUS · PLAY AGAIN ×`. Drawn before first paint, so no layout shift. First-visit layout is pixel-identical to production.
- Play again presses that session's own row on the homepage (plays in place, no navigation). Nothing ever plays by itself. × forgets it.
- Blocked storage (private mode, settings): the line simply does not appear; nothing breaks.
- `returning_listener`: only if analytics cookies were accepted. Keeps the dates a session started (dates only, last 60, local). On the first start on a new calendar day (local time) after an earlier day, it sends one event with `days_since_last_listen` and `listen_days`. Same-day repeats are never counted twice.
- Privacy pages (EN + HE) now describe both items honestly, including the one event that reaches GA.

## 4. Files modified

`assets/js/session.js`, `assets/js/listen-inline.js`, `assets/js/site-header.js`, `index.html`, `he/index.html`, `sleep.html`, `frequency.html`, `frequencies.html`, `rem-sleep.html`, `privacy.html`, `he/pratiut.html`, `he/sheina.html`, `he/alpha-waves.html`, `he/beta-waves.html`, `he/delta-waves.html`, `he/gamma-waves.html`, `he/theta-waves.html`, `he/shnat-rem.html`, `sitemap.xml`, `tests/listening-events.test.js` (new), `tests/hebrew-nav.test.js`, `.github/workflows/aqua-thread.yml`. All other HTML pages: only the `?v=` cache version of the three scripts.

## 5. Screenshots (before / after)

In `audit/sprint-2026-12/screens/` (repo only, not deployed). Chromium, light emulation, 390 × 844 (mobile) and 1440 × 900 (desktop), EN and HE:
- `before-*-player.png` vs `after-*-player.png`: first visit, identical.
- `after-*-player-recent.png`: a returning visitor with "Recently played".
- `before-*-demo-{2,6,10,40}hz.png` vs `after-*-demo-*.png`: the demo with the new session link per band.

## 6. Analytics event table

Parameters marked † are new in this sprint. Every listening event also carries the earlier `hz`, `id`, `placement`, `page` (and `reason`, `seconds_played` on stops), so existing reports keep working. No personal data is sent.

| Event | Trigger | Parameters | Purpose | Testing |
|---|---|---|---|---|
| `frequency_start` | Sound really plays (audio `playing`, or a running AudioContext). Not on load, not on the press, not on the headphone dialog, not on a resume | `session_type`† (`alpha_binaural`, `gamma_binaural`, `brown_noise`), `frequency_hz`† (10/40; none for sleep), `session_duration_seconds`†, `player_location`† (`homepage`, `article`, `session_page`), `page_language`† | Real listens | Automated (Chromium): homepage EN/HE, session pages, replay, resume, blocked, failed file |
| `frequency_progress` | 25, 50, 75, 90% of real listening time (audio clock / file position; paused time excluded), once each per listening session | above + `progress_percent`†, `listened_seconds`† | How far people get | Automated: homepage row and 10 Hz page |
| `frequency_complete` | Natural end (or Stop after a looped cycle), once | above + `listened_seconds`†, `progress_percent`=100 | Full listens | Automated: once, and no stop with it |
| `frequency_stop` | A started listen is paused or cut off. Never at a natural end, never on a tab switch | above + `stop_reason`† (`manual_pause`, `session_switch`, `navigation`, `interrupted`, `playback_error`, `autoplay_blocked`), `listened_seconds`†, `progress_percent`†, `playback_error_type`† | Where and why people leave | Automated: manual_pause, session_switch (same tab and other tab), navigation. `interrupted` needs a real phone |
| `frequency_error` † | Sound failed or was refused before it started | `stop_reason`, `playback_error_type` (`not_allowed`, `network`, `decode`, `source_not_supported`, `audio_context_suspended`, `web_audio_unsupported`, …) | Broken starts, visible at last | Automated: blocked AudioContext, 404 file (session page and row) |
| `signal_demo` | Demo "Hear it" starts | `hz`, `frequency_hz`†, `band`†, `page_language`† | Demo use | Automated |
| `demo_to_session_click` † | Session link under the demo | `band`, `frequency_hz`, `destination` (`10hz`, `40hz`, `sleep`, `sessions_hub`), `demo_playing`, `page_language` | Demo → listener | Automated: per band, same tab |
| `recently_played_shown` † | The line is shown (once per page view) | `session_type`, `page_language` | Reach of the feature | Automated |
| `recently_played_click` † | Play again | `session_type`, `page_language` | Use of the feature | Automated |
| `returning_listener` † | First real start on a new calendar day, consent given | listening params + `days_since_last_listen`, `listen_days` | Retention | Automated: once per day; none without consent |
| `gate_shown` / `gate_confirmed` / `gate_skipped` | Headphone check on 10/40 Hz pages | listening params | Gate funnel | Automated (shown, confirmed) |
| `hub_choice` | Card chosen on the sessions hub | `hz` | Hub choice | Unchanged, code-reviewed |
| `menu_click` | Menu link | `link_text`, `link_url`, `page` | Navigation | Unchanged, code-reviewed |
| `language_switch` | A link to the other language | `from`, `to`, `placement` | Language use | Code-reviewed; its false triggers removed (B8, B9) |
| `outbound_click` | Link to the app, Instagram, YouTube, Substack | `destination`, `placement`, `link_url` | Where people go next | Unchanged, code-reviewed |
| `youtube_outbound`, `youtube_embed_play` | YouTube links/facades | as before | Video | Unchanged |
| `newsletter_open`, `band_*` | Substack form, band page widgets | as before | Engagement | Unchanged |
| `page_view` | Automatic (gtag config); one extra on Accept, so the visit keeps its real source | GA defaults | Traffic | Code-reviewed: one tag, one config per page |

**Test on preview without touching GA:** open any preview URL with `?events=1` (on a phone too). A small panel lists every event the page would have sent. Nothing leaves the browser on previews.

## 7. Technical SEO audit

**Checked on all 18 priority pages (EN + HE):** indexable (`index, follow`), canonical = own URL, reciprocal hreflang en/he/x-default, in `sitemap.xml`, exactly one H1, logical H2s, JSON-LD parses (Article/FAQPage/HowTo/AudioObject/BreadcrumbList as relevant), Open Graph title/description/image/url present, 19–21 internal pages linking in. Site-wide: no duplicate titles or descriptions, no canonical mismatch, every sitemap URL exists, every indexable page is in the sitemap, `robots.txt` allows everything except PDFs. Clean-URL redirects (`/sleep` → `/sleep.html`) are single hops in `vercel.json`. Only `book-thankyou.html` is `noindex`, correctly.

**English Sleep page:** nothing technical blocks it. Likely reasons for no impressions in one week: it competes with very strong "sleep sounds" sites, its old title led with "Free Sleep Sounds to Fall Asleep" and its H1 is "Delta". **Check in Search Console** (§10): URL Inspection → indexed? Google-selected canonical? Last crawl?

**Metadata, before → after**

| Page | Field | Before | After |
|---|---|---|---|
| `/sleep.html` | Title | Free Sleep Sounds to Fall Asleep: 30-Minute Wind-Down \| ECHO.11 | Free Brown Noise for Sleep: 30-Minute Sleep Sounds \| ECHO.11 |
| | Description | Brown noise and a low tone that swell at six breaths a minute, then fade to silence after 30 minutes. Free, no signup, for a bedside speaker. | Listen to 30 minutes of free brown noise with a soft low tone and a gentle fade to silence. No headphones or sign-up needed: play it in your browser. |
| | OG/Twitter title | Free Sleep Sounds — The 30-Minute Descent | Free Brown Noise for Sleep — The 30-Minute Descent |
| | JSON-LD name | …30-Minute **Delta** Wind-Down… | same as the new title |
| `/frequency.html` | Title | Free 10 Hz Binaural Beats for Calm and Relaxation \| ECHO.11 | Free 10 Hz Alpha Binaural Beats for Calm: 11 Minutes \| ECHO.11 |
| | Description | An 11-minute 10 Hz binaural beat for… | An 11-minute 10 Hz **alpha** binaural beat for… (rest unchanged) |
| `/frequencies.html` | Title (79 chars, cut off) | Free Sessions for Calm, Focus and Sleep — 10Hz, 40Hz and Sleep Sounds \| ECHO.11 | Free Online Binaural Beats and Brown Noise, No Sign-Up \| ECHO.11 |
| | Description (162, cut off) | Three free sessions — 10Hz alpha to settle a racing mind, 40Hz gamma to start the task… | Three free sessions in your browser: 10 Hz alpha to settle a racing mind, 40 Hz gamma for focus, and 30 minutes of brown noise for sleep. No sign-up. |
| `/rem-sleep.html` | H2 | Dreams, and the gamma question | Dreams and brainwaves in REM: the gamma question |
| | H2 | "I never dream": what research says | Never remember your dreams? What research says |
| `/40hz.html` | — | unchanged, as asked | — |

The REM page already answers "do you only dream in REM", "REM vs deep sleep", "what happens during REM" and "REM and brainwaves", has a table of contents, an early link to the sleep session, and 16 FAQ answers. The two headings now use searchers' words. No content, claim or source was added.

**Search-intent map (which page should win which query)**

| Query | Page |
|---|---|
| free binaural beats, online binaural beats player, binaural beats without sign-up | `/` and `/frequencies.html` |
| 40 Hz binaural beats for focus | `/40hz.html` |
| 10 Hz alpha binaural beats | `/frequency.html` |
| brown noise for sleep, free sleep sounds | `/sleep.html` |
| REM sleep questions | `/rem-sleep.html` |
| alpha/beta/gamma/theta/delta waves | `/bands/*` |

## 8. Mobile QA results

Chromium, viewport simulation at 320, 375, 390, 430, 768 and 1440 px, 12 pages (home EN/HE, 10/40 Hz/Sleep EN/HE, Alpha EN/HE, REM EN/HE), "Recently played" on: **528 checks.** Checked: horizontal overflow, audio-control tap targets, "Recently played" and demo link inside the viewport, menu opens/closes (Escape), language link in the menu, headphone dialog visible with its button on screen, page errors.

| Result | Detail |
|---|---|
| Pass | No horizontal overflow at any width; no page errors; menu and language link work everywhere; headphone dialog fits at 320 px; new elements never clip or overflow; all new buttons ≥ 44 × 44 px |
| Pre-existing, fixed in sprint 2 | Loop toggle on 10/40 Hz pages was 40 px tall; now 44 px (§15.6) |
| Pre-existing, fixed in sprint 2 | On small phones the cookie banner covered the first homepage play button; the slim banner clears it from 375 × 667 up (§15.3) |
| New layout | Returning visitors on phones: one extra line in the player header ("Play again" sits above the fold at every size). First visit: identical to production |

Existing suites: `aqua-thread` (328 checks), `hebrew-nav` (518, was 439), `play-link` (606), new `listening-events` (54). All pass in Chromium. Firefox/WebKit run in CI.

## 9. Performance and accessibility (Lighthouse)

**Where these numbers come from:** all **local Lighthouse** (Lighthouse 12, Chromium headless, on this sandbox). **Not measured:** the Vercel preview (it sits behind a Vercel login, which Lighthouse cannot pass) and production (the PageSpeed Insights API refused: daily quota exceeded). No preview or production score is reported anywhere in this file.

Sprint 1 run: local static server **without compression** (no CDN), so absolute times are slower than on Vercel. **Before** = `main` (production code), **after** = the sprint-1 branch (`bc3348e`), same machine, alternating runs. Medians of 3 mobile runs and 2 desktop runs per page. YouTube thumbnails could not load in this sandbox on either version. Sprint 2 numbers are in §15.

| Page | Form | Perf before → after | LCP (s) | CLS | TBT (ms) | A11y | BP | SEO |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile (3/3 runs) | 92 → 92 | 3.26 → 3.26 | 0.000 → 0.000 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/he/` | mobile (3/3 runs) | 93 → 93 | 3.12 → 3.12 | 0.000 → 0.000 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/frequency.html` | mobile (3/3 runs) | 91 → 91 | 3.35 → 3.45 | 0.026 → 0.000 | 44 → 33 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/sleep.html` | mobile (3/3 runs) | 91 → 91 | 3.34 → 3.35 | 0.026 → 0.026 | 37 → 38 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/he/teder-10hz.html` | mobile (3/3 runs) | 67 → 67 | 3.34 → 3.36 | 1.000 → 1.026 | 41 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/bands/alpha.html` | mobile (3/3 runs) | 73 → 73 | 3.75 → 3.68 | 0.301 → 0.301 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/` | desktop (2/2 runs) | 100 → 100 | 0.70 → 0.71 | 0.000 → 0.050 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/frequency.html` | desktop (2/2 runs) | 99 → 99 | 0.75 → 0.75 | 0.049 → 0.049 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |

**Reading it:** no score went down. Performance, accessibility (100), best practices (96) and SEO (100) are identical before and after on every page. LCP differences are within run-to-run noise (±0.1 s). No new library, font, image or network request on page load: the new code is ~4 KB inside scripts that were already loading.

**One number looks worse and isn't:** desktop homepage CLS 0 → 0.05. Lighthouse records a shift of the site header (`.header-inner` grows from 0 to 12 px padding) plus the hero. Measured directly with throttling, 6 loads each, this shift happens **identically on production and on this branch** (typically 0.061; one production load hit 0.415). It's a pre-existing race that Lighthouse sometimes catches and sometimes misses. The same shift shows on `/frequency.html` desktop in both versions.

**Pre-existing in sprint 1, fixed in sprint 2 (§15.5, numbers in §15.9):**
- `/he/teder-10hz.html` mobile: CLS ≈ 1.0 → Performance 67 (the English twin scores 91). Lighthouse sees the whole `<main>` move; not reproduced in a plain browser load, so it needs a focused look.
- `/bands/alpha.html` mobile: CLS 0.30 → Performance 73.
- Header padding shift on desktop (above).
These were outside the sprint-1 brief; sprint 2 found the causes and fixed them.

## 10. Manual actions for you

### GA4 (Admin)
1. **Internal traffic.** On every browser and device you use, open `https://echo11.app/?internal=1` once (it is remembered; `?internal=0` undoes it). Then Admin → Data settings → **Data filters** → "Internal Traffic": leave it in **Testing** for a few days, check with the "Test data filter name" dimension, then set it to **Active**. No IP address is needed.
2. **Developer traffic.** Same page: activate the "Developer traffic" filter, so DebugView sessions stay out of reports.
3. **Unwanted referrals.** Admin → Data streams → web stream → Configure tag settings → List unwanted referrals: add `echo11.app` (self-referrals). Add `vercel.com` **only if**, after step 1, Vercel referrals are still yours. Don't hide sources you haven't checked.
4. **Cross-domain: verified, echo11.space uses the same GA4 property** (`G-TP9YRD6TN8`; checked live on 19 Dec). So:
   - Configure tag settings → **Configure your domains** → add `echo11.app` and `echo11.space` (and `www.echo11.space`).
   - Then (a separate change, with your approval) I remove the `utm_source=echo11.app&utm_medium=referral` tags from the ~100 app links on this site. Inside one property they relabel your own visitors as "referral from echo11.app" and hide where they really came from (Google, ChatGPT). Until the domains are configured, the UTMs are the only thing that labels these visits, so they stay for now.
   - The `_gl` linker only works after the visitor accepts cookies on echo11.app; the app asks for its own consent.
5. **Key events.** Admin → Events: mark `frequency_start`, `frequency_complete` and `returning_listener` as key events (and optionally `demo_to_session_click`). They appear in the list after the first time they fire.
6. **Custom definitions** (Admin → Custom definitions; apply from creation onward, not backwards):
   - Event-scoped dimensions: `session_type`, `player_location`, `page_language`, `stop_reason`, `playback_error_type`, `band`, `destination`.
   - Custom metrics: `listened_seconds` (seconds), `progress_percent`, `days_since_last_listen`.
   - Optional dimension: `frequency_hz`.
7. **Validate.** After the merge, use Tag Assistant (tagassistant.google.com) on echo11.app → DebugView: play a session for 3 minutes and check start → progress 25 → stop with `stop_reason`.
8. **Funnel exploration.** `gate_shown → gate_confirmed → frequency_start → frequency_progress (25) → (50) → frequency_complete`, broken down by `player_location`.

9. **Separate site and app listens.** The app sends `frequency_start` and `frequency_complete` with the **same names** to the same property (with `source: "app"`, and its `frequency_start` also fires on a resume). Register `source` as an event-scoped custom dimension, and in every listening report add the **Hostname** dimension (`echo11.app` = site, `www.echo11.space` = app). The December "8 starts" may mix the two.
10. **App previews (for the app's own work, not changed here):** the app's GA tag has no production-only guard, so the app's Vercel previews and local tests can send events to the live property. Worth the same guard this site has.

### Search Console
1. **URL Inspection** for `/sleep.html`, `/frequency.html`, `/frequencies.html`, `/he/sheina.html`: indexed? Google-selected canonical = the `.html` URL? Then **Request indexing** for the pages whose titles changed (after the merge).
2. **Sitemaps:** resubmit `sitemap.xml`.
3. **Pages report:** look for "Duplicate, Google chose different canonical" or "Crawled – currently not indexed" on the session pages.
4. **Performance:** filter page = `/sleep.html`, last 28 days (one week is too short to say "zero").

### Vercel
Check that **Web Analytics** is enabled for `echo-11-site` (the privacy page says it is; the November audit found it off). If it is off, the tag on every page logs a 404.

## 11. Remaining limitations and open issues

**Needs a real device (could not be tested here):**
- iPhone with the silent switch on: 10/40 Hz should still play (`navigator.audioSession = 'playback'`, newer iOS only).
- iPhone screen lock during 10/40 Hz: iOS suspends Web Audio. Expected: the player shows Paused on return, and `frequency_stop` with `interrupted`. **Background playback of the binaural sessions is not possible on iOS**, by the browser's design. The sleep session (an audio file) can keep playing with the screen locked.
- Android Chrome screen lock: Web Audio usually keeps playing; confirm.
- A phone call or Bluetooth headphones disconnecting mid-session.
- How to test: open the preview with `?events=1` on the phone and watch the event panel.

**Not done, needs your decision:**
- ~~Cookie banner over the first play button on small phones~~: done in sprint 2 (§15.3).
- The Sleep page's visible H1 is "Delta" (with an honest "Then why is it called Delta?" answer). For "brown noise for sleep" searches, a subtitle naming brown noise would help. That's a brand call. *Done in sprint 2 as a subtitle under "Delta" (§15.4).*
- UTM vs cross-domain for app links (§10.4).
- ~~Loop toggle tap height (40 px)~~: 44 px in sprint 2.

**Measurement limits:**
- Recently played and returning listeners are per browser and device. Clearing site data, private mode, another browser or another device all look like a new person. Visitors who decline cookies are never counted as returning. Treat `returning_listener` as a floor, not a total.
- Events from people who decline cookies reach GA only as cookieless pings; with this traffic, GA does not model them, so reports undercount.
- If a phone kills a backgrounded tab, no `pagehide` fires, so that listen has no stop event. Count it as "started, not completed".
- The new `frequency_progress` milestones (percent) replace the old minute milestones (1/3/5/8). Don't compare progress across 19 Dec.

**Verified live (19 Dec):** `/sleep`, `/frequencies`, `/he/sheina` → one 308 hop to the `.html` URL, which answers 200; `echo11.space` → 308 → `www.echo11.space` (200); the app uses the same GA4 ID. Not checked: `www.echo11.app` (not reachable from this sandbox).

## 12–13. Preview and pull request

- **Vercel preview (always the latest commit on this branch):** https://echo-11-site-git-claude-pensive-ed-f92cf5-shira-sarids-projects.vercel.app (Vercel login required). Add `?events=1` to any page to see its events.
- **Pull request (draft, not merged):** https://github.com/sarid-cell/ECHO.11-site/pull/89
- Production (echo11.app) is unchanged until you approve and merge.

## 14. Measurement plan: the next 14 days

**Before day 1 (after merge):** steps 1–6 in §10, and your own devices marked `?internal=1`. That leaves internal testing out of the numbers.

| Days | Look at | Question |
|---|---|---|
| 1–3 | DebugView + Realtime | Do `frequency_start`, `progress`, `complete`, `stop` arrive with the new parameters, and only once? |
| 7 | Events by `player_location` | Homepage rows vs session pages: where do listens start? |
| 7 | `frequency_stop` by `stop_reason` | Real pauses vs interruptions vs navigation. Many `interrupted` on iOS = expected screen-lock behaviour |
| 7 | `frequency_error` count | Any? By `playback_error_type`. Should be near zero |
| 7 | `demo_to_session_click` / `signal_demo` | Does the demo now lead to sessions? Which band? |
| 14 | Progress funnel 25 → 50 → 75 → 90 → complete | Where does attention drop? |
| 14 | `recently_played_shown` → `recently_played_click` | Does Play again get used? |
| 14 | `returning_listener` | Any returns across days (with consent)? |
| 14 | Search Console: `/sleep.html`, `/frequency.html`, `/frequencies.html` impressions, CTR, queries | Did the new titles bring listening queries ("brown noise", "free binaural beats")? Compare 14 days before vs after |

With ~10 users a week, look for direction, not percentages. One person can be 10%.

## Future content recommendations (not built in this sprint)

1. SEO-PLAN Phase 1 evidence pages, starting with **"Delta binaural beats for sleep: an honest guide"**, which pairs with the Sleep page and explains brown noise vs delta beats.
2. **Brown noise vs white vs pink noise for sleep**: an honest comparison, linked from `/sleep.html`.
3. **How to use binaural beats**: headphones, volume, length, when not to. Fits "online binaural beats player" intent and links to all three sessions.
4. REM: a short "why you can't remember your dreams" section, **only** with real peer-reviewed sources on dream recall (not written here: needs sources checked one by one).
5. Hebrew twins of each of the above (Phase 2), written natively.

---

## 15. Sprint 2: final UX, performance and analytics fixes (19 Dec 2026)

Same branch, same draft PR. echo11.space not touched. `vercel.json` not touched. No new library, font, image or request on page load. Visual identity, astronaut imagery, typography, colours, animations and copy kept, apart from the subtitle you asked for.

### 15.1 Commits

| Commit | What |
|---|---|
| `a1a60ef` Recently played: follow the latest start, Play again plays it | Task 1 |
| `6c59a2c` Cookie banner: one slim on-brand bar that clears the Play button | Task 2 (all 43 pages) |
| `7abc0fd` Sleep: name the sound under 'Delta' (EN and HE) | Task 3 |
| `835b87b` Video facade: reserve its 16:9 box before the deferred CSS | Task 4, root cause 1 (12 pages) |
| `5ee74c7` Header: final capsule size from the first paint | Task 4, root cause 2 (43 pages) |
| `77200b7` Loop toggle: 44px touch target on session pages | Task 5 |
| `8bb481f` Players: on return, show a silently stopped sound as paused | Task 5 |
| `7b86fb4` Privacy: change the analytics choice later; work with storage blocked | Task 6 (43 pages) |
| `deebb24` Sleep: use the new name in llms.txt, lists and social titles | Task 7 |
| `Sprint 2 report` (this file and screenshots) | Tasks 8–9 |

### 15.2 Recently played (task 1)

**Cause.** The line was drawn once, before the first paint, from what was stored at load time. A start later in the same visit updated the stored record but not the line, and Play again pressed the row the line was drawn for (10 Hz).

**Fix.** When a session really starts (sound confirmed), `EchoTrack.started()` saves it and tells the page (`echo:recent`); another tab's start arrives through the browser's `storage` event. The label, the Play again target and the `recently_played_click` / `session_type` parameters all follow the latest start at once. Unchanged: a first visit stays clean (the line appears on the next visit, never during the first one), × forgets the record and keeps the line hidden for the rest of the visit, nothing ever plays by itself.

**Regression test** (`tests/listening-events.test.js`, block 2b), the exact sequence, English and Hebrew: play 10 Hz → reload → play 40 Hz → pause → Play again. 8 checks per language. On the old code: 6 failures. With the fix: all pass.

### 15.3 Cookie banner (task 2)

One slim graphite bar (the brand's `#202427`, 13 px Outfit/Heebo), text and two equal pill buttons on one line: **Decline** and **Accept** (HE: **לא, תודה** / **אישור**), same size, same style, neither one pushed. 44 px tall buttons, visible aqua focus ring, safe-area padding for phones with a home bar, privacy-policy link kept. Consent logic unchanged (Accept → consent update + `page_view`; Decline → stays denied). Reading the stored choice no longer throws when storage is blocked.

Banner height: **136 → 53 px** at every phone size.

| Viewport | Banner top before → after | First homepage Play button (top–bottom) | Covered? before → after |
|---|---|---|---|
| 430 × 932 | 796 → 879 px | 616–660 px | no → no |
| 390 × 844 | 708 → 791 px | 558–602 px | no → no |
| 375 × 667 | 531 → 614 px | 558–602 px | **yes → no** |
| 320 × 568 | 432 → 515 px | 557–601 px (already below the 568 px screen edge) | yes → the visible sliver, see below |

Checked on `/`, `/he/`, 10 Hz, 40 Hz and Sleep (EN/HE). **Honest limit at 320 × 568:** on that screen the first homepage Play button (557–601 px) and the 10/40 Hz Play button already sit at or below the bottom edge of the 568 px screen, before any banner. The bar covers what is visible of them until the visitor scrolls about 75 px or answers. Clearing it fully would mean moving the hero, which the brief rules out.

Screenshots: `screens2/cookie-{before,after}-{home-en,home-he,10hz-en}-{320x568,375x667,390x844,430x932}.png` and `cookie-*-home-en-1440x900.png`.

### 15.4 Sleep subtitle (task 3)

"Delta" stays the large brand word. The existing subtitle line under it now reads **30 Minutes of Brown Noise for Sleep** / **30 דקות של רעש חום לשינה** (same element, same style; `text-wrap: balance` so it breaks evenly on phones). The AudioObject names in the structured data say the same, and the Open Graph/Twitter titles now match the page title. In the sessions list, the Delta band page link and `llms.txt` the old name "The 30-Minute Descent" was replaced. Nothing calls the sound a delta binaural beat or promises a sleep stage; the existing "Then why is it called Delta?" answer stays. Kept on purpose: the lock-screen label "The 30-Minute Descent" (a play label, not a description) and the YouTube video's own title in VideoObject (it must match YouTube).

Screenshots: `screens2/sleep-{en,he}-{before,after}-{320x568,390x844,1440x900}.png`.

### 15.5 Layout shifts (task 4): root causes

Found by bisecting Lighthouse traces, one change at a time:

1. **The video preview had no size until its CSS arrived.** `yt-facade.css` loads deferred (by design, for speed). Until it arrives, the preview image renders at its raw 1280 × 720 or collapses, then snaps to 16:9. On `/he/teder-10hz.html` the video sits high, so the whole `<main>` moved: CLS ≈ 1.0. Proof: dir=ltr, removing the video block, or loading that CSS normally each dropped CLS to ≈ 0.03. **Fix:** a few lines of inline CSS reserve the 16:9 box before the deferred file arrives (12 pages with a video). Shorts keep their 9:16 rule.
2. **The header capsule was styled after the first paint.** `site-header.js` (deferred) injects the capsule CSS, so the header grew from 80 to 131 px on phones and gained 12 px padding on desktop after the page had painted. **Fix:** the capsule's size rules are inline in the `<head>` and `<html>` carries the `pill-nav` class from the start; the script adds the rest as before. Pixel comparison of the top 100 px, before vs after, at 390 and 1440 px on 9 pages: identical.
3. **Small remaining desktop shift (≈ 0.02) on the homepage:** the italic Instrument Serif font swaps in. Left as is: fixing it means preloading one more font file on every page, which costs more than it saves.

Also fixed on the way: the REM jump link "Dreams & brainwaves" (sprint 1) wrapped the band bar onto two lines on desktop; the short jump label is back ("Dreams & gamma"), the heading keeps the longer wording.

Results are in 15.9.

### 15.6 Mobile audio (task 5)

**Loop:** 40 → 44 px tall on 10 Hz and 40 Hz (EN and HE), checked at 320, 390 and 1440 px. Screenshots: `screens2/loop-{before,after}-40hz-390x844.png`.

**The screen must never say "Playing" over silence.** Already in place before this sprint: the session pages and rows pause themselves and send `frequency_stop` (`interrupted`) when the browser suspends the sound and says so (AudioContext `statechange`, audio `pause`). **New:** some browsers stop the sound while the page is hidden **without** that signal. Now, every time the page becomes visible again (unlocked screen, back from another tab or app, back/forward cache: `visibilitychange`, `pageshow`, `focus`), both players check what is really playing; a silent session is shown as Paused and reported once as `interrupted`. A session that is still playing is left alone.

Tested in Chromium (block 7 of `listening-events`): a sound that keeps running across a tab switch stays Playing; a suspension with an event pauses; a suspension **without** an event pauses on return (this check fails on the old code, passes now). Switching sessions (`session_switch`), resuming (not a new start) and refused starts were already covered and still pass.

| Scenario | What the code does | Tested here? |
|---|---|---|
| Returning from another tab | Web Audio keeps playing in a background tab: still Playing. If it stopped: Paused | Yes (Chromium simulation) |
| Switching sessions | One sound at a time, the old one stops with `session_switch` (same tab and other tabs) | Yes |
| Resuming an interrupted session | One tap on Play continues; counted as a resume, not a new start | Yes |
| Screen lock, iPhone | iOS suspends Web Audio: 10/40 Hz pause, shown as Paused on return. The sleep file can keep playing locked. No fake background playback | **Needs a real iPhone** |
| Screen lock, Android | Chrome usually keeps Web Audio playing; if not, Paused on return | **Needs a real Android phone** |
| Incoming call | The system takes the audio: Paused (event or return check) | **Needs a real phone** |
| Headphones disconnected | The sleep file and inline file rows pause (browsers pause media elements when headphones go). **Web Audio (10/40 Hz) keeps playing through the speaker**: no browser tells a web page reliably that headphones left, so the site cannot pause it, and pretending would be worse. The UI stays truthful (it is playing) | **Needs a real phone** |

How to check on a phone: open the preview with `?events=1`, play, then lock / call / unplug, and watch the event panel.

### 15.7 Analytics and privacy (task 6)

**Found and fixed:**
- **No way to change the cookie choice later.** Once answered, the banner never came back; the only way out was clearing site data. The privacy pages (EN + HE) now have a small control under "Stored in Your Browser": it shows the current choice and one button (**Turn off analytics** / **Allow analytics**; HE **לכבות את המדידה** / **לאפשר מדידה**). Turning analytics off saves "declined", tells Google Analytics (`consent update → denied`), deletes the listen dates and the `_ga` cookies. The policy text says so. Screenshots: `screens2/privacy-control-{en,he}-390x844.png`.
- **Blocked storage broke parts of the site.** With strict privacy settings (storage blocked), the first line of the GA tag threw, the accessibility buttons threw, and **on 10/40 Hz pages the Play button did nothing** (the headphone note could not be remembered). Every storage read and write is now guarded: everything works, choices just aren't remembered. A sweep of all 43 pages with storage blocked: 0 errors.
- The privacy page's list of stored items now also names the `?internal=1` marker (only on your own devices).

**Validated (automated, Chromium):**

| Scenario | Result |
|---|---|
| No choice yet | Analytics storage denied; no `returning_listener`; no listen dates kept |
| Declined | Same; local storage holds only what the policy lists (choice, Recently played, today's count, theme, accessibility, language) |
| Accepted | Analytics storage granted from the first line; `returning_listener` once on a new calendar day |
| Withdrawn (privacy page, EN and HE) | Choice → declined, listen dates and `_ga` cookies removed, GA told; no `returning_listener` afterwards; denied on the next page |
| Storage blocked | Consent stays denied, GA still configured (cookieless), sound starts on `/`, `/he/`, 10 Hz; no `returning_listener`; no page errors |
| Private browsing | Behaves as a first visit (fresh storage): clean page, no Recently played, no returning listener |
| Several sessions the same day | `returning_listener` at most once per calendar day |
| A different calendar day | One `returning_listener` with the right day gap |

`returning_listener` never fires without consent in any of these. Lifecycle of `frequency_start`, `progress`, `stop`, `complete`, `error`, `signal_demo`, `demo_to_session_click`, `recently_played_shown`, `recently_played_click`: covered by the same suite (see §6). Not changed, as asked: GA4 admin settings and the app's UTM parameters (§10.4).

### 15.8 SEO and AI discoverability (task 7)

Checked on all 43 pages: one H1 each (the only exception is a `noindex` essay template), canonical on every page, every indexable page in the sitemap and every sitemap URL exists, nothing `noindex` in the sitemap, `robots.txt` allows everything (AI crawlers included) except PDFs, all JSON-LD parses, author/founder = the Person entity on every article. Every band page links to its session and back (EN and HE). Educational pages (bands, REM, archive) and listening pages (10 Hz, 40 Hz, Sleep) are separate URLs with their own schema (Article vs HowTo/AudioObject). `llms.txt` describes the site as free sessions generated live in the browser, no signup, with honest limits.

Fixed (small, factual): the old sleep name in `llms.txt`, the sessions list, the Delta band link and the social titles; `llms.txt` said only two sessions exist in Hebrew (all three do).

**Recommendations, need your approval (not changed):**
1. **Homepage title** says "Free Binaural Beats for Calm, Focus & Sleep", but the sleep session is brown noise, not a binaural beat. Suggested: "Free Binaural Beats & Brown Noise for Calm, Focus and Sleep | ECHO.11". A homepage title change can move rankings for a few weeks, so it's your call.
2. **Homepage structured data** describes the app (echo11.space) as the WebApplication, but not the three in-browser sessions on echo11.app itself. Adding them (as an ItemList of the three session pages, like the sessions hub already has) would tell search engines and AI assistants plainly that the site itself is a free browser-based player.
3. **WebSite description** could name what's there: "Free binaural beats and brown noise in your browser, and plain-language notes on brainwaves."
4. The homepage H1 ("The Architecture of Resonance.") is brand, not description. The sentence under it ("Free binaural beats for calm and focus…") does the describing; keep it as the first text after the H1.

### 15.9 Lighthouse, sprint 2 (local)

**Local Lighthouse only** (Lighthouse 12, Chromium headless, Lighthouse's default mobile throttling). This time the local server **compresses files and caches `/assets` like Vercel**, so absolute numbers are closer to real ones than the sprint-1 table (§9), and the two tables should not be compared with each other. **Before** = `main` @ `e742715` (production code), **after** = this branch @ `deebb24`, same machine, alternating runs, medians of 3 mobile / 2 desktop runs. **Vercel preview and production: not measured** (login wall; PageSpeed API quota exceeded).

| Page | Form | Perf before → after | LCP (s) | CLS | TBT (ms) | A11y | BP | SEO |
|---|---|---|---|---|---|---|---|---|
| `/` | desktop (2/2 runs) | 100 → 100 | 0.53 → 0.53 | 0.050 → 0.024 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/frequency.html` | desktop (2/2 runs) | 100 → 100 | 0.56 → 0.58 | 0.049 → 0.001 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/` | mobile (3/3 runs) | 99 → 98 | 2.21 → 2.38 | 0.018 → 0.000 | 0 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/bands/alpha.html` | mobile (3/3 runs) | 80 → 95 | 2.85 → 2.93 | 0.301 → 0.005 | 2 → 0 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/frequency.html` | mobile (3/3 runs) | 97 → 97 | 2.55 → 2.55 | 0.026 → 0.005 | 44 → 23 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/he/` | mobile (3/3 runs) | 99 → 99 | 2.13 → 2.22 | 0.000 → 0.000 | 0 → 41 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/he/sheina.html` | mobile (3/3 runs) | 98 → 97 | 2.41 → 2.55 | 0.026 → 0.005 | 9 → 18 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/he/teder-10hz.html` | mobile (3/3 runs) | 72 → 97 | 2.55 → 2.55 | 1.000 → 0.005 | 22 → 59 | 100 → 100 | 96 → 96 | 100 → 100 |
| `/sleep.html` | mobile (3/3 runs) | 97 → 97 | 2.55 → 2.55 | 0.026 → 0.005 | 70 → 54 | 100 → 100 | 96 → 96 | 100 → 100 |

**Reading it:**
- **CLS below 0.1 on every page measured.** `/he/teder-10hz.html`: 1.0 → 0.005 (mobile performance 72 → 97). `/bands/alpha.html`: 0.30 → 0.005 (80 → 95). The 0.005 left is the logo moving a hair when the script moves the menu button in.
- **Mobile performance above 90 on every page measured** (95–99). Accessibility 100 and SEO 100 everywhere, before and after.
- `/he/teder-10hz.html` "before" was a race: 1 of 3 runs had no big shift (97), 2 of 3 had CLS 1.0 (72). After: 97 in all 3.
- Best practices 96 everywhere is a **local-only** artifact: the Vercel Analytics script (`/_vercel/insights/script.js`) exists only on Vercel, so it 404s on the local server and Lighthouse logs a console error. Same on both versions.
- Small differences in LCP (±0.15 s) and TBT (0–60 ms) between runs are noise at this sample size; LCP did not move on the two pages that were fixed.

### 15.10 Tests

| Suite | Checks | Result |
|---|---|---|
| `listening-events` (Chromium) | 101 (sprint 1: 54) | pass. New: Recently-played sequence EN/HE (2b), system stops with and without an event (7), consent none/declined/accepted/withdrawn and blocked storage (8) |
| `hebrew-nav` | 518 | pass |
| `play-link` (Chromium) | 606 | pass |
| `aqua-thread` (Chromium) | 328 | pass |
| Storage-blocked sweep, all 43 pages | 43 | 0 page errors |
| Viewport sweep: 16 key pages EN/HE × 320/390/768/1440 | 64 page views | no horizontal overflow, no page errors |

Firefox and WebKit runs of `aqua-thread` and `play-link` happen in CI on push.

### 15.11 Remaining issues

- Real-device checks in 15.6 (iPhone, Android: lock, call, headphones).
- 320 × 568: the banner covers the sliver of the Play button that is visible before scrolling (15.3).
- Desktop homepage: small font-swap shift (≈ 0.02, 15.5 item 3).
- Preview and production Lighthouse not measured (login wall, API quota). After the merge, run PageSpeed Insights on the live pages to confirm.
- Not changed, waiting for separate steps: GA4 admin (§10), cross-domain + UTM removal (§10.4).

### 15.12 Homepage SEO, approved 20 Dec (the four §15.8 recommendations)

Only `<head>` metadata and structured data changed on `/` and `/he/` (plus the shared WebSite description on `/about.html`, so every page declares the same site the same way). The H1 "The Architecture of Resonance.", its subtitle, the player text, design, layout and animations are unchanged. Canonical and hreflang unchanged. JSON-LD parses; no duplicate titles or descriptions on the site; all regression suites pass.

| Page | Field | Before | After |
|---|---|---|---|
| `/` | Title, OG title, Twitter title | ECHO.11 (echo11) — Free Binaural Beats for Calm, Focus & Sleep | Free Binaural Beats & Brown Noise for Sleep \| ECHO.11 |
| `/` | Description, OG, Twitter | Free sound sessions generated live in your browser: 10Hz alpha for calm, 40Hz gamma for focus, and a 30-minute wind-down for sleep. No signup, no download. | Listen to free 10 Hz binaural beats for calm, 40 Hz for focus, and 30 minutes of brown noise for sleep. Play instantly in your browser. No signup or download. |
| `/` | WebPage name | ECHO.11 \| Decoding the Algorithm of Human Resilience | = new title |
| `/` | WebPage description | ECHO.11 blends consumer psychology, generative AI, and 10Hz sound frequencies: … essays on human resilience. | = new description |
| `/` | Keywords | binaural beats, 10hz frequency, calm technology, consumer psychology, generative AI, human resilience, … | binaural beats, brown noise, 10 Hz / 40 Hz binaural beats, brown noise for sleep, free online binaural beats, sleep sounds |
| `/` | ItemList (new) | none | "Free listening sessions on echo11.app": 10 Hz – Calm → `/frequency.html`, 40 Hz – Focus → `/40hz.html`, Brown Noise – Sleep → `/sleep.html`; each free (`isAccessibleForFree`), in the browser, no signup; sleep marked "not a binaural beat" |
| `/he/` | Title, OG, Twitter | ECHO.11 בעברית — ביטים בינאורליים חינם להרגעה, ריכוז ושינה | ECHO.11 \| ביטים בינאורליים לריכוז והרגעה ורעש חום לשינה |
| `/he/` | Description, OG, Twitter | סשנים חינמיים של צליל שנוצר בזמן אמת בדפדפן: 10 הרץ להרגעה, 40 הרץ לריכוז ורעש חום של 30 דקות לשינה. בלי הרשמה ובלי הורדה. | האזנה חינמית לביטים בינאורליים: 10 הרץ להרגעה, 40 הרץ לריכוז, ו־30 דקות של רעש חום לשינה. מתנגן מיד בדפדפן, בלי הרשמה ובלי הורדה. |
| `/he/` | WebPage name | = old Hebrew title | = new Hebrew title |
| `/he/` | WebPage description | the same old English "consumer psychology … human resilience" text | = new Hebrew description |
| `/he/` | Keywords | the same old English list | ביטים בינאורליים, רעש חום, 10 הרץ, 40 הרץ, רעש חום לשינה, צלילים לשינה, binaural beats, brown noise |
| `/he/` | ItemList (new) | none | "סשנים חינמיים להאזנה ב־echo11.app": 10 הרץ – הרגעה, 40 הרץ – ריכוז, רעש חום – שינה → the Hebrew session pages |
| `/`, `/he/`, `/about.html` | WebSite description (one shared entity) | Free sound sessions for calm, focus and sleep, and plain-language notes on how the brain rewires. | Free binaural beats and brown noise that play directly in your browser, and plain-language pages on brainwaves and what the research shows. |

**Site vs app kept apart:** the ItemList lists only echo11.app pages and says the session plays on echo11.app; the echo·11 app keeps its own WebApplication node pointing to `www.echo11.space`. The WebSite node is one entity shared by both languages, so its description stays in English on every page.

**Kept on purpose:** "Decoding the Algorithm of Human Resilience" is still the subtitle of the book on `book.html` and `he/hasefer.html`: that is the book's real title, not a site tagline. The "researcher of human resilience" sentence on `about.html` is visible story text and was not part of this request.

**Not changed:** the H1 and subtitle, the player copy, `og:image` and its alt text, canonical, hreflang, sitemap, `vercel.json`, echo11.space. No medical or scientific claim added.

### 15.13 Hebrew homepage hero: image flip and fade (20 Dec)

**What you saw (1363 × 936, Hebrew):** a hard vertical edge where the astronaut image ends, the astronaut facing away from the text, and the player's durations, wave names and arrows sitting on the bright part of the image.

**Root cause: two rules fighting over one CSS property.**
- On Hebrew desktop (≥ 761 px), the image is mirrored with `transform: scaleX(-1)`, so the astronaut faces the right-hand text and the fade mask (`linear-gradient(to right, transparent → opaque)`) flips with it to the text side.
- The "dawn" entrance animation also uses `transform` (`scale(1.035)` → `none`). It keeps its end state (`animation-fill-mode: both`), and its first-screen rule `[data-first] [data-m=dawn]{transform:none}` is more specific than the Hebrew rule. Either one alone cancels the flip.
- Result: the computed transform was the identity matrix at every desktop width (measured). The image wasn't mirrored, so the fade sat on the outer screen edge instead of toward the text. That produced the hard edge at x = 818 (60 % of 1363) and put the bright side of the image under the player.
- This was already live: it came with the Hebrew launch (#88), not this sprint.

What I checked and ruled out:
- RTL alignment, player width and position: already exact mirrors of English (player 600 px, the same 57–90 px into the image area at 1280–1363).
- Gradient direction: the 264° background is the correct mirror of the English 96°.
- Mask direction: correct once the flip applies.

**Fix: one line in `he/index.html`.** The flip now uses the independent `scale` property (`scale: -1 1`) instead of `transform`. The entrance animation and the scroll transition keep animating `transform` as before, and the two now combine instead of overriding each other. No new rule, no workaround, nothing else touched.

**Verified (Chromium, local):**
- **Flip holds at every frame.** The dawn animation still runs (1.035 → 1 over 2.2 s) and the flip holds throughout, during the scroll-out transition, and with reduced motion (no animation, flip on).
- **Pixel comparison, before vs after:**
  - English: identical at all 9 widths.
  - Hebrew at 320 / 375 / 390: identical (phones use the stacked layout with a bottom fade, as before).
  - Hebrew from 768 px up: only the hero image changed (now mirrored with the soft fade).
- **No horizontal overflow, no page errors** at 320, 375, 390, 768, 1024, 1280, 1363, 1440 and 1920, in English and Hebrew.
- **Label contrast** (durations and wave names, text colour vs the median background behind each label):

| Width | Hebrew before | Hebrew after | English |
|---|---|---|---|
| 768 | 2.8 / 2.1 / 4.7 | 4.8 / 4.4 / 4.7 | 5.2 / 5.1 / 5.2 |
| 1024 | 1.5 / 1.4 / 1.7 | 3.3 / 3.1 / 3.6 | 4.0 / 3.9 / 4.5 |
| 1280 | 1.0 / 1.8 / 1.2 | 3.1 / 3.0 / 3.3 | 3.7 / 3.6 / 4.1 |
| 1363 | 1.0 / 1.7 / 1.3 | 4.2 / 4.0 / 4.4 | 4.9 / 4.8 / 4.9 |
| 1440 | 5.2 / 4.9 / 5.0 | 5.2 / 4.9 / 5.0 | 5.4 / 5.2 / 5.3 |
| 1920 | 7.0 | 7.0 | 7.0 |

The small gap between Hebrew-after and English is the shorter Hebrew words: same position, size and colour, but a narrower box that doesn't reach as far into the dark area. The worst single pixel behind the labels is equal in both languages (2.00 vs 2.03 at 1363).

**Honest limit (both languages, unchanged design):** at 1024–1363 px the outer end of each player row (the duration label and arrow) overlaps the start of the image fade in **English too**. Small-text contrast there is about 3–4.5:1, below the 4.5:1 WCAG guideline in places. I didn't change it: it is the English design you asked me to keep, and Hebrew now matches it exactly. If you want it, a subtle shared fix (for example, a slightly darker start to the fade behind the player column at those widths) would lift both languages. It needs your approval. *(Approved and done: see §15.14.)*

- Regression suites: `listening-events` 101, `hebrew-nav` 518, `play-link` 606, `aqua-thread` 328: all pass.
- Lighthouse, `/he/` desktop, local: Performance 100, Accessibility 100, SEO 100, CLS 0.002.

**Screenshots** (`screens3/`):
- `compare-he-before-after-{768x1024,1024x768,1280x800,1363x936,1440x900,1920x1080}.png`: Hebrew before | after.
- `compare-en-he-after-*.png`: English | Hebrew after, side by side.
- `hero-{before,after}-he-*.png` and `hero-after-en-*.png`: full first screens at all 9 widths.
- `hero-after-he-1363x936-scrolled.png`: the scroll transition.

### 15.14 Homepage hero: readability gradient, English and Hebrew (20 Dec)

**What changed.** A soft graphite fade (`.hcol::before`) sits behind the copy column on screens 761 px and wider. It runs the full height of the hero, so it has no top or bottom edge: it reads as the existing dark-to-light gradient, with the light starting a little further from the text. It ends before the astronaut's face (fade length `clamp(90px, 9vw, 150px)`, S-curve with no hard edge). The gradient is strongest where the text is closest to the light (tablet) and gentlest on wide screens: opacity .70 up to 1100 px, .64 up to 1400 px, .52 up to 1700 px, .35 above. Hebrew is the mirror (`to left`). 9 lines of CSS per page. No new files, images, fonts or scripts. Typography, spacing, layout, copy, audio, SEO and animation are unchanged; the fade moves and fades with the copy on scroll.

**Mobile (320–390 px) is untouched**: the rule only applies from 761 px. The before/after screenshots are pixel-identical (0 changed pixels).

**How it was measured.** For every visible text node in the hero copy (tight glyph boxes), every row arrow and every play-button ring, at 9 widths × 2 languages, the script hides the copy, captures the real rendered background in the same frame, and tests the element's colour against **every pixel** behind it. The table shows the **lowest** value, not a median. The threshold is per element: 4.5:1 for normal text, 3:1 for large text (≥ 24 px, e.g. the H1, and the subtitle from about 1264 px) and for the arrows and play buttons. Script and raw data: `audit/sprint-2026-12/tools/hero-contrast*.{js,json}`.

**Result:** before, 89 of 616 measured elements failed (108 of 632 with "Recently played" shown). After: **0 failures**.


| Width | Durations & wave labels | Arrows | Intro paragraph | Subtitle | Status & app link | Recently played ¹ | Everything else ² |
|---|---|---|---|---|---|---|---|
| 320 | — | 13.95 → 13.95 | 9.04 → 9.04 | 9.04 → 9.04 | — | 8.78 → 8.78 | 3.53 → 3.53 |
| 375 | 9.04 → 9.04 | 13.95 → 13.95 | 9.04 → 9.04 | 9.04 → 9.04 | — | 8.78 → 8.78 | 3.53 → 3.53 |
| 390 | 9.04 → 9.04 | 13.95 → 13.95 | 9.04 → 9.04 | 9.04 → 9.04 | 9.04 → 9.04 | 8.78 → 8.78 | 3.89 → 3.89 |
| 768 | **2.64 ✗** → 6.34 | **2.49 ✗** → 8.12 | **1.48 ✗** → 5.10 | **2.06 ✗** → 5.77 | **2.72 ✗** → 6.34 | **1.80 ✗** → 5.43 | 5.41 → 7.80 |
| 1024 | **2.26 ✗** → 5.96 | **2.42 ✗** → 8.08 | **1.54 ✗** → 5.17 | **2.68 ✗** → 6.34 | 5.76 → 7.94 | **1.59 ✗** → 5.26 | 7.04 → 8.33 |
| 1280 | **2.33 ✗** → 5.52 | **2.65 ✗** → 7.51 | **2.01 ✗** → 5.24 | 3.14 → 6.25 | 6.72 → 8.14 | **1.72 ✗** → 4.86 | 7.15 → 8.15 |
| 1363 | **2.97 ✗** → 6.15 | 3.31 → 8.37 | **2.64 ✗** → 5.87 | 3.29 → 6.35 | 6.93 → 8.25 | **2.23 ✗** → 5.49 | 7.25 → 8.26 |
| 1440 | **3.78 ✗** → 6.04 | 4.02 → 7.73 | **3.29 ✗** → 5.66 | 3.24 → 5.66 | 7.03 → 8.10 | **2.79 ✗** → 5.23 | 7.35 → 8.11 |
| 1920 | 6.52 → 7.36 | 9.03 → 10.54 | 6.62 → 7.44 | 5.76 → 6.70 | 7.36 → 7.92 | 6.32 → 7.22 | 7.67 → 8.01 |

#### Hebrew (/he/) — lowest ratio, before → after

| Width | Durations & wave labels | Arrows | Intro paragraph | Subtitle | Status & app link | Recently played ¹ | Everything else ² |
|---|---|---|---|---|---|---|---|
| 320 | — | — | 9.04 → 9.04 | 9.04 → 9.04 | — | 8.78 → 8.78 | 3.79 → 3.79 |
| 375 | 9.04 → 9.04 | 13.95 → 13.95 | 9.04 → 9.04 | 9.04 → 9.04 | — | 8.78 → 8.78 | 3.54 → 3.54 |
| 390 | 9.04 → 9.04 | 13.95 → 13.95 | 9.04 → 9.04 | 9.04 → 9.04 | 9.04 → 9.04 | 8.78 → 8.78 | 3.90 → 3.90 |
| 768 | **2.68 ✗** → 6.34 | **2.49 ✗** → 8.12 | **1.67 ✗** → 5.34 | **3.88 ✗** → 7.05 | **3.67 ✗** → 7.03 | **1.69 ✗** → 5.34 | 4.85 → 7.58 |
| 1024 | **2.23 ✗** → 5.96 | **2.42 ✗** → 8.08 | **1.76 ✗** → 5.43 | 6.93 → 8.36 | 6.32 → 8.14 | **1.59 ✗** → 5.25 | 6.94 → 8.36 |
| 1280 | **2.33 ✗** → 5.58 | **2.65 ✗** → 7.50 | **2.12 ✗** → 5.34 | 6.93 → 8.25 | 6.93 → 8.25 | **1.72 ✗** → 4.87 | 7.14 → 8.27 |
| 1363 | **3.01 ✗** → 6.21 | 3.31 → 8.37 | **2.79 ✗** → 5.96 | 6.93 → 8.25 | 7.03 → 8.27 | **2.23 ✗** → 5.43 | 7.15 → 8.36 |
| 1440 | **3.72 ✗** → 6.04 | 4.02 → 7.74 | **3.54 ✗** → 5.86 | 6.93 → 8.10 | 7.14 → 8.13 | **2.79 ✗** → 5.24 | 7.24 → 8.23 |
| 1920 | 6.52 → 7.36 | 9.03 → 10.54 | 6.72 → 7.47 | 7.24 → 7.88 | 7.47 → 8.00 | 6.32 → 7.22 | 7.58 → 8.11 |


✗ = below the threshold for that element. ¹ The "Recently played" row, shown only to returning listeners (measured separately with it switched on). ² H1, "Choose your signal", group labels, session names, play buttons, Hebrew/English links: these all passed before and still pass. At 320–390 the lowest value there is the large H1 (needs 3:1).

**The astronaut:** the fade is built to end before the face. Measured: where it meets the face (the nose at 768 and 1024 px), the change is at most 2–3 brightness levels out of 255, which is not visible. At 1280 px the last 20 px or so of the fade touch the faint outer rim of the helmet glass, up to about 4% darker. The face, headphones and the rest of the figure are unchanged.

**Checks:**
- The position of every element in the hero is identical before and after: 6 widths × 2 languages, 0 differences.
- Scroll transition (copy rising and fading, image sinking, veil): no seam.
- Regression suites: `listening-events` 101, `hebrew-nav` 518, `play-link` 606, `aqua-thread` 328, all pass.
- Lighthouse, local:

  | Page | Device | Performance | Accessibility | Contrast audit | CLS |
  |---|---|---|---|---|---|
  | / | desktop | 100 | 100 | pass | 0.024 |
  | / | mobile | 99 | 100 | pass | 0.005 |
  | /he/ | desktop | 100 | 100 | pass | 0.002 |
  | /he/ | mobile | 98 | 100 | pass | 0.005 |

**Honest note:** on tablet and laptop (768–1440) the change is visible if you compare side by side. The light area between the text and the face is narrower. Taking the durations from 2.3:1 to 6:1 can't be invisible, but it stays a gradient: no box, edge, card or shadow.

**Screenshots** (`screens3/`):
- `compare-contrast-{en,he}-{768x1024,1024x768,1280x800,1363x936,1440x900,1920x1080}.png`: before | after.
- `contrast-mobile-unchanged-{en,he}-{320x568,375x667,390x844}.png`: mobile, identical before and after.
