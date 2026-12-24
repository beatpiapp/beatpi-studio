// La portada: el superviviente de KnifePi aguanta en la calle mientras llega la horda.
// Sprites del juego (knifepi/sprites.js). Un toque en la luna trae la luna de sangre.
(() => {
  const cv = document.getElementById('city'), sky = cv && cv.parentElement; if (!cv) return;
  const x = cv.getContext('2d'), S = window.KP.sprites, moon = document.getElementById('moon'), out = document.getElementById('kills');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, R = (a, b) => a + Math.random() * (b - a);
  const sheet = new Image(), AW = 295, AH = 120;                  // el fondo mide 295x120
  let W = 0, H = 0, K = 4, G = 0, red = false, kills = 0, spin = 0, t = 0, spawn = 0, boss = null, lastBoss = 0, zs = [], bits = [], pops = [];
  const P = { x: 0, tx: null, idle: 0, dir: 1 };
  function size() {
    const r = sky.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), bg = Math.max(r.width / AW, r.height / AH), old = W;
    K = Math.max(2, Math.round(Math.min(bg * d * .62, r.width * d / 165))); cv.width = Math.ceil(r.width * d / K); cv.height = Math.ceil(r.height * d / K); W = cv.width; H = cv.height; G = 13 * bg * d / K;
    P.x = old ? P.x * W / old : W / 2;
    // la luna del dibujo: centro en (183, 24), radio 8
    const mx = 183 * bg + (r.width - AW * bg) * .6, my = 24 * bg + r.height - AH * bg, mr = Math.max(24, 9 * bg);
    moon.style.cssText = `left:${mx - mr}px;top:${my - mr}px;width:${mr * 2}px;height:${mr * 2}px`;
  }
  const blit = (n, px, py, flip) => { const r = S[n]; if (!r) return; x.save(); x.translate(Math.round(px), Math.round(py)); if (flip) x.scale(-1, 1); x.drawImage(sheet, r[0], r[1], r[2], r[3], -(r[2] >> 1), -r[3], r[2], r[3]); x.restore(); };
  const KIND = [['walker', 13, 2], ['walker', 13, 2], ['runner', 25, 1], ['brute', 9, 5]];
  function add(at) { const left = Math.random() < .5, k = KIND[Math.random() * 4 | 0]; zs.push({ k: k[0], v: k[1] * R(.8, 1.2) * (red ? 1.5 : 1), hp: k[2], x: at ?? (left ? -14 : W + 14), y: R(0, 1), f: R(0, 4), hit: 0 }); }
  const Y = (z) => H - G * (.12 + .8 * z.y);
  function hurt(z) {
    const s = Math.sign(z.x - P.x) || 1; z.hp--; z.hit = .16; z.x += s * (z.boss ? 1 : 9);
    for (let i = 0; i < 5; i++) bits.push({ x: z.x, y: Y(z) - 12, vx: s * R(10, 60), vy: R(-70, -10), a: 1, c: ['#7f9b52', '#5f7d3b', '#b8242a'][i % 3], g: Y(z) });
    if (z.hp > 0) return; z.dead = true; { const k = kills; kills += z.boss ? 10 : 1; if ((k / 80 | 0) !== (kills / 80 | 0)) blood(true); } out.textContent = kills;
    for (let i = 0; i < (z.boss ? 50 : 8); i++) bits.push({ x: z.x, y: Y(z) - R(4, 20), vx: R(-60, 60), vy: R(-110, -20), a: 1.4, c: z.boss && i % 2 ? '#ffd23f' : ['#7f9b52', '#8e1b20', '#3c4a2a'][i % 3], g: Y(z) });
    if (z.boss) { boss = null; lastBoss = kills; } else if (kills % 4 === 0) pops.push({ x: z.x, y: Y(z) - 24, a: 1 });
  }
  function step(dt) {
    t += dt; spin += dt * 5.5; P.idle -= dt;
    if (P.tx === null || P.idle < 0) P.tx = W / 2 + Math.sin(t * .45) * W * .22;
    const d = P.tx - P.x; P.mv = Math.abs(d) > 1.5; P.x += Math.max(-52, Math.min(52, d * 4)) * dt; if (P.mv) P.dir = d > 0 ? 1 : -1;
    spawn -= dt; if (spawn < 0 && zs.length < Math.min(46, W / 6) * (red ? 1.6 : 1)) { add(); spawn = red ? .14 : .3; }
    if (!boss && kills - lastBoss > 30) { const n = window.KP.bosses[Math.random() * window.KP.bosses.length | 0]; boss = { boss: true, k: n, v: 7, hp: 14, x: Math.random() < .5 ? -30 : W + 30, y: .55, f: 0, hit: 0 }; zs.push(boss); }
    for (const z of zs) {
      const dx = P.x - z.x, ad = Math.abs(dx); z.f += dt * 6; z.hit -= dt; if (ad > 7) z.x += Math.sign(dx) * z.v * dt;
      if (ad < (z.boss ? 34 : 25) && z.hit < -.12) hurt(z);
    }
    zs = zs.filter((z) => !z.dead);
    for (const b of bits) { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.g) { b.y = b.g; b.vx = b.vy = 0; } b.a -= dt * .5; } bits = bits.filter((b) => b.a > 0).slice(-320);
    for (const p of pops) { p.y -= 22 * dt; p.a -= dt; } pops = pops.filter((p) => p.a > 0);
  }
  function hero(py) {
    const cy = py - 10, k = S.w_knife, blade = (front) => { for (let i = 0; i < 5; i++) { const a = spin + i * Math.PI * .4; if ((Math.sin(a) > 0) !== front) continue;
      x.save(); x.translate(P.x + Math.cos(a) * 18, cy + Math.sin(a) * 6); x.rotate(Math.atan2(Math.sin(a) * .4, Math.cos(a))); x.drawImage(sheet, k[0], k[1], k[2], k[3], -2, -k[3] / 2, k[2], k[3]); x.restore(); } };
    x.strokeStyle = 'rgba(255,240,200,.28)'; x.beginPath(); x.ellipse(P.x, cy, 26, 9, 0, spin % 6.28, spin % 6.28 + 4.6); x.stroke();
    blade(false); blit(`player_walk_${P.dir > 0 ? 'r' : 'l'}_${P.mv ? t * 9 % 4 | 0 : 0}`, P.x, py); blade(true);
  }
  function draw() {
    x.imageSmoothingEnabled = false; x.clearRect(0, 0, W, H);
    for (const b of bits) if (b.y >= b.g) { x.globalAlpha = Math.min(1, b.a); x.fillStyle = b.c; x.fillRect(b.x | 0, b.y | 0, 2, 1); } x.globalAlpha = 1;
    const py = H - G * .5, l = zs.map((z) => [Y(z), z]); l.push([py, null]); l.sort((a, b) => a[0] - b[0]);
    for (const [y, z] of l) {
      if (!z) { hero(py); continue; }
      const right = P.x > z.x; x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect((z.x - 7) | 0, y | 0, 14, 2); if (z.hit > 0) x.filter = 'brightness(2.6)';
      if (z.boss) { blit(z.k, z.x, y - Math.abs(Math.sin(z.f * .6)) * 2, !right); x.filter = 'none'; x.fillStyle = '#07080f'; x.fillRect((z.x - 16) | 0, (y - S[z.k][3] - 8) | 0, 32, 4); x.fillStyle = '#e0362f'; x.fillRect((z.x - 15) | 0, (y - S[z.k][3] - 7) | 0, Math.round(30 * z.hp / 14), 2); }
      else blit(`${z.k}_${right ? 'r' : 'l'}_${z.f % 4 | 0}`, z.x, y);
      x.filter = 'none';
    }
    for (const b of bits) if (b.y < b.g) { x.globalAlpha = Math.min(1, b.a); x.fillStyle = b.c; x.fillRect(b.x | 0, b.y | 0, 2, 2); } x.globalAlpha = 1;
    for (const p of pops) blit('ui_coin', p.x, p.y);
  }
  const go = (e) => { const r = cv.getBoundingClientRect(); P.tx = (e.clientX - r.left) / r.width * W; P.idle = 4; };
  sky.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') go(e); }); sky.addEventListener('pointerdown', go);
  let calm = 0;
  const blood = (v) => { if (red === v) return; red = v; sky.classList.toggle('red', v); for (const z of zs) z.v *= v ? 1.5 : 1 / 1.5; clearTimeout(calm); if (v) calm = setTimeout(() => blood(false), 25000); };
  moon.addEventListener('click', () => blood(!red));
  let on = true, last = 0, raf = 0;
  const loop = (now) => { raf = 0; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; step(dt); draw(); kick(); };
  const kick = () => { if (!raf && on && !document.hidden && !reduce) raf = requestAnimationFrame(loop); };
  sheet.onload = () => { size(); for (let i = 0; i < Math.min(26, W / 9); i++) { const s = Math.random() < .5; add(s ? R(0, W * .36) : R(W * .64, W)); } draw();
    addEventListener('resize', () => { size(); draw(); }); new IntersectionObserver((e) => { on = e[0].isIntersecting; kick(); }).observe(cv); document.addEventListener('visibilitychange', kick); kick(); };
  sheet.src = '/knifepi/img/sprites.png';
})();
