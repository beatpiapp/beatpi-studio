// TurretPi: a match simulated behind the page's title. The horde comes in from
// the right along a trench to the shelter's door on the left; the turrets on
// both banks turn, fire and blow zombies up. Sprites from the game's own atlas.
(() => {
  const cv = document.getElementById('sim');
  if (!cv) return;
  const x = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = new Image();
  let S = {}, W = 0, H = 0, K = 2.5, T = 24, cols = 0, rows = 0, pathTop = 0, pathRows = 3;
  let turrets = [], zs = [], shots = [], fx = [], decals = [], deco = [], spawnT = 0, last = 0, ground = [];
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];

  function spr(n, px, py, ang = 0, flip = false, alpha = 1, scale = 1) {
    const s = S[n]; if (!s) return;
    const [sx, sy, w, h, ax, ay, half] = s, k = K * (half ? .5 : 1) * scale;
    x.save(); x.globalAlpha = alpha; x.translate(Math.round(px), Math.round(py)); if (ang) x.rotate(ang); if (flip) x.scale(-1, 1);
    x.drawImage(img, sx, sy, w, h, -ax * k, -ay * k, w * k, h * k); x.restore();
  }

  function layout() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    W = cv.width; H = cv.height; x.imageSmoothingEnabled = false;
    K = Math.max(1.5, Math.round(Math.min(W / 560, H / 260) * 2) / 2);   // pixels per sprite pixel
    T = 24 * K; cols = Math.ceil(W / T) + 1; rows = Math.ceil(H / T) + 1;
    pathTop = Math.max(1, Math.floor(rows * .5) - pathRows);
    ground = []; for (let j = 0; j < rows; j++) { ground.push([]); for (let i = 0; i < cols; i++) ground[j].push((Math.random() * 4) | 0); }
    // turrets on both banks, spaced along the trench
    const kinds = ['mg', 'rocket', 'flame', 'tesla', 'mortar', 'laser', 'cryo', 'sniper'];
    turrets = []; let n = 0;
    for (let i = 3; i < cols - 1; i += 2) {
      for (const side of [-1, 1]) {
        const ty = side < 0 ? pathTop - 1 : pathTop + pathRows; if (i % 4 === (side < 0 ? 1 : 3)) continue;
        turrets.push({ k: kinds[n++ % kinds.length], x: (i + .5) * T, y: (ty + .5) * T, a: Math.PI, cd: R(0, 1), lv: (Math.random() * 3) | 0, kick: 0 });
      }
    }
    deco = [];
    for (let i = 0; i < cols * 1.2; i++) {
      const j = (Math.random() * rows) | 0; if (j >= pathTop - 1 && j <= pathTop + pathRows) continue;
      deco.push({ n: pick(['deco_tree_0', 'deco_tree_1', 'deco_bush_0', 'deco_barrel_0', 'deco_crate_0', 'deco_tires_0', 'deco_sandbags_0', 'deco_car_0']), x: R(0, W), y: (j + .9) * T });
    }
    deco.sort((a, b) => a.y - b.y); decals = [];
  }

  const ZK = { walker: [1, .55], walker_b: [1, .55], walker_c: [1, .55], runner: [.7, 1], crawler: [.6, .45], brute: [3, .4], armored: [2.4, .5] };
  function spawn() {
    const k = pick(['walker', 'walker', 'walker_b', 'walker_c', 'runner', 'runner', 'crawler', 'brute', 'armored']);
    zs.push({ k, x: W + R(10, 60), y: (pathTop + R(.35, pathRows - .25)) * T, hp: ZK[k][0], v: ZK[k][1] * T * .55, t: R(0, 1), flash: 0 });
    zs.sort((a, b) => a.y - b.y);
  }

  function boom(px, py, big) {
    fx.push({ n: 'expl', x: px, y: py, t: 0, d: .5, s: big ? 1.4 : 1 });
    decals.push({ n: 'scorch', x: px, y: py, a: 1 });
  }
  function hit(z, dmg) {
    z.hp -= dmg * .35; z.flash = .08;
    if (z.hp <= 0 && !z.dead) {
      z.dead = true;
      decals.push({ n: 'blood_' + ((Math.random() * 3) | 0), x: z.x, y: z.y, a: 1 });
      decals.push({ n: 'corpse_' + (z.k === 'brute' ? 'brute' : z.k === 'runner' ? 'runner' : 'walker'), x: z.x, y: z.y, a: 1, flip: true });
      if (decals.length > 70) decals.splice(0, decals.length - 70);
    }
  }

  function step(dt) {
    spawnT -= dt; if (spawnT <= 0) { spawn(); spawnT = R(.35, 1); }
    for (const z of zs) { z.x -= z.v * dt; z.t += dt * (z.v / T) * 3; z.flash -= dt; }
    zs = zs.filter((z) => !z.dead && z.x > T * 1.2);
    for (const t of turrets) {
      t.kick = Math.max(0, t.kick - dt * 6);
      const rng = (t.k === 'sniper' || t.k === 'mortar' ? 9 : 4.5) * T;
      let best = null, bd = rng;
      for (const z of zs) { const d = Math.hypot(z.x - t.x, z.y - t.y); if (d < bd && z.x < W - T * 2) { bd = d; best = z; } }
      if (!best) continue;
      const want = Math.atan2(best.y - t.y, best.x - t.x);
      let da = ((want - t.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; t.a += Math.max(-dt * 6, Math.min(dt * 6, da));
      t.cd -= dt; if (t.cd > 0 || Math.abs(da) > .3) continue;
      const mx = t.x + Math.cos(t.a) * T * .55, my = t.y + Math.sin(t.a) * T * .55;
      t.kick = 1;
      switch (t.k) {
        case 'mg': t.cd = .12; shots.push({ n: 'bullet', x: mx, y: my, vx: Math.cos(t.a) * T * 14, vy: Math.sin(t.a) * T * 14, dmg: .25, z: best, life: .6 }); fx.push({ n: 'muzzle', x: mx, y: my, t: 0, d: .06, a: t.a }); break;
        case 'sniper': t.cd = 1.1; hit(best, 2.5); fx.push({ n: 'beam', x: mx, y: my, x2: best.x, y2: best.y, t: 0, d: .12, c: '#fff2a8' }); fx.push({ n: 'muzzle', x: mx, y: my, t: 0, d: .08, a: t.a }); break;
        case 'rocket': t.cd = 1.2; shots.push({ n: 'rocket', x: mx, y: my, vx: Math.cos(t.a) * T * 6, vy: Math.sin(t.a) * T * 6, dmg: 1.5, z: best, life: 2, splash: 1, homing: 1 }); break;
        case 'mortar': t.cd = 1.8; shots.push({ n: 'shell', x: mx, y: my, sx: mx, sy: my, tx: best.x - best.v * .9, ty: best.y, t: 0, d: .9, dmg: 1.6, splash: 1.3, arc: 1 }); break;
        case 'flame': t.cd = .05; for (const z of zs) { const d = Math.hypot(z.x - mx, z.y - my), a = Math.atan2(z.y - my, z.x - mx); if (d < T * 2.6 && Math.abs(((a - t.a + 9.42) % 6.28) - 3.14) < .35) hit(z, .05); }
          fx.push({ n: 'fire', x: mx, y: my, vx: Math.cos(t.a + R(-.2, .2)) * T * R(4, 6), vy: Math.sin(t.a + R(-.2, .2)) * T * R(4, 6), t: 0, d: .45 }); break;
        case 'tesla': t.cd = .6; hit(best, .9); fx.push({ n: 'bolt', x: mx, y: my, x2: best.x, y2: best.y - T * .3, t: 0, d: .15, c: '#9fe7ff' }); break;
        case 'laser': t.cd = .04; hit(best, .06); fx.push({ n: 'beam', x: mx, y: my, x2: best.x, y2: best.y - T * .3, t: 0, d: .05, c: '#ff4fd8' }); break;
        case 'cryo': t.cd = .5; best.v = Math.max(T * .15, best.v * .8); hit(best, .2); fx.push({ n: 'beam', x: mx, y: my, x2: best.x, y2: best.y - T * .3, t: 0, d: .2, c: '#7fd8ff' }); break;
      }
    }
    for (const s of shots) {
      if (s.arc) { s.t += dt; const k = s.t / s.d; s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k - Math.sin(k * Math.PI) * T * 2.5; if (k >= 1) { s.done = 1; explode(s, s.tx, s.ty); } continue; }
      if (s.homing && !s.z.dead) { const a = Math.atan2(s.z.y - T * .3 - s.y, s.z.x - s.x), sp = Math.hypot(s.vx, s.vy); s.vx += (Math.cos(a) * sp - s.vx) * dt * 4; s.vy += (Math.sin(a) * sp - s.vy) * dt * 4; if (Math.random() < .6) fx.push({ n: 'smoke', x: s.x, y: s.y, t: 0, d: .5 }); }
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) s.done = 1;
      for (const z of zs) if (!z.dead && Math.abs(z.x - s.x) < T * .4 && Math.abs(z.y - T * .35 - s.y) < T * .5) { s.done = 1; s.splash ? explode(s, s.x, s.y) : hit(z, s.dmg); break; }
    }
    shots = shots.filter((s) => !s.done);
    for (const f of fx) f.t += dt;
    fx = fx.filter((f) => f.t < f.d);
    for (const d of decals) d.a -= dt * .05;
    decals = decals.filter((d) => d.a > 0);
  }
  function explode(s, px, py) { boom(px, py, s.splash > 1); for (const z of zs) if (Math.hypot(z.x - px, z.y - py) < T * s.splash) hit(z, s.dmg); }

  function draw() {
    const th = 'grass';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const inPath = j >= pathTop && j < pathTop + pathRows;
      const g = S[(inPath ? 'p_' : 'g_') + th + '_' + ground[j][i]]; if (g) x.drawImage(img, g[0], g[1], g[2], g[3], i * T, j * T, T + 1, T + 1);
    }
    // the trench's edges
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, pathTop * T, W, K * 3); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, (pathTop + pathRows) * T - K * 2, W, K * 2);
    for (const d of decals) spr(d.n, d.x, d.y, 0, d.flip, Math.min(1, d.a * 2));
    // traps in the trench
    for (let i = 5; i < cols; i += 7) spr(i % 2 ? 'spikes_v_0' : 'barbed_v_0', i * T, (pathTop + pathRows / 2) * T);
    // the shelter's door on the left
    for (let j = pathTop; j < pathTop + pathRows; j++) { const g = S.door_0; if (g) x.drawImage(img, g[0], g[1], g[2], g[3], 0, j * T, T, T); }
    for (const d of deco) spr(d.n, d.x, d.y);
    for (const t of turrets) {
      spr('t_' + t.k + '_base', t.x, t.y);
      const bx = -Math.cos(t.a) * t.kick * K * 2, by = -Math.sin(t.a) * t.kick * K * 2;
      spr('t_' + t.k + '_head_' + t.lv, t.x + bx, t.y + by, t.a);
    }
    for (const z of zs) {
      spr('shadow_small', z.x, z.y);
      spr('z_' + z.k + '_side_' + ((z.t | 0) % 4) + (z.flash > 0 ? '_flash' : ''), z.x, z.y, 0, true);
    }
    for (const s of shots) {
      if (s.n === 'bullet') { x.fillStyle = '#ffe37a'; x.fillRect(s.x - K, s.y - K, K * 3, K * 2); }
      else spr(s.n, s.x, s.y, Math.atan2(s.vy || -1, s.vx || 1));
    }
    x.globalCompositeOperation = 'lighter';
    for (const f of fx) {
      const k = f.t / f.d;
      if (f.n === 'beam' || f.n === 'bolt') {
        x.strokeStyle = f.c; x.globalAlpha = 1 - k; x.lineWidth = K * (f.n === 'bolt' ? 1.5 : 2);
        x.beginPath(); x.moveTo(f.x, f.y);
        if (f.n === 'bolt') for (let i = 1; i < 6; i++) x.lineTo(f.x + (f.x2 - f.x) * i / 6 + R(-1, 1) * T * .25, f.y + (f.y2 - f.y) * i / 6 + R(-1, 1) * T * .25);
        x.lineTo(f.x2, f.y2); x.stroke(); x.globalAlpha = 1;
      } else if (f.n === 'fire') {
        const px = f.x + f.vx * f.t, py = f.y + f.vy * f.t, r = K * (2 + k * 5);
        x.fillStyle = `rgba(255,${(180 - k * 140) | 0},40,${.8 - k * .7})`; x.fillRect(px - r, py - r, r * 2, r * 2);
      } else if (f.n === 'muzzle') spr('muzzle_' + ((f.t * 60 | 0) % 2), f.x, f.y, f.a);
    }
    x.globalCompositeOperation = 'source-over';
    for (const f of fx) {
      const k = f.t / f.d;
      if (f.n === 'expl') spr('expl_' + Math.min(6, (k * 7) | 0), f.x, f.y, 0, false, 1, f.s);
      else if (f.n === 'smoke') spr('smoke_' + Math.min(3, (k * 4) | 0), f.x, f.y, 0, false, .7 * (1 - k), .6);
    }
  }

  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
    const b = cv.getBoundingClientRect(); if (!document.hidden && b.bottom > 0 && b.top < innerHeight) { step(dt); draw(); }
    requestAnimationFrame(frame);
  }

  Promise.all([fetch('/turretpi/img/sim.json').then((r) => r.json()), new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = '/turretpi/img/sim.png'; })]).then(([j]) => {
    S = j; layout(); addEventListener('resize', () => { layout(); draw(); });
    for (let i = 0; i < 160; i++) step(1 / 30);       // start mid-battle
    draw(); cv.classList.add('on');
    if (!reduce) requestAnimationFrame((t) => { last = t; frame(t); });
  }).catch(() => {});
})();
