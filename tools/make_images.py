#!/usr/bin/env python3
"""Imágenes de la web desde los repositorios de los juegos (clonados junto a este).

    python3 tools/make_images.py [carpeta donde están los repositorios]

Genera las capturas en WebP, los fondos y las tarjetas de 1200x630 para redes.
Después, `python3 tools/build.py`."""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

WEB = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else WEB.parent
find = lambda n: next(p for p in SRC.iterdir() if p.name.lower() == n)
KP, BP, ED, TP, SM = map(find, ("knifepi", "beatpi", "endlessdrill", "towerdefense", "crowd"))


def shot(src, out, w, q=80):
    im = Image.open(src).convert("RGB")
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    out = WEB / out
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, quality=q, method=6)


def card(src, out):
    """1200x630: el gráfico entero sobre una ampliación desenfocada de sí mismo."""
    im = Image.open(src).convert("RGB")
    bg = im.resize((1291, 630), Image.LANCZOS).crop((45, 0, 1245, 630)).filter(ImageFilter.GaussianBlur(24))
    fg = im.resize((1200, round(im.height * 1200 / im.width)), Image.LANCZOS)
    bg.paste(fg, (0, (630 - fg.height) // 2))
    out = WEB / out
    out.parent.mkdir(parents=True, exist_ok=True)
    bg.save(out, quality=86, optimize=True, progressive=True)


for lang, sub in (("es", "."), ("en", "en"), ("de", "de")):
    for i, p in enumerate(sorted((KP / "store/promo" / sub).glob("0*.png")), 1):
        shot(p, f"knifepi/img/shots/{lang}/{i}.webp", 480)
    card(KP / f"store/promo/feature_graphic{'' if lang == 'es' else '_' + lang}.png", f"img/og/knifepi-{lang}.jpg")
for lang, d in (("es", ED / "store/capturas"), ("en", ED / "store/en/screenshots")):
    for i, p in enumerate(sorted(d.glob("0*.png")), 1):
        shot(p, f"endlessdrill/img/shots/{lang}/{i}.webp", 480)
for lang in ("es", "en"):
    for i, p in enumerate(sorted((BP / "store/capturas" / lang).glob("*.png")), 1):
        shot(p, f"beatpi/img/shots/{lang}/{i}.webp", 480)
    for i, p in enumerate(sorted((SM / "store-assets/screenshots").glob(f"{lang}-*.png")), 1):
        shot(p, f"supermarket/img/shots/{lang}/{i}.webp", 1200, 82)
    card(BP / f"store/destacado-{lang}.png", f"img/og/beatpi-{lang}.jpg")
card(ED / "store/grafico-funciones-1024x500.png", "img/og/endlessdrill-es.jpg")
card(ED / "store/en/feature-graphic-1024x500.png", "img/og/endlessdrill-en.jpg")
card(TP / "store/feature_1024x500.png", "img/og/turretpi.jpg")
card(SM / "store-assets/feature-graphic-1024x500.png", "img/og/supermarket.jpg")
for i in range(1, 6):
    shot(sorted((WEB / "turretpi/img").glob(f"0{i}_*.jpg"))[0], f"turretpi/img/shots/{i}.webp", 480) if list((WEB / "turretpi/img").glob(f"0{i}_*.jpg")) else None
for i, n in enumerate(("1-limpiar", "2-tallar", "3-pulir", "4-engastar"), 1):
    p = WEB / f"endlessdrill/img/joyas/{n}.jpg"
    p.exists() and shot(p, f"endlessdrill/img/joyas/{i}.webp", 480)

# iconos y fondos en píxel puro
for src, out in ((KP / "store/icon_512.png", "knifepi/img/icon"), (BP / "store/icono-512.png", "beatpi/img/icon"),
                 (ED / "store/icono-512.png", "endlessdrill/img/icon"), (TP / "store/icon_512.png", "turretpi/img/icon"),
                 (SM / "store-assets/play-icon-512.png", "supermarket/img/icon")):
    im = Image.open(src).convert("RGBA")
    im.resize((192, 192), Image.LANCZOS).save(WEB / f"{out}.png", optimize=True)
    im.resize((192, 192), Image.LANCZOS).save(WEB / f"{out}.webp", quality=88, method=6)
for n in ("wind", "bloodmoon"):
    im = Image.open(KP / f"game/assets/bg_wx_city_{n}.png").convert("RGB")
    im.save(WEB / f"img/city-{n}.webp", lossless=True, method=6)
