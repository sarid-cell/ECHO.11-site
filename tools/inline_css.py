#!/usr/bin/env python3
"""Inline the small render-blocking stylesheets into every page.

fonts.css, view-transitions.css and quiet-mode.css are tiny (about 10 KB
together) but each one was a separate blocking request before first paint.
Inlining them took first paint on the 10 Hz page from ~1.4 s to ~1.0 s in
Lighthouse (mobile).

The files in assets/css/ stay the single source of truth:
  1. edit assets/css/<name>.css
  2. run:  python3 tools/inline_css.py
Each page holds a <style data-inline="<name>.css"> block that this script
rewrites; on a page that still links the file, the <link> is replaced.
Safe to run any number of times. tools/ is not deployed (.vercelignore).
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAMES = ["fonts.css", "view-transitions.css", "quiet-mode.css", "tokens.css", "expedition.css"]

# Blocks that must come last in <head> so they win the cascade over the
# per-page styles. On first run they are inserted just before </head>.
LAST_IN_HEAD = {"tokens.css"}

# Pages that keep plain <link>s because inlining measured slower there.
# rem-sleep.html: Lighthouse mobile LCP 2.35 s with links vs 2.53 s inlined
# (4 alternating runs each, Nov 2026); every other page measured got faster.
EXCLUDE = {"rem-sleep.html"}


def css_for(name):
    css = (ROOT / "assets" / "css" / name).read_text(encoding="utf-8")
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)           # drop comments
    css = css.replace("url(../fonts/", "url(/assets/fonts/")  # paths from the page, not /assets/css/
    css = "\n".join(line.rstrip() for line in css.splitlines() if line.strip())
    return css


def main():
    blocks = {n: f'<style data-inline="{n}">\n{css_for(n)}\n</style>' for n in NAMES}
    changed = 0
    for page in sorted(ROOT.rglob("*.html")):
        if any(part in ("tools", "node_modules", ".git") for part in page.parts):
            continue
        html = page.read_text(encoding="utf-8")
        new = html
        rel = page.relative_to(ROOT).as_posix()
        for n, block in blocks.items():
            if rel in EXCLUDE:  # undo any inlining, back to a plain link
                if n in LAST_IN_HEAD and f"/assets/css/{n}" not in new:
                    new = new.replace("</head>", f'<link rel="stylesheet" href="/assets/css/{n}">\n</head>', 1)
                new = re.sub(r'<style data-inline="' + re.escape(n) + r'">.*?</style>',
                             lambda m: f'<link rel="stylesheet" href="/assets/css/{n}">', new, count=1, flags=re.S)
                continue
            link = re.compile(r'<link rel="stylesheet" href="/?assets/css/' + re.escape(n) + r'">')
            inline = re.compile(r'<style data-inline="' + re.escape(n) + r'">.*?</style>', re.S)
            if inline.search(new):
                new = inline.sub(lambda m: block, new, count=1)
            elif link.search(new):
                new = link.sub(lambda m: block, new, count=1)
            elif n in LAST_IN_HEAD:
                new = new.replace("</head>", block + "\n</head>", 1)
        if new != html:
            page.write_text(new, encoding="utf-8")
            changed += 1
    print(f"updated {changed} page(s)")


if __name__ == "__main__":
    main()
