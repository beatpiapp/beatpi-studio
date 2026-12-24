#!/usr/bin/env python3
"""La ciudad de la cabecera de KnifePi, hecha por el propio juego.

Copia ../knifepi/game a una carpeta temporal y le pide a su generador de salas la Calle Mayor en
grande: tres calzadas y dos paseos con árboles, bancos y farolas, con las piezas y reglas del juego.
Fotografía el suelo a 1 px por píxel y recorta del atlas los objetos y los zombis. Escribe
knifepi/img/ciudad.webp (suelo), knifepi/img/horda.png (objetos y personajes) y knifepi/ciudad.js
(dónde va cada cosa). El repo del juego no se toca.

    python3 tools/make_ciudad.py [ruta de godot]   # necesita xvfb-run y Pillow
"""
import json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

WEB = Path(__file__).resolve().parent.parent
GAME = WEB.parent / "knifepi/game"
GODOT = sys.argv[1] if len(sys.argv) > 1 else str(Path.home() / "godot/godot")
TILES = (66, 50)            # 64 de acera, 224 de calzada, 128 de paseo, 224, 128, 224, 64

# dónde va cada cosa (en vez de las reglas de una calle estrecha)
FURNISH = '''		"street":
			# farolas a los dos lados de cada acera, y árboles, bancos y papeleras en los paseos
			for i in 6:
				var ly := 130.0 + i * (depth - 260.0) / 5.0
				_stand(out, "lamp", LAMP, Vector2(47.0 if i % 2 == 0 else floor_w - 47.0, ly), floor_w, depth)
				for mx: float in [352.0, 704.0]:
					_stand(out, "lamp", LAMP, Vector2(mx + (47.0 if i % 2 == 0 else -47.0), ly), floor_w, depth)
			for mx: float in [352.0, 704.0]:
				_scatter(out, ["tree", "tree_maple", "tree_birch", "tree"], Vector2(12, 10), 7, mx - 22.0, mx + 22.0, 110.0, depth - 110.0, floor_w, depth, rng)
				_scatter(out, "bench", Vector2(30, 8), 4, mx - 24.0, mx + 24.0, 120.0, depth - 120.0, floor_w, depth, rng)
				_scatter(out, "bin", Vector2(12, 8), 2, mx - 50.0, mx + 50.0, 120.0, depth - 120.0, floor_w, depth, rng)
			for px: float in [10.0, floor_w - 10.0]:
				_scatter(out, "bin", Vector2(12, 8), 3, px, px, 120.0, depth - 140.0, floor_w, depth, rng)
			_scatter(out, "dumpster", Vector2(32, 14), 1, 20.0, 20.0, 150.0, depth - 160.0, floor_w, depth, rng)
			_scatter(out, "dumpster", Vector2(32, 14), 1, floor_w - 20.0, floor_w - 20.0, 150.0, depth - 160.0, floor_w, depth, rng)
			# coches aparcados junto a los bordillos y otros cruzados o ardidos en mitad de la calzada
			for rx: float in [176.0, 528.0, 880.0]:
				for side: float in [-90.0, 90.0]:
					_scatter(out, ["car_grey", "car_red", "car_blue", "car_white"], CAR, 3, rx + side, rx + side, 170.0, depth - 130.0, floor_w, depth, rng)
				_scatter(out, SIDE_CARS, CAR_SIDE, 2, rx - 50.0, rx + 50.0, 190.0, depth - 150.0, floor_w, depth, rng)
				_scatter(out, "barrier", Vector2(40, 8), 1, rx - 50.0, rx + 50.0, 190.0, depth - 150.0, floor_w, depth, rng)
			_scatter(out, "ambulance", Vector2(38, 50), 1, 850.0, 910.0, 260.0, depth - 300.0, floor_w, depth, rng)
			_scatter(out, "car_burnt", CAR, 2, 130.0, 580.0, 240.0, depth - 240.0, floor_w, depth, rng)
			for hx: float in [30.0, 330.0, 700.0, floor_w - 30.0]:
				_deco(def, ["hydrant"], 1, hx - 8.0, hx + 8.0, 140.0, depth - 100.0, rng)
'''
DRESS = '''func street() -> void:
	fill("fl_pave_l", Rect2(fx, T, 64, H))
	fill("fl_pave_r", Rect2(fx + W - 64, T, 64, H))
	for mx: float in [352.0, 704.0]:
		fill("fl_pave_r", Rect2(fx + mx - 64, T, 64, H))
		fill("fl_pave_l", Rect2(fx + mx, T, 64, H))
	for rx: float in [176.0, 528.0, 880.0]:
		scat(["patch_0", "patch_1"], 4, rx - 86, rx + 86, 90, H - 90)
		for cy: float in [34.0, H - 34.0]:
			var x := rx - 100.0
			while x < rx + 104:
				f("zebra_%d" % (rng.randi() % 3), x, cy)
				x += 21.0
			f("stopline", rx, cy + (30.0 if cy < H / 2 else -30.0), Color.WHITE, false, Vector2(220, 4))
			key(Vector2(rx, cy), Vector2(224, 70))
		var y := 96.0
		while y < H - 80:
			f("lane", rx - 4, y)
			f("lane", rx + 4, y)
			y += 44.0
		f("arrow", rx - 46, H * 0.36)
		f("arrow", rx + 46, H * 0.62)
		f("tyres_%d" % (rng.randi() % 2), rx + 20, H * 0.5)
		scat(["manhole2"], 2, rx - 60, rx + 60, 100, H - 90)
		for i in 5:
			f("grate", rx + (-114.0 if i % 2 else 114.0), 70.0 + i * (H - 140) / 4.0)
		scat(["crack_0", "crack_1", "crack_2"], 7, rx - 96, rx + 96, 60, H - 60)
		scat(["puddle_0", "puddle_1"], 3, rx - 96, rx + 96, 70, H - 60)
		scat(["blood_pool"], 1, rx - 80, rx + 80, 90, H - 80)
	for q: Array in layout:
		if String(q[0]).begins_with("car") or q[0] == "ambulance":
			f("oil_1", q[1].x + 6, q[1].y + 8)
			if rng.randf() < 0.6:
				f("glass_0", q[1].x - 12, q[1].y + 7)
		if q[0] == "car_burnt":
			f("burn_0", q[1].x, q[1].y - 14, Color.WHITE, false, Vector2(84, 74))
	for sx: float in [30.0, 322.0, 382.0, 674.0, 734.0, W - 30.0]:
		scat(["leaves_0", "leaves_1", "papers_1", "crackl_2", "leaves_1"], 7, sx - 16, sx + 16, 40, H - 40)


'''

