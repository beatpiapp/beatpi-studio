#!/usr/bin/env python3
"""Genera las páginas de beatpi.app: una por idioma, con todo el texto en el HTML.

    python3 tools/build.py

Español en la raíz, inglés en /en/ y alemán en /de/. Los textos están en
tools/content.py; las armas, zonas, jefes y personajes de KnifePi, en
knifepi/data.js (lo genera tools/make_web.py del repositorio de KnifePi).
Las páginas de privacidad y términos y /beatpi/b/ se editan a mano."""
import hashlib
import html
import json
import re
import struct
import subprocess
from datetime import date
from pathlib import Path
from urllib.parse import quote

from content import ALT, BEAT, GAMES, HOME, KP, MAIL, PLAY, UI

WEB = Path(__file__).resolve().parent.parent
SITE = "https://beatpi.app"
LANGS = ["es", "en", "de"]
LOCALE = ["es_ES", "en_US", "de_DE"]
SLUGS = list(GAMES)
e = html.escape
KPD = (WEB / "knifepi/data.js").read_text()
KPD = json.loads(KPD[KPD.index("window.KP = ") + 12:].rstrip().rstrip(";"))
SHOT_LANGS = {"knifepi": LANGS, "endlessdrill": ["es", "en"], "beatpi": ["es", "en"], "supermarket": ["es", "en"], "turretpi": None}


def path(slug, i):
    return ("" if i == 0 else f"/{LANGS[i]}") + (f"/{slug}/" if slug else "/")


def v(f):
    """Dirección con un código de su contenido: un móvil nunca mezcla versiones."""
    return f"{f}?v={hashlib.md5((WEB / f.lstrip('/')).read_bytes()).hexdigest()[:8]}"


