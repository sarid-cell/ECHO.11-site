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
CSS = ('<link rel="stylesheet" href="/assets/css/site-footer.css?v=20261206" media="print" onload="this.media=\'all\'">'
       '<noscript><link rel="stylesheet" href="/assets/css/site-footer.css?v=20261206"></noscript>')
MAIL = "mailto:shirasarid@gmail.com"
PODCAST = "https://podcasts.apple.com/us/podcast/ctrl-human-is-a-podcast-created-by-shira-sarid/id1812866120"
OUT = ' target="_blank" rel="noopener noreferrer"'
BARS = '<span class="sf-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'


def col(head, links):
    items = "".join(f'<li><a href="{h}"{x}>{t}</a></li>' for h, t, x in links)
    return f'<div><p class="sf-h">{head}</p><ul>{items}</ul></div>'


EN = (
    '<footer class="site-foot">\n<div class="sf-wrap">\n<div class="sf-grid">\n'
    f'<div><p class="sf-mark">ECHO.11</p><p class="sf-stat">{BARS}Generated live &middot; No signup</p></div>\n'
    + col("Contact", [(MAIL, "Write to Shira &rarr;", "")]) + "\n"
    + col("Channels", [("https://linkedin.com/in/shirasarid", "LinkedIn", OUT),
                       ("https://instagram.com/shira.sarid", "Instagram", OUT),
                       ("https://www.pinterest.com/shirasaridAI/", "Pinterest", OUT),
                       ("https://www.youtube.com/@shira_sarid", "YouTube", OUT)]) + "\n"
    + col("Explore", [("/frequencies.html", "Sessions", ""),
                      ("/bands/", "The Science", ""),
                      ("https://shirasarid.substack.com/", "Field Notes", OUT),
                      ("/book.html", "The Book", ""),
                      ("/about.html", "About", "")]) + "\n"
    + col("Legal", [("/privacy.html", "Privacy Policy", ""),
                    ("/accessibility.html", "Accessibility", ""),
                    (PODCAST, "CTRL+HUMAN podcast", OUT)]) + "\n"
    '</div>\n<div class="sf-legal"><p>&copy; 2026 ECHO.11 (echo11) by Shira Sarid</p>'
    '<p>Sound for self-care. Not medical advice.</p></div>\n</div>\n</footer>'
)

HE = (
    '<footer class="site-foot">\n<div class="sf-wrap">\n<div class="sf-grid">\n'
    f'<div><p class="sf-mark" lang="en">ECHO.11</p><p class="sf-stat">{BARS}נוצר בזמן אמת &middot; בלי הרשמה</p></div>\n'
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
                   ("/", "ECHO.11 in English", ' lang="en" hreflang="en"')]) + "\n"
    '</div>\n<div class="sf-legal"><p>&copy; 2026 ECHO.11 (echo11) · שירה שריד</p>'
    '<p>צלילים לטיפוח עצמי. לא ייעוץ רפואי.</p></div>\n</div>\n</footer>'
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
