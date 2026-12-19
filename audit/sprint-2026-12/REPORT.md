# ECHO.11: Optimization & Growth Sprint, December 2026

**Branch:** `claude/pensive-edison-qg3jlh` · **Base:** `main` @ `e742715` (production) · **Date:** 19 Dec 2026
**Scope:** echo11.app only (repo `sarid-cell/ECHO.11-site`). echo11.space was not touched.
**Status:** preview only. Nothing merged, nothing deployed to production.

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
| Pre-existing, not changed | Loop toggle on 10/40 Hz pages is 40 px tall (passes WCAG 2.2 AA at 24 px, below the 44 px comfort size) |
| Pre-existing, needs your decision | On small phones (375 × 667 and smaller), the cookie banner covers the first homepage play button until it is answered (banner top 531 px, button bottom 607 px at 375 × 667). Fixing it means the slimmer banner from the November audit (B1) |
| New layout | Returning visitors on phones: one extra line in the player header ("Play again" sits above the fold at every size). First visit: identical to production |

Existing suites: `aqua-thread` (328 checks), `hebrew-nav` (518, was 439), `play-link` (606), new `listening-events` (54). All pass in Chromium. Firefox/WebKit run in CI.

## 9. Performance and accessibility (Lighthouse)

Lighthouse 12, Chromium headless, local static server (no CDN, so absolute times are slower than on Vercel). **Before** = `main` (production code), **after** = this branch, same machine, alternating runs. Medians of 3 mobile runs and 2 desktop runs per page. YouTube thumbnails could not load in this sandbox on either version.

| Page | Form | Perf before → after | LCP (s) | CLS | TBT (ms) | A11y | BP | SEO |
|---|---|---|---|---|---|---|---|---|

**Reading it:** no score went down. Performance, accessibility (100), best practices (96) and SEO (100) are identical before and after on every page. LCP differences are within run-to-run noise (±0.1 s). No new library, font, image or network request on page load: the new code is ~4 KB inside scripts that were already loading.

**One number looks worse and isn't:** desktop homepage CLS 0 → 0.05. Lighthouse records a shift of the site header (`.header-inner` grows from 0 to 12 px padding) plus the hero. Measured directly with throttling, 6 loads each, this shift happens **identically on production and on this branch** (typically 0.061; one production load hit 0.415). It's a pre-existing race that Lighthouse sometimes catches and sometimes misses. The same shift shows on `/frequency.html` desktop in both versions.

**Pre-existing, worth a separate fix (not touched here):**
- `/he/teder-10hz.html` mobile: CLS ≈ 1.0 → Performance 67 (the English twin scores 91). Lighthouse sees the whole `<main>` move; not reproduced in a plain browser load, so it needs a focused look.
- `/bands/alpha.html` mobile: CLS 0.30 → Performance 73.
- Header padding shift on desktop (above).
Fixing these would likely lift those pages' PageSpeed scores the most. I didn't touch them because they're layout work outside this brief.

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
- Cookie banner over the first play button on small phones (§8).
- The Sleep page's visible H1 is "Delta" (with an honest "Then why is it called Delta?" answer). For "brown noise for sleep" searches, a subtitle naming brown noise would help. That's a brand call.
- UTM vs cross-domain for app links (§10.4).
- Loop toggle tap height (40 px).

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