def webp_size(f):
    b = (WEB / f.lstrip("/")).read_bytes()
    if b[12:16] == b"VP8 ":
        w, h = struct.unpack("<HH", b[26:30])
        return w & 0x3FFF, h & 0x3FFF
    if b[12:16] == b"VP8L":
        n = struct.unpack("<I", b[21:25])[0]
        return (n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1
    return 1 + int.from_bytes(b[24:27], "little"), 1 + int.from_bytes(b[27:30], "little")


def img(src, alt, lazy=True, cls=""):
    w, h = webp_size(src)
    load = ' loading="lazy" decoding="async"' if lazy else ""
    return f'<img src="{src}" alt="{e(alt)}" width="{w}" height="{h}"{load}{f" class={cls}" if cls else ""}>'


def og(slug, i):
    if not slug:
        return "/img/og/home.jpg"
    for c in (f"/img/og/{slug}-{LANGS[i]}.jpg", f"/img/og/{slug}-en.jpg", f"/img/og/{slug}.jpg"):
        if (WEB / c.lstrip("/")).exists():
            return c


def store(slug, i, campaign):
    ref = quote(f"utm_source=beatpi.app&utm_medium=web&utm_campaign={campaign}", safe="")
    return e(f"https://play.google.com/store/apps/details?id={PLAY[slug]}&hl={LANGS[i]}&referrer={ref}")


def cta(slug, i, campaign):
    if slug in PLAY:
        return f'<a class="btn" href="{store(slug, i, campaign)}" rel="noopener"><svg width="16" height="18" viewBox="0 0 8 9" aria-hidden="true"><path d="M0 0h2v1h2v1h2v1h2v3H6v1H4v1H2v1H0z"/></svg>{e(UI["play"][i])}</a>'
    return f'<span class="btn soon">{e(UI["soon"][i])}</span>'


def video(src, poster, label, cls=""):
    w, h = webp_size(poster)
    return f'<video class="loop {cls}" muted loop playsinline preload="none" poster="{poster}" width="{w}" height="{h}" data-src="{src}" aria-label="{e(label)}"></video>'


def legal(slug, kind, i):
    f = WEB / slug / kind / "index.html"
    t = f.read_text()
    has = lambda l: re.search(rf'id="?{l}"?[ >]', t)
    a = LANGS[i] if has(LANGS[i]) else ("en" if i and has("en") else "")
    return f"/{slug}/{kind}/" + (f"#{a}" if a and i else "")


def ld(slug, i):
    url = SITE + path(slug, i)
    org = {"@type": "Organization", "@id": f"{SITE}/#studio", "name": "BeatPi", "url": f"{SITE}/", "email": MAIL,
           "logo": {"@type": "ImageObject", "url": f"{SITE}/img/studio-512.png", "width": 512, "height": 512},
           "sameAs": ["https://play.google.com/store/apps/developer?id=beatPi"]}
    if not slug:
        g = [org | {"description": UI["about"][i]},
             {"@type": "WebSite", "@id": f"{SITE}/#web", "url": f"{SITE}/", "name": "BeatPi", "publisher": {"@id": f"{SITE}/#studio"}, "inLanguage": LANGS},
             {"@type": "CollectionPage", "@id": url, "url": url, "name": HOME["title"][i], "description": HOME["desc"][i], "inLanguage": LANGS[i], "isPartOf": {"@id": f"{SITE}/#web"},
              "mainEntity": {"@type": "ItemList", "itemListElement": [{"@type": "ListItem", "position": n + 1, "url": SITE + path(s, i), "name": GAMES[s]["full"][i]} for n, s in enumerate(SLUGS)]}}]
    else:
        d = GAMES[slug]
        kind, genres, langs = d["schema"]
        app = {"@type": ["VideoGame", "MobileApplication"] if kind == "VideoGame" else "MobileApplication", "@id": f"{SITE}/{slug}/#app", "name": d["full"][i], "alternateName": d["name"],
               "url": url, "description": d["desc"][i], "image": SITE + og(slug, i), "operatingSystem": "Android", "inLanguage": langs,
               "applicationCategory": "GameApplication" if kind == "VideoGame" else "MultimediaApplication",
               "author": {"@id": f"{SITE}/#studio"}, "publisher": {"@id": f"{SITE}/#studio"}}
        shots = shot_list(slug, i)
        app["screenshot"] = [SITE + s for s, _ in shots[:4]]
        if kind == "VideoGame":
            app |= {"genre": genres, "gamePlatform": "Android", "playMode": "SinglePlayer"}
        if slug in PLAY:
            link = f"https://play.google.com/store/apps/details?id={PLAY[slug]}"
            app |= {"offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR", "availability": "https://schema.org/InStock", "url": link}, "installUrl": link, "sameAs": [link]}
        g = [app, org, {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "BeatPi", "item": SITE + path("", i)}, {"@type": "ListItem", "position": 2, "name": d["name"], "item": url}]}]
        if slug == "beatpi":
            l = "es" if i == 0 else "en"
            g.append({"@type": "VideoObject", "name": d["full"][i], "description": d["tag"][i], "thumbnailUrl": f"{SITE}/beatpi/video/{l}.webp", "uploadDate": "2026-12-24T00:00:00+01:00", "duration": "PT30S", "contentUrl": f"{SITE}/beatpi/video/{l}.mp4", "inLanguage": l})
    return json.dumps({"@context": "https://schema.org", "@graph": g}, ensure_ascii=False).replace("</", "<\\/")


def head(slug, i, title, desc, extra=""):
    alts = "".join(f'<link rel="alternate" hreflang="{l}" href="{SITE}{path(slug, k)}">\n' for k, l in enumerate(LANGS))
    alts += f'<link rel="alternate" hreflang="x-default" href="{SITE}{path(slug, 1)}">'
    o = SITE + og(slug, i)
    icon = f"/{slug}/img/icon.png" if slug else "/img/studio-192.png"
    return f"""<!doctype html>
<html lang="{LANGS[i]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{SITE}{path(slug, i)}">
{alts}
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta name="theme-color" content="#0b0d1a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BeatPi">
<meta property="og:url" content="{SITE}{path(slug, i)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{o}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(GAMES[slug]['full'][i] if slug else 'BeatPi')}">
<meta property="og:locale" content="{LOCALE[i]}">
{"".join(f'<meta property="og:locale:alternate" content="{x}">' for k, x in enumerate(LOCALE) if k != i)}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="{icon}" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="{icon if slug else '/img/studio-180.png'}">
<link rel="preload" href="/fonts/turretpi-start.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
{extra}<link rel="stylesheet" href="{v('/site.css')}">
<script type="application/ld+json">{ld(slug, i)}</script>
</head>
"""


