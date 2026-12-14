import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/inter-tight/300.css';
import '@fontsource/inter-tight/400.css';
import '@fontsource/inter-tight/500.css';
import '@fontsource/caveat/400.css';
import '@fontsource/caveat/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';
import { buildWorld } from './world.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const M = matchMedia('(max-width: 760px)').matches;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const Q = new URLSearchParams(location.search);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const view = $('#view'), world = $('#world');
const W = buildWorld(M);
world.innerHTML = W.html;

// ───────── cámara: (x,y) = punto del mundo en el centro útil de la pantalla, z = zoom
const cam = { x: 0, y: 4300, z: 0.4 };
let vw = innerWidth, vh = innerHeight;
const TOPH = M ? 64 : 80, BOTH = M ? 96 : 110;
const cy = () => (vh + TOPH - BOTH) / 2;
const ZMIN = () => Math.min(vw / W.bounds[2], vh / W.bounds[3]) * 0.9, ZMAX = 2.4;
let moving = 0, restT = 0;
function apply() {
  world.style.transform = `translate3d(${(vw / 2 - cam.x * cam.z).toFixed(2)}px,${(cy() - cam.y * cam.z).toFixed(2)}px,0) scale(${cam.z.toFixed(5)})`;
  if (!moving) { world.classList.add('mv'); }
  moving = 1; clearTimeout(restT); restT = setTimeout(() => { moving = 0; world.classList.remove('mv'); onRest(); }, 180);
  document.body.classList.toggle('far', cam.z < 0.2);
}
const toWorld = (sx, sy) => [cam.x + (sx - vw / 2) / cam.z, cam.y + (sy - cy()) / cam.z];

// vuelo cinematográfico (zoom suave de van Wijk–Nuij: se aleja, viaja y vuelve a acercarse)
let anim = null;
function fitRect([x, y, w, h], pad = 1) {
  const mx = M ? 24 : 150, my = M ? 24 : 40;
  const z = Math.min((vw - mx * 2) / w, (vh - TOPH - BOTH - my * 2) / h) * pad;
  return { x: x + w / 2, y: y + h / 2, z: clamp(z, ZMIN(), ZMAX) };
}
function flyTo(t, done) {
  stopAll();
  const vmin = Math.min(vw, vh);
  const p0 = [cam.x, cam.y, vmin / cam.z], p1 = [t.x, t.y, vmin / t.z];
  const R = Math.SQRT2, R2 = 2, R4 = 4;
  const [ux0, uy0, w0] = p0, [ux1, uy1, w1] = p1, dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy;
  let fn, Sv;
  if (d2 < 1e-6) { Sv = Math.log(w1 / w0) / R; fn = (s) => [ux0 + s * dx, uy0 + s * dy, w0 * Math.exp(R * s * Sv)]; }
  else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + R4 * d2) / (2 * w0 * R2 * d1), b1 = (w1 * w1 - w0 * w0 - R4 * d2) / (2 * w1 * R2 * d1);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    Sv = (r1 - r0) / R;
    fn = (s) => { const q = s * Sv, u = w0 / (R2 * d1) * (Math.cosh(r0) * Math.tanh(R * q + r0) - Math.sinh(r0)); return [ux0 + u * dx, uy0 + u * dy, w0 * Math.cosh(r0) / Math.cosh(R * q + r0)]; };
  }
  const dur = RM ? 1 : clamp(Math.abs(Sv) * 1000 * 0.95, 900, 2600), t0 = performance.now();
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  anim = (now) => {
    const k = clamp((now - t0) / dur, 0, 1), [x, y, w] = fn(ease(k));
    cam.x = x; cam.y = y; cam.z = vmin / w; apply();
    if (k >= 1) { anim = null; done && done(); }
  };
}

