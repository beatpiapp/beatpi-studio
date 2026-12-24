// Común a todas las páginas: vídeos solo a la vista, aviso de idioma y profundidad.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vids = document.querySelectorAll('video.loop');
  if (reduce) for (const v of vids) { v.controls = true; v.src = v.dataset.src; }
  else if (vids.length) {
    const io = new IntersectionObserver((es) => { for (const { target: v, isIntersecting: on } of es) {
      if (on) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => { v.controls = true; }); } else v.pause();
    } }, { threshold: .25 });
    vids.forEach((v) => io.observe(v));
  }

  // capturas: flechas, y con el ratón también se arrastran (en el móvil basta el dedo)
  for (const reel of document.querySelectorAll('.reel')) {
    const r = reel.querySelector('.rail'), arrows = reel.querySelectorAll('.arrow'); let x0 = 0, s0 = 0, held = false;
    const upd = () => { const max = r.scrollWidth - r.clientWidth; reel.classList.toggle('moves', max > 4); arrows.forEach((a) => { a.hidden = a.dataset.go < 0 ? r.scrollLeft < 8 : r.scrollLeft > max - 8; }); };
    arrows.forEach((a) => a.addEventListener('click', () => { const w = r.children[1].offsetLeft - r.children[0].offsetLeft; r.scrollBy({ left: a.dataset.go * w * Math.max(1, Math.floor(r.clientWidth * .6 / w)), behavior: reduce ? 'auto' : 'smooth' }); }));
    r.addEventListener('dragstart', (e) => e.preventDefault());
    r.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; held = true; x0 = e.clientX; s0 = r.scrollLeft; r.setPointerCapture(e.pointerId); r.classList.add('drag'); });
    r.addEventListener('pointermove', (e) => { if (held) r.scrollLeft = s0 - (e.clientX - x0); });
    for (const n of ['pointerup', 'pointercancel']) r.addEventListener(n, () => { held = false; r.classList.remove('drag'); });
    r.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); addEventListener('load', upd); upd();
  }

  // si el navegador habla otro de nuestros idiomas, se ofrece (nunca se redirige: los buscadores deben ver cada página)
  const HEY = { es: 'Ver esta página en español', en: 'View this page in English', de: 'Diese Seite auf Deutsch ansehen' };
  let saved = null; try { saved = localStorage.getItem('lang'); } catch (e) { /* ventana privada */ }
  const here = document.documentElement.lang, want = saved || (navigator.languages || [navigator.language]).map((l) => l.slice(0, 2)).find((l) => HEY[l]) || 'en';
  const keep = (l) => { try { localStorage.setItem('lang', l); } catch (e) { /* ventana privada */ } };
  document.querySelectorAll('.langs a').forEach((a) => a.addEventListener('click', () => keep(a.hreflang)));
  const alt = document.querySelector(`.langs a[hreflang="${want}"]`);
  if (want !== here && alt) {
    const d = document.createElement('div'); d.className = 'hey'; d.lang = want;
    const a = document.createElement('a'); a.href = alt.href; a.textContent = HEY[want]; a.onclick = () => keep(want);
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', { es: 'Cerrar', en: 'Close', de: 'Schließen' }[want]); b.onclick = () => { keep(here); d.remove(); };
    d.append(a, b); document.body.append(d);
  }

  // el taladro del lateral: de la calle al núcleo, a 500 km
  const dep = document.querySelector('.depth');
  if (dep) {
    const b = dep.querySelector('b'), core = document.getElementById('beatpi'); let tick = 0;
    const nf = new Intl.NumberFormat(here, { maximumFractionDigits: 0 });
    const upd = () => { tick = 0; const p = Math.min(1, scrollY / Math.max(1, core.offsetTop + core.offsetHeight / 2 - innerHeight / 2));
      dep.style.setProperty('--p', p.toFixed(4)); b.textContent = nf.format(500 * p * p) + ' km'; dep.classList.toggle('on', scrollY > innerHeight * .6); };
    addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, { passive: true }); upd();
  }
})();