def top(slug, i, nav):
    links = "".join(f'<a href="{h}">{e(t)}</a>' for h, t in nav)
    langs = "".join(f'<a href="{path(slug, k)}" hreflang="{l}" lang="{l}"{" aria-current=true" if k == i else ""}>{l.upper()}</a>' for k, l in enumerate(LANGS))
    return f"""<a class="skip" href="#main">{e(UI['skip'][i])}</a>
<header class="top"><a class="brand" href="{path('', i)}" aria-label="BeatPi: {e(UI['home'][i])}"><img src="/img/logo.svg" alt="" width="30" height="30"><span>BEATPI</span></a>
<nav class="nav" aria-label="{e(UI['games'][i])}">{links}</nav>
<nav class="langs" aria-label="{e(UI['lang'][i])}">{langs}</nav></header>
"""


def foot(i, scripts):
    col = lambda t, items: f'<div><h2>{e(t)}</h2><ul>{"".join(f"<li><a href={chr(34)}{h}{chr(34)}>{e(n)}</a></li>" for h, n in items)}</ul></div>'
    return f"""<footer class="foot"><div class="wrap foot-grid">
<div><a class="brand" href="{path('', i)}"><img src="/img/logo.svg" alt="" width="30" height="30" loading="lazy"><span>BEATPI</span></a><p>{e(UI['about'][i])}</p><p><a href="mailto:{MAIL}">{MAIL}</a></p></div>
{col(UI['games'][i], [(path(s, i), GAMES[s]['name']) for s in SLUGS])}
{col(UI['privacy'][i], [(legal(s, 'privacy', i), GAMES[s]['name']) for s in SLUGS])}
{col(UI['terms'][i], [(legal(s, 'terms', i), GAMES[s]['name']) for s in SLUGS])}
</div><p class="wrap legal">© {date.today().year} BeatPi. {e(UI['tm'][i])}</p></footer>
{"".join(f'<script src="{v(s)}" defer></script>' for s in ["/js/site.js"] + scripts)}
</body>
</html>
"""


def stats(slug, i):
    return '<dl class="stats">' + "".join(f"<div><dt>{e(t[i])}</dt><dd>{e(n.replace(' ', chr(160)))}</dd></div>" for n, t in GAMES[slug]["stats"]) + "</dl>"


def beat(i):
    b = {k: x[i] for k, x in BEAT.items()}
    cols = ["#F2A65E", "#FF7D93", "#9DF0C4", "#B6A2FF", "#FFD36E", "#7FE3F0"]
    snd = "".join(f'<button type="button" data-slot="{n}" aria-pressed="{str(n == 0).lower()}" style="--c:{cols[n]}">{e(s)}</button>' for n, s in enumerate(b["sounds"]))
    tpl = "".join(f'<button type="button" data-tpl="{n}" aria-pressed="{str(n == 0).lower()}">{e(s)}</button>' for n, s in enumerate(b["tpl"]))
    return f"""<div class="beat" data-play="{e(b['listen'])}" data-pause="{e(b['pause'])}">
<canvas id="beat" width="800" height="800" role="img" aria-label="{e(b['board'])}"></canvas>
<div class="beat-ui"><p class="beat-hint">{e(b['hint'])}</p>
<div class="chips" role="group" aria-label="{e(b['template'])}">{tpl}</div>
<div class="chips snd" role="group" aria-label="{e(b['sound'])}">{snd}</div>
<div class="beat-go"><button type="button" class="btn" id="beat-play">{e(b['listen'])}</button><button type="button" class="btn ghost" id="beat-clear">{e(b['clear'])}</button></div>
<a class="beat-open" id="beat-open" href="/beatpi/b/">{e(b['open'])}</a></div></div>"""


