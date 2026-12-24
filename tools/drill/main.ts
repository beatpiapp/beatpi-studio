// Lienzo de Endless Drill: el mundo del juego, bajando sin principio ni final.
import { Renderer, SKINS } from '@juego/render/renderer';
import { Descent } from './engine';
import { depthAt } from './gen';

class WebRenderer extends Renderer {
  /** Como el del juego, pero al tamaño del lienzo y no al de la ventana. */
  override resize() {
    const s = this as any, cv = this.canvas, r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    cv.width = w;
    cv.height = h;
    // en vertical 150 celdas de ancho, como en el móvil; en apaisado, algo más de alto
    this.scale = Math.max(2, Math.round(Math.min(w / 150, Math.min(h, window.innerHeight * dpr * 0.85) / 200)));
    this.W = Math.ceil(w / this.scale);
    this.H = Math.ceil(h / this.scale);
    this.BW = this.W + 2;
    this.BH = this.H + 2;
    s.lo.width = this.BW;
    s.lo.height = this.BH;
    s.img = s.loCtx.createImageData(this.BW, this.BH);
    s.buf = new Uint32Array(s.img.data.buffer);
    s.LW = Math.ceil(this.BW / 2) + 46;
    s.LH = Math.ceil(this.BH / 2) + 46;
    const n = s.LW * s.LH;
    for (const k of ['lr', 'lg', 'lb', 'dec']) s[k] = new Float32Array(n);
    s.solidCnt = new Uint8Array(n);
    s.ctx.imageSmoothingEnabled = false;
  }
}

function start(cv: HTMLCanvasElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = new WebRenderer(cv), g = new Descent((Math.random() * 1e6) | 0);
  const rail = document.querySelector<HTMLElement>('.depth');
  let offX = 0, offY = 0;
  /** el taladro se ve en el hueco que deja el texto */
  const frame = () => {
    const c = cv.getBoundingClientRect(), t = cv.parentElement?.querySelector('.copy')?.getBoundingClientRect();
    offX = offY = 0;
    if (t && t.top < c.bottom - 20 && t.width < c.width * 0.7) offX = -((t.right - c.left) / c.width / 2) * r.W;
    else if (c.width > 820) offX = -0.22 * r.W; // cabecera en apaisado: el título va a la izquierda
    else offY = r.H * 0.12;
  };
  const lang = document.documentElement.lang || 'es', hero = !!cv.closest('.hero');
  const fmt = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`);

  /** regla de profundidad al costado (en la portada ya la lleva el lateral) */
  const ruler = (camY: number) => {
    if (rail?.offsetWidth) return;
    const x = r.context, k = r.scale, W = cv.width, H = hero && offY ? cv.height * 0.5 : cv.height, fs = Math.max(10, Math.round(k * 2.3)), rx = W - k * 2;
    const top = camY - r.H / 2;
    x.font = `${fs}px "TurretPi Start", monospace`;
    x.textAlign = 'right';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(10,11,13,.5)';
    x.fillRect(rx - fs * 6, 0, W, H);
    for (let y = Math.ceil(top / 10) * 10; (y - top) * k < H; y += 10) {
      const big = y % 50 === 0, sy = Math.round((y - top) * k);
      x.fillStyle = big ? '#f2a63b' : 'rgba(233,228,216,.45)';
      x.fillRect(rx - (big ? fs : fs * 0.5), sy, big ? fs : fs * 0.5, Math.max(1, k >> 1));
      if (big) {
        x.fillStyle = 'rgba(233,228,216,.8)';
        x.fillText(fmt(depthAt(y)), rx - fs * 1.4, sy);
      }
    }
    const sy = Math.round((g.drill.y - top) * k), txt = fmt(depthAt(g.drill.y)), w = x.measureText(txt).width + fs * 1.8;
    x.fillStyle = '#f2a63b';
    x.fillRect(rx - w, sy - fs, w, fs * 2);
    x.fillStyle = '#14171c';
    x.fillText(txt, rx - fs * 0.9, sy + 1);
  };

  const draw = () => {
    const d = g.drill, camX = g.camX + offX, camY = g.camY + offY;
    r.render(g.world, {
      camX, camY, time: g.time, camps: [], particles: g.parts, sonar: null, shakeX: 0, shakeY: 0, ambient: 0.34,
      drill: { x: d.x, y: d.y, angle: d.angle, R: d.R, spin: d.spin, heat: d.bitHeat, drilling: d.drilling, lightRange: 130, skin: SKINS.classic.colors, hurtFlash: 0, parts: { bit: 'cone', cabin: 'glass', deco: 'none' } },
    });
    ruler(camY);
  };
  const ahead = () => {
    const x0 = r.viewX0 - 50, y0 = r.viewY0 - 50;
    g.world.prefetch(x0, y0, x0 + r.BW + 100, y0 + r.BH + 180, g.drill.x, g.drill.y + r.H * 0.4, 3);
  };

  let last = 0, acc = 0, raf = 0, seen = true;
  const loop = (now: number) => {
    raf = 0;
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    let moved = false;
    for (let n = 0; acc >= 1 / 60 && n < 4; n++, acc -= 1 / 60, moved = true) g.step(1 / 60, r.W / 2 + Math.abs(offX), r.H / 2 + Math.abs(offY));
    if (acc > 0.05) acc = 0;
    if (moved) {
      draw();
      ahead();
    }
    if (seen && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const kick = () => {
    if (raf || !ready || reduce || !seen || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  frame();
  // el primer trozo de mundo lo prepara el hilo aparte: la página no se para mientras tanto
  let ready = false;
  const begin = () => {
    const w = r.W / 2 + Math.abs(offX) + 70, h = r.H / 2 + Math.abs(offY) + 70;
    const x0 = Math.floor(g.camX - w), x1 = Math.ceil(g.camX + w), y0 = Math.floor(g.camY - h), y1 = Math.ceil(g.camY + h + 70);
    g.world.prefetch(x0, y0, x1, y1, g.camX, g.camY, 6);
    for (let y = y0; y < y1 + 64; y += 64)
      for (let x = x0; x < x1 + 64; x += 64)
        if (!g.world.ready(Math.min(x, x1), Math.min(y, y1))) return void setTimeout(begin, 12);
    // arranca con el túnel ya abierto
    g.world.ensureRect(x0, y0, x1, y1);
    for (let i = 0; i < 110; i++) g.step(1 / 60, 80, 80);
    ready = true;
    draw();
    cv.classList.add('on');
    kick();
  };
  begin();
  new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; kick(); }, { rootMargin: '100px' }).observe(cv);
  document.addEventListener('visibilitychange', kick);
  let size = cv.clientWidth + 'x' + cv.clientHeight, rt = 0;
  new ResizeObserver(() => {
    const s = cv.clientWidth + 'x' + cv.clientHeight;
    if (s === size) return;
    size = s;
    clearTimeout(rt);
    rt = window.setTimeout(() => { r.resize(); frame(); if (ready) draw(); }, 120);
  }).observe(cv);
}

const cv = document.getElementById('drill') as HTMLCanvasElement | null;
if (cv?.getContext) {
  // en la portada está muy abajo: el mundo no se genera hasta que se acerca
  const io = new IntersectionObserver((e) => {
    if (!e.some((x) => x.isIntersecting)) return;
    io.disconnect();
    setTimeout(() => start(cv), 0);
  }, { rootMargin: '600px' });
  io.observe(cv);
}
