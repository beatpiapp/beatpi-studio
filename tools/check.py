#!/usr/bin/env python3
"""Comprueba lo que un cambio puede romper sin que se note: enlaces, idiomas,
datos estructurados, títulos y textos alternativos. `python3 tools/check.py`"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree

WEB = Path(__file__).resolve().parent.parent
SITE = "https://beatpi.app"
bad = []


class Page(HTMLParser):
    def __init__(self, f):
        super().__init__()
        self.links, self.ids, self.alts, self.heads, self.ld, self.meta = [], [], {}, [], [], {}
        self.canonical = self.title = ""
        self._in = None
        self.noalt = 0
        self.feed(f.read_text())

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            self.ids.append(a["id"])
        for k in ("href", "src", "poster", "data-src"):
            if a.get(k):
                self.links.append(a[k])
        if tag == "img" and "alt" not in a:
            self.noalt += 1
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical = a["href"]
        if tag == "link" and a.get("hreflang"):
            self.alts[a["hreflang"]] = a["href"]
        if tag == "meta":
            self.meta[a.get("name") or a.get("property")] = a.get("content")
        if re.fullmatch("h[1-6]", tag):
            self.heads.append(int(tag[1]))
        self._in = "ld" if a.get("type") == "application/ld+json" else tag if tag == "title" else self._in

    def handle_data(self, d):
        if self._in == "ld":
            self.ld.append(json.loads(d))
        if self._in == "title":
            self.title += d

    def handle_endtag(self, tag):
        self._in = None


def file(u):
    p = u.split("#")[0].split("?")[0].removeprefix(SITE)
    f = WEB / p.lstrip("/")
    return f / "index.html" if p.endswith("/") or p == "" else f


pages = {f: Page(f) for f in sorted(WEB.rglob("*.html")) if not {"docs", "tools"} & set(f.relative_to(WEB).parts)}
titles, descs = {}, {}
for f, p in pages.items():
    n = f.relative_to(WEB)
    for u in p.links:
        if u.startswith(("https://", "http://", "mailto:", "data:")) and not u.startswith(SITE):
            continue
        t = f if u.startswith("#") else file(u) if u.startswith(("/", SITE)) else (f.parent / u.split("#")[0]).resolve()
        t = t / "index.html" if t.is_dir() else t
        if not t.exists():
            bad.append(f"{n}: enlace roto {u}")
        elif "#" in u and not u.endswith("#") and t in pages and u.split("#")[1] not in pages[t].ids:
            bad.append(f"{n}: ancla sin destino {u}")
    if len(p.ids) != len(set(p.ids)):
        bad.append(f"{n}: id repetido")
    if p.noalt:
        bad.append(f"{n}: {p.noalt} imágenes sin alt")
    if not p.alts:
        continue
    if set(p.alts) != {"es", "en", "de", "x-default"}:
        bad.append(f"{n}: faltan hreflang")
    for u in p.alts.values():
        if pages[file(u)].alts != p.alts:
            bad.append(f"{n}: hreflang no recíproco con {u}")
    if file(p.canonical) != f:
        bad.append(f"{n}: canonical {p.canonical}")
    if p.heads.count(1) != 1 or any(b - a > 1 for a, b in zip(p.heads, p.heads[1:])):
        bad.append(f"{n}: jerarquía de títulos {p.heads}")
    d = p.meta["description"]
    if len(p.title) > 62 or not 80 <= len(d) <= 162:
        bad.append(f"{n}: título {len(p.title)}, descripción {len(d)}")
    for seen, x in ((titles, p.title), (descs, d)):
        if x in seen:
            bad.append(f"{n}: repetido con {seen[x]}")
        seen[x] = n
    if not p.ld or not file(p.meta["og:image"]).exists():
        bad.append(f"{n}: sin datos estructurados o sin imagen para compartir")
locs = [e.text for e in ElementTree.parse(WEB / "sitemap.xml").iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
bad += [f"sitemap: no existe {u}" for u in locs if not file(u).exists()]
bad += [f"sitemap: falta {p.canonical}" for p in pages.values() if p.alts and p.canonical not in locs]
print("\n".join(bad) or f"{len(pages)} páginas y {len(locs)} direcciones, todo bien")
sys.exit(bool(bad))
