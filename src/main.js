import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/inter-tight/300.css';
import '@fontsource/inter-tight/400.css';
import '@fontsource/inter-tight/500.css';
import './style.css';
import { STATIONS } from './content.js';
import { createFilm, createFrames } from './film.js';
import META from './sala-fidi.json';

const $ = (s) => document.querySelector(s);
const Q = new URLSearchParams(location.search);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ST = STATIONS[0];

// ───────── planos: el vuelo real de dron y la sala renderizada
const SHOTS = [{ id: 'fidi', frames: 64 }, { id: 'sala-fidi', frames: META.nfr }];
const frames = createFrames(SHOTS, './film/d');
const film = createFilm($('#gl'));

// ───────── guion del scroll (1 unidad ≈ 0,9 pantallas)
// dron: 0 → INTRO (con transición al final) · sala: entrada, giro y paradas
const INTRO = 1.8, TR = 0.6, ENTRY = 1.5, SEG = 1, DWELL = 0.32;
const nStops = META.stops.length;
const SALA0 = INTRO;
const TOTAL = SALA0 + ENTRY + SEG * (nStops - 1) + 0.35;
// P → fotograma de la sala
function salaFrame(P) {
  const q = P - SALA0;
  if (q <= ENTRY) return (q / ENTRY) * META.turn;
  const s = Math.min((q - ENTRY) / SEG, nStops - 1), i = Math.floor(s), f = clamp((s - i - DWELL) / (1 - DWELL));
  return META.turn + (i + (i >= nStops - 1 ? 0 : f)) * META.seg;
}
const stopP = (i) => SALA0 + ENTRY + i * SEG + DWELL * 0.5;
const stopAt = (P) => { const q = P - SALA0 - ENTRY; if (q < -0.15) return -1; const s = q / SEG, i = Math.round(s - DWELL * 0.5); return Math.abs(s - i - DWELL * 0.5) < 0.3 ? clamp(i, 0, nStops - 1) : -1; };

// textos de cada parada
const caps = META.stops.map((s, i) => {
  if (i === 0) return { n: `Sala ${ST.n}`, t: `${ST.name}`, d: ST.area };
  if (s.hot.length) { const p = ST.projects[s.hot[0].k]; return { n: `${String(s.hot[0].k + 1).padStart(2, '0')} / ${ST.projects.length} · ${p.kind}`, t: p.title, d: p.sub || '', k: s.hot[0].k }; }
  if (i === nStops - 1) return { n: 'Fin de la sala', t: 'Próxima estación', d: 'Lower East Side — en construcción' };
  return { n: 'Ahora', t: ST.now.role, d: ST.now.org };
});

// ───────── scroll suave propio
const track = $('#track');
const unit = () => innerHeight * 0.9;
const sizeTrack = () => { track.style.height = `${TOTAL * unit() + innerHeight}px`; };
sizeTrack();
let PT = 0, P = 0;
addEventListener('scroll', () => { PT = clamp(scrollY / unit(), 0, TOTAL); }, { passive: true });
const goP = (v) => scrollTo({ top: v * unit(), behavior: 'smooth' });
addEventListener('keydown', (e) => {
  if ($('#work').open) return;
  const i = stopAt(P);
  const next = () => (P < SALA0 ? SALA0 + 0.05 : P < stopP(0) - 0.1 ? stopP(0) : stopP(Math.min(nStops - 1, (i < 0 ? Math.ceil((P - SALA0 - ENTRY) / SEG) : i + 1))));
  const prev = () => (i <= 0 ? (P > SALA0 ? 0 : 0) : stopP(i - 1));
  if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); goP(next()); }
  if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); goP(prev()); }
});

// ───────── obra: zona clicable en la parada
const hot = $('#hot'), dlg = $('#work');
hot.addEventListener('click', () => {
  const c = caps[stopAt(P)]; if (c?.k === undefined) return;
  const p = ST.projects[c.k];
  dlg.querySelector('.w-k').textContent = `Sala ${ST.n} · ${ST.name} — ${p.kind}`;
  dlg.querySelector('h3').textContent = p.title; dlg.querySelector('.w-s').textContent = p.sub || '';
  dlg.showModal();
});
dlg.querySelector('.close').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

const mouse = [0, 0], mT = [0, 0];
if (FINE && !RM) addEventListener('pointermove', (e) => { mT[0] = e.clientX / innerWidth * 2 - 1; mT[1] = -(e.clientY / innerHeight * 2 - 1); });

// ───────── bucle
const st = { size: [16, 9], mouse, mist: 0, ready: 1, dim: 0, rm: RM ? 1 : 0 };
const cap = $('#cap'), intro = $('#intro'), cue = $('#cue'), prog = $('#prog i');
let last = performance.now(), lastStop = -2, dpr = Math.min(devicePixelRatio || 1, 1.75);
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  P += (PT - P) * (1 - Math.exp(-dt * (RM ? 60 : 5.5))); if (Math.abs(PT - P) < 1e-4) P = PT;
  mouse[0] += (mT[0] - mouse[0]) * Math.min(1, dt * 2.5); mouse[1] += (mT[1] - mouse[1]) * Math.min(1, dt * 2.5);

  const t = sm(INTRO - TR, INTRO, P);
  const [a0, a1, fa] = frames.get(0, clamp(P / INTRO));
  const sf = P < SALA0 ? 0 : salaFrame(P);
  const [b0, b1, fb] = frames.get(1, sf / (META.nfr - 1));
  if (t >= 1 || P >= SALA0) Object.assign(st, { a0: b0, a1: b1, fa: fb, b0, b1, fb, t: 0 });
  else Object.assign(st, { a0, a1, fa, b0, b1, fb, t: RM ? (t > 0.5 ? 1 : 0) : t });
  st.time = now / 1000; st.size = [16, 9];
  film.resize(dpr); film.draw(st);

  intro.style.opacity = 1 - sm(0.12, 0.8, P);
  intro.style.transform = `translateY(${-P * 30}px)`;
  cue.classList.toggle('on', P < 0.06);
  const si = stopAt(P);
  if (si !== lastStop) {
    lastStop = si;
    if (si >= 0) { const c = caps[si]; cap.querySelector('.c-n').textContent = c.n; cap.querySelector('.c-t').textContent = c.t; cap.querySelector('.c-d').textContent = c.d; }
    hot.hidden = !(si >= 0 && caps[si].k !== undefined);
  }
  cap.classList.toggle('on', si >= 0);
  prog.style.transform = `scaleX(${P / TOTAL})`;
  requestAnimationFrame(frame);
}

// ───────── arranque
const bar = $('#ld-bar'), t0 = performance.now();
(function wait() {
  const r = clamp(frames.firstReady(0) / 8);
  bar.style.transform = `scaleX(${r})`;
  if (r >= 1 || performance.now() - t0 > 9000) {
    document.body.classList.add('ready');
    if (Q.has('p')) { const v = +Q.get('p'); scrollTo(0, v * unit()); PT = P = v; }
    requestAnimationFrame(frame);
  } else setTimeout(wait, 50);
})();
addEventListener('resize', sizeTrack);
window.__g = { setP: (v) => { scrollTo(0, v * unit()); PT = P = v; }, total: TOTAL, stopP, loaded: () => frames.progress() };
