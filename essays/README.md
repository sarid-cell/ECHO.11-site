# essays/ — drafts, not published

These files are kept for reference only. They are **not deployed** (`essays/` is in `.vercelignore`),
so none of them has a public URL on echo11.app.

| File | What it is |
|---|---|
| `index.html` | An early on-site "Field Notes" index, replaced by the Field Notes section on the homepage, which reads from Substack. |
| `ghost-in-the-machine.html` | Draft essay. Still marked `PUBLICATION-DATE`. |
| `unlimited-tools.html` | Draft essay. Still marked `PUBLICATION-DATE`. |
| `substack-analytics.html` | Empty template (`ESSAY TITLE`). |

Field Notes are published on Substack (shirasarid.substack.com). The homepage list is
updated by `tools/update_field_notes.py` (daily GitHub Action).

Checked before hiding them (Dec 2026): all four were `noindex`, not in `sitemap.xml`,
not linked from any page, and none ever appeared in Google Search Console.

To publish one on the site later: remove `essays/` from `.vercelignore`, give the page a real
date, title, canonical, JSON-LD and a sitemap entry, and link it from the homepage.