PHOTO = '''		w.player = Vector2(-4000, w.depth * 0.5)
		w.debug_zoom = 1.0 / 6.0
		for f in 8:
			await get_tree().process_frame
		await RenderingServer.frame_post_draw
		_snap(dir.path_join("suelo.png"))
		var ob := []
		for i in w.obstacle_rects.size():
			var r0: Rect2 = w.obstacle_rects[i]
			ob.append([w.room["obstacles"][i]["sprite"], r0.position.x, r0.position.y, r0.size.x, r0.size.y])
		var ff := FileAccess.open(dir.path_join("sala.json"), FileAccess.WRITE)
		ff.store_string(JSON.stringify({"ob": ob, "x0": w.floor_x0, "x1": w.floor_x1, "depth": w.depth, "w": w.room_w, "h": w.room_h,
			"barrels": w.barrels.map(func(b): return [b.at.x, b.at.y]), "tint": [w.modulate.r, w.modulate.g, w.modulate.b]}))
		ff.close()
		continue
'''


def patch(path, *pairs):
    t = path.read_text()
    for a, b in pairs:
        assert a in t, f"{path.name}: el juego ha cambiado, no encuentro {a!r}"
        t = t.replace(a, b, 1)
    path.write_text(t)


def photo(tmp):
    game = tmp / "game"
    shutil.copytree(GAME, game)
    s = game / "scripts"
    snap = '		_snap(dir.path_join(tag + "_full.png"))\n'
    patch(s / "dev_autoplay.gd", (snap, PHOTO + snap))
    t = (s / "room_gen.gd").read_text()
    t, n = re.subn(r'("street": \{"place".*?"tiles": )\[[^\]]*\]', rf"\1[{TILES[0]}, {TILES[0]}, {TILES[1]}, {TILES[1]}]", t, count=1, flags=re.S)
    t, m = re.subn(r'\t\t"street":\n\t\t\t#.*?(?=\t\t"park":\n)', lambda _: FURNISH, t, count=1, flags=re.S)
    assert n and m
    (s / "room_gen.gd").write_text(t)
    t = (s / "map_dress.gd").read_text()
    t, n = re.subn(r"func street\(\) -> void:\n.*?(?=func market)", lambda _: DRESS, t, count=1, flags=re.S)
    assert n
    (s / "map_dress.gd").write_text(t)
    # una pared tan larga repite escaparates y ventanas
    patch(s / "map_dress.gd", ("var lim := 1 if md[0] in ONCE else 2", "var lim := 5"))
    # solo el suelo y las paredes: lo que está de pie se dibuja en la web, ordenado por profundidad
    patch(s / "world.gd", ("	_draw_door_lights(ci)\n	if cleared and", "	_draw_door_lights(ci)\n	return\n	if cleared and"), ("	_draw_ambient(ci)\n", ""))
    out = tmp / "out"
    out.mkdir()
    subprocess.run(["xvfb-run", "-a", "-s", "-screen 0 1700x3600x24", GODOT, "--path", str(game), "--rendering-driver", "opengl3",
                    "--resolution", "1620x3510", "--", f"--map-audit={out}:street"], capture_output=True, timeout=180)
    room = json.loads((out / "sala.json").read_text())
    im = Image.open(out / "suelo.png").convert("RGB")
    w, h = int(room["w"]), int(room["h"])
    # la sala está en el centro: su esquina es donde acaba el fondo liso
    bg = im.getpixel((3, 3))
    row = lambda y: sum(max(map(abs, (a - b for a, b in zip(im.getpixel((x, y)), bg)))) > 8 for x in range(0, im.width, 4)) * 4
    col = lambda x: sum(max(map(abs, (a - b for a, b in zip(im.getpixel((x, y)), bg)))) > 8 for y in range(0, im.height, 4)) * 4
    y0 = next(y for y in range(im.height) if row(y) > w / 2)
    x0 = next(x for x in range(im.width) if col(x) > h / 2)
    return im.crop((x0, y0, x0 + w, y0 + h)), room


