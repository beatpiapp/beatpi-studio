// Mini taller de joyería: una sola gema, las 4 fases del juego (limpiar, tallar, pulir, engastar).
(() => {
  const root = document.getElementById('bench');
  if (!root) return;
  const cv = root.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const $ = (s) => root.querySelector(s);

  const L = {
    steps: [['LIMPIAR', 'TALLAR', 'PULIR', 'ENGASTAR'], ['CLEAN', 'CUT', 'POLISH', 'SET'], ['REINIGEN', 'SCHLEIFEN', 'POLIEREN', 'FASSEN']],
    hint: [
      ['Toca la roca para romperla. Arrastra para cepillar la tierra. ¡Ojo: si picas la gema, se agrieta!',
        'Desliza de lado a lado para cortar una cara: en rojo, lo que quitas. Corta caras opuestas para ganar simetría (mín. 4 cortes).',
        'Frota cada cara hasta que brille (mín. 50%).',
        'Elige el metal de la montura y termina la joya.'],
      ['Tap the rock to break it. Drag to brush off the dirt. Careful: hit the gem and it cracks!',
        'Swipe across to cut a facet: red is what you remove. Cut opposite sides for symmetry (min. 4 cuts).',
        'Rub each facet until it shines (min. 50%).',
        'Pick the metal for the setting and finish the jewel.'],
      ['Tippe auf den Fels, um ihn zu brechen. Zieh, um die Erde abzubürsten. Achtung: Triffst du den Stein, bekommt er Risse!',
        'Wisch quer, um eine Facette zu schneiden: Rot wird entfernt. Schneide gegenüberliegende Seiten für Symmetrie (mind. 4 Schnitte).',
        'Reib jede Facette, bis sie glänzt (mind. 50 %).',
        'Wähle das Metall der Fassung und vollende das Schmuckstück.'],
    ],
    m: [['PESO', 'SIMETRÍA', 'CARAS', 'PULIDO', 'GRIETAS'], ['WEIGHT', 'SYMMETRY', 'FACETS', 'POLISH', 'CRACKS'], ['GEWICHT', 'SYMMETRIE', 'FACETTEN', 'POLITUR', 'RISSE']],
    next: ['SIGUIENTE ▶', 'NEXT ▶', 'WEITER ▶'],
    done: ['TERMINAR ✓', 'FINISH ✓', 'FERTIG ✓'],
    again: ['OTRA PIEDRA ↻', 'NEW STONE ↻', 'NEUER STEIN ↻'],
    metals: [['COBRE', 'PLATA', 'ORO'], ['COPPER', 'SILVER', 'GOLD'], ['KUPFER', 'SILBER', 'GOLD']],
    ruby: ['Rubí', 'Ruby', 'Rubin'],
    grade: ['CALIDAD', 'GRADE', 'QUALITÄT'],
    value: ['VALOR', 'VALUE', 'WERT'],
  };
  const li = () => Math.max(0, ['es', 'en', 'de'].indexOf(document.documentElement.lang));
  const tx = (k) => L[k][li()];

  // ---------- geometría ----------
  const LOOK = { dark: [108, 4, 26], mid: [222, 24, 60], light: [255, 130, 150] };
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const area = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a.x * b.y - b.x * a.y; } return Math.abs(s) / 2; };
  const centroid = (P) => { let x = 0, y = 0; for (const p of P) { x += p.x; y += p.y; } return { x: x / P.length, y: y / P.length }; };
  const side = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

  // corta el polígono por la recta a-b y se queda con el lado `keep` (signo)
  function clip(P, a, b, keep) {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i], q = P[(i + 1) % P.length];
      const sp = side(a, b, p) * keep, sq = side(a, b, q) * keep;
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) {
        const t = sp / (sp - sq);
        // la arista nueva (la del corte) sale del punto de entrada
        out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, rough: sp >= 0 ? false : p.rough, pol: 0 });
      }
    }
    return out;
  }
  // cada vértice guarda las propiedades de la arista que sale de él
  function symmetry(P) {
    const c = centroid(P); let diff = 0, tot = 0;
    const ray = (ang) => {
      const d = { x: Math.cos(ang), y: Math.sin(ang) }; let best = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const ex = b.x - a.x, ey = b.y - a.y, den = d.x * ey - d.y * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((a.x - c.x) * ey - (a.y - c.y) * ex) / den, u = ((a.x - c.x) * d.y - (a.y - c.y) * d.x) / den;
        if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
      }
      return best;
    };
    for (let i = 0; i < 24; i++) { const a = ray(i / 24 * Math.PI * 2), b = ray(i / 24 * Math.PI * 2 + Math.PI); diff += Math.abs(a - b); tot += a + b; }
    return Math.max(0, 1 - diff / tot * 2);
  }

  // ---------- estado ----------
  let S, size = 0, dpr = 1, phase = 0, gem, area0, cuts, cracks, rocks, dirt, crackLines, metal, chips, drag, result;
  const DG = 24;   // rejilla de tierra
  function reset() {
    const n = 10, seed = Math.random() * 6;
    gem = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + (Math.random() - .5) * .3;
      const r = .78 + .22 * Math.sin(a * 2 + seed) * .5 + Math.random() * .16;
      gem.push({ x: Math.cos(a) * r * 1.05, y: Math.sin(a) * r * .9, rough: true, pol: 0 });
    }
    area0 = area(gem); cuts = 0; cracks = 0; crackLines = []; metal = -1; chips = []; drag = null; result = null;
    rocks = [];
    for (let i = 0; i < 12; i++) {
      const a = i / 8 * Math.PI * 2 + Math.random() * .4, d = i < 8 ? .62 + Math.random() * .2 : .1 + Math.random() * .25;
      const pts = [], k = 7, r = .36 + Math.random() * .16;
      for (let j = 0; j < k; j++) { const b = j / k * Math.PI * 2; pts.push({ x: Math.cos(b) * r * (.75 + Math.random() * .4), y: Math.sin(b) * r * (.75 + Math.random() * .4) }); }
      rocks.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, pts, shade: Math.random() });
    }
    dirt = new Float32Array(DG * DG).fill(1);
    for (let gy = 0; gy < DG; gy++) for (let gx = 0; gx < DG; gx++) if (!inPoly(gem, { x: (gx + .5) / DG * 2.6 - 1.3, y: (gy + .5) / DG * 2.6 - 1.3 })) dirt[gy * DG + gx] = 0;
    dirtN = dirt.reduce((s, v) => s + v, 0);
    setPhase(0);
  }

  // coordenadas: la gema vive en [-1.3, 1.3]
  const toPx = (p) => ({ x: size / 2 + p.x * S, y: size * .46 + p.y * S });
  const fromPx = (x, y) => ({ x: (x - size / 2) / S, y: (y - size * .46) / S });
  const inPoly = (P, p) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const rockAt = (p) => rocks.findIndex((r) => inPoly(r.pts.map((q) => ({ x: q.x + r.x, y: q.y + r.y })), p));

  function stats() {
    const pol = gem.reduce((s, v) => s + v.pol, 0) / gem.length;
    const rough = gem.filter((v) => v.rough).length;
    const sym = symmetry(gem), weight = area(gem) / area0;
    const form = Math.min(1, cuts / 14) * .45 + sym * .55;
    const cut = form * Math.max(.4, 1 - rough * .06);
    const q = Math.max(.1, 1 - cracks * .18) * cut * (.45 + .55 * pol);
    return { pol, rough, sym, weight, q, facets: gem.length };
  }
  let dirtN = 1;
  const dirtLeft = () => dirt.reduce((s, v) => s + v, 0) / dirtN;

  // ---------- UI ----------
  function setPhase(p) {
    phase = p;
    const st = $('.jb-steps'); st.innerHTML = '';
    tx('steps').forEach((n, i) => { const d = document.createElement('div'); d.className = 'jb-st' + (i < p ? ' ok' : i === p ? ' on' : ''); d.textContent = `${i + 1} ${n}`; st.appendChild(d); });
    $('.jb-hint').textContent = tx('hint')[p];
    const mt = $('.jb-metals'); mt.innerHTML = ''; mt.hidden = p !== 3;
    if (p === 3) tx('metals').forEach((n, i) => {
      const b = document.createElement('button'); b.className = 'jb-btn' + (metal === i ? ' on' : ''); b.textContent = n;
      b.onclick = () => { metal = i; setPhase(3); };
      mt.appendChild(b);
    });
    ui();
  }
  function ready() {
    if (phase === 0) return rocks.length === 0 && dirtLeft() < .08;
    if (phase === 1) return cuts >= 4;
    if (phase === 2) return stats().pol >= .5;
    return metal >= 0;
  }
  function ui() {
    const s = stats(), names = tx('m');
    const row = (n, v, t, red) => `<div class="jb-m"><span>${n}</span><b>${t}</b><i class="${red ? 'red' : ''}"><u style="width:${Math.round(Math.min(1, v) * 100)}%"></u></i></div>`;
    $('.jb-meters').innerHTML =
      row(names[0], s.weight, (8 * s.weight).toFixed(1) + ' ct') +
      row(names[1], s.sym, Math.round(s.sym * 100) + '%') +
      row(names[2], Math.min(1, s.facets / 16), String(s.facets)) +
      row(names[3], s.pol, Math.round(s.pol * 100) + '%') +
      row(names[4], cracks / 5, String(cracks), true);
    const nb = $('.jb-next');
    nb.textContent = result ? tx('again') : phase === 3 ? tx('done') : tx('next');
    nb.disabled = !result && !ready();
    const r = $('.jb-result');
    r.hidden = !result;
    if (result) r.innerHTML = `<b class="g-${result.g}">${result.g}</b><span>${tx('ruby')} · ${tx('metals')[metal]}</span><span>${tx('value')} <em>${result.v.toLocaleString()}</em></span>`;
  }
  $('.jb-next').onclick = () => {
    if (result) return reset();
    if (!ready()) return;
    if (phase < 3) return setPhase(phase + 1);
    const s = stats();
    const g = s.q > .82 ? 'S' : s.q > .66 ? 'A' : s.q > .48 ? 'B' : 'C';
    const v = Math.round(640 * Math.sqrt(s.weight) * (1.5 + s.q * 6) * [1.1, 1.3, 1.6][metal] * 1.45 / 5) * 5;
    result = { g, q: s.q, v };
    for (let i = 0; i < 40; i++) chips.push({ x: (Math.random() - .5) * .6, y: (Math.random() - .5) * .6, vx: (Math.random() - .5) * 3, vy: -Math.random() * 3, life: 1.2, c: [255, 240, 180], star: true });
    ui();
  };
  new MutationObserver(() => setPhase(phase)).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // ---------- entrada ----------
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * size / r.width, y: (e.clientY - r.top) * size / r.height }; };
  cv.addEventListener('pointerdown', (e) => { if (result) return; cv.setPointerCapture(e.pointerId); const p = pos(e); drag = { a: p, b: p, moved: 0 }; });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = pos(e), w = fromPx(p.x, p.y), d = Math.hypot(p.x - drag.b.x, p.y - drag.b.y);
    drag.moved += d; drag.b = p;
    if (phase === 0 && drag.moved > 8) {
      // cepillo
      for (let gy = 0; gy < DG; gy++) for (let gx = 0; gx < DG; gx++) {
        const cx = (gx + .5) / DG * 2.6 - 1.3, cy = (gy + .5) / DG * 2.6 - 1.3;
        if (Math.hypot(cx - w.x, cy - w.y) < .28 && rockAt({ x: cx, y: cy }) < 0) dirt[gy * DG + gx] = Math.max(0, dirt[gy * DG + gx] - d / S * 1.6);
      }
      ui();
    } else if (phase === 2) {
      const c = centroid(gem);
      for (let i = 0; i < gem.length; i++) {
        const tri = [c, gem[i], gem[(i + 1) % gem.length]];
        if (inPoly(tri, w)) gem[i].pol = Math.min(1, gem[i].pol + d / S * .45);
      }
      if (Math.random() < .3) chips.push({ x: w.x, y: w.y, vx: (Math.random() - .5), vy: -Math.random(), life: .5, c: [255, 255, 255], star: true });
      ui();
    }
  });
  const up = () => {
    if (!drag) return;
    const a = fromPx(drag.a.x, drag.a.y), b = fromPx(drag.b.x, drag.b.y), moved = drag.moved;
    if (phase === 0 && moved < 8) {
      const i = rockAt(a);
      if (i >= 0) {
        const r = rocks[i];
        for (let k = 0; k < 10; k++) chips.push({ x: r.x, y: r.y, vx: (Math.random() - .5) * 3, vy: -Math.random() * 2.5, life: .9, c: [120 + r.shade * 40, 100 + r.shade * 30, 80] });
        rocks.splice(i, 1);
      } else if (inPoly(gem, a)) {
        cracks++;
        const ang = Math.random() * Math.PI * 2, len = .25 + Math.random() * .25;
        if (crackLines.length < 14) crackLines.push([a, { x: a.x + Math.cos(ang) * len, y: a.y + Math.sin(ang) * len }, { x: a.x + Math.cos(ang + 2.4) * len * .6, y: a.y + Math.sin(ang + 2.4) * len * .6 }]);
      }
      ui();
    } else if (phase === 1 && Math.hypot(b.x - a.x, b.y - a.y) > .15) {
      const c = centroid(gem), keep = Math.sign(side(a, b, c)) || 1;
      const kept = clip(gem, a, b, keep);
      const A = area(kept);
      if (kept.length >= 3 && A < area(gem) - .004 && A > area0 * .3) {
        const removed = clip(gem, a, b, -keep);
        const rc = centroid(removed);
        for (let k = 0; k < 8; k++) chips.push({ x: rc.x, y: rc.y, vx: (rc.x - c.x) * 3 + (Math.random() - .5), vy: (rc.y - c.y) * 3 - Math.random(), life: .8, c: LOOK.mid });
        gem = kept; cuts++;
        crackLines = crackLines.filter((l) => inPoly(gem, l[0]));
      }
      ui();
    }
    drag = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', () => (drag = null));

  // ---------- dibujo ----------
  function drawGem(t) {
    const c = centroid(gem), cp = toPx(c);
    const P = gem.map(toPx);
    const T = gem.map((v) => toPx({ x: c.x + (v.x - c.x) * .55, y: c.y + (v.y - c.y) * .55 }));
    const showPol = phase >= 2;
    if (phase === 0) { // piedra en bruto: un pedrusco mate
      ctx.fillStyle = css(mix(LOOK.dark, [120, 90, 95], .35));
      ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
      ctx.fillStyle = css(mix(LOOK.mid, [150, 110, 115], .5), .8);
      ctx.beginPath(); T.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = css(LOOK.dark); ctx.lineWidth = Math.max(2, S / 45);
      ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,235,240,.85)'; ctx.lineWidth = Math.max(1.5, S / 70);
      for (const l of crackLines) { const a = toPx(l[0]), b = toPx(l[1]), d = toPx(l[2]); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
      return;
    }
    for (let i = 0; i < gem.length; i++) {
      const j = (i + 1) % gem.length, v = gem[i];
      const ex = gem[j].x - v.x, ey = gem[j].y - v.y, nl = Math.hypot(ex, ey) || 1;
      const nx = ey / nl, ny = -ex / nl;
      const lum = .5 + .5 * (nx * -.6 + ny * -.8);
      let col = lum < .5 ? mix(LOOK.dark, LOOK.mid, lum * 2) : mix(LOOK.mid, LOOK.light, (lum - .5) * 2);
      if (v.rough) col = mix(col, [120, 90, 95], .55);
      else if (showPol) col = mix(mix(col, [150, 120, 125], .4), col, v.pol);
      ctx.fillStyle = css(col);
      ctx.beginPath(); ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y); ctx.lineTo(T[j].x, T[j].y); ctx.lineTo(T[i].x, T[i].y); ctx.closePath(); ctx.fill();
      if (v.rough) { // textura mate
        ctx.fillStyle = 'rgba(60,40,40,.35)';
        for (let k = 0; k < 6; k++) { const f = (k * 37 % 10) / 10, g2 = (k * 61 % 10) / 10 * .8 + .1; const x = P[i].x + (P[j].x - P[i].x) * f + (T[i].x - P[i].x) * g2 * .7, y = P[i].y + (P[j].y - P[i].y) * f + (T[i].y - P[i].y) * g2 * .7; ctx.fillRect(x, y, 3, 3); }
      }
    }
    // mesa
    let tb = mix(LOOK.mid, LOOK.light, .35);
    if (showPol) tb = mix(mix(tb, [150, 120, 125], .4), tb, stats().pol);
    ctx.fillStyle = css(tb);
    ctx.beginPath(); T.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
    // aristas
    ctx.strokeStyle = css(LOOK.light, .55); ctx.lineWidth = Math.max(1, S / 90);
    ctx.beginPath();
    for (let i = 0; i < P.length; i++) { ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(T[i].x, T[i].y); }
    P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = css(LOOK.dark); ctx.lineWidth = Math.max(2, S / 45);
    ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
    // brillo según el pulido
    const pol = stats().pol;
    if (phase >= 2 && pol > .2) {
      const k = (Math.sin(t * 2) + 1) / 2;
      ctx.fillStyle = `rgba(255,255,255,${(.25 + .5 * k) * pol})`;
      const sx = T[0].x + (cp.x - T[0].x) * .4, sy = T[0].y + (cp.y - T[0].y) * .4, r = S * .06 * (1 + pol);
      ctx.beginPath(); ctx.moveTo(sx, sy - r * 2); ctx.lineTo(sx + r * .4, sy - r * .4); ctx.lineTo(sx + r * 2, sy); ctx.lineTo(sx + r * .4, sy + r * .4); ctx.lineTo(sx, sy + r * 2); ctx.lineTo(sx - r * .4, sy + r * .4); ctx.lineTo(sx - r * 2, sy); ctx.lineTo(sx - r * .4, sy - r * .4); ctx.closePath(); ctx.fill();
    }
    // grietas
    ctx.strokeStyle = 'rgba(255,235,240,.85)'; ctx.lineWidth = Math.max(1.5, S / 70);
    for (const l of crackLines) { const a = toPx(l[0]), b = toPx(l[1]), d = toPx(l[2]); ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.lineTo(d.x, d.y); ctx.stroke(); }
  }

  function drawSetting() {
    if (metal < 0) return;
    const M = [[[96, 40, 20], [208, 120, 66], [255, 206, 160]], [[80, 86, 100], [196, 202, 214], [255, 255, 255]], [[130, 82, 10], [240, 188, 48], [255, 246, 170]]][metal];
    const c = toPx({ x: 0, y: 0 }), r = S * 1.25;
    // aro del anillo
    ctx.lineWidth = S * .16; ctx.strokeStyle = css(M[0]);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + S * 1.25, r * .8, r * .55, 0, Math.PI * 1.08, Math.PI * 1.92, true); ctx.stroke();
    ctx.lineWidth = S * .1; ctx.strokeStyle = css(M[1]);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + S * 1.25, r * .8, r * .55, 0, Math.PI * 1.08, Math.PI * 1.92, true); ctx.stroke();
    ctx.lineWidth = S * .03; ctx.strokeStyle = css(M[2]);
    ctx.beginPath(); ctx.ellipse(c.x, c.y + S * 1.22, r * .8, r * .52, 0, Math.PI * 1.2, Math.PI * 1.8, true); ctx.stroke();
    // cesta
    ctx.fillStyle = css(M[1]);
    ctx.beginPath(); ctx.moveTo(c.x - S * .7, c.y + S * .5); ctx.lineTo(c.x + S * .7, c.y + S * .5); ctx.lineTo(c.x + S * .35, c.y + S * .95); ctx.lineTo(c.x - S * .35, c.y + S * .95); ctx.closePath(); ctx.fill();
    ctx.fillStyle = css(M[0]); ctx.fillRect(c.x - S * .7, c.y + S * .5, S * 1.4, S * .08);
  }
  function drawProngs() {
    if (metal < 0) return;
    const M = [[208, 120, 66], [196, 202, 214], [240, 188, 48]][metal];
    ctx.fillStyle = css(M); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
    const c = centroid(gem);
    for (const ang of [-2.4, -.75, .75, 2.4]) {
      // garra en el borde de la gema
      let best = null, bd = 1e9;
      for (const v of gem) { const a = Math.atan2(v.y - c.y, v.x - c.x), d = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))); if (d < bd) { bd = d; best = v; } }
      const p = toPx(best);
      ctx.beginPath(); ctx.arc(p.x, p.y, S * .07, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016), t = now / 1000; last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    // banco
    const bg = ctx.createRadialGradient(size / 2, size * .46, 0, size / 2, size * .46, size * .6);
    bg.addColorStop(0, '#3a3140'); bg.addColorStop(1, '#17151c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
    drawSetting();
    drawGem(t);
    drawProngs();
    if (phase === 0) {
      // tierra
      const cell = 2.6 / DG * S;
      for (let gy = 0; gy < DG; gy++) for (let gx = 0; gx < DG; gx++) {
        const d = dirt[gy * DG + gx]; if (d <= 0) continue;
        const w = { x: (gx + .5) / DG * 2.6 - 1.3, y: (gy + .5) / DG * 2.6 - 1.3 };
        if (!inPoly(gem, w)) continue;
        ctx.fillStyle = `rgba(${96 + ((gx * 7 + gy * 3) % 3) * 12},70,46,${d * .92})`;
        const p = toPx({ x: w.x - 1.3 / DG, y: w.y - 1.3 / DG });
        ctx.fillRect(Math.floor(p.x), Math.floor(p.y), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
      }
      for (const r of rocks) {
        const pts = r.pts.map((q) => toPx({ x: q.x + r.x, y: q.y + r.y }));
        const g = 90 + r.shade * 40;
        ctx.fillStyle = `rgb(${g + 14},${g},${g - 16})`; ctx.strokeStyle = '#2a2420'; ctx.lineWidth = Math.max(2, S / 50);
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(pts[5].x, pts[5].y, S * .1, S * .05);
      }
    }
    // vista previa del corte
    if (phase === 1 && drag && drag.moved > 6) {
      const a = fromPx(drag.a.x, drag.a.y), b = fromPx(drag.b.x, drag.b.y);
      if (Math.hypot(b.x - a.x, b.y - a.y) > .05) {
        const keep = Math.sign(side(a, b, centroid(gem))) || 1;
        const rem = clip(gem, a, b, -keep);
        if (rem.length >= 3) {
          ctx.fillStyle = 'rgba(255,40,60,.55)';
          ctx.beginPath(); rem.map(toPx).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill();
        }
        const dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy);
        const p1 = toPx({ x: a.x - dx / n * 3, y: a.y - dy / n * 3 }), p2 = toPx({ x: a.x + dx / n * 3, y: a.y + dy / n * 3 });
        ctx.setLineDash([6, 5]); ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // partículas
    for (let i = chips.length - 1; i >= 0; i--) {
      const p = chips[i]; p.vy += 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) { chips.splice(i, 1); continue; }
      const q = toPx(p); ctx.fillStyle = css(p.c, Math.min(1, p.life * 2));
      const s = p.star ? 3 : Math.max(3, S / 22); ctx.fillRect(q.x, q.y, s, s);
    }
    raf = vis ? requestAnimationFrame(frame) : 0;
  }

  function resize() {
    const r = cv.getBoundingClientRect();
    size = r.width; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(size * dpr); cv.height = Math.round(size * dpr);
    S = size * .3;
  }
  let raf = 0, vis = false;
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis && !raf) raf = requestAnimationFrame(frame); }).observe(cv);
  addEventListener('resize', resize);
  resize(); reset();
})();
