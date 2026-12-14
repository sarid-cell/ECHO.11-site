#!/usr/bin/env python3
"""Write the one shared footer into every page.

The footer markup has to live in each HTML file (so crawlers and readers
without JavaScript get every link), but it is written here once. Edit
EN / HE below, then run:  python3 tools/site_footer.py

The first run replaces each page's old <footer>; later runs replace the
block between the SITE-FOOTER markers. Styles: assets/css/site-footer.css.
The language link goes to the page's own twin (its hreflang alternate).
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
START, END = "<!-- SITE-FOOTER:START (written by tools/site_footer.py) -->", "<!-- SITE-FOOTER:END -->"
CSS = ('<link rel="stylesheet" href="/assets/css/site-footer.css?v=20261216" media="print" onload="this.media=\'all\'">'
       '<noscript><link rel="stylesheet" href="/assets/css/site-footer.css?v=20261216"></noscript>')
MAIL = "mailto:shirasarid@gmail.com"
PODCAST = "https://podcasts.apple.com/us/podcast/ctrl-human-is-a-podcast-created-by-shira-sarid/id1812866120"
OUT = ' target="_blank" rel="noopener noreferrer"'
MARK = '<svg viewBox="0 -16 3708 726" role="img" aria-label="ECHO.11" focusable="false"><path d="M82 694V0H176V694ZM146 694V608H544V694ZM146 380V298H511V380ZM146 86V0H538V86Z M1062 704Q987 704 923 677Q859 650 812 600Q764 551 738 486Q712 421 712 347Q712 272 738 207Q764 142 811 94Q858 45 922 18Q986 -10 1060 -10Q1142 -10 1205 18Q1267 46 1314 94L1250 159Q1217 122 1169 101Q1122 80 1060 80Q1006 80 960 100Q914 119 880 155Q846 191 828 240Q809 289 809 347Q809 405 828 454Q846 503 880 539Q914 575 960 594Q1006 614 1061 614Q1126 614 1174 592Q1222 571 1255 534L1320 598Q1272 648 1208 676Q1143 704 1062 704Z M1510 694V0H1604V694ZM1958 694V0H2052V694ZM1574 378V292H1980V378Z M2607 704Q2533 704 2469 676Q2405 649 2357 600Q2309 550 2282 486Q2256 420 2256 346Q2256 271 2282 207Q2309 142 2357 93Q2404 44 2468 17Q2531 -10 2605 -10Q2679 -10 2742 17Q2806 44 2854 93Q2902 142 2929 207Q2956 272 2956 347Q2956 422 2929 486Q2902 552 2854 600Q2807 649 2744 676Q2680 704 2607 704ZM2605 614Q2680 614 2736 579Q2793 545 2826 484Q2858 424 2858 346Q2858 288 2840 240Q2821 191 2787 155Q2753 119 2707 100Q2661 80 2605 80Q2531 80 2474 114Q2418 148 2385 208Q2352 268 2352 346Q2352 404 2371 453Q2390 503 2424 538Q2457 574 2504 594Q2550 614 2605 614Z M3223 704Q3194 704 3176 685Q3158 666 3158 638Q3158 610 3176 591Q3194 573 3223 573Q3251 573 3269 591Q3288 610 3288 638Q3288 666 3269 685Q3251 704 3223 704Z"/><rect x="3408" y="0" width="80" height="694" rx="40"/><rect x="3628" y="0" width="80" height="694" rx="40"/></svg>'
# Accessibility panel opener; hidden until site-header.js wires it.
A11Y_EN = '<button type="button" class="sf-a11y" hidden>Accessibility options</button>'
A11Y_HE = '<button type="button" class="sf-a11y" hidden>אפשרויות נגישות</button>'
APP = "https://www.echo11.space/?utm_source=echo11.app&amp;utm_medium=referral&amp;utm_content=footer"
SUB = "https://shirasarid.substack.com/"
YT = "https://www.youtube.com/@shira_sarid"
# fallback for English pages with no Hebrew twin: the Hebrew homepage
HE_HOME = "/he/"
NEW = ' target="_blank" rel="noopener"'


def nav(i, head, items):
    lis = "".join(f"<li>{x}</li>" for x in items)
    return f'<nav aria-labelledby="sf-{i}"><p class="sf-h" id="sf-{i}">{head}</p><ul>{lis}</ul></nav>'


def a(h, t, x=""):
    return f'<a href="{h}"{x}>{t}</a>'


def brand(tag, he=False):
    home = '<a class="sf-mark" href="/he/" aria-label="ECHO.11 – לדף הבית">' if he else '<a class="sf-mark" href="/" aria-label="ECHO.11, home" lang="en">'
    return (f'<div>{home}{MARK.replace(" role=\"img\" aria-label=\"ECHO.11\"", " aria-hidden=\"true\"")}</a>'
            f'<p class="sf-tag">{tag}</p></div>')


def en_footer(he_href):
    bands = " &middot; ".join(a(f"/bands/{b.lower()}.html", b) for b in ("Delta", "Theta", "Alpha", "Beta", "Gamma"))
    return (
        '<footer class="site-foot" data-tone="dark"><div class="sf-wrap">\n<div class="sf-grid">\n'
        + brand("Sound, science and human perception. Self-care, not medical advice.") + "\n"
        + nav("l", "Listen", [a("/frequency.html", "10 Hz &middot; Calm"), a("/40hz.html", "40 Hz &middot; Focus"),
                              a("/sleep.html", "Sleep"), a("/frequencies.html", "All sessions")]) + "\n"
        + nav("s", "Science", [a("/bands/", "All frequencies") + f'<span class="sf-bands">{bands}</span>',
                               a("/rem-sleep.html", "REM sleep"), a("/archive.html", "From the Archive")]) + "\n"
        + nav("a", "App", [a(APP, "Open the app &#8599;", NEW + ' data-ga-placement="footer"'), a("/app.html", "What&rsquo;s inside")]) + "\n"
        + nav("r", "Read and watch", [a(SUB, "Field Notes", OUT), a("/book.html", "The book"),
                                      a(YT, "YouTube", OUT), a(PODCAST, "CTRL+HUMAN podcast", OUT)]) + "\n"
        + nav("b", "About", [a("/about.html", "About"), a("/shira-sarid.html", "Shira Sarid"), a(MAIL, "Write to Shira &rarr;"),
                             a("/privacy.html", "Privacy Policy"), a("/accessibility.html", "Accessibility statement")]) + "\n"
        '</div>\n<div class="sf-legal"><p>&copy; 2026 ECHO.11 (echo11) by Shira Sarid &middot; Sound for self-care. Not medical advice.</p>'
        f'<p>{a(he_href, "עברית", " lang=\"he\" hreflang=\"he\"")} &middot; {a("https://orion11.space/", "ORION &#8599;", NEW + " data-orion")} &middot; '
        f'{a("https://instagram.com/shira.sarid", "Instagram &#8599;", OUT)} &middot; {a("https://linkedin.com/in/shirasarid", "LinkedIn &#8599;", OUT)} &middot; '
        f'{a("https://www.pinterest.com/shirasaridAI/", "Pinterest &#8599;", OUT)} &middot; {A11Y_EN}</p></div>\n</div></footer>'
    )


def he_footer(en_href):
    bands = " &middot; ".join(a(f"/he/{e}-waves.html", h) for e, h in
                              (("delta", "דלתא"), ("theta", "תטא"), ("alpha", "אלפא"), ("beta", "בטא"), ("gamma", "גמא")))
    return (
        '<footer class="site-foot" data-tone="dark"><div class="sf-wrap">\n<div class="sf-grid">\n'
        + brand("צליל, מדע ותפיסה אנושית. טיפוח עצמי, לא ייעוץ רפואי.", he=True) + "\n"
        + nav("l", "האזנה", [a("/he/teder-10hz.html", "10 הרץ &middot; רוגע"), a("/he/teder-40hz.html", "40 הרץ &middot; ריכוז"),
                             a("/he/sheina.html", "שינה"), a("/he/tedarim.html", "כל הסשנים")]) + "\n"
        + nav("s", "המדע", [a("/he/galei-moach.html", "כל גלי המוח") + f'<span class="sf-bands">{bands}</span>',
                            a("/he/shnat-rem.html", "שנת REM"), a("/he/archion.html", "מהארכיון")]) + "\n"
        + nav("a", "האפליקציה", [a(APP, "לפתוח את האפליקציה &#8599;", NEW + ' data-ga-placement="footer"'), a("/he/aplikatzia.html", "מה יש בה")]) + "\n"
        + nav("r", "קריאה וצפייה", [a(SUB, "Field Notes (באנגלית)", OUT), a("/he/hasefer.html", "הספר (באנגלית)"),
                                     a(YT, "YouTube", OUT), a(PODCAST, "הפודקאסט CTRL+HUMAN", OUT)]) + "\n"
        + nav("b", "אודות", [a("/he/odot.html", "אודות"), a("/he/shira-sarid.html", "שירה שריד"), a(MAIL, "לכתוב לשירה &larr;"),
                             a("/he/pratiut.html", "מדיניות פרטיות"), a("/he/negishut.html", "הצהרת נגישות")]) + "\n"
        '</div>\n<div class="sf-legal"><p>&copy; 2026 ECHO.11 (echo11 &middot; אקו 11) &middot; שירה שריד &middot; צלילים לטיפוח עצמי. לא ייעוץ רפואי.</p>'
        f'<p>{a(en_href, "English", " lang=\"en\" hreflang=\"en\"")} &middot; {a("https://orion11.space/he", "ORION &#8599;", NEW + " data-orion")} &middot; '
        f'{a("https://instagram.com/shira.sarid", "Instagram &#8599;", OUT)} &middot; {a("https://linkedin.com/in/shirasarid", "LinkedIn &#8599;", OUT)} &middot; '
        f'{a("https://www.pinterest.com/shirasaridAI/", "Pinterest &#8599;", OUT)} &middot; {A11Y_HE}</p></div>\n</div></footer>'
    )


def twin(page, lang):
    m = re.search(r'<link rel="alternate" hreflang="' + lang + r'" href="https://echo11\.app([^"]*)"', page)
    return m.group(1) if m else None


def main():
    changed = 0
    for path in sorted(glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "*", "*.html"))):
        page = open(path, encoding="utf-8").read()
        lang = re.search(r'<html[^>]*\blang="([^"]+)"', page).group(1)
        if lang.startswith("he"):
            foot = he_footer(twin(page, "en") or "/")
        else:
            foot = en_footer(twin(page, "he") or HE_HOME)
        block = START + "\n" + foot + "\n" + END
        head_end = page.index("</head>")
        body = page.index("<body")
        if START in page:
            new = re.sub(re.escape(START) + r".*?" + re.escape(END), lambda _: block, page, flags=re.S)
        else:
            m = re.compile(r"<footer\b[^>]*>.*?</footer>", re.S).search(page, body)
            if not m:
                sys.exit(f"No <footer> in {path}")
            new = page[:m.start()] + block + page[m.end():]
        if "/assets/css/site-footer.css" not in new[:head_end]:
            new = new[:head_end] + "    " + CSS + "\n" + new[head_end:]
        if new != page:
            open(path, "w", encoding="utf-8").write(new)
            changed += 1
    print(f"Footer written on {changed} page(s).")


if __name__ == "__main__":
    main()
