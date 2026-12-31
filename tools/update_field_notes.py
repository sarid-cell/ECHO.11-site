#!/usr/bin/env python3
"""Sync the Field Notes cards on both homepages with the latest Substack posts.

Runs daily in GitHub Actions (.github/workflows/field-notes.yml).
Reads the Substack RSS feed, takes the 3 newest posts, saves each cover
as a small WebP in assets/images/notes/, and rewrites only the block
between the FIELD-NOTES markers in index.html and he/index.html. The
section title, the publication name and everything else on the pages sit
outside the markers and are never touched.

Nothing is written until every step has worked, so a failed run leaves the
last valid cards in place. Any failure exits with code 1, which turns the
workflow red. If nothing changed, no file is written, so no commit and no
deploy happen.

Substack often answers 403 to GitHub's servers. That is Substack's choice
and this script does not try to get around it. The fallback is by hand:
edit tools/field-notes-manual.json, then run the workflow with source
"manual" (or run this script with --manual).

Local use:  python3 tools/update_field_notes.py [--feed feed.xml | --manual]
Tests:      python3 tests/field-notes.test.py
"""
import argparse, html, io, json, os, re, sys, time, urllib.error, urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FEED_URL = "https://shirasarid.substack.com/feed"
OVERRIDES = os.path.join(ROOT, "tools", "field-notes-overrides.json")
MANUAL = os.path.join(ROOT, "tools", "field-notes-manual.json")
IMG_DIR = "assets/images/notes"
FALLBACK_IMG = {"image": "assets/images/future-astro-man.webp", "width": 1456, "height": 816}
MAX_POSTS = 3
MAX_BYTES = 150 * 1024          # CLAUDE.md: no image over 150KB
TARGET_BYTES = 90 * 1024        # aim lower: the cards are small
MAX_WIDTH = 1200
START = "<!-- FIELD-NOTES:START (auto-updated from Substack by tools/update_field_notes.py; edit tools/field-notes-overrides.json, not this block) -->"
END = "<!-- FIELD-NOTES:END -->"
UA = {"User-Agent": "echo11-field-notes/1.0 (+https://echo11.app)"}
# The two homepages: same posts, each with its own labels and image prefix.
PAGES = (
    {"file": "index.html", "img": "", "dir": "",
     "latest": "Latest", "essay": "Essay", "read": "Read on Substack"},
    {"file": "he/index.html", "img": "/", "dir": ' dir="auto"',
     "latest": "האחרון", "essay": "מסה", "read": "לקריאה ב-Substack"},
)


class SyncError(Exception):
    """The sync cannot finish; the pages stay as they are."""


RETRY_WAITS = (15, 60)          # seconds between attempts (3 attempts in all)


def fetch(url):
    for wait in RETRY_WAITS + (None,):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError) as err:
            if wait is None:
                raise
            print(f"Fetch failed ({err}); retrying in {wait}s: {url}")
            time.sleep(wait)


def parse_feed(xml_bytes):
    root = ET.fromstring(xml_bytes)
    posts = []
    for item in root.iter("item"):
        title = html.unescape((item.findtext("title") or "").strip())
        link = (item.findtext("link") or "").strip()
        if not title or "/p/" not in link:
            continue  # skip podcasts/notes without a post page
        enc = item.find("enclosure")
        posts.append({
            "title": title,
            "subtitle": html.unescape((item.findtext("description") or "").strip()),
            "url": link.split("?")[0],
            "slug": link.split("/p/")[1].split("?")[0].strip("/"),
            "cover": enc.get("url") if enc is not None and (enc.get("type") or "").startswith("image") else None,
        })
    return posts[:MAX_POSTS]


def override_for(title, overrides):
    t = title.lower()
    for o in overrides:
        if o["match"].lower() in t:
            return o
    return {}


def load_manual(path):
    """Posts written by hand, newest first (see _readme in the file)."""
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    posts = []
    for n, p in enumerate(data.get("posts", []), 1):
        title, url = (p.get("title") or "").strip(), (p.get("url") or "").split("?")[0].strip()
        if not title or not re.fullmatch(r"https://shirasarid\.substack\.com/p/[A-Za-z0-9-]+/?", url):
            raise SyncError(f"Manual post {n} needs a title and a https://shirasarid.substack.com/p/... link")
        posts.append({"title": title, "subtitle": (p.get("subtitle") or "").strip(), "url": url,
                      "slug": url.split("/p/")[1].strip("/"), "cover": None})
    return posts[:MAX_POSTS]


