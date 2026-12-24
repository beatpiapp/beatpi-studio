// Cabecera de Endless Drill: el taladro baja por un mundo de píxeles sin fin.
// Solo se guardan las filas visibles (más un margen): las que salen por arriba se descartan.
(() => {
  const cv = document.getElementById('drill');
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- ruido ----------
  const SEED = (Math.random() * 1e9) | 0;
  const hash = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + (SEED + s) * 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (t) => t * t * (3 - 2 * t);
  const vnoise = (x, y, s) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const fbm = (x, y, s) => vnoise(x, y, s) * .6 + vnoise(x * 2.1, y * 2.1, s + 7) * .3 + vnoise(x * 4.3, y * 4.3, s + 13) * .1;

  // ---------- estratos (paletas inspiradas en el juego) ----------
  const STRATA = [
    { rock: ['#6b4a2f', '#7a5536', '#5e4029', '#86603c'], ore: ['#c98a4b', '#b87333'], gem: ['#8fd6ff', '#e7fbff'] },          // tierra
    { rock: ['#8c6a4f', '#9a7758', '#7b5c43', '#a8855f'], ore: ['#d9d9d9', '#bfc5cc'], gem: ['#ff9d2e', '#ffe28c'] },          // arcilla
    { rock: ['#a88b5f', '#b89a6a', '#977b52', '#c2a777'], ore: ['#ffd34d', '#e8b53a'], gem: ['#29c96b', '#9dffc3'] },          // sedimentaria
    { rock: ['#7d7f86', '#8d8f97', '#6c6e75', '#9a9ca3'], ore: ['#f0c040', '#fff1a0'], gem: ['#e2203c', '#ff8a9a'] },          // granito
    { rock: ['#3f4656', '#4a5264', '#353b49', '#565f73'], ore: ['#9fb8d6', '#d8e4f2'], gem: ['#2a5cff', '#a8bcff'] },          // pizarra
    { rock: ['#2b2a30', '#36343c', '#232227', '#413e48'], ore: ['#ff6a1a', '#ffb070'], gem: ['#c4eefc', '#ffffff'] },          // basalto
    { rock: ['#3a2f5c', '#46386d', '#30264d', '#54438a'], ore: ['#6ef0d2', '#e2aaff'], gem: ['#ff96d8', '#fff4be'] },          // cristal
    { rock: ['#4a1f18', '#5a271d', '#3c1913', '#6b3022'], ore: ['#ffb020', '#ffe070'], gem: ['#ffd23a', '#fff6c8'] },          // manto
    { rock: ['#151826', '#1c2033', '#10131e', '#252a42'], ore: ['#7f6bff', '#c8bfff'], gem: ['#96ecff', '#ffffff'] },          // abismo
  ];
  const STRATUM_ROWS = 260;            // filas por estrato
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const PAL = STRATA.map((s) => ({ rock: s.rock.map(hex), ore: s.ore.map(hex), gem: s.gem.map(hex) }));
  const WATER = [[40, 110, 210], [70, 150, 240]], LAVA = [[255, 90, 20], [255, 170, 40]];
  const CAVE = [12, 12, 16], TUNNEL = [20, 18, 22], SKY = [92, 160, 220], GRASS = [[78, 150, 60], [96, 176, 72]];

  // materiales: 0 aire de cueva, 1 roca, 2 mena, 3 gema, 4 agua, 5 lava, 6 túnel, 7 cielo, 8 hierba
  let W = 0, H = 0, CELL = 4, COLS = 0, VIEW = 0;
  let rows = [];          // [{y, m: Uint8Array, v: Uint8Array}]
  let topRow = 0;         // índice de mundo de rows[0]

  function genRow(y) {
    const m = new Uint8Array(COLS), v = new Uint8Array(COLS);
    const si = Math.floor(y / STRATUM_ROWS) % STRATA.length;
    for (let x = 0; x < COLS; x++) {
      v[x] = (hash(x, y, 1) * 4) | 0;
      if (y < 10) { m[x] = 7; continue; }
      if (y < 13) { m[x] = 8; continue; }
      const cave = fbm(x * .045, y * .06, 3);
      if (y > 30 && cave > .68) {
        // charcos en el fondo de las cuevas
        const below = fbm(x * .045, (y + 3) * .06, 3);
        m[x] = below <= .68 && hash(x >> 4, y >> 4, 9) < .35 ? (si >= 5 ? 5 : 4) : 0;
        continue;
      }
      const ore = vnoise(x * .22, y * .22, 5 + si);
      if (ore > .84) { m[x] = 2; continue; }
      if (y > 20 && hash(x, y, 2) > .9965) { m[x] = 3; continue; }
      m[x] = 1;
    }
    // las gemas son pepitas de 2x2
    return { y, si, m, v };
  }

  function colorOf(r, x, t) {
    const p = PAL[r.si], k = r.m[x], v = r.v[x];
    switch (k) {
      case 0: return CAVE;
      case 1: return p.rock[v];
      case 2: return p.ore[v & 1];
      case 3: return (Math.sin(t * 4 + x + r.y) > .6) ? [255, 255, 255] : p.gem[v & 1];
      case 4: return WATER[(Math.sin(t * 3 + x * .7 + r.y * .3) > 0) | 0];
      case 5: return LAVA[(Math.sin(t * 3 + x * .5 + r.y * .4) > 0) | 0];
      case 6: return TUNNEL;
      case 7: return SKY;
      default: return GRASS[v & 1];
    }
  }

  // ---------- taladro ----------
  const drill = { x: 0, y: 6, tx: 0, vx: 0, ang: 0 };   // en celdas (mundo)
  let speed = 9;                                         // celdas por segundo
  const parts = [];

  function rowAt(y) { return rows[y - topRow]; }
  function ensureRows() {
    const need = Math.ceil(drill.y - VIEW * .4) - 4;    // primera fila visible
    while (topRow < need && rows.length) { rows.shift(); topRow++; }   // se descartan las de arriba
    const last = need + VIEW + 8;
    while (topRow + rows.length < last) rows.push(genRow(topRow + rows.length));
  }

  function carve(t) {
    const R = 3.2, cx = drill.x, cy = drill.y + 2;
    for (let yy = Math.floor(cy - R - 3); yy <= cy + R; yy++) {
      const r = rowAt(yy); if (!r) continue;
      for (let xx = Math.floor(cx - R); xx <= cx + R; xx++) {
        if (xx < 0 || xx >= COLS) continue;
        const dx = xx - cx, dy = yy - cy;
        if (dx * dx + dy * dy > R * R && !(dy < 0 && Math.abs(dx) <= R)) continue;
        const k = r.m[xx];
        if (k === 1 || k === 2 || k === 3 || k === 8) {
          if (parts.length < 260 && Math.random() < (k === 1 ? .12 : .9)) {
            const c = colorOf(r, xx, t);
            parts.push({ x: xx, y: yy, vx: (Math.random() - .5) * 18, vy: -Math.random() * 14 - 4, life: .6 + Math.random() * .6, c, big: k !== 1 });
          }
          r.m[xx] = 6;
        } else if (k === 0 || k === 4 || k === 5) r.m[xx] = 6;
      }
    }
  }

  function pickTarget() {
    const margin = Math.max(8, COLS * .12);
    drill.tx = margin + Math.random() * (COLS - margin * 2);
  }

  function step(dt, t) {
    // la ruta: deriva hacia un objetivo que cambia de vez en cuando
    if (Math.abs(drill.tx - drill.x) < 1 || Math.random() < dt * .25) pickTarget();
    const want = Math.max(-1, Math.min(1, (drill.tx - drill.x) / 12)) * 7;
    drill.vx += (want - drill.vx) * Math.min(1, dt * 1.5);
    // en cuevas y fluidos cae más rápido
    const below = rowAt(Math.floor(drill.y + 4));
    const open = below && below.m[Math.round(drill.x)] !== undefined && [0, 4, 5, 6].includes(below.m[Math.round(drill.x)]);
    speed += ((open ? 22 : 8) - speed) * Math.min(1, dt * 3);
    drill.x = Math.max(4, Math.min(COLS - 5, drill.x + drill.vx * dt));
    drill.y += speed * dt;
    drill.ang = Math.atan2(drill.vx, speed);
    ensureRows();
    carve(t);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += 40 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
  }

  // ---------- dibujo ----------
  let img = null, buf = null, off = null, offc = null;
  function draw(t) {
    const camY = drill.y - VIEW * .42;                 // el taladro queda centrado (un poco arriba)
    const iy = Math.floor(camY), fy = camY - iy;
    const d = img.data;
    for (let ry = 0; ry < VIEW + 1; ry++) {
      const r = rowAt(iy + ry);
      for (let x = 0; x < COLS; x++) {
        const c = r ? colorOf(r, x, t) : iy + ry < 13 ? SKY : CAVE, o = (ry * COLS + x) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    offc.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, -fy * CELL, COLS * CELL, (VIEW + 1) * CELL);

    // partículas
    for (const p of parts) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.fillStyle = `rgb(${p.c[0]},${p.c[1]},${p.c[2]})`;
      const s = p.big ? CELL : CELL * .75;
      ctx.fillRect(Math.round(p.x * CELL), Math.round((p.y - camY) * CELL), s, s);
    }
    ctx.globalAlpha = 1;

    // taladro (pixel art, en celdas)
    const px = drill.x * CELL, py = (drill.y - camY) * CELL;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-drill.ang);
    const u = CELL;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x * u, y * u, w * u, h * u); };
    // luz del faro
    const g = ctx.createRadialGradient(0, 4 * u, u, 0, 6 * u, 22 * u);
    g.addColorStop(0, 'rgba(255,220,120,.28)'); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.fillRect(-22 * u, -10 * u, 44 * u, 40 * u);
    // orugas
    R(-5, -6, 2, 8, '#222'); R(3, -6, 2, 8, '#222');
    for (let i = 0; i < 4; i++) { const o = ((t * 12 + i * 2) % 8) - 6; R(-5, o, 2, 1, '#555'); R(3, o, 2, 1, '#555'); }
    // cuerpo
    R(-3, -7, 6, 8, '#f2b21b'); R(-3, -7, 6, 1, '#ffe07a'); R(-3, 0, 6, 1, '#a86e00');
    R(-2, -5, 4, 2, '#2c3e57'); R(-1, -5, 2, 1, '#8fd6ff');
    // broca giratoria
    const sp = (t * 30) | 0;
    const bit = [[-3, 1, 6], [-2, 2, 4], [-2, 3, 4], [-1, 4, 2], [-1, 5, 2], [0, 6, 1]];
    bit.forEach(([x, y, w], i) => {
      R(x, y, w, 1, (i + sp) % 2 ? '#c9d1db' : '#8a94a3');
      R(x, y, 1, 1, '#eef3f8');
    });
    // chispas en la punta
    if (Math.random() < .7) R((Math.random() * 4 - 2) | 0, 6 + ((Math.random() * 2) | 0), 1, 1, Math.random() < .5 ? '#fff6c8' : '#ffb020');
    ctx.restore();

    // regla de profundidad al costado, como en el juego (1 km = 600 filas)
    if (document.querySelector('.depth')?.offsetWidth) return;   // en la portada ya la lleva el lateral
    const KM = 600, fs = Math.max(9, Math.round(CELL * 2.2));
    const rx = W - Math.max(8, CELL * 2);
    ctx.fillStyle = 'rgba(14,16,19,.45)';
    ctx.fillRect(rx - fs * 4.6, 0, W - rx + fs * 4.6, H);
    ctx.font = `${fs}px "TurretPi Start", monospace`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const step = KM / 100;                                   // una marca cada 0,01 km
    const first = Math.ceil((camY - 13) / step);
    for (let k = first; (13 + k * step - camY) * CELL < H + 10; k++) {
      const y = Math.round((13 + k * step - camY) * CELL), big = k % 5 === 0;
      if (k < 0) continue;
      ctx.fillStyle = big ? 'rgba(242,166,59,.9)' : 'rgba(233,228,216,.45)';
      ctx.fillRect(rx - (big ? fs * 1.2 : fs * .6), y, big ? fs * 1.2 : fs * .6, Math.max(1, CELL / 2));
      if (big) { ctx.fillStyle = 'rgba(233,228,216,.75)'; ctx.fillText((k / 100).toFixed(2), rx - fs * 1.5, y); }
    }
    // marcador a la altura del taladro
    const ky = Math.round(py), km = Math.max(0, (drill.y - 13) / KM);
    const txt = km.toFixed(2) + ' km', tw = ctx.measureText(txt).width + fs * 1.2;
    ctx.fillStyle = '#f2a63b';
    ctx.beginPath(); ctx.moveTo(rx, ky); ctx.lineTo(rx - fs * .8, ky - fs * .9); ctx.lineTo(rx - fs * .8 - tw, ky - fs * .9); ctx.lineTo(rx - fs * .8 - tw, ky + fs * .9); ctx.lineTo(rx - fs * .8, ky + fs * .9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#14171c'; ctx.fillText(txt, rx - fs * 1.4, ky + 1);
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
    if (!W || !H) return false;
    cv.width = W; cv.height = H;
    CELL = Math.max(3, Math.round(Math.min(W, H * 1.6) / 220));
    const cols = Math.ceil(W / CELL);
    VIEW = Math.ceil(H / CELL) + 1;
    if (cols !== COLS) {
      COLS = cols; rows = []; topRow = 0;
      drill.x = drill.tx = COLS / 2; drill.y = 6;
    }
    off = document.createElement('canvas'); off.width = COLS; off.height = VIEW + 1;
    offc = off.getContext('2d'); img = offc.createImageData(COLS, VIEW + 1);
    ensureRows();
    return true;
  }

  if (!resize()) return;
  // arranca ya bajo tierra
  for (let i = 0; i < 90; i++) step(1 / 30, i / 30);
  cv.classList.add('on');

  let last = 0, t = 3, visible = true, raf = 0;
  const loop = (now) => {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; t += dt;
    step(dt, t); draw(t);
    if (visible && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && visible && !document.hidden && !reduce) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  if (reduce) draw(t); else kick();
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; kick(); }).observe(cv);
  document.addEventListener('visibilitychange', kick);
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (resize()) draw(t); }, 150); });
})();