def home(i):
    H = HOME
    nav = [(path(s, i), GAMES[s]["name"] if s != "supermarket" else "Supermarket") for s in SLUGS] + [("#studio", UI["studio"][i])]
    dock = "".join(f'<a href="#{s}" aria-label="{e(GAMES[s]["name"])}"><img src="/{s}/img/icon.webp" alt="" width="64" height="64"><span>{e(GAMES[s]["name"] if s != "supermarket" else "Supermarket")}</span></a>' for s in SLUGS)

    def copy(slug, extra=""):
        t, p = H["band"][slug]
        d = GAMES[slug]
        more = UI["more_app" if slug == "beatpi" else "more"][i]
        return f"""<div class="copy"><p class="logo-t">{logo(slug)}</p><h2>{e(t[i])}</h2>
<p>{e(p[i])}</p>{extra}<div class="ctas">{cta(slug, i, 'home')}<a class="btn ghost" href="{path(slug, i)}">{e(more)}</a></div></div>"""

    sm = "es" if i == 0 else "en"
    bands = f"""
<section class="band w-knifepi" id="knifepi"><div class="wrap duo">
<div class="phones">{video('/knifepi/video/mil.mp4', '/knifepi/video/mil.webp', KP['clips'][1][1][i], 'back')}{video('/knifepi/video/horda.mp4', '/knifepi/video/horda.webp', KP['clips'][0][1][i])}</div>
{copy('knifepi', stats('knifepi', i))}</div></section>
<section class="band w-turretpi stage" id="turretpi"><canvas id="sim" aria-hidden="true"></canvas><div class="wrap low">{copy('turretpi', stats('turretpi', i))}</div></section>
<section class="band w-supermarket" id="supermarket"><div class="wrap duo flip">{copy('supermarket')}
<div class="hero-shot">{img(f'/supermarket/img/shots/{sm}/1.webp', ALT['supermarket'][0][i])}</div></div></section>
<section class="band w-endlessdrill stage" id="endlessdrill"><canvas id="drill" aria-hidden="true"></canvas><div class="wrap">{copy('endlessdrill', stats('endlessdrill', i))}</div></section>
<section class="band w-beatpi" id="beatpi"><div class="wrap duo">{beat(i)}{copy('beatpi')}</div></section>"""
    pillars = "".join(f"<div><h3>{e(t[i])}</h3><p>{e(p[i])}</p></div>" for t, p in H["pillars"])
    return head("", i, H["title"][i], H["desc"][i], '<link rel="preload" as="image" href="/img/city-wind.webp">\n') + f"""<body class="home">
{top('', i, nav)}<script>{(WEB / 'js/intro.js').read_text()}</script>
<main id="main">
<section class="sky"><canvas id="city" aria-hidden="true"></canvas><button type="button" id="moon" aria-label="{e(H['moon'][i])}"></button>
<div class="sky-in"><p class="word" aria-hidden="true">BEAT<b>PI</b></p><h1>{e(H['h1'][i])}</h1><p class="lead">{e(H['lead'][i])}</p>
<div class="ctas"><a class="btn" href="#knifepi">{e(H['cta'][i])}</a><a class="btn ghost" href="{store('knifepi', i, 'home_hero')}" rel="noopener">{e(H['cta2'][i])}</a></div></div>
<p class="kills" aria-hidden="true"><b id="kills">0</b> <span>{e(H['hint'][i])}</span></p></section>
<nav class="dock" aria-label="{e(UI['games'][i])}">{dock}</nav>
{bands}
<section class="band w-studio" id="studio"><div class="wrap"><div class="split"><h2>{e(H['studio_t'][i])}</h2><p>{e(H['studio_p'][i])}</p></div><div class="three">{pillars}</div>
<div class="mail"><div><h2>{e(H['contact_t'][i])}</h2><p>{e(H['contact_p'][i])}</p></div><a class="btn" href="mailto:{MAIL}">{MAIL}</a></div></div></section>
</main>
<aside class="depth" aria-hidden="true"><i></i><b>0 km</b></aside>
""" + foot(i, ["/knifepi/sprites.js", "/js/home.js", "/turretpi/sim.js", "/endlessdrill/drill.js", "/js/beat.js"])