// ───────── recorrido
const stops = W.stops.map((s) => ({ ...s }));
function stopRect(s) {
  if (s.rect) return s.rect;
  const el = world.querySelector(`[data-stop="${s.id}"]`);
  return [el.offsetLeft - 30, el.offsetTop - 30, el.offsetWidth + 60, el.offsetHeight + 60];
}
let cur = 0, flipped = null;
const tour = $('#tour'), tN = $('.t-n', tour), tL = $('.t-l', tour);
function setCur(i) {
  cur = i; const s = stops[i];
  tN.textContent = `${String(i + 1).padStart(2, '0')} / ${stops.length}`;
  tL.textContent = s.label;
  $('.t-prev', tour).disabled = i === 0; $('.t-next', tour).disabled = i === stops.length - 1;
  document.body.dataset.stop = s.id;
}
function go(i) {
  i = clamp(i, 0, stops.length - 1); unflip();
  setCur(i); flyTo(fitRect(stopRect(stops[i])));
  if (stops[i].id === 'map') document.body.classList.add('thread-on');
  hideHint();
}
const goId = (id) => go(stops.findIndex((s) => s.id === id));
// al soltar la cámara tras explorar libremente, la parada más cercana pasa a ser la actual
function onRest() {
  if (anim || flipped) return;
  let best = cur, bd = Infinity;
  stops.forEach((s, i) => {
    const [x, y, w, h] = stopRect(s), t = fitRect([x, y, w, h]);
    const d = Math.hypot((t.x - cam.x) * cam.z, (t.y - cam.y) * cam.z) / vw + Math.abs(Math.log(t.z / cam.z)) * 0.5;
    if (d < bd) { bd = d; best = i; }
  });
  if (best !== cur) setCur(best);
}

// ───────── fichas de proyecto: se vuelan y se dan la vuelta
function flip(card) {
  if (flipped === card) { unflip(); return; }
  unflip(); flipped = card; card.classList.add('flip');
  const st = card.closest('.station');
  const r = [st.offsetLeft + card.offsetLeft - 40, st.offsetTop + card.offsetTop - 40, card.offsetWidth + 80, card.offsetHeight + 80];
  flyTo(fitRect(r, M ? 0.95 : 0.5));
  document.body.classList.add('card-open');
}
function unflip() {
  if (!flipped) return; flipped.classList.remove('flip'); flipped = null; document.body.classList.remove('card-open');
}

// ───────── entrada: arrastrar, inercia, rueda, pellizco
let drag = null, vel = [0, 0], iner = null;
const ptrs = new Map();
function stopAll() { anim = null; iner = null; }
view.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  stopAll();
  if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, id: e.pointerId };
  else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z, moved: true }; }
});
addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId) || !drag) return;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2 && drag.pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, clamp(drag.z * d / drag.pinch, ZMIN(), ZMAX) / cam.z);
    return;
  }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
  if (!drag.moved) { drag.moved = true; document.body.classList.add('dragging'); hideHint(); unflip(); }
  cam.x -= dx / cam.z; cam.y -= dy / cam.z; apply();
  const dt = Math.max(1, now - drag.t); vel = [dx / dt, dy / dt];
  drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
});
const up = (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (!drag) return;
  const wasMoved = drag.moved;
  if (ptrs.size === 0) {
    document.body.classList.remove('dragging');
    if (wasMoved && !drag.pinch && performance.now() - drag.t < 80 && !RM) {
      let [vx, vy] = vel; let last = performance.now();
      iner = (now) => {
        const dt = now - last; last = now;
        cam.x -= vx * dt / cam.z; cam.y -= vy * dt / cam.z; apply();
        const k = Math.pow(0.994, dt); vx *= k; vy *= k;
        if (Math.hypot(vx, vy) < 0.02) iner = null;
      };
    }
    view._suppressClick = wasMoved; drag = null;
  } else if (ptrs.size === 1) { const [p] = [...ptrs.values()]; drag = { x: p[0], y: p[1], sx: p[0], sy: p[1], t: performance.now(), moved: true }; }
};
addEventListener('pointerup', up); addEventListener('pointercancel', up);

