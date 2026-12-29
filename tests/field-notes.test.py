#!/usr/bin/env python3
"""Field Notes sync: success, unchanged feed, failures, manual fallback, and
the promise that nothing outside the markers is ever rewritten.
Works on a temporary copy and never touches the network.
Run: python3 tests/field-notes.test.py   (needs pillow)"""
import contextlib, io, json, os, shutil, sys, tempfile, unittest, urllib.error
from unittest import mock
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(REPO, "tools"))
import update_field_notes as u

FILES = ("index.html", "he/index.html")


def feed(*names, covers=True):
    enc = '<enclosure url="https://img.test/{0}.png" type="image/png"/>' if covers else ""
    return ("<rss><channel>" + "".join(
        f"<item><title>{n} &amp; co</title><description>About {n}</description>"
        f"<link>https://shirasarid.substack.com/p/{n}?x=1</link>{enc.format(n)}</item>" for n in names)
        + "</channel></rss>").encode()


def png():
    b = io.BytesIO(); Image.new("RGB", (1600, 800), "teal").save(b, "PNG"); return b.getvalue()


def e403(url):
    raise urllib.error.HTTPError(url, 403, "Forbidden", {}, None)


class FieldNotes(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root)
        for f in FILES + ("tools/field-notes-overrides.json", "tools/field-notes-manual.json"):
            os.makedirs(os.path.dirname(os.path.join(self.root, f)), exist_ok=True)
            shutil.copy(os.path.join(REPO, f), os.path.join(self.root, f))
        shutil.copytree(os.path.join(REPO, "assets/images/notes"), os.path.join(self.root, "assets/images/notes"))
        for name, val in (("ROOT", self.root), ("OVERRIDES", self.root + "/tools/field-notes-overrides.json"),
                          ("MANUAL", self.root + "/tools/field-notes-manual.json")):
            p = mock.patch.object(u, name, val); p.start(); self.addCleanup(p.stop)

    def snap(self):
        out = {}
        for d, _, fs in os.walk(self.root):
            for f in fs:
                with open(os.path.join(d, f), "rb") as h:
                    out[os.path.relpath(os.path.join(d, f), self.root)] = h.read()
        return out

    def run_sync(self, *argv, answer=None):
        """Exit code and output of one run; answer(url) stands in for the network."""
        out, code = io.StringIO(), 0
        with mock.patch.object(sys, "argv", ["x", *argv]), mock.patch.object(u, "fetch", answer or e403), \
                mock.patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": ""}), contextlib.redirect_stdout(out):
            try:
                u.main()
            except SystemExit as x:
                code = x.code
        return code, out.getvalue()

    def web(self, xml):
        return lambda url: xml if url == u.FEED_URL else png()

    def assert_failed_untouched(self, answer=None, *argv):
        before = self.snap()
        code, out = self.run_sync(*argv, answer=answer)
        self.assertEqual(code, 1)
        self.assertIn("::error", out)
        self.assertIn("NOT updated", out)
        self.assertEqual(self.snap(), before)

    def test_success_updates_both_pages_and_only_the_block(self):
        before = self.snap()
        code, out = self.run_sync(answer=self.web(feed("a1", "b2", "c3", "d4")))
        self.assertEqual(code, 0, out)
        after = self.snap()
        for f in FILES:
            o, n = before[f].decode(), after[f].decode()
            for cut in (lambda s: s.split(u.START)[0], lambda s: s.split(u.END)[1]):
                self.assertEqual(cut(o), cut(n), f)
            block = n.split(u.START)[1].split(u.END)[0]
            self.assertEqual(block.count('class="story"'), 3)
            self.assertLess(block.index("/p/a1"), block.index("/p/b2"))
            self.assertNotIn("d4", block)
            self.assertIn("a1 &amp; co", block)
        en, he = (after[f].decode().split(u.START)[1] for f in FILES)
        self.assertIn('src="assets/images/notes/a1.webp"', en)
        self.assertIn("Read on Substack", en)
        self.assertIn('src="/assets/images/notes/a1.webp"', he)
        self.assertIn('class="story" dir="auto"', he)
        self.assertIn("לקריאה ב-Substack", he)
        self.assertLessEqual(len(after["assets/images/notes/a1.webp"]), u.MAX_BYTES)

    def test_branding_survives_a_sync(self):
        self.run_sync(answer=self.web(feed("a1", "b2", "c3")))
        after = self.snap()
        for f in FILES:
            page = after[f].decode()
            outside = page.split(u.START)[0] + page.split(u.END)[1]
            for text in ("Field Notes", "The Human Anchor", "Orion"):
                self.assertIn(text, outside, f)
        self.assertIn("Created by Shira Sarid", after["index.html"].decode())
        self.assertIn("יצרה: שירה שריד", after["he/index.html"].decode())

    def test_unchanged_feed_writes_nothing(self):
        self.run_sync(answer=self.web(feed("a1", "b2", "c3")))
        before = self.snap()
        code, out = self.run_sync(answer=self.web(feed("a1", "b2", "c3")))
        self.assertEqual((code, self.snap()), (0, before))
        self.assertIn("already up to date", out)

    def test_403_fails_and_keeps_pages(self):
        self.assert_failed_untouched()

    def test_cover_403_writes_nothing_at_all(self):
        xml = feed("a1", "b2", "c3")
        self.assert_failed_untouched(lambda url: xml if url == u.FEED_URL else png() if "a1" in url else e403(url))

    def test_block_page_instead_of_feed_fails(self):
        self.assert_failed_untouched(lambda url: b"<!DOCTYPE html><p>Just a moment<br>")

    def test_empty_or_short_feed_fails(self):
        self.assert_failed_untouched(self.web(feed()))
        self.assert_failed_untouched(self.web(feed("a1", "b2")))

    def test_missing_marker_in_one_page_changes_neither(self):
        path = os.path.join(self.root, "he/index.html")
        with open(path, encoding="utf-8") as f: s = f.read()
        with open(path, "w", encoding="utf-8") as f: f.write(s.replace(u.END, ""))
        self.assert_failed_untouched(self.web(feed("a1", "b2", "c3")))

    def test_manual_needs_no_network(self):
        code, out = self.run_sync("--manual")
        self.assertEqual(code, 0, out)
        with open(u.MANUAL, encoding="utf-8") as f: url = json.load(f)["posts"][0]["url"]
        for f in FILES:
            self.assertIn(url, self.snap()[f].decode())

    def test_manual_with_bad_link_fails(self):
        with open(u.MANUAL, "w") as f:
            json.dump({"posts": [{"title": "x", "url": "https://example.com/p/x"}] * 3}, f)
        self.assert_failed_untouched(None, "--manual")

    def test_real_fetch_retries_then_raises(self):
        err = urllib.error.HTTPError(u.FEED_URL, 403, "Forbidden", {}, None)
        with mock.patch("urllib.request.urlopen", side_effect=err) as op, mock.patch("time.sleep"), \
                contextlib.redirect_stdout(io.StringIO()), self.assertRaises(urllib.error.HTTPError):
            u.fetch(u.FEED_URL)
        self.assertEqual(op.call_count, 3)


if __name__ == "__main__":
    unittest.main()