def logo(slug):
    return {"knifepi": "KNIFEPI", "turretpi": "TURRETPI", "supermarket": "SUPERMARKET<br>CROWD TYCOON", "endlessdrill": "ENDLESS DRILL", "beatpi": "beat<b>π</b>"}[slug]


def shot_list(slug, i):
    ls = SHOT_LANGS[slug]
    d = f"/{slug}/img/shots/" + ("" if ls is None else (LANGS[i] if LANGS[i] in ls else "en") + "/")
    return [(f"{d}{n + 1}.webp", a[i]) for n, a in enumerate(ALT[slug])]


def rail(slug, i):
    btn = lambda n, t: f'<button type="button" class="arrow" data-go="{n}" aria-label="{e(t[i])}" hidden><svg width="20" height="28" viewBox="0 0 5 7" aria-hidden="true"><path d="M0 0h2v1h1v1h1v1h1v1H4v1H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z"/></svg></button>'
    arrows = btn(-1, ("Anterior", "Previous", "Zurück")) + btn(1, ("Siguiente", "Next", "Weiter"))
    return f'<section class="reel" aria-label="{e(UI["shots"][i])}"><div class="rail" tabindex="0" role="group" aria-label="{e(UI["shots"][i])}">' + "".join(f"<figure>{img(s, a, n > 3)}</figure>" for n, (s, a) in enumerate(shot_list(slug, i))) + f"</div>{arrows}</section>"


def feats(d, i):
    return f'<section class="band"><div class="wrap"><h2>{e(d["h2"][i])}</h2><div class="feats">' + "".join(f"<div><h3>{e(t[i])}</h3><p>{e(p[i])}</p></div>" for t, p in d["feats"]) + "</div></div></section>"


def tail(slug, i):
    d = GAMES[slug]
    faq = "".join(f"<details{' open' if n == 0 else ''}><summary><h3>{e(q[i])}</h3></summary><p>{e(a[i])}</p></details>" for n, (q, a) in enumerate(d["faq"]))
    more = "".join(f'<a href="{path(s, i)}"><img src="/{s}/img/icon.webp" alt="" width="96" height="96" loading="lazy"><b>{e(GAMES[s]["name"])}</b><span>{e(GAMES[s]["genre"][i])}</span></a>' for s in SLUGS if s != slug)
    return f"""<section class="band alt"><div class="wrap split"><h2>{e(UI['faq'][i])}</h2><div class="faq">{faq}</div></div></section>
<section class="band end"><div class="wrap"><p class="big-tag">{e(KP['final'][i] if slug == 'knifepi' else d['tag'][i])}</p><div class="ctas mid">{cta(slug, i, slug + '_end')}</div>
<h2 class="others">{e(UI['others'][i])}</h2><div class="more">{more}</div></div></section>
</main>
"""