function zoomAt(sx, sy, f) {
  const nz = clamp(cam.z * f, ZMIN(), ZMAX);
  const [wx, wy] = toWorld(sx, sy);
  cam.z = nz; cam.x = wx - (sx - vw / 2) / nz; cam.y = wy - (sy - cy()) / nz; apply();
}
// rueda: con pellizco/ctrl hace zoom; la rueda normal avanza el recorrido (fácil para todos)
let wAcc = 0, wLock = 0, wLast = 0;
view.addEventListener('wheel', (e) => {
  e.preventDefault(); const now = performance.now();
  if (e.ctrlKey || e.metaKey) { stopAll(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01)); hideHint(); return; }
  const gap = now - wLast; wLast = now;
  if (wLock && (anim || gap < 220)) return;
  wLock = 0;
  wAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : 0;
  if (Math.abs(wAcc) > 40) { const d = Math.sign(wAcc); wAcc = 0; wLock = 1; if (flipped) unflip(); go(cur + d); }
}, { passive: false });

// clics
view.addEventListener('click', (e) => {
  if (view._suppressClick) { view._suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
  const card = e.target.closest('[data-card]'); if (card) { flip(card); return; }
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); goId(g.dataset.go); return; }
  if (flipped && !e.target.closest('a')) { unflip(); go(cur); return; }
  const stopEl = e.target.closest('[data-stop]');
  if (stopEl && !e.target.closest('a')) { const i = stops.findIndex((s) => s.id === stopEl.dataset.stop && !s.sub); if (i >= 0 && i !== cur) go(i); }
}, true);
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (!g || view.contains(g)) return;
  e.preventDefault(); goId(g.dataset.go);
});
$('.t-prev', tour).addEventListener('click', () => go(cur - 1));
$('.t-next', tour).addEventListener('click', () => go(cur + 1));
$('.t-map').addEventListener('click', () => goId('map'));
$('.z-in').addEventListener('click', () => { stopAll(); zoomAt(vw / 2, cy(), 1.5); });
$('.z-out').addEventListener('click', () => { stopAll(); zoomAt(vw / 2, cy(), 1 / 1.5); });
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(cur + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(cur - 1); }
  else if (e.key === 'Escape') { if (flipped) { unflip(); go(cur); } }
  else if (e.key === '+' || e.key === '=') zoomAt(vw / 2, cy(), 1.4);
  else if (e.key === '-') zoomAt(vw / 2, cy(), 1 / 1.4);
});
const hint = $('#hint');
let hinted = false;
function hideHint() { if (!hinted) { hinted = true; hint.classList.add('gone'); } }

// ───────── lupa en las polaroids: foto (lo que se ve) ↔ plano (cómo lo pienso)
const pols = $$('.pol .ph').map((el, i) => ({ el, i, hover: false, x: 50, y: 50 }));
pols.forEach((p) => {
  if (!FINE) return;
  p.el.addEventListener('pointerenter', () => { p.hover = true; });
  p.el.addEventListener('pointerleave', () => { p.hover = false; });
  p.el.addEventListener('pointermove', (e) => {
    const r = p.el.getBoundingClientRect();
    p.x = ((e.clientX - r.left) / r.width) * 100; p.y = ((e.clientY - r.top) / r.height) * 100;
  });
});

// ───────── bucle
function frame(now) {
  if (anim) anim(now); else if (iner) iner(now);
  const t = now / 1000;
  for (const p of pols) {
    if (!p.hover) { p.x = 50 + 32 * Math.sin(t * 0.37 + p.i * 1.7); p.y = 50 + 26 * Math.sin(t * 0.51 + p.i * 2.3); }
    p.el.style.setProperty('--lx', `${p.x.toFixed(2)}%`); p.el.style.setProperty('--ly', `${p.y.toFixed(2)}%`);
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  vw = innerWidth; vh = innerHeight;
  if (matchMedia('(max-width: 760px)').matches !== M) location.reload();
  else { const r = fitRect(stopRect(stops[cur])); Object.assign(cam, r); apply(); }
});

// ───────── arranque
function boot() {
  const start = Q.has('stop') ? +Q.get('stop') : 0;
  setCur(start); Object.assign(cam, fitRect(stopRect(stops[start]))); apply();
  if (Q.has('thread') || start >= 3) document.body.classList.add('thread-on');
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
  window.__w = { go, cam, stops, flip: (i) => flip($$('[data-card]')[i]), zoomAt };
}
Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]).then(() => requestAnimationFrame(boot));
