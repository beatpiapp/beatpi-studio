// La página de KnifePi: la cabecera es una sala del juego (cuchillos que giran y una
// pistola que apunta sola) y los dibujos de armas, jefes y personajes salen de sprites.js.
(() => {
const S = window.KP.sprites;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sheet = new Image();

// cada <canvas data-s="sprite"> con su dibujo, a escala entera y con los pies abajo
function paint(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.imageSmoothingEnabled = false;
  const draw = (n) => { const r = S[n]; if (!r) return; const k = Math.max(1, Math.floor(Math.min(w / r[2], h / r[3])));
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

// ------------------------------------------------------------------ the hero: a room of the game
const cv = document.getElementById('horde'), cx = cv.getContext('2d');
let W = 0, H = 0, SC = 3, narrow = false;
function size() {
  const r = cv.getBoundingClientRect(); const d = Math.min(devicePixelRatio || 1, 2);
  SC = r.width < 520 ? 2 : r.width < 1000 ? 3 : 4;
  narrow = r.width < 600;    // a phone: the title fills the middle, he walks about above it
  cv.width = Math.ceil(r.width * d / SC); cv.height = Math.ceil(r.height * d / SC);
  W = cv.width; H = cv.height;
}
new ResizeObserver(size).observe(cv); size();
const P = { x: 0, y: 0, tx: null, ty: null, face: 1, aim: 0, cool: 0, flash: 0, recoil: 0 };
let zs = [], splats = [], pops = [], bullets = [], kills = 0, spin = 0, spawn = 0, clock = 0, idle = 0;
// a mouse leads him; a finger taps where he goes (dragging still scrolls the page)
const goTo = (e) => { const r = cv.getBoundingClientRect(); P.tx = (e.clientX - r.left) / r.width * W; P.ty = (e.clientY - r.top) / r.height * H; idle = e.pointerType === 'mouse' ? 3 : 5; };
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') goTo(e); });
cv.addEventListener('pointerdown', goTo);
const RING = 24, KNIVES = 3, RANGE = 120;
const KINDS = [['walker', 14, 2], ['runner', 26, 1], ['brute', 10, 4]];
function newZombie() {
  const side = Math.floor(Math.random() * 4); let x, y;
  if (side < 2) { x = side ? W + 12 : -12; y = Math.random() * H; } else { x = Math.random() * W; y = side === 2 ? -10 : H + 24; }
  const k = KINDS[Math.random() < .55 ? 0 : Math.random() < .6 ? 1 : 2];
  zs.push({ x, y, kind: k[0], sp: k[1] * (0.8 + Math.random() * .4), hp: k[2], f: Math.random() * 4, hit: 0 });
}
function hurt(z, push) {
  z.hp--; z.hit = .18; z.x += push.x; z.y += push.y;
  if (z.hp > 0) return;
  z.dead = true; kills++;
  splats.push({ x: z.x, y: z.y, n: 'splat_' + (kills % 5), a: 1 });
  pops.push({ x: z.x, y: z.y - 22, v: -30, a: 1, coin: kills % 3 === 0 });
}
function step(dt) {
  clock += dt; spin += dt * 5; idle -= dt;
  if (P.tx === null || idle < 0) {
    P.tx = W / 2 + Math.cos(clock * .5) * W * (narrow ? .3 : .22);
    P.ty = narrow ? H * .24 + Math.sin(clock * .8) * H * .07 : H * .42 + Math.sin(clock * .8) * H * .14;
  }
  const ox = P.x;
  P.x += (P.tx - P.x) * Math.min(1, dt * 4); P.y += (P.ty - P.y) * Math.min(1, dt * 4);
  const moving = Math.abs(P.x - ox) > .05;
  spawn -= dt; if (spawn < 0 && zs.length < 28) { newZombie(); spawn = .32; }
  // the pistol: it turns to the nearest zombie in reach, else where you walk, and fires once it points at it
  let near = null, nd = RANGE;
  for (const z of zs) { const d = Math.hypot(z.x - P.x, z.y - P.y); if (d < nd) { nd = d; near = z; } }
  const want = near ? Math.atan2(near.y - 8 - (P.y - 8), near.x - P.x) : (moving ? Math.atan2(P.ty - P.y, P.tx - P.x) : P.aim);
  let diff = Math.atan2(Math.sin(want - P.aim), Math.cos(want - P.aim));
  P.aim += diff * Math.min(1, dt * 14);
  P.face = Math.cos(P.aim) >= 0 ? 1 : -1;
  P.cool -= dt; P.flash = Math.max(0, P.flash - dt); P.recoil = Math.max(0, P.recoil - dt * 6);
  if (near && P.cool <= 0 && Math.abs(diff) < .2) {
    P.cool = .55; P.flash = .06; P.recoil = 1;
    const dx = Math.cos(P.aim), dy = Math.sin(P.aim);
    bullets.push({ x: P.x + dx * 14, y: P.y - 8 + dy * 14, vx: dx * 300, vy: dy * 300, life: .5 });
  }
  for (const b of bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    for (const z of zs) if (!z.dead && Math.hypot(z.x - b.x, z.y - 10 - b.y) < 7) { hurt(z, { x: b.vx * .02, y: b.vy * .02 }); b.life = 0; break; }
  }
  bullets = bullets.filter((b) => b.life > 0);
  for (const z of zs) {
    const dx = P.x - z.x, dy = P.y - z.y, d = Math.hypot(dx, dy) || 1;
    z.x += dx / d * z.sp * dt; z.y += dy / d * z.sp * dt; z.f += dt * 6; z.left = dx < 0; z.hit = Math.max(0, z.hit - dt);
    if (!z.dead && d < RING + 5 && z.hit <= 0) hurt(z, { x: -dx / d * 10, y: -dy / d * 10 });
  }
  zs = zs.filter((z) => !z.dead && z.x > -40 && z.x < W + 40 && z.y > -40 && z.y < H + 60);
  for (const s of splats) s.a -= dt * .12; splats = splats.filter((s) => s.a > 0).slice(-40);
  for (const p of pops) { p.y += p.v * dt; p.a -= dt * 1.2; } pops = pops.filter((p) => p.a > 0);
  document.getElementById('kills').textContent = kills;
}
const blit = (n, x, y) => { const r = S[n]; if (r) cx.drawImage(sheet, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3]), r[2], r[3]); };
function draw() {
  cx.imageSmoothingEnabled = false;
  for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) {
    const r = S['floor_hosp_' + (((x * 7 + y * 13) / 16) % 4 | 0)] || S.floor_hosp_0;
    if (r) cx.drawImage(sheet, r[0], r[1], 16, 16, x, y, 16, 16);
  }
  cx.fillStyle = 'rgba(14,16,19,.45)'; cx.fillRect(0, 0, W, H);
  for (const s of splats) { cx.globalAlpha = Math.min(1, s.a); const r = S[s.n]; if (r) cx.drawImage(sheet, r[0], r[1], r[2], r[3], s.x - r[2] / 2, s.y - r[3] / 2, r[2], r[3]); }
  cx.globalAlpha = 1;
  const things = zs.map((z) => ({ y: z.y, d: () => { if (z.hit > 0) cx.filter = 'brightness(2.4)'; blit(`${z.kind}_${z.left ? 'l' : 'r'}_${z.f % 4 | 0}`, z.x, z.y); cx.filter = 'none'; } }));
  things.push({ y: P.y, d: drawSurvivor });
  things.sort((a, b) => a.y - b.y).forEach((o) => o.d());
  // bullets: a bright head and a short hot trail
  for (const b of bullets) {
    cx.strokeStyle = 'rgba(242,196,58,.6)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(b.x - b.vx * .025, b.y - b.vy * .025); cx.lineTo(b.x, b.y); cx.stroke();
    cx.fillStyle = '#fff6c0'; cx.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 2, 2);
  }
  for (const p of pops) {
    cx.globalAlpha = Math.max(0, p.a); cx.font = '8px "TurretPi Start"';
    cx.fillStyle = '#0a0b0d'; cx.fillText('+1', p.x - 7, p.y + 1); cx.fillStyle = '#f2c43a'; cx.fillText('+1', p.x - 8, p.y);
    if (p.coin) { const r = S.ui_coin; cx.drawImage(sheet, r[0], r[1], r[2], r[3], p.x + 8, p.y - 8, r[2], r[3]); }
  }
  cx.globalAlpha = 1;
}
function drawSurvivor() {
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(P.x, P.y, 7, 3, 0, 0, 7); cx.fill();
  const walking = Math.hypot(P.tx - P.x, P.ty - P.y) > 1;
  blit(`player_walk_${P.face > 0 ? 'r' : 'l'}_${walking ? (clock * 8 % 4 | 0) : 0}`, P.x, P.y);
  // the pistol in the hand, turned to where it aims (flipped when it points left)
  const r = S.g_pistol;
  if (r) {
    const dx = Math.cos(P.aim), dy = Math.sin(P.aim) * .75;
    cx.save(); cx.translate(Math.round(P.x + dx * (3 - P.recoil * 2)), Math.round(P.y - 8 + dy * (3 - P.recoil * 2)));
    cx.rotate(Math.atan2(dy, dx)); if (dx < 0) cx.scale(1, -1);
    cx.drawImage(sheet, r[0], r[1], r[2], r[3], -1, -r[3] / 2, r[2], r[3]); cx.restore();
    if (P.flash > 0) {
      const mx = P.x + dx * (r[2] + 3), my = P.y - 8 + dy * (r[2] + 3);
      cx.fillStyle = 'rgba(255,217,77,.85)'; cx.beginPath(); cx.arc(mx, my, 3, 0, 7); cx.fill();
      cx.fillStyle = '#fffbe0'; cx.beginPath(); cx.arc(mx, my, 1.5, 0, 7); cx.fill();
    }
  }
  // the ring of knives
  cx.strokeStyle = 'rgba(242,196,58,.18)'; cx.beginPath(); cx.ellipse(P.x, P.y - 9, RING, RING * .55, 0, 0, 7); cx.stroke();
  const k = S.w_knife;
  for (let i = 0; i < KNIVES; i++) {
    const a = spin + i * Math.PI * 2 / KNIVES, kx = P.x + Math.cos(a) * RING * .45, ky = P.y - 9 + Math.sin(a) * RING * .25;
    cx.save(); cx.translate(kx, ky); cx.rotate(Math.atan2(Math.sin(a) * .55, Math.cos(a)));
    cx.drawImage(sheet, k[0], k[1], k[2], k[3], 0, -k[3] / 2, k[2], k[3]); cx.restore();
  }
}
let last = 0, heroOn = true;
new IntersectionObserver((es) => { heroOn = es[0].isIntersecting; }).observe(cv);
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (heroOn) { step(reduce ? dt * .3 : dt); draw(); }
  requestAnimationFrame(loop);
}

sheet.onload = () => {
  P.x = W / 2; P.y = narrow ? H * .24 : H * .45;
  for (let i = 0; i < 12; i++) newZombie();
  document.querySelectorAll('canvas[data-s]').forEach(paint); floors();
  requestAnimationFrame(loop);
};
sheet.src = '/knifepi/img/sprites.png';
})();
