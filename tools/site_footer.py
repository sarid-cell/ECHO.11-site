#!/usr/bin/env python3
"""Write the one shared footer into every page.

The footer markup has to live in each HTML file (so crawlers and readers
without JavaScript get every link), but it is written here once. Edit
EN / HE below, then run:  python3 tools/site_footer.py

The first run replaces each page's old <footer>; later runs replace the
block between the SITE-FOOTER markers. Styles: assets/css/site-footer.css.
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
START, END = "<!-- SITE-FOOTER:START (written by tools/site_footer.py) -->", "<!-- SITE-FOOTER:END -->"
CSS = ('<link rel="stylesheet" href="/assets/css/site-footer.css?v=20261212" media="print" onload="this.media=\'all\'">'
       '<noscript><link rel="stylesheet" href="/assets/css/site-footer.css?v=20261212"></noscript>')
MAIL = "mailto:shirasarid@gmail.com"
PODCAST = "https://podcasts.apple.com/us/podcast/ctrl-human-is-a-podcast-created-by-shira-sarid/id1812866120"
OUT = ' target="_blank" rel="noopener noreferrer"'
# The astronaut's open eyes close every page: a cinematic crop, decorative
# (alt=""), lazy-loaded so it never competes with the page's own first image.
CINE = ('<figure class="sf-cine" aria-hidden="true"><img src="/assets/images/astro-eyes-open-960.webp" '
        'srcset="/assets/images/astro-eyes-open-480.webp 480w, /assets/images/astro-eyes-open-960.webp 960w" '
        'sizes="100vw" width="960" height="538" alt="" loading="lazy" decoding="async"></figure>\n')
MARK = '<svg viewBox="0 -16 3708 726" role="img" aria-label="ECHO.11" focusable="false"><path d="M82 694V0H176V694ZM146 694V608H544V694ZM146 380V298H511V380ZM146 86V0H538V86Z M1062 704Q987 704 923 677Q859 650 812 600Q764 551 738 486Q712 421 712 347Q712 272 738 207Q764 142 811 94Q858 45 922 18Q986 -10 1060 -10Q1142 -10 1205 18Q1267 46 1314 94L1250 159Q1217 122 1169 101Q1122 80 1060 80Q1006 80 960 100Q914 119 880 155Q846 191 828 240Q809 289 809 347Q809 405 828 454Q846 503 880 539Q914 575 960 594Q1006 614 1061 614Q1126 614 1174 592Q1222 571 1255 534L1320 598Q1272 648 1208 676Q1143 704 1062 704Z M1510 694V0H1604V694ZM1958 694V0H2052V694ZM1574 378V292H1980V378Z M2607 704Q2533 704 2469 676Q2405 649 2357 600Q2309 550 2282 486Q2256 420 2256 346Q2256 271 2282 207Q2309 142 2357 93Q2404 44 2468 17Q2531 -10 2605 -10Q2679 -10 2742 17Q2806 44 2854 93Q2902 142 2929 207Q2956 272 2956 347Q2956 422 2929 486Q2902 552 2854 600Q2807 649 2744 676Q2680 704 2607 704ZM2605 614Q2680 614 2736 579Q2793 545 2826 484Q2858 424 2858 346Q2858 288 2840 240Q2821 191 2787 155Q2753 119 2707 100Q2661 80 2605 80Q2531 80 2474 114Q2418 148 2385 208Q2352 268 2352 346Q2352 404 2371 453Q2390 503 2424 538Q2457 574 2504 594Q2550 614 2605 614Z M3223 704Q3194 704 3176 685Q3158 666 3158 638Q3158 610 3176 591Q3194 573 3223 573Q3251 573 3269 591Q3288 610 3288 638Q3288 666 3269 685Q3251 704 3223 704Z"/><rect x="3408" y="0" width="80" height="694" rx="40"/><rect x="3628" y="0" width="80" height="694" rx="40"/></svg>'
# Opens the floating accessibility panel; hidden until site-header.js wires it.
A11Y_EN = '<button type="button" class="sf-a11y" hidden>Accessibility options</button>'
A11Y_HE = '<button type="button" class="sf-a11y" hidden>אפשרויות נגישות</button>'
BARS = '<span class="sf-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'


def col(head, links):
    items = "".join(f'<li><a href="{h}"{x}>{t}</a></li>' for h, t, x in links)
    return f'<div><p class="sf-h">{head}</p><ul>{items}</ul></div>'


EN = (
    '<footer class="site-foot">\n' + CINE + '<div class="sf-wrap">\n<div class="sf-grid">\n'
    f'<div><p class="sf-mark">{MARK}</p><p class="sf-stat">{BARS}Generated live &middot; No signup</p></div>\n'
    + col("Contact", [(MAIL, "Write to Shira &rarr;", "")]) + "\n"
    + col("Channels", [("https://linkedin.com/in/shirasarid", "LinkedIn", OUT),
                       ("https://instagram.com/shira.sarid", "Instagram", OUT),
                       ("https://www.pinterest.com/shirasaridAI/", "Pinterest", OUT),
                       ("https://www.youtube.com/@shira_sarid", "YouTube", OUT),
                       (PODCAST, "CTRL+HUMAN podcast", OUT)]) + "\n"
    + col("Explore", [("/frequencies.html", "Sessions", ""),
                      ("/bands/", "The Science", ""),
                      ("https://shirasarid.substack.com/", "Field Notes", OUT),
                      ("/book.html", "The Book", ""),
                      ("/about.html", "About", "")]) + "\n"
    + col("Legal", [("/privacy.html", "Privacy Policy", ""),
                    ("/accessibility.html", "Accessibility statement", "")]) + "\n"
    '</div>\n<div class="sf-legal"><p>&copy; 2026 ECHO.11 (echo11) by Shira Sarid</p>'
    '<p>Sound for self-care. Not medical advice.</p>' + A11Y_EN + '</div>\n</div>\n</footer>'
)

HE = (
    '<footer class="site-foot">\n' + CINE + '<div class="sf-wrap">\n<div class="sf-grid">\n'
    f'<div><p class="sf-mark" lang="en">{MARK}</p><p class="sf-stat">{BARS}נוצר בזמן אמת &middot; בלי הרשמה</p></div>\n'
    + col("יצירת קשר", [(MAIL, "לכתוב לשירה &larr;", "")]) + "\n"
    + col("ערוצים", [("https://linkedin.com/in/shirasarid", "LinkedIn", OUT),
                     ("https://instagram.com/shira.sarid", "Instagram", OUT),
                     ("https://www.pinterest.com/shirasaridAI/", "Pinterest", OUT),
                     ("https://www.youtube.com/@shira_sarid", "YouTube", OUT),
                     (PODCAST, "Apple Podcasts", OUT)]) + "\n"
    + col("עוד בעברית", [("/he/teder-10hz.html", "תדר 10 הרץ להרגעה", ""),
                         ("/he/teder-40hz.html", "תדר 40 הרץ לריכוז", ""),
                         ("/he/sheina.html", "צלילים לשינה", ""),
                         ("/he/delta-waves.html", "גלי דלתא", ""),
                         ("/he/theta-waves.html", "גלי תטא", ""),
                         ("/he/alpha-waves.html", "גלי אלפא", ""),
                         ("/he/beta-waves.html", "גלי בטא", ""),
                         ("/he/gamma-waves.html", "גלי גמא", ""),
                         ("/he/shnat-rem.html", "שנת REM", "")]) + "\n"
    + col("מידע", [("/privacy.html", "Privacy Policy (English)", ' lang="en"'),
                   ("/accessibility.html", "Accessibility (English)", ' lang="en"'),
                   ("https://shirasarid.substack.com/", "Field Notes (English)", ' lang="en"' + OUT),
                   ("/", "ECHO.11 in English", ' lang="en" hreflang="en"')]) + "\n"
    '</div>\n<div class="sf-legal"><p>&copy; 2026 ECHO.11 (echo11) · שירה שריד</p>'
    '<p>צלילים לטיפוח עצמי. לא ייעוץ רפואי.</p>' + A11Y_HE + '</div>\n</div>\n</footer>'
)


def main():
    changed = 0
    for path in sorted(glob.glob(os.path.join(ROOT, "*.html")) + glob.glob(os.path.join(ROOT, "*", "*.html"))):
        page = open(path, encoding="utf-8").read()
        lang = re.search(r'<html[^>]*\blang="([^"]+)"', page).group(1)
        block = START + "\n" + (HE if lang.startswith("he") else EN) + "\n" + END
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