def kp_body(i):
    l = LANGS[i]
    n3 = lambda o: e(o[l])
    sp = lambda s, w, h, s2="": f'<canvas data-s="{s}"{f" data-s2={s2}" if s2 else ""} width="{w}" height="{h}" aria-hidden="true"></canvas>'
    clips = "".join(f"<figure>{video(f'/knifepi/video/{c}.mp4', f'/knifepi/video/{c}.webp', t[i])}<figcaption>{e(t[i])}</figcaption></figure>" for c, t in KP["clips"])
    zones = "".join(f'<li data-floor="{z["floor"]}"><h3>{n3(z["name"])}</h3><p>{n3(z["desc"])}</p></li>' for z in KPD["zones"])
    # todos los jefes a la misma escala, como en el juego: se dibujan a x3 y se ven a x1,5
    def boss(b):
        w, h = KPD["sprites"][b["sprite"]][2:]
        big = ' class="big"' if w > 100 else ""
        cv = sp(b["sprite"], w * 3, h * 3).replace("<canvas ", f'<canvas style="width:{w * 1.5:g}px" ')
        return f'<li{big}>{cv}<h3>{n3(b["name"])}</h3></li>'
    bosses = "".join(map(boss, KPD["bosses"]))
    arms = lambda k: "".join(f'<li>{sp(w["icon"], 60, 60).replace("<canvas ", '<canvas data-k="2" ')}{n3(w["name"])}</li>' for w in KPD[k])
    heroes = "".join(f'<li>{sp(h["sprite"] + "_idle_r_0", 72, 88, h["sprite"] + "_idle_r_1")}<div><h3>{n3(h["name"])}</h3><p>{n3(h["desc"])}</p></div></li>' for h in KPD["heroes"])
    radio = "".join(f"<p>{n3(r)}</p>" for r in KPD["radio"])
    return f"""<section class="band"><div class="wrap"><div class="split"><h2>{e(KP['clips_t'][i])}</h2><p>{e(KP['clips_p'][i])}</p></div><div class="clips">{clips}</div></div></section>
{rail('knifepi', i)}
<section class="band alt" id="zonas"><div class="wrap split"><div class="radio"><h2>{e(KP['radio_t'][i])}</h2><blockquote>{radio}</blockquote></div><div><h2>{e(KP['zones_t'][i])}</h2><ol class="zones">{zones}</ol></div></div></section>
<section class="band" id="jefes"><div class="wrap"><h2>{e(KP['bosses_t'][i])}</h2><ul class="bosses">{bosses}</ul></div></section>
<section class="band alt" id="armas"><div class="wrap"><h2>{e(KP['arms_t'][i])}</h2><h3>{e(KP['melee'][i])}</h3><ul class="arms">{arms('weapons')}</ul><h3>{e(KP['guns'][i])}</h3><ul class="arms">{arms('guns')}</ul></div></section>
<section class="band" id="personajes"><div class="wrap"><h2>{e(KP['heroes_t'][i])}</h2><ul class="heroes">{heroes}</ul></div></section>
"""


def game(slug, i):
    d = GAMES[slug]
    nav = [(path(s, i), GAMES[s]["name"] if s != "supermarket" else "Supermarket") for s in SLUGS]
    scripts, media, body = [], "", ""
    if slug == "knifepi":
        scripts = ["/knifepi/sprites.js", "/knifepi/ciudad.js", "/knifepi/site.js"]
        media = f'<canvas id="horde" aria-label="{e(KP["canvas"][i])}" role="img"></canvas>'
        sub = '<nav class="sub">' + "".join(f'<a href="#{h}">{e(t[i])}</a>' for h, t in KP["nav"]) + "</nav>"
        body = sub + kp_body(i)
    elif slug == "turretpi":
        scripts = ["/turretpi/sim.js"]
        media = '<canvas id="sim" aria-hidden="true"></canvas>'
        zones = "".join(f"<li><h3>{e(z[i])}</h3><p>{e(b[i])}</p></li>" for z, b in d["zones"])
        body = rail(slug, i) + feats(d, i) + f'<section class="band alt"><div class="wrap split"><h2>{e(d["zones_t"][i])}</h2><ol class="zones">{zones}</ol></div></section>'
    elif slug == "endlessdrill":
        scripts = ["/endlessdrill/drill.js"]
        media = '<canvas id="drill" aria-hidden="true"></canvas>'
        jw = "".join(f"<li>{img(f'/endlessdrill/img/joyas/{n + 1}.webp', t[i])}<h3>{e(t[i])}</h3><p>{e(p[i])}</p></li>" for n, (t, p) in enumerate(d["jw"]))
        body = rail(slug, i) + feats(d, i) + f'<section class="band alt"><div class="wrap"><div class="split"><h2>{e(d["jw_t"][i])}</h2><p>{e(d["jw_p"][i])}</p></div><ol class="jw">{jw}</ol></div></section>'
    elif slug == "supermarket":
        sm = "es" if i == 0 else "en"
        media = f'<div class="hero-shot">{img(f"/supermarket/img/shots/{sm}/1.webp", ALT[slug][0][i], False)}</div>'
        body = rail(slug, i) + feats(d, i)
    else:
        scripts = ["/js/beat.js"]
        l = "es" if i == 0 else "en"
        media = beat(i)
        w, h = webp_size(f"/beatpi/video/{l}.webp")
        body = rail(slug, i) + feats(d, i) + f'<section class="band alt"><div class="wrap"><video class="film" controls playsinline preload="none" poster="/beatpi/video/{l}.webp" width="{w}" height="{h}" src="/beatpi/video/{l}.mp4" aria-label="{e(d["full"][i])}"></video></div></section>'
    full = d["full"][i]
    rest = full.split(":", 1)[1].strip() if ":" in full else ""
    h1 = f'<h1><span class="logo-t">{logo(slug)}</span>{f"<span class=h1-sub>{e(rest)}</span>" if rest else f"<span class=h1-sub>{e(d["genre"][i])}</span>"}</h1>'
    hud = f'<p class="kills" aria-hidden="true"><b id="kills">0</b> <span>{e(KP["hint"][i])}</span></p>' if slug == "knifepi" else ""
    split = slug in ("beatpi", "supermarket")
    text = f'<div class="hero-t">{h1}<p class="lead">{e(d["tag"][i])}</p><div class="ctas">{cta(slug, i, slug + "_hero")}</div></div>'
    hero = f'<section class="hero {"side" if split else "over"}"><div class="wrap">{text}{media}</div></section>' if split else f'<section class="hero over">{media}<div class="wrap">{text}</div>{hud}</section>'
    return head(slug, i, d["title"][i], d["desc"][i]) + f"""<body class="page w-{slug}">
{top(slug, i, nav)}<main id="main">
{hero}{stats(slug, i)}
{body}{tail(slug, i)}""" + foot(i, scripts)


