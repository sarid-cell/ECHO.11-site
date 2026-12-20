# ECHO.11: Launch readiness, PR #89 (20 Dec 2026)

**Verdict:** ready for production once **one check** is done: real-device audio on an iPhone and an Android phone (§2). The code has no known blockers. The design is frozen. This report adds no features and no changes.

**Labels:** 🔴 **Blocker**: do before the merge · 🟡 **Launch day**: same day as the merge, doesn't block it · ⚪ **Optional / later**: not needed for launch.

---

## 1. Critical issues and blockers

**Checked today (20 Dec):**

| Item | State |
|---|---|
| PR #89 | Draft · 22 commits · **mergeable, no conflicts** · `main` hasn't moved since `e742715`, so no rebase needed |
| CI on `f7d8e0c` | chromium, firefox, webkit, hebrew-nav, no-pdf: **all pass** |
| Local tests | 1,553 checks (4 suites): **all pass** |
| Preview of `f7d8e0c` | READY |
| Vercel Web Analytics | **Enabled** (this was an open question in §10 of REPORT.md; now settled) |
| `www.echo11.app` | 308 redirect to `echo11.app`, verified |
| Current production | `dpl_149daMFTs3uM6zzjHkZfFzt6yb6R` = `main` @ `e742715` (#88), READY, rollback candidate |

**Blockers:**
- 🔴 **B1. Real-device audio test (§2).** This PR changes the audio code: the "never show Playing over silence" check in `session.js` and `listen-inline.js`, and the storage guards. iPhone Safari and Android Chrome can't be reproduced reliably in automated tests for screen lock, calls and the silent switch.
- 🔴 **B2. Your explicit approval to merge.**

**Known and accepted, not blockers (⚪):**
- 320 × 568 (small iPhone SE): until a cookie choice is made, the banner covers the sliver of the first Play button that shows before scrolling (§15.3).
- Desktop homepage: a small font-swap layout shift (≈ 0.02; the limit is 0.1).
- On iPhone, 10/40 Hz stop when the screen locks. This is how iOS works; Sleep (an audio file) keeps playing.
- Headphones unplugged during 10/40 Hz: the sound continues through the speaker, because browsers don't tell a web page reliably. The screen stays truthful.
- `sitemap.xml` `lastmod` for `/` (10 Dec), `/he/` and `/he/sheina.html` (14 Dec) is older than their last content change. Harmless. Fixing it is a 3-line data change, only with your OK.

---

## 2. Real-device audio checklist (iPhone + Android)

**Setup:**
- Phones: an iPhone (Safari, current iOS) and an Android phone (Chrome), with headphones.
- Open the preview on the phone with `?events=1` at the end of the address. A small panel lists each event as it happens; nothing is sent to GA from a preview.
- If the preview asks for a Vercel login, sign in on the phone first.

Preview: https://echo-11-site-git-claude-pensive-ed-f92cf5-shira-sarids-projects.vercel.app/?events=1

| # | Do this | Expected | iPhone | Android |
|---|---|---|---|---|
| 1 | Home (EN): Play **10 Hz · Calm** | Sound within ~1 s, row shows Playing, `frequency_start` once | ☐ | ☐ |
| 2 | Pause it | Silence, `frequency_stop` · `manual_pause` | ☐ | ☐ |
| 3 | Play 10 Hz, then Play **40 Hz** | Only one sound; the first stops (`session_switch`) | ☐ | ☐ |
| 4 | Play **Sleep** | Brown noise plays | ☐ | ☐ |
| 5 | `/he/`: repeat 1–4 on the Hebrew rows | Same | ☐ | ☐ |
| 6 | Session pages: `/frequency.html`, `/40hz.html`, `/sleep.html`, `/he/teder-10hz.html`, `/he/sheina.html` | Headphone note once on 10/40 Hz, then sound | ☐ | ☐ |
| 7 | **Lock the screen** 30 s during 10 Hz, then unlock | iPhone: shows Paused + `interrupted`. Android: still playing, or Paused. **Never "Playing" over silence** | ☐ | ☐ |
| 8 | Lock the screen during **Sleep** | Keeps playing | ☐ | ☐ |
| 9 | **Incoming call** during a session (ask someone to call) | Pauses. After the call one tap on Play resumes, with no second `frequency_start` | ☐ | ☐ |
| 10 | Switch to another app for 1 min, come back | The screen matches what you hear | ☐ | ☐ |
| 11 | Play something, reload Home | "Recently played" appears and **Play again** works | ☐ | ☐ |
| 12 | Cookie banner: Decline → Play; then privacy page → Allow analytics | Sound works both ways; the toggle changes | ☐ | ☐ |
| 13 | iPhone only: **silent switch on**, play 10 Hz | Record the result (newer iOS plays; older may be silent) | ☐ | n/a |
| 14 | Unplug or disconnect the headphones during Sleep, then during 10 Hz | Sleep pauses; 10 Hz continues on the speaker (expected, record it) | ☐ | ☐ |

**Pass:** 1–12 pass on both phones. 13–14 are recorded, not pass/fail. Any failure in 1–12 = don't merge, send me what the panel showed.

---

## 3. Analytics and GA4 configuration still required

The event code is already in the PR and tested (101 checks). What's left is **GA4 Admin**, which is yours. I haven't changed any GA4 setting, as you asked. These settings affect reports only, so they don't block the merge. Do them **on merge day**, because custom definitions are not backfilled.

**🟡 Launch day (details in REPORT.md §10):**
1. On every browser/device you use, open `https://echo11.app/?internal=1` once.
2. Data filters: "Internal Traffic" in **Testing** → check → **Active** after a few days. "Developer traffic" **Active**.
3. Custom definitions:
   - Dimensions: `session_type`, `player_location`, `page_language`, `stop_reason`, `playback_error_type`, `band`, `destination`, `source`.
   - Metrics: `listened_seconds`, `progress_percent`, `days_since_last_listen`.
4. Key events: `frequency_start`, `frequency_complete`, `returning_listener` (they appear in the list after they fire for the first time).
5. Unwanted referrals: add `echo11.app`.
6. Write down the merge date. From that day, progress is in percent (25/50/75/90) instead of minutes. Don't compare across it.
7. Validate: Tag Assistant → DebugView, a 3-minute listen → `frequency_start` → `frequency_progress` (25) → `frequency_stop` with `stop_reason`.

**⚪ Later, each a separate step with your approval:**
- Cross-domain: add `echo11.app`, `echo11.space`, `www.echo11.space` under Configure your domains. **Only after that**, and only once it's validated, remove the UTM tags from the ~100 app links. Until then the UTMs stay, as you asked.
- In listening reports, add the **Hostname** dimension so site listens and app listens stay apart (both use the same event names in the same property).
- The app (echo11.space) previews send to the live property. That's app work, outside this PR.

---

## 4. SEO and indexing readiness

**Ready (verified):**
- All 43 pages:
  - one H1 each;
  - a canonical pointing to `https://echo11.app/...`;
  - no `noindex` on any indexable page.
- `sitemap.xml`: 38 URLs, all exist; it is referenced in `robots.txt`.
- `robots.txt` allows everything (AI crawlers included) except PDFs.
- EN ↔ HE hreflang is reciprocal (518 checks in `hebrew-nav`).
- JSON-LD parses on every page. The homepage ItemList of the 3 sessions and the approved titles and descriptions are in.
- Clean URLs: `/sleep` etc. → one 308 hop to `.html` (verified live 19 Dec). `www` → apex 308.
- `llms.txt` matches the site.

**🟡 Days 1–3 after the merge (Search Console):**
1. Resubmit `sitemap.xml`.
2. URL Inspection → **Request indexing** for `/`, `/he/`, `/sleep.html`, `/he/sheina.html`, `/frequency.html`, `/frequencies.html`.
3. A week later: Pages report. Look for "Duplicate, Google chose different canonical" or "Crawled – currently not indexed".

**Expect:** a new homepage title can move rankings up or down for 2–4 weeks before it settles. That's normal; judge at day 28, not day 3.

**⚪ Optional:** the `lastmod` fix (§1).

---

## 5. Production deployment and rollback plan

**Deploy (only after your explicit approval):**
1. §2 checklist passed ✔.
2. I mark PR #89 "ready for review" and **squash-merge** it into `main`, the same way as #85, #86 and #88. Vercel builds production from `main` automatically (about 1 minute). No database and no migrations: it's a static site.
3. **Smoke test on echo11.app within 10 minutes**, on a phone and a computer:
   - Play on `/`, `/he/`, `/frequency.html`, `/40hz.html`, `/sleep.html`, `/he/sheina.html`.
   - The cookie banner, the language switch, one band page, the privacy page.
   - Add `?events=1` to see the events. On production they are really sent; mark your devices `?internal=1` first.
4. PageSpeed Insights on live `/` and `/he/` (mobile). This is the first measurement outside my local setup.

**Rollback:**
- **When:** a session doesn't play on a phone, a page shows errors or a broken layout, or events stop arriving or arrive twice.
- **How:** Vercel → echo-11-site → Deployments → `dpl_149daMFTs3uM6zzjHkZfFzt6yb6R` (`e742715`) → **Instant Rollback**. It takes seconds, with no rebuild. I can do it on your word.
- **Note:** after an Instant Rollback, Vercel stops automatically sending new `main` builds to production until you promote one again. The fix goes on a new branch, preview, your approval, merge, promote.
- **Alternative:** a `git revert` of the squash commit, which rebuilds the previous code.
- **What a rollback doesn't undo:** small items saved in visitors' browsers (Recently played, the cookie choice). The old version ignores the ones it doesn't know, so it's harmless.

**Timing:** a weekday when you have about 30 free minutes right after the merge for steps 3–4.

---

## 6. Post-launch monitoring: first 14 days

| When | Where | Look for | Act if |
|---|---|---|---|
| Day 0 (merge) | Smoke test + GA Realtime | Starts and stops arrive, once each | Nothing arrives, or each event twice → rollback, tell me |
| Days 1–3, daily | GA DebugView/Realtime · Vercel Web Analytics | `frequency_error` ≈ 0 · page views at normal level | Errors on real visits, by `playback_error_type` → send me the type |
| Days 1–3 | Search Console | Sitemap read, indexing requested | Coverage errors on session pages |
| Day 7 | GA | Starts by `player_location` · stops by `stop_reason` (many `interrupted` on iPhone = expected screen lock) · `demo_to_session_click` vs `signal_demo` | `frequency_start` = 0 on a day with visits → test playback at once |
| Day 14 | GA | Progress funnel 25 → 50 → 75 → 90 → complete · Recently played shown → clicked · `returning_listener` | (review only, no alarm) |
| Day 14 | Search Console | Impressions, CTR and queries for `/`, `/sleep.html`, `/frequency.html`, `/frequencies.html`: 14 days before vs after | (review only) |

**Low traffic:** with about 10 users a week, read the direction, not the percentages: one person can be 10%. `returning_listener` is a floor (it needs consent and the same browser). PageSpeed "field data" (CrUX) will probably stay empty at this traffic, so lab scores are what you'll have.

---

## Summary

| | Item | Owner |
|---|---|---|
| 🔴 | Real-device audio checklist (§2) | Shira, on both phones |
| 🔴 | Explicit approval to merge | Shira |
| 🟡 | GA4 Admin steps 1–7 (§3) | Shira, on merge day |
| 🟡 | Smoke test + PageSpeed (§5) | Shira + Claude |
| 🟡 | Search Console steps (§4) | Shira, days 1–3 |
| ⚪ | Cross-domain, then UTM removal | Later, separate approval |
| ⚪ | Sitemap `lastmod` | Optional |
| ⚪ | 320 × 568 banner overlap, font-swap shift | Accepted, no action |

PR #89 stays a draft. Nothing is merged or deployed until you approve.
