# ECHO.11: organic search sprint, 31.12.2026

Branch: `claude/organic-ctr-sprint-20261231`, based on main (93e8a9f, including PR #90).
PR #89 was not merged. One verified fix was carried over from it (language links).
Nothing was deployed to production.

---

## 1. Diagnosis: why traffic is low

**Short version: the main problem is ranking, not the wording of the search results.** Titles help at the edges. They won't turn position 57 into clicks.

1. **Almost every click is brand.** 10 of 12 clicks went to the homepage, most of them from searches for "echo11" and "echo 11". Pages that don't depend on the brand brought almost no clicks.
2. **Most impressions are on pages 4–6 of Google.** /rem-sleep.html (386 impressions, position 57) and the brainwave pages (beta, gamma, delta, theta) account for about 55% of impressions. At those positions nobody clicks. That's why the average position is 31.9 and CTR is 0.94%.
3. **The listening pages barely show up.** /40hz.html has only 22 impressions (but a 9% CTR: when it appears, people click). /frequency.html and /sleep.html aren't even in the list. Google doesn't yet see the site as a candidate for "free binaural beats" queries.
4. **Tough competition on the transactional queries.** A sample search (US search engine, not Google Israel, so it's indicative only) shows apps (App Store), established generators (myNoise, Violet Recording, Miniwebtool, DialedGG), and big brands (Calm, BetterSleep) on brown noise. These are old domains with many links.
5. **A young domain with few external links.** The site is a few months old. Lack of authority is the main barrier on English queries.
6. **The brand doesn't own its own name.** "echo11" is at position 4.98. For a brand name the site should be at 1. Needs checking in GSC: which addresses appear above it (perhaps echo11.space, which shares the name, or other "Echo" results).
7. **Hebrew is the closest opportunity.** /he/teder-10hz.html is at position 10.6 and /he/teder-40hz.html at 16.9. That's one step from page 1, in a market with less competition. The Hebrew pages went live on 14.12. That explains the 9 "Discovered – currently not indexed".
8. **AI search:** 125 impressions, 1 click. There are already impressions, so accurate information about the site matters (llms.txt, structured data).

---

## 2. What's live vs what's pending

Checked directly against production: echo11.app matches main exactly (commit 93e8a9f).

| Item | Status |
|---|---|
| PR #90: Field Notes sync, profile, About, llms.txt, sitemap | ✅ live |
| Clean URLs, www→non-www, http→https (308 redirects) | ✅ live |
| robots.txt, sitemap with hreflang, canonical | ✅ live |
| **PR #89, 23 commits:** homepage SEO, Sleep/10 Hz titles, fixed language links, accurate GA4 events (a listen counts only when sound starts), slim cookie banner, Recently played, Loop 44px, video placeholder without layout shift | ⏸ **none of it live** (PR #89 is a draft, with a conflict in about.html) |
| The language-link fix from PR #89 | ➡️ moved to this branch (see section 5) |
| SEO plan for the profile (v3) | ⏸ local, waiting for its own branch |

---

## 3. Technical audit (on main)

| Check | Result |
|---|---|
| Indexability | ✅ 38 indexable pages, all in the sitemap (38 = 38). noindex only on book-thankyou and essays, which is intentional |
| canonical | ✅ every page points to itself. /index.html returns 200 with canonical to /, which is fine |
| hreflang | ✅ reciprocal on all pages (518 checks in tests/hebrew-nav.test.js) |
| **Language links** | ❌ **live bug:** on 7 Hebrew pages (alpha, beta, delta, gamma, theta, shnat-rem, sheina) the "English" link in the byline points to the same page. On the Hebrew homepage, the line "In English: Home · Calm · Focus · Sleep" goes to the Hebrew pages. **Fixed in the branch** |
| Sitemap | ✅ accurate. lastmod updated for the 5 changed pages |
| Orphan pages | ✅ none. Every page gets at least 19 internal links, mostly from the footer. Contextual links (in the body text) are rarer; that's the main recommendation (section 6) |
| Competing intent | ⚠️ /40hz.html, /bands/gamma.html and /bands/beta.html all offer a 40 Hz session. /frequency.html and /bands/alpha.html both offer 10 Hz. The brainwave-page titles are informational ("What Are…"), so the split is reasonable. Keep the brainwave pages informational and link from them to the session with a descriptive anchor |
| Mobile | ✅ no horizontal scroll and no errors on the changed pages (390, 1440). On /frequency.html the lead line now ends about 10px below the first screen on a 390×844 phone. The player itself is on the first screen |
| Structured data | ✅ all parse. Fixed: "anxiety relief" in the 10 Hz AudioObject, and WebPage names on the homepage and sleep that didn't match the title. **Still pending:** "Anxiety Self-Care" in the Person (waiting for the profile implementation), and "reset for anxiety" in the /frequencies.html description |

**The 13 excluded addresses aren't necessarily errors.** My estimate, which needs confirming in GSC:
- **Alternate page with proper canonical (2):** probably /index.html or a clean URL. That's normal.
- **noindex (1):** essays or thank-you, which is intentional.
- **Discovered – currently not indexed (9):** probably Hebrew pages that went live on 14.12. Needs the list from GSC.
- **Crawled – currently not indexed (1):** needs the address from GSC.

**Needed from GSC to complete the picture:**
1. The list of addresses in each of the 4 categories.
2. Queries per page for /rem-sleep.html and the brainwave pages.
3. Which addresses appear for "echo11".
4. Performance filtered to Israel vs the rest of the world.

---

## 4. Search intent (hypotheses, with no search-volume data)

| Query | Intent | Matching page | What appears in results (sample) | Action |
|---|---|---|---|---|
| Free binaural beats online | Tool, listen now | / | Browser generators and apps | Homepage title: "Free Binaural Beats Online, No Sign-Up" |
| 40 Hz binaural beats for focus | Tool + information | /40hz.html | myNoise, PubMed studies, apps | **Control. No change** |
| 40 Hz focus music without music | A clean tone | /40hz.html | Not checked | Already covered in the page's description. Leave as is |
| 10 Hz alpha waves for relaxation | Tool | /frequency.html | Download tracks, Amazon Music, apps | Title: "10 Hz Alpha Binaural Beats for Relaxation, Free Online" |
| Free brown noise for sleep | Tool | /sleep.html | Calm, BetterSleep, browser players | Title: "Free Brown Noise for Sleep: 30 Minutes, No Sign-Up" |
| Binaural beats online without signup | Tool | / | Generators with "no signup" | "No Sign-Up" in the homepage title and description |
| תדרים לריכוז | Tool | /he/tedarim.html, /he/teder-40hz.html | Not checked (Hebrew) | Covered by the 40 Hz title |
| תדר 40 הרץ | Tool + information | /he/teder-40hz.html | myNoise and English pages | Title: "תדר 40 הרץ לריכוז: ביטים בינאורליים חינם, 11 דקות" |
| גלי אלפא להרגעה | Information + tool | /he/teder-10hz.html, /he/alpha-waves.html | Not checked | "(גלי אלפא)" in the 10 Hz title |
| רעש חום לשינה | Information | /he/sheina.html | Articles (Israel Hayom, ynet) | No change in this experiment: it's an information SERP, and sheina already says "רעש חום" in its title |

---

## 5. Before and after: search results

/40hz.html: **unchanged (control).**

| Page | Before | After |
|---|---|---|
| / | **ECHO.11 (echo11) — Free Binaural Beats for Calm, Focus & Sleep**<br>Free sound sessions generated live in your browser: 10Hz alpha for calm, 40Hz gamma for focus, and a 30-minute wind-down for sleep. No signup, no download. | **ECHO.11 (echo11): Free Binaural Beats Online, No Sign-Up**<br>Press play and listen now: 10 Hz for calm and 40 Hz for focus, generated live in your browser, plus a 30-minute brown noise session for sleep. Free, no signup. |
| /frequency.html | **Free 10 Hz Binaural Beats for Calm and Relaxation \| ECHO.11**<br>An 11-minute 10 Hz binaural beat for when your mind won't slow down. Free in your browser, no signup, no download. Stereo headphones needed. | **10 Hz Alpha Binaural Beats for Relaxation, Free Online \| ECHO.11**<br>Play an 11-minute 10 Hz alpha binaural beat now, generated live in your browser. Free, no signup, no download. Stereo headphones needed. |
| /sleep.html | **Free Sleep Sounds to Fall Asleep: 30-Minute Wind-Down \| ECHO.11**<br>Brown noise and a low tone that swell at six breaths a minute, then fade to silence after 30 minutes. Free, no signup, for a bedside speaker. | **Free Brown Noise for Sleep: 30 Minutes, No Sign-Up \| ECHO.11**<br>Brown noise and a low tone that swell at six breaths a minute, then fade to silence after 30 minutes. Free in your browser, no signup, for a bedside speaker. |
| /he/teder-10hz.html | **תדר 10 הרץ להרגעה: סשן בינאורלי חינם, 11 דקות \| ECHO.11**<br>11 דקות של תדר 10 הרץ, ביט בינאורלי בתחום גלי האלפא, לרגעים שבהם המחשבות לא נעצרות. חינם, בדפדפן, בלי הרשמה. צריך אוזניות סטריאו. | **תדר 10 הרץ (גלי אלפא) להרגעה: האזנה חינם, 11 דקות \| ECHO.11**<br>לוחצים נגן ומאזינים עכשיו: 11 דקות של תדר 10 הרץ בתחום גלי האלפא, שנוצר בזמן אמת בדפדפן. חינם, בלי הרשמה ובלי הורדה. צריך אוזניות סטריאו. |
| /he/teder-40hz.html | **תדר 40 הרץ — סשן בינאורלי חינם לריכוז ופוקוס \| ECHO.11**<br>סשן בינאורלי חינמי של 11 דקות בתדר 40 הרץ — גלי גמא לריכוז, למשימה שלא מצליחים להתחיל. אפשר להפעיל בלולאה. בלי הרשמה, רק האזנה עם אוזניות. | **תדר 40 הרץ לריכוז: ביטים בינאורליים חינם, 11 דקות \| ECHO.11**<br>לוחצים נגן ומתחילים לעבוד: 11 דקות של תדר 40 הרץ שנוצר בזמן אמת בדפדפן, עם לולאה לעבודה ארוכה. חינם, בלי הרשמה ובלי הורדה. צריך אוזניות. |

**Why these changes:**
- Each title starts with the words of the query (the frequency or sound, and what it's for).
- The descriptions open with a call to action ("Press play", "לוחצים נגן") and name the real advantages: free, no sign-up, no download, plays in the browser.
- "Generated live in your browser" appears only where it's true: 10 Hz and 40 Hz are generated live, while the sleep session is an audio file.
- The 40 Hz Hebrew description drops "גלי גמא לריכוז", which reads as a promise.

**Visible text change:** one sentence next to the player, on 4 pages: "Free, no signup, nothing to download." / "חינם, בלי הרשמה ובלי הורדה."
The H1, the design, the images, the audio engine, the URLs and the disclaimers are all unchanged.

**Expected benefit (not a forecast):** a higher CTR on pages that already get impressions (the homepage, the Hebrew pages), and a better match to tool-style queries. The effect on ranking itself is expected to be small.

---

## 6. Prioritized recommendations

| # | Recommendation | Impact | Effort |
|---|---|---|---|
| 1 | Approve this preview (titles + language fix) | Medium | Done |
| 2 | Resolve PR #89 (merge main into it, fix the conflict in about.html) so the GA4 fixes and the other improvements go live | High for measurement | Medium |
| 3 | Request indexing in GSC for /he/, /he/tedarim.html, /he/teder-10hz.html, /he/teder-40hz.html, /he/sheina.html | Medium | Low |
| 4 | External links to the site: a link from echo11.space, YouTube (descriptions under every video), Substack, Instagram, LinkedIn, Pinterest to the matching session page | **High** (the main barrier) | Low–medium |
| 5 | Contextual links: from /rem-sleep.html and the brainwave pages (55% of impressions) to the session page, with a descriptive anchor ("free 30-minute sleep session"). Check what exists before adding | Medium | Low |
| 6 | Check "echo11" in GSC: which addresses appear above the homepage | Medium | Low |
| 7 | /frequencies.html: shorten the title (79 characters) and remove "for anxiety" from the description. This is already in PR #89 | Low | Low |
| 8 | Implement profile v3 (the "Anxiety Self-Care" Person issue) | Low for traffic, high for credibility | Medium |

---

## 7. Measurement (GA4)

**What exists on main:**
- **Listening start:** `frequency_start` (session pages, homepage, inline players). ⚠️ On main it's sent when **Play is pressed**, before it's confirmed that sound is playing. PR #89 fixes this (it counts only when sound actually starts).
- **Progress and completion:** `frequency_progress` (milestones in minutes) and `frequency_complete`.
- **Stop:** `frequency_stop` with a reason: pause, hidden, pagehide or error.
- **Playback errors:** `error` is reported only when an **audio file** fails (sleep). A failure of live sound generation (10/40 Hz) isn't reported.
- **Funnel:** `gate_shown`, `gate_confirmed`, `gate_skipped` (headphones check).
- **Previews don't send:** gtag loads only on echo11.app, so previews and local copies don't pollute the data.

**Hostname separation:** echo11.app and www.echo11.space send to **the same property** (G-TP9YRD6TN8). Every report needs a filter of `Hostname = echo11.app`.

**Organic landing pages:** Reports › Landing page, filtered by Session default channel group = Organic Search and Hostname = echo11.app.

**Limitation:** analytics cookies are only set with consent, so GA4 undercounts. **GSC is the primary measure. GA4 is for the trend in listening conversions.**

---

## 8. 28-day measurement plan

- **Changed pages:** /, /frequency.html, /sleep.html, /he/teder-10hz.html, /he/teder-40hz.html
- **Control:** /40hz.html (unchanged) and the brainwave pages (unchanged)
- **Baseline:** 2–29.12.2026 (the numbers in the brief)
- **Measurement period:** 28 days from the deploy date. Record the date in GSC (annotation) and in GA4.
- **Metrics per page (GSC):** clicks, impressions, CTR, average position. Also queries: the brand "echo11" separately from all others.
- **Metrics per page (GA4, Hostname = echo11.app, Organic Search):** sessions, `frequency_start` per session, `frequency_progress minute=5` per start, `frequency_complete` per start.
- **Rules:**
  - Don't change the titles of these pages, or of /40hz.html, during the 28 days.
  - Compare against the control: if the control rose by the same amount, the improvement isn't from the titles.
  - Read non-brand CTR separately, because the brand is most of the clicks.
- **Caution:** the numbers are very small (12 clicks a month). A difference of a few clicks is noise. Read it as a direction, not a statistical result.
- **Decision on day 28:**
  - CTR rose on the changed pages and not on the control → expand the same approach to /frequencies.html and /he/tedarim.html.
  - No change → focus on external links (recommendation 4).

---

## 9. Files changed in the branch

| File | Change |
|---|---|
| index.html | title, description, og/twitter, WebPage name and description in JSON-LD |
| frequency.html | title, description, og/twitter, JSON-LD (WebPage, AudioObject without "anxiety relief"), visible sentence next to the player |
| sleep.html | title, description, og/twitter, WebPage name, visible sentence |
| he/teder-10hz.html | title, description, og/twitter, JSON-LD, visible sentence |
| he/teder-40hz.html | title, description, og/twitter, JSON-LD, visible sentence |
| frequencies.html | the name of the 10 Hz item in the JSON-LD list (without "for Anxiety") |
| he/alpha-waves.html, he/beta-waves.html, he/delta-waves.html, he/gamma-waves.html, he/theta-waves.html, he/shnat-rem.html, he/sheina.html | "English" link in the byline → the English twin (from PR #89) |
| he/index.html | the "In English" line → the English pages (from PR #89) |
| sitemap.xml | lastmod 2026-12-31 for the 5 changed pages |
| tests/hebrew-nav.test.js | language-link test (from PR #89) |
| tests/seo-meta.test.js | new: title, description, one H1, JSON-LD and wording test |
| audit/organic-2026-12-31/REPORT.md | this report |

**Tests:**

| Test | Result |
|---|---|
| hebrew-nav | 518 checks, 0 failures |
| play-link | 606, 0 |
| aqua-thread | 328, 0 |
| field-notes | 11 OK |
| seo-meta | 240, 0, with 2 warnings outside the scope: /frequencies.html title 79 characters, /privacy.html description 167 |

On main, seo-meta fails 3 checks that this branch fixes.

## Search sources (sample, US)
- [Violet Recording binaural generator](https://violetrecording.com/tools/binaural-beats/)
- [Miniwebtool](https://miniwebtool.com/binaural-beats-generator/)
- [myNoise 40 Hz](https://mynoise.net/NoiseMachines/forty40HzBrainwaveGenerator.php)
- [Calm: brown noise](https://www.calm.com/blog/brown-noise-sleep)
- [Tone Shelf](https://arcade.pirillo.com/tone-shelf.html)
- [Israel Hayom: noise and sleep](https://www.israelhayom.co.il/tech/space/article/21102410)