def lastmod(f):
    """Fecha del último cambio real: hoy si el archivo tiene cambios sin guardar en git."""
    r = lambda *a: subprocess.run(["git", "-C", str(WEB), *a], capture_output=True, text=True).stdout.strip()
    return date.today().isoformat() if r("status", "--porcelain", "--", f) else r("log", "-1", "--format=%cs", "--", f) or date.today().isoformat()


def sitemap():
    out = []
    for slug in [""] + SLUGS:
        for i in range(3):
            f = path(slug, i).lstrip("/") + "index.html"
            alts = "".join(f'<xhtml:link rel="alternate" hreflang="{l}" href="{SITE}{path(slug, k)}"/>' for k, l in enumerate(LANGS))
            alts += f'<xhtml:link rel="alternate" hreflang="x-default" href="{SITE}{path(slug, 1)}"/>'
            pics = [og(slug, i)] + ([s for s, _ in shot_list(slug, i)] if slug else [])
            pics = "".join(f"<image:image><image:loc>{SITE}{p}</image:loc></image:image>" for p in pics)
            out.append(f"<url><loc>{SITE}{path(slug, i)}</loc><lastmod>{lastmod(f)}</lastmod>{alts}{pics}</url>")
    for slug in SLUGS:
        for k in ("privacy", "terms"):
            out.append(f"<url><loc>{SITE}/{slug}/{k}/</loc><lastmod>{lastmod(f'{slug}/{k}/index.html')}</lastmod></url>")
    ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'
    (WEB / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset {ns}>\n' + "\n".join(out) + "\n</urlset>\n")


def main():
    need = {"sprites": KPD["sprites"], "bosses": [b["sprite"] for b in KPD["bosses"] if KPD["sprites"][b["sprite"]][3] <= 110]}  # la Reina Zombi taparía el titular de la portada
    (WEB / "knifepi/sprites.js").write_text("// Lo genera tools/build.py desde data.js.\nwindow.KP=" + json.dumps(need, separators=(",", ":")) + ";\n")
    for i in range(3):
        for slug in [""] + SLUGS:
            f = WEB / path(slug, i).lstrip("/") / "index.html"
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(home(i) if not slug else game(slug, i))
    p404 = WEB / "404.html"
    p404.write_text(re.sub(r'/site\.css\?v=\w+', lambda _: v("/site.css"), p404.read_text()))
    sitemap()
    print("18 páginas y sitemap.xml")


if __name__ == "__main__":
    main()
