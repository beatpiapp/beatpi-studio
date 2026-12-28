// La página de KnifePi: la cabecera es una sala del juego y los dibujos de armas, jefes y personajes salen de sprites.js.
(() => {
const S = window.KP.sprites;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sheet = new Image();

// cada <canvas data-s="sprite"> con su dibujo, a escala entera (data-k la fija: el grupo guarda la proporción) y con los pies abajo
function paint(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.imageSmoothingEnabled = false;
  const draw = (n) => { const r = S[n]; if (!r) return; const k = +c.dataset.k || Math.max(1, Math.floor(Math.min(w / r[2], h / r[3])));
    g.clearRect(0, 0, w, h); g.drawImage(sheet, r[0], r[1], r[2], r[3], Math.round((w - r[2] * k) / 2), h - r[3] * k, r[2] * k, r[3] * k); };
  draw(c.dataset.s);
  if (c.dataset.s2 && !reduce) { let f = 0; setInterval(() => { f ^= 1; draw(f ? c.dataset.s2 : c.dataset.s); }, 420 + Math.random() * 120); }
}
// el suelo de cada zona, muy oscuro, detrás de su nombre
function floors() {
  for (const li of document.querySelectorAll('[data-floor]')) {
    const r = S[`floor_${li.dataset.floor}_0`]; if (!r) continue;
    const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(sheet, r[0], r[1], 16, 16, 0, 0, 48, 48); li.style.backgroundImage = `linear-gradient(90deg, #2a2433 45%, rgba(42,36,51,.55)), url(${c.toDataURL()})`; li.style.backgroundBlendMode = 'normal';
  }
}

// ------------------------------------------------------------------ la cabecera: una avenida del juego
// El suelo es una foto de la sala que genera el juego (tools/make_ciudad.py). Encima van, ordenados
// por profundidad, los objetos, los zombis y el superviviente, con las medidas de la partida real.
const cv = document.getElementById('horde'), cx = cv.getContext('2d');
const R = window.KP.room, HS = R.sprites, TILT = .75, TOP = 40;    // el suelo se ve inclinado, como en el juego
const floor = new Image(), art = new Image();
const sy = (y) => TOP + y * TILT;
let W = 0, H = 0, fx = .5, fy = .5;
function size() {
  const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 3);
  const k = Math.max(1, Math.round(Math.min(r.width * d / 270, r.height * d / 250)));    // 270 px de ancho en el móvil, como en el juego
  W = cv.width = Math.ceil(r.width * d / k); H = cv.height = Math.ceil(r.height * d / k);
  const wide = r.width > 820; fx = wide ? .8 : .5; fy = wide ? .5 : .3;    // el sitio que deja libre el título
}
size();

// ---- la sala: lo que no se puede atravesar
const solid = R.ob.map((o) => ({ n: o[0], x: o[1], y: o[2], w: o[3], h: o[4] }));
for (const [x, y] of R.barrels) solid.push({ n: 'barrel', x: x - 5, y: y - 6, w: 10, h: 6 });
const hits = (x, y, r) => { for (const o of solid) if (x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r) return o; return null; };
const inside = (x, y, r) => x > R.x0 + r && x < R.x1 - r && y > r && y < R.depth - r;
/** anda (vx, vy) resbalando por los objetos; si choca de frente, lo rodea por un lado */
function walk(a, vx, vy, dt, r) {
  const free = (x, y) => inside(x, y, r) && !hits(x, y, r), nx = a.x + vx * dt, ny = a.y + vy * dt, sp = Math.hypot(vx, vy) * dt;
  if (free(nx, ny)) { a.x = nx; a.y = ny; a.side = 0; return true; }
  a.side = a.side || (Math.random() < .5 ? 1 : -1);
  if (Math.abs(vx) > Math.abs(vy) ? free(nx, a.y) : false) { a.x = nx; return true; }
  if (Math.abs(vy) >= Math.abs(vx) ? free(a.x, ny) : false) { a.y = ny; return true; }
  if (Math.abs(vx) > Math.abs(vy)) { if (free(a.x, a.y + sp * a.side)) { a.y += sp * a.side; return true; } }
  else if (free(a.x + sp * a.side, a.y)) { a.x += sp * a.side; return true; }
  a.side = -a.side; return false;
}

const P = { x: 0, y: 0, tx: 0, ty: 0, aim: 0, cool: 0, flash: 0, recoil: 0, moving: false, bored: 0 };
let zs = [], splats = [], bits = [], pops = [], bullets = [], kills = 0, spin = 0, spawn = 0, clock = 0, led = 0, lead = null, target = null, camX = 0, camY = 0;
// el ratón lo guía; con el dedo, va a donde se toca (arrastrar sigue moviendo la página)
const goTo = (e) => { const r = cv.getBoundingClientRect(); lead = [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; led = e.pointerType === 'mouse' ? 3 : 5; };
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') goTo(e); });
cv.addEventListener('pointerdown', goTo);

const RINGS = [{ n: 'w_knife', c: 3, r0: 8, v: 4.6 }, { n: 'w_machete', c: 2, r0: 27, v: -3.8 }];
const REACH = 27 + HS.w_machete[2] - 2, RANGE = 150;
// velocidad, vida, radio y color de cada zombi: los del juego (Cfg.ZOMBIES)
const KINDS = { walker: [28, 1, 5, '#6a6a8e', 6], runner: [55, 1, 4.5, '#c0452f', 12], brute: [19, 3, 8, '#3f5a68', 4] };
function pickSpot() {
  const x0 = Math.max(R.x0 + 30, W * fx), x1 = Math.min(R.x1 - 30, R.w - W * (1 - fx)), y0 = Math.max(30, (H * fy - TOP) / TILT), y1 = Math.min(R.depth - 30, (R.h - H * (1 - fy) - TOP) / TILT);
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * 6.283, d = 90 + Math.random() * 170, x = Math.min(Math.max(P.x + Math.cos(a) * d, Math.min(x0, R.w / 2)), Math.max(x1, R.w / 2)), y = Math.min(Math.max(P.y + Math.sin(a) * d, Math.min(y0, R.depth / 2)), Math.max(y1, R.depth / 2));
    if (!hits(x, y, 12) && Math.hypot(x - P.x, y - P.y) > 60) { P.tx = x; P.ty = y; break; }
  }
  P.bored = 0;
}
function newZombie(near) {
  // fuera de la pantalla, pero no muy lejos
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * 6.283, x = near ? P.x + Math.cos(a) * (70 + Math.random() * W * .5) : camX + W / 2 + Math.cos(a) * (W * .62), y = near ? P.y + Math.sin(a) * (70 + Math.random() * H * .6) : (camY + H / 2 + Math.sin(a) * (H * .66) - TOP) / TILT;
    if (!inside(x, y, 10) || hits(x, y, 9)) continue;
    const u = Math.random(), k = u < .62 ? 'walker' : u < .86 ? 'runner' : 'brute', K = KINDS[k];
    zs.push({ x, y, k, n: k === 'walker' ? ['walker', 'walker_b', 'walker_c'][Math.random() * 3 | 0] : k, sp: K[0] * (.9 + Math.random() * .2), hp: K[1], full: K[1], r: K[2], fps: K[4], f: Math.random() * 4, hit: 0, kx: 0, ky: 0 });
    return;
  }
}
function hurt(z, dx, dy, force) {
  z.hp--; z.hit = .2; z.kx = dx * force; z.ky = dy * force;
  const col = KINDS[z.k][3], dead = z.hp <= 0;
  for (let i = 0; i < (dead ? 12 : 4); i++) { const a = Math.random() * 6.283, s = 20 + Math.random() * 60; bits.push({ x: z.x, y: z.y, z: 9, vx: Math.cos(a) * s + dx * 40, vy: Math.sin(a) * s + dy * 40, vz: 30 + Math.random() * 60, c: i % 3 ? '#8e1b1b' : i % 2 ? col : '#7fae4a', life: .5 + Math.random() * .5 }); }
  if (!dead) return;
  z.dead = true; kills++;
  splats.push([z.x, z.y, 'splat_' + (Math.random() * 5 | 0)]); if (splats.length > 160) splats.shift();
  if (kills % 3 === 0) pops.push({ x: z.x, y: z.y, z: 14, v: 34, a: 1 });
}
function step(dt) {
  clock += dt; led -= dt;
  if (lead && led > 0) { P.tx = lead[0] + camX; P.ty = (lead[1] + camY - TOP) / TILT; }
  else if (Math.hypot(P.tx - P.x, P.ty - P.y) < 8 || (P.bored += dt) > 5) pickSpot();
  // anda a donde va, apartándose de los que tiene encima
  let dx = P.tx - P.x, dy = P.ty - P.y, d = Math.hypot(dx, dy); P.moving = d > 4;
  if (P.moving) {
    dx /= d; dy /= d;
    for (const z of zs) { const ex = P.x - z.x, ey = P.y - z.y, e = Math.hypot(ex, ey); if (e < 34) { dx += ex / e * .7; dy += ey / e * .7; } }
    d = Math.hypot(dx, dy) || 1;
    if (!walk(P, dx / d * 62, dy / d * 62, dt, 5)) P.bored += dt * 4;
  }
  camera(1 - Math.exp(-7 * dt));
  spawn -= dt; if (spawn < 0 && zs.length < 34) { newZombie(); spawn = .28; }

  // la pistola: gira hacia el más cercano y dispara cuando lo tiene delante
  target = null; let nd = RANGE;
  for (const z of zs) { const e = Math.hypot(z.x - P.x, z.y - P.y); if (e < nd) { nd = e; target = z; } }
  const want = target ? Math.atan2(target.y - P.y, target.x - P.x) : P.moving ? Math.atan2(dy, dx) : P.aim;
  const diff = Math.atan2(Math.sin(want - P.aim), Math.cos(want - P.aim)); P.aim += diff * (1 - Math.exp(-25 * dt));
  P.cool -= dt; P.flash = Math.max(0, P.flash - dt); P.recoil = Math.max(0, P.recoil - dt * 6);
  if (target && P.cool <= 0 && Math.abs(diff) < .2) {
    P.cool = .6; P.flash = .06; P.recoil = 1;
    const c = Math.cos(P.aim), s = Math.sin(P.aim); bullets.push({ x: P.x + c * 14, y: P.y + s * 14, c, s, life: .55, last: null });
  }
  for (const b of bullets) {
    b.x += b.c * 380 * dt; b.y += b.s * 380 * dt; b.life -= dt;
    const o = hits(b.x, b.y, 0); if (o) { b.life = 0; for (let i = 0; i < 4; i++) bits.push({ x: b.x, y: b.y, z: 8, vx: -b.c * 40 + Math.random() * 40 - 20, vy: -b.s * 40 + Math.random() * 40 - 20, vz: 30, c: '#ffd76a', life: .2 }); continue; }
    for (const z of zs) if (!z.dead && z !== b.last && Math.hypot(z.x - b.x, z.y - b.y) < z.r + 4) { hurt(z, b.c, b.s, 70); if (b.last) { b.life = 0; break; } b.last = z; }    // cada bala atraviesa a uno
  }
  bullets = bullets.filter((b) => b.life > 0);

  spin += dt;
  for (const z of zs) {
    if (z.dead) continue;
    const ex = P.x - z.x, ey = P.y - z.y, e = Math.hypot(ex, ey) || 1; z.hit = Math.max(0, z.hit - dt); z.f += dt * z.fps; z.left = ex < 0;
    let vx = ex / e * z.sp, vy = ey / e * z.sp;
    for (const q of zs) if (q !== z) { const qx = z.x - q.x, qy = z.y - q.y, m = z.r + q.r, D = qx * qx + qy * qy; if (D < m * m && D > .01) { const l = Math.sqrt(D); vx += qx / l * 14; vy += qy / l * 14; } }
    if (z.hit > .08) { vx = z.kx; vy = z.ky; }
    if (e > 9 || z.hit > .08) walk(z, vx, vy, dt, Math.min(z.r, 5));
    if (z.hit > 0) continue;
    // las hojas: tocan donde están, no en todo el círculo
    for (const g of RINGS) {
      const l = HS[g.n][2] - 2; if (e < g.r0 - z.r || e > g.r0 + l + z.r) continue;
      const a = Math.atan2(-ey, -ex); let cut = false;
      for (let i = 0; i < g.c; i++) { const q = spin * g.v + i * 6.283 / g.c, f = Math.atan2(Math.sin(a - q), Math.cos(a - q)); if (Math.abs(f) * e < z.r + 3) cut = true; }
      if (cut) { hurt(z, -ex / e, -ey / e, 90); break; }
    }
  }
  zs = zs.filter((z) => !z.dead && Math.abs(z.x - P.x) < W * 1.1 && Math.abs(z.y - P.y) < H * 1.7);
  for (const b of bits) { b.life -= dt; b.vz -= 260 * dt; b.z = Math.max(0, b.z + b.vz * dt); if (b.z > 0) { b.x += b.vx * dt; b.y += b.vy * dt; } } bits = bits.filter((b) => b.life > 0);
  for (const p of pops) { p.z += p.v * dt; p.v -= 60 * dt; p.a -= dt * 1.1; } pops = pops.filter((p) => p.a > 0);
}
function camera(k) {
  camX += (Math.min(Math.max(P.x - W * fx, 0), Math.max(0, R.w - W)) - camX) * k;
  camY += (Math.min(Math.max(sy(P.y) - 10 - H * fy, 0), Math.max(0, R.h - H)) - camY) * k;
}
const blit = (n, x, y) => { const r = HS[n]; cx.drawImage(art, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3] + 1), r[2], r[3]); };
const mote = Array.from({ length: 18 }, () => [Math.random(), Math.random(), Math.random() * 6]);
function draw() {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.fillStyle = '#0c0e10'; cx.fillRect(0, 0, W, H);
  // (una sala más pequeña que la pantalla se queda en medio)
  const ox = W > R.w ? (R.w - W) / 2 : camX, oy = H > R.h ? (R.h - H) / 2 : camY; cx.translate(-Math.round(ox), -Math.round(oy));
  cx.drawImage(floor, 0, 0);
  for (const [x, y, n] of splats) blit(n, x, sy(y) + 4);
  const seen = (x, y, m) => x > ox - m && x < ox + W + m && y > oy - m && y < oy + H + m + 20;
  const shadow = (x, y, big) => { const r = HS[big ? 'shadow_big' : 'shadow']; cx.drawImage(art, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(sy(y) - r[3] / 2 + .5), r[2], r[3]); };
  for (const z of zs) shadow(z.x, z.y, z.k === 'brute');
  shadow(P.x, P.y);
  if (target) {    // las cuatro esquinas sobre el blanco
    const r = Math.round(target.r + 4), ry = Math.round(r * TILT), X = Math.round(target.x), Y = Math.round(sy(target.y)); cx.fillStyle = 'rgba(255,110,64,.9)';
    for (const a of [-1, 1]) for (const b of [-1, 1]) { cx.fillRect(X + a * r - (a > 0 ? 2 : 0), Y + b * ry, 3, 1); cx.fillRect(X + a * r, Y + b * ry - (b > 0 ? 2 : 0), 1, 3); }
  }
  const things = [];
  for (const o of solid) { const x = o.x + o.w / 2, y = o.y + o.h; if (seen(x, sy(y), 60)) things.push([sy(y), () => blit(o.n, x, sy(y))]); }
  for (const z of zs) things.push([sy(z.y), () => {
    blit(`${z.n}${z.hit > .1 ? '_flash' : ''}_${z.left ? 'l' : 'r'}_${z.f % 4 | 0}`, z.x, sy(z.y));
    if (z.hp < z.full) { const X = Math.round(z.x - 9), Y = Math.round(sy(z.y) - 30); cx.fillStyle = '#0c0e10'; cx.fillRect(X, Y, 18, 4); cx.fillStyle = '#8fd050'; cx.fillRect(X + 1, Y + 1, Math.round(16 * z.hp / z.full), 2); }
  }]);
  things.push([sy(P.y), survivor]);
  for (const g of RINGS) for (let i = 0; i < g.c; i++) { const a = spin * g.v + i * 6.283 / g.c; things.push([sy(P.y + Math.sin(a) * (g.r0 + 8)), () => blade(g, a)]); }
  things.sort((a, b) => a[0] - b[0]); for (const t of things) t[1]();
  for (const b of bullets) {
    const X = b.x, Y = sy(b.y) - 8, c = b.c, s = b.s * TILT;
    for (const [l, w, col] of [[16, 3, 'rgba(255,170,50,.35)'], [11, 2, 'rgba(255,214,110,.8)'], [5, 2, '#fffbe0']]) { cx.strokeStyle = col; cx.lineWidth = w; cx.beginPath(); cx.moveTo(X - c * l, Y - s * l); cx.lineTo(X, Y); cx.stroke(); }
  }
  for (const b of bits) { cx.fillStyle = b.c; cx.fillRect(Math.round(b.x), Math.round(sy(b.y) - b.z), 2, 2); }
  for (const p of pops) { cx.globalAlpha = Math.min(1, p.a * 2); blit('ui_coin', p.x, sy(p.y) - p.z); }
  cx.globalAlpha = 1; cx.fillStyle = 'rgba(255,255,230,.35)';    // el polvo en el aire
  for (const m of mote) cx.fillRect(Math.round(ox + ((m[0] * W + clock * 4 + Math.sin(clock + m[2]) * 6) % W)), Math.round(oy + (((m[1] * H - clock * 3) % H) + H) % H), 1, 1);
}
/** una hoja y las dos sombras que deja al girar */
function blade(g, a) {
  const r = HS[g.n], s = Math.sign(g.v);
  for (const [k, al] of [[2, .15], [1, .35], [0, 1]]) {
    const q = a - s * .14 * k, c = Math.cos(q), v = Math.sin(q) * TILT;
    cx.save(); cx.globalAlpha = al; cx.translate(P.x + c * g.r0, sy(P.y) - 7 + v * g.r0); cx.rotate(Math.atan2(v, c)); cx.scale(Math.hypot(c, v), s);
    cx.drawImage(art, r[0], r[1], r[2], r[3], -1, -r[3] / 2, r[2], r[3]); cx.restore();
  }
}
function survivor() {
  const c = Math.cos(P.aim), s = Math.sin(P.aim) * TILT, side = c >= 0 ? 'r' : 'l', X = P.x, Y = sy(P.y);
  blit(P.moving ? `player_walk_${side}_${clock * 9 % 4 | 0}` : `player_idle_${side}_${clock * 2 % 2 | 0}`, X, Y);
  const r = HS.g_pistol, k = 3 - P.recoil * 2, l = Math.hypot(c, s);
  cx.save(); cx.translate(X + c / l * k, Y - 8 + s / l * k); cx.rotate(Math.atan2(s, c)); if (c < 0) cx.scale(1, -1);
  cx.drawImage(art, r[0], r[1], r[2], r[3], -1, -r[3] / 2, r[2], r[3]);
  if (P.flash > 0) { cx.fillStyle = 'rgba(255,217,77,.8)'; cx.beginPath(); cx.arc(r[2] + 1, 0, 4, 0, 7); cx.fill(); cx.fillStyle = '#ffffd9'; cx.beginPath(); cx.arc(r[2] + 1, 0, 2, 0, 7); cx.fill(); }
  cx.restore();
}
let last = 0, raf = 0, heroOn = true, ready = false, shown = -1;
const counter = document.getElementById('kills');
function loop(now) {
  raf = 0; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  step(dt); draw(); if (shown !== kills) counter.textContent = shown = kills;
  play();
}
function play() { if (!raf && ready && !reduce && heroOn && !document.hidden) raf = requestAnimationFrame(loop); }
const wake = () => { last = performance.now(); play(); };
new IntersectionObserver((es) => { heroOn = es[es.length - 1].isIntersecting; wake(); }).observe(cv);
document.addEventListener('visibilitychange', wake);
new ResizeObserver(() => { const w = W, h = H; size(); if (ready && (w !== W || h !== H)) { camera(1); draw(); } else if (ready) draw(); }).observe(cv);
Promise.all([floor, art].map((im, i) => { im.src = ['/knifepi/img/ciudad.webp', '/knifepi/img/horda.png'][i]; return im.decode(); })).then(() => {
  P.x = R.w * .62; P.y = R.depth * .5; while (hits(P.x, P.y, 14)) P.x += 6;
  pickSpot(); camera(1);
  for (let i = 0; i < 16; i++) newZombie(true);
  for (let i = 0; i < 90; i++) step(1 / 30);
  ready = true; draw(); counter.textContent = kills; wake();
});

sheet.onload = () => { document.querySelectorAll('canvas[data-s]').forEach(paint); floors(); };
sheet.src = '/knifepi/img/sprites.png';
})();