def cover_for(post, new_files):
    """Site path and size of the cover. New covers are only collected in
    new_files (path -> bytes); main() writes them once everything worked."""
    rel = f"{IMG_DIR}/{re.sub(r'[^a-z0-9-]', '', post['slug'].lower())[:80]}.webp"
    path = os.path.join(ROOT, rel)
    if not os.path.exists(path) and not post["cover"]:
        return FALLBACK_IMG["image"], (FALLBACK_IMG["width"], FALLBACK_IMG["height"])
    from PIL import Image
    if os.path.exists(path):
        with Image.open(path) as im:
            return rel, im.size
    im = Image.open(io.BytesIO(fetch(post["cover"]))).convert("RGB")
    if im.width > MAX_WIDTH:
        im = im.resize((MAX_WIDTH, round(im.height * MAX_WIDTH / im.width)), Image.LANCZOS)
    for q in (80, 72, 64, 56, 48, 40):
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6)
        if buf.tell() <= TARGET_BYTES:
            break
    if buf.tell() > MAX_BYTES:
        raise SyncError(f"Cover for {post['slug']} is still over 150KB")
    new_files[path] = buf.getvalue()
    return rel, im.size


def resolve(posts, overrides, new_files):
    """Settle link, picture and alt once per post, so both pages match."""
    out = []
    for post in posts:
        o = override_for(post["title"], overrides)
        if o.get("image"):
            img, size = o["image"], (o["width"], o["height"])
        else:
            img, size = cover_for(post, new_files)
        # auto covers are decorative (empty alt): the title sits right beside them
        out.append({**post, "url": o.get("url", post["url"]), "img": img, "size": size,
                    "alt": o.get("alt", ""), "position": o.get("position")})
    return out


def card(post, i, page):
    w, h = post["size"]
    style = f' style="object-position: {post["position"]}"' if post["position"] else ""
    e = lambda s: html.escape(s, quote=False).replace('"', "&quot;")
    kind = page["latest"] if i == 0 else page["essay"]
    d = page["dir"]
    sub = f'                        <p class="dek"{d}>{e(post["subtitle"])}</p>\n' if post["subtitle"] else ""
    # The whole card is one link: picture, figure label, title, dek, source.
    return (
        f'                    <a class="story"{d} href="{e(post["url"])}" target="_blank" rel="noopener noreferrer">\n'
        f'                        <div class="ph"><img src="{page["img"]}{e(post["img"])}" alt="{e(post["alt"])}" loading="lazy" width="{w}" height="{h}"{style}></div>\n'
        f'                        <p class="figl spec"><span class="dotA" aria-hidden="true"></span>Fig. {i + 1:02d} &middot; {kind}</p>\n'
        f'                        <h3>{e(post["title"])}</h3>\n'
        f'{sub}'
        f'                        <p class="meta spec">{page["read"]} &#8599;</p>\n'
        f'                    </a>\n'
    )


def render(page, posts):
    """(old, new) source of one homepage; only the marked block differs."""
    with open(os.path.join(ROOT, page["file"]), encoding="utf-8", newline="") as f:
        old = f.read()
    if old.count(START) != 1 or old.count(END) != 1 or old.index(START) > old.index(END):
        raise SyncError(f"FIELD-NOTES markers missing or doubled in {page['file']}")
    block = START + "\n" + "\n".join(card(p, i, page) for i, p in enumerate(posts)) + "                    " + END
    return old, old[:old.index(START)] + block + old[old.index(END) + len(END):]


def sync(args):
    if args.manual:
        posts = load_manual(MANUAL)
    else:
        if args.feed:
            with open(args.feed, "rb") as f:
                xml_bytes = f.read()
        else:
            xml_bytes = fetch(FEED_URL)
        posts = parse_feed(xml_bytes)
    if len(posts) < MAX_POSTS:
        raise SyncError(f"Expected {MAX_POSTS} posts, found {len(posts)}")

    with open(OVERRIDES, encoding="utf-8") as f:
        overrides = json.load(f)["posts"]
    files = {}
    posts = resolve(posts, overrides, files)
    for page in PAGES:
        old, new = render(page, posts)
        if new != old:
            files[os.path.join(ROOT, page["file"])] = new.encode("utf-8")
    if not files:
        return "Field Notes already up to date."
    for path, data in files.items():   # covers first, then the pages
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)
    return "Field Notes updated: " + " | ".join(p["title"] for p in posts)


def report(text):
    """Also show the outcome on the workflow run's summary page."""
    print(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
            f.write(text + "\n")


def main():
    ap = argparse.ArgumentParser()
    src = ap.add_mutually_exclusive_group()
    src.add_argument("--feed", help="read the feed from a local file instead of Substack")
    src.add_argument("--manual", action="store_true", help="use tools/field-notes-manual.json")
    args = ap.parse_args()
    try:
        report(sync(args))
    except (SyncError, OSError, ET.ParseError, ValueError, KeyError) as err:   # URLError is an OSError
        print(f"::error title=Field Notes not synced::{type(err).__name__}: {err}")
        report("Field Notes were NOT updated. Both homepages keep their last valid cards.\n"
               "To update by hand: edit tools/field-notes-manual.json, then run this workflow with source \"manual\".")
        sys.exit(1)


if __name__ == "__main__":
    main()
