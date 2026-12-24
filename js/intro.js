// Intro de la portada, una vez por visita (tools/build.py la mete en el HTML para que salga antes que nada): el logo se monta (imán), el aro brilla y vuela a la cabecera.
(() => {
  const T = 2 / 3;    // dura un tercio menos que la original (3,25 s)
  const target = document.querySelector('.top .brand img');
  if (!target || !Element.prototype.animate) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { if (sessionStorage.getItem('intro')) return; sessionStorage.setItem('intro', '1'); } catch (e) {}
  const A = '#f2a63b', R = '#e0483e';
  const ov = document.createElement('div');
  ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#07080f;display:grid;place-items:center;pointer-events:none';
  const S = Math.min(220, innerWidth * .5);
  ov.innerHTML = `<svg viewBox="0 0 100 100" width="${S}" height="${S}" style="overflow:visible;position:absolute;left:calc(50% - ${S / 2}px);top:calc(50% - ${S / 2}px)">
<style>*{transform-box:fill-box;transform-origin:center}</style>
<circle class="disc" cx="50" cy="50" r="48" fill="#1d2129"/>
<path class="ring" d="M50 9a41 41 0 1 1 0 82a41 41 0 1 1 0-82" fill="none" stroke="${A}" stroke-width="3" stroke-linecap="round" pathLength="100"/>
<rect class="top" x="27" y="31" width="46" height="8" rx="4" fill="${A}"/>
<rect class="l1" x="34" y="43" width="8" height="28" rx="4" fill="${A}"/>
<rect class="l2" x="46" y="54" width="8" height="17" rx="4" fill="${R}"/>
<rect class="l3" x="58" y="43" width="8" height="21" rx="4" fill="${A}"/></svg>`;
  document.body.appendChild(ov);
  target.style.opacity = '0';
  const svg = ov.querySelector('svg'), q = (s) => svg.querySelector(s);
  const O = 'cubic-bezier(.16,1,.3,1)', S2 = 'cubic-bezier(.65,0,.35,1)';
  const opt = (duration, delay, easing = O) => ({ duration: duration * T, delay: delay * T, easing, fill: 'both' });
  [['.top', 0], ['.l1', 90], ['.l2', 180], ['.l3', 270]].forEach(([c, a], i) =>
    q(c).animate([{ transform: `rotate(${a}deg) translate(90px) rotate(${-a * 3}deg)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'none' }], opt(1300, i * 70)));
  q('.ring').animate([{ strokeDasharray: '0 100', opacity: 0 }, { opacity: 1, offset: .05 }, { strokeDasharray: '100 0', opacity: 1 }], opt(700, 1000, S2));
  q('.disc').animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], opt(600, 1280));
  // brillo del aro
  svg.animate([{ filter: 'none' }, { filter: 'drop-shadow(0 0 16px rgba(242,166,59,.75))' }, { filter: 'none' }], { duration: 800 * T, delay: 1750 * T });
  const finish = () => { target.style.opacity = ''; ov.remove(); };
  setTimeout(() => {
    // vuela a su sitio en la cabecera
    const r = target.getBoundingClientRect(), s = svg.getBoundingClientRect();
    const dx = r.left + r.width / 2 - (s.left + s.width / 2), dy = r.top + r.height / 2 - (s.top + s.height / 2), k = r.width / s.width;
    const fly = svg.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${k})` }], { duration: 750 * T, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
    ov.animate([{ backgroundColor: 'rgba(7,8,15,1)' }, { backgroundColor: 'rgba(7,8,15,0)' }], { duration: 650 * T, delay: 100 * T, easing: 'ease', fill: 'forwards' });
    fly.onfinish = finish;
  }, 2500 * T);
  setTimeout(() => { if (ov.isConnected) finish(); }, 5000 * T);
})();