def sprites(room):
    rects = {m[1]: tuple(int(float(v)) for v in m[2].split(",")) for m in
             re.finditer(r'^	"([a-z_0-9]+)": Rect2\(([^)]*)\)', (GAME / "assets/atlas_data.gd").read_text(), re.M)}
    want = sorted({o[0] for o in room["ob"]}) + ["barrel", "shadow", "shadow_big", "w_knife", "w_machete", "g_pistol", "ui_coin"] + [f"splat_{i}" for i in range(5)]
    for k in ["walker", "walker_b", "walker_c", "runner", "brute"]:
        want += [f"{k}{f}_{d}_{i}" for f in ("", "_flash") for d in "lr" for i in range(4)]
    want += [f"player_walk_{d}_{i}" for d in "lr" for i in range(4)] + [f"player_idle_{d}_{i}" for d in "lr" for i in range(2)]
    atlas = Image.open(GAME / "assets/atlas.png").convert("RGBA")
    place, seen, x, y, row, W = {}, {}, 0, 0, 0, 512
    sheet = Image.new("RGBA", (W, 1024))
    for n in sorted(want, key=lambda n: -rects[n][3]):
        r = rects[n]
        if r in seen:
            place[n] = seen[r]
            continue
        if x + r[2] > W:
            x, y, row = 0, y + row + 1, 0
        im = atlas.crop((r[0], r[1], r[0] + r[2], r[1] + r[3]))
        if "flash" not in n:
            ch = im.split()
            im = Image.merge("RGBA", [c.point(lambda v, k=k: min(255, round(v * k))) for c, k in zip(ch[:3], room["tint"])] + [ch[3]])
        sheet.paste(im, (x, y))
        place[n] = seen[r] = [x, y, r[2], r[3]]
        x, row = x + r[2] + 1, max(row, r[3])
    return sheet.crop((0, 0, W, y + row)), place


with tempfile.TemporaryDirectory() as d:
    floor, room = photo(Path(d))
sheet, place = sprites(room)
floor.quantize(160, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB").save(WEB / "knifepi/img/ciudad.webp", lossless=True, quality=100, method=6)
sheet.save(WEB / "knifepi/img/horda.png", optimize=True)
data = {"w": int(room["w"]), "h": int(room["h"]), "x0": room["x0"], "x1": room["x1"], "depth": round(room["depth"]),
        "ob": [[o[0]] + [round(v) for v in o[1:]] for o in room["ob"]], "barrels": [[round(v) for v in b] for b in room["barrels"]], "sprites": place}
(WEB / "knifepi/ciudad.js").write_text("// Lo genera tools/make_ciudad.py con las salas del juego.\nKP.room=" + json.dumps(data, separators=(",", ":")) + ";\n")
for f in ("img/ciudad.webp", "img/horda.png", "ciudad.js"):
    print(f, (WEB / "knifepi" / f).stat().st_size >> 10, "kB")
print(floor.size, len(room["ob"]), "objetos")
