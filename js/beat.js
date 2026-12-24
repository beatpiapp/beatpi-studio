// Un trozo de beatPi en la web: tres anillos, seis sonidos sintetizados y las plantillas
// de la app. «Abrir este beat» usa el mismo código que la app (ShareCode.kt) y /beatpi/b/.
(() => {
  const cv = document.getElementById('beat'); if (!cv) return;
  const x = cv.getContext('2d'), box = cv.closest('.beat'), S = 800, C = S / 2, TAU = Math.PI * 2, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = ['#F2A65E', '#FF7D93', '#9DF0C4', '#B6A2FF', '#FFD36E', '#7FE3F0'], play = document.getElementById('beat-play'), open = document.getElementById('beat-open');
  const st = (s, n, ...k) => k.map((i) => ({ s, f: i / n })), ev = (n, s) => st(s, n, ...Array(n).keys());
  // las de Patterns.kt: [bpm, rejilla, anillos, tiempos por anillo]
  const TPL = [
    () => [95, 16, [ev(4, 0), [...st(5, 16, 0, 3, 6, 8, 11, 14), ...st(1, 16, 3, 6, 11, 14)], ev(8, 2)], [4, 4, 4]],
    () => [140, 32, [[...st(0, 32, 0, 22), ...st(5, 32, 0, 14, 22)], st(3, 32, 16), [...ev(8, 2), ...st(2, 32, 13, 29, 30, 31)]], [4, 4, 4]],
    () => [96, 12, [ev(4, 0), ev(3, 4), ev(6, 2)], [4, 4, 4]],
    () => [80, 16, [[...st(0, 16, 0, 8), ...st(3, 16, 4, 12)], [...st(5, 20, 0, 6, 12), ...st(4, 20, 16)], ev(8, 2)], [4, 5, 4]],
  ];
  let bpm, grid, rings, beats, slot = 0, ac = null, bus = null, noise = null, t0 = performance.now() / 1000, next = 0, on = false, vis = true;
  const now = () => (on ? ac.currentTime : performance.now() / 1000), rad = (i) => S * (.17 + .27 * (i + 1) / 3) - 8, per = (i) => beats[i] * 60 / bpm;
  // La barra gira al ritmo del anillo exterior, que no se mueve; los demás rotan (en vueltas) para que cada punto pase bajo ella cuando suena.
  const phases = () => { const t = Math.max(0, now() - t0); return beats.map((_, i) => (t / per(i)) % 1); }, turn = (ph, i) => ph[2] - ph[i];

  function hit(s, t) {
    const g = ac.createGain(); g.connect(bus);
    const env = (v, d) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); };
    const osc = (type, a, b, d) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); o.connect(g); o.start(t); o.stop(t + d + .05); };
    const nz = (type, f, d, to = g) => { const n = ac.createBufferSource(), q = ac.createBiquadFilter(); n.buffer = noise; q.type = type; q.frequency.value = f; n.connect(q).connect(to); n.start(t, Math.random() * .5, d + .05); };
    if (s === 0) { env(1, .32); osc('sine', 150, 45, .12); }
    else if (s === 1) { env(.55, .18); osc('triangle', 220, 160, .1); nz('highpass', 1500, .18); }
    else if (s === 2) { env(.22, .05); nz('highpass', 8000, .05); }
    else if (s === 3) { g.gain.setValueAtTime(.5, t); for (const o of [0, .012, .024]) { g.gain.setValueAtTime(.5, t + o); g.gain.linearRampToValueAtTime(.08, t + o + .01); } g.gain.setValueAtTime(.45, t + .035); g.gain.exponentialRampToValueAtTime(.001, t + .2); nz('bandpass', 1400, .2); }
    else if (s === 4) { env(.6, .25); osc('sine', 190, 95, .2); }
    else { const q = ac.createBiquadFilter(), o = ac.createOscillator(); q.type = 'lowpass'; q.frequency.setValueAtTime(700, t); q.frequency.exponentialRampToValueAtTime(120, t + .3); o.type = 'sawtooth'; o.frequency.value = 55; o.connect(q).connect(g); env(.55, .34); o.start(t); o.stop(t + .4); }
  }
  // programa los golpes que caen en los próximos 120 ms
  function plan() {
    if (!on) return; const to = ac.currentTime + .12;
    rings.forEach((r, i) => { const p = per(i); for (const h of r) for (let n = Math.ceil((next - t0) / p - h.f - 1e-9); t0 + (n + h.f) * p < to; n++) if (n >= 0) hit(h.s, Math.max(ac.currentTime, t0 + (n + h.f) * p)); });
    next = to;
  }
  play.addEventListener('click', async () => {
    if (on) { on = false; t0 = performance.now() / 1000 - (ac.currentTime - t0); ac.suspend(); }
    else {
      if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); bus = ac.createDynamicsCompressor(); const m = ac.createGain(); m.gain.value = .8; bus.connect(m).connect(ac.destination);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      await ac.resume(); t0 = next = ac.currentTime + .05; on = true; plan();
    }
    play.textContent = on ? box.dataset.pause : box.dataset.play; loop();
  });
  setInterval(plan, 30);

  async function link() {
    if (!window.CompressionStream) return;
    const j = { v: 1, bpm, grid, pack: 'basico', name: 'beatpi.app', rings: rings.map((r) => r.map((h) => ({ f: Math.round(h.f * 1e5) / 1e5, s: h.s }))) };
    if (beats.some((b) => b !== 4)) j.rb = beats;
    const b = new Uint8Array(await new Response(new Blob([JSON.stringify(j)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    open.href = '/beatpi/b/#' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  const press = (sel, el) => box.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', b === el));
  const load = (n) => { [bpm, grid, rings, beats] = TPL[n](); t0 = now(); next = t0; link(); };
  box.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => { load(+b.dataset.tpl); press('[data-tpl]', b); draw(); }));
  box.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => { slot = +b.dataset.slot; press('[data-slot]', b); if (on) hit(slot, ac.currentTime); }));
  document.getElementById('beat-clear').addEventListener('click', () => { rings = [[], [], []]; press('[data-tpl]', null); link(); draw(); });
  cv.addEventListener('click', (e) => {
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * S - C, py = (e.clientY - r.top) / r.height * S - C, d = Math.hypot(px, py);
    let i = 0; for (let k = 1; k < 3; k++) if (Math.abs(rad(k) - d) < Math.abs(rad(i) - d)) i = k;
    if (Math.abs(rad(i) - d) > 50) return;
    const n = grid * beats[i] / 4, f = (Math.round((((Math.atan2(py, px) + Math.PI / 2) / TAU - turn(phases(), i)) % 1 + 1) % 1 * n) % n) / n, near = rings[i].filter((h) => Math.abs(h.f - f) < 1e-6);
    if (near.length) rings[i] = rings[i].filter((h) => !near.includes(h)); else { rings[i].push({ f, s: slot }); if (on) hit(slot, ac.currentTime); }
    press('[data-tpl]', null); link(); draw();
  });

  const at = (r, f) => [C + Math.cos(f * TAU - Math.PI / 2) * r, C + Math.sin(f * TAU - Math.PI / 2) * r], dot = (p, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(p[0], p[1], r, 0, TAU); x.fill(); };
  function draw() {
    const ph = phases(), poly = beats.some((b) => b !== beats[0]); x.clearRect(0, 0, S, S);
    let kick = 0;
    rings.forEach((r, i) => {
      const R = rad(i), q = turn(ph, i), n = grid * beats[i] / 4, fl = (h) => { const a = (ph[i] - h.f + 1) % 1 * per(i); return Math.exp(-a / .18); };
      x.strokeStyle = 'rgba(170,178,200,.35)'; x.lineWidth = 2.5; x.beginPath(); x.arc(C, C, R, 0, TAU); x.stroke();
      for (let k = 0; k < n; k++) dot(at(R, k / n + q), poly && !k ? 7 : k % (n / beats[i]) ? 2.5 : 5, poly && !k ? '#F2A65E' : 'rgba(210,216,234,.45)');
      for (let s = 0; s < 6; s++) { const hs = r.filter((h) => h.s === s).sort((a, b) => a.f - b.f); if (hs.length < 2) continue; const g = Math.max(...hs.map(fl)); x.globalAlpha = .5 + .5 * g; x.strokeStyle = COL[s]; x.lineWidth = 3 + 4 * g; x.lineJoin = 'round'; x.beginPath(); hs.forEach((h, k) => x[k ? 'lineTo' : 'moveTo'](...at(R, h.f + q))); x.closePath(); x.stroke(); x.globalAlpha = 1; }
      for (const h of r) { const g = fl(h), p = at(R, h.f + q); if (h.s === 0) kick = Math.max(kick, g); x.globalAlpha = .22 + .3 * g; dot(p, 26 + 26 * g, COL[h.s]); x.globalAlpha = 1; dot(p, 13 + 8 * g, COL[h.s]); if (g > .05) dot(p, 13 * g, `rgba(255,255,255,${g})`); }
    });
    x.strokeStyle = '#F5F7FC'; x.lineWidth = 6; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(...at(80, ph[2])); x.lineTo(...at(rad(2) + 26, ph[2])); x.stroke();
    const r = 68 * (1 + .1 * kick), g = x.createRadialGradient(C - r * .3, C - r * .35, 0, C - r * .3, C - r * .35, r * 1.35); g.addColorStop(0, '#FFE3B8'); g.addColorStop(.45, '#E39A52'); g.addColorStop(1, '#6E421E');
    x.globalAlpha = .16 + .2 * kick; dot([C, C], r * 1.8, '#F2A65E'); x.globalAlpha = 1; dot([C, C], r, g);
  }
  let raf = 0; const loop = () => { if (raf) return; raf = requestAnimationFrame(function f() { raf = 0; draw(); if (vis && !document.hidden && (!reduce || on)) raf = requestAnimationFrame(f); }); };
  load(0); draw(); new IntersectionObserver((e) => { vis = e[0].isIntersecting; if (vis) loop(); }).observe(cv); document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
})();
