import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/inter-tight/300.css';
import '@fontsource/inter-tight/400.css';
import '@fontsource/inter-tight/500.css';
import './style.css';
import Lenis from 'lenis';
import { SITE, HOME, ABOUT, WHY, STATIONS, NEXT } from './content.js';
import { SHOTS, CREDITS } from './shots.js';
import { createFilm, createFrames } from './film.js';

const $ = (s, r = document) => r.querySelector(s);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 760px)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const words = (s, d0 = 0) => s.split(' ').map((w, i) => `<span class="w"><span class="wi" style="--d:${i + d0}">${w}</span></span>`).join(' ');
const shotIx = (id) => SHOTS.findIndex((s) => s.id === id);

// ───────── la película: capítulos sobre el scroll (1 unidad = 1 pantalla)
// Cada capítulo reproduce un plano de dron; sus «beats» son los textos de ese tramo.
// Los últimos TR de cada capítulo son el vuelo hacia el plano siguiente.
const TR = 0.6;
const CH = [
  { shot: 'niebla', len: 3.8, beats: [['hero', 0, 0.3], ['answer', 0.36, 0.58], ['about', 0.64, 0.86]] },
  { shot: 'amanecer', len: 2.2, beats: [['why', 0.06, 0.74]] },
  ...STATIONS.map((s, i) => ({ shot: s.id, len: 3, station: i, beats: [[`st-${i}`, 0.03, 0.8]] })),
  { shot: 'noche', len: 2.6, beats: [['next', 0.04, 0.46], ['connect', 0.54, 1.01]] },
];
let acc = 0;
CH.forEach((c) => { c.start = acc; acc += c.len; c.s = shotIx(c.shot); });
const TOTAL = acc;

// ───────── contenido
const host = $('#scenes');
const linksHTML = `<div class="links">${SITE.email ? `<a href="mailto:${SITE.email}">${SITE.email}</a>` : '<span class="todo">tu correo profesional</span>'}
  ${SITE.linkedin ? `<a href="${SITE.linkedin}" target="_blank" rel="noopener">LinkedIn ↗</a>` : '<span class="todo">LinkedIn</span>'}<span>${SITE.location}</span></div>`;
const beatHTML = {
  hero: `<div class="b-hero"><h1 class="giant">${words(HOME.title[0])}<br><em>${words(HOME.title[1], 2)}</em></h1><p class="lede">${HOME.text}</p></div>`,
  answer: `<div class="b-answer"><h2 class="big">${words(HOME.answer[0])}<br><em>${words(HOME.answer[1], 3)}</em></h2></div>`,
  about: `<div class="b-about"><p class="kicker"><i></i>${ABOUT.kicker}</p><h2 class="mid">${words(ABOUT.title)}</h2>
    <div class="cols">${ABOUT.text.map((t) => `<p>${t}</p>`).join('')}</div><p class="quote">${ABOUT.quote}</p></div>`,
  why: `<div class="b-why"><p class="kicker"><i></i>${WHY.kicker}</p><h2 class="big">${words(WHY.title[0])}<br><em>${words(WHY.title[1], 2)}</em></h2><p class="lede">${WHY.text}</p>
    <ol class="line-list">${STATIONS.map((s, i) => `<li><button data-station="${i}"><span>${s.n}</span>${s.name}</button></li>`).join('')}</ol></div>`,
  next: `<div class="b-next"><p class="kicker"><i></i>${NEXT.kicker}</p><h2 class="giant">${words(NEXT.title[0])}<br><em>${words(NEXT.title[1], 1)}</em></h2><p class="lede">${NEXT.text}</p><p class="open">${NEXT.open}</p></div>`,
  connect: `<div class="b-connect"><h2 class="giant">${words(NEXT.connect)}</h2><p class="lede">${NEXT.ask}</p>${linksHTML}
    <p class="sign">${SITE.name}<br><em>${SITE.sign}</em></p><p class="credit">Imágenes aéreas: ${CREDITS}</p></div>`,
};
STATIONS.forEach((s, i) => {
  beatHTML[`st-${i}`] = `<div class="b-st">
    <div class="st-name"><span class="st-n">Estación ${s.n}</span><h2>${words(s.name)}</h2><p class="st-area">${s.area}</p></div>
    <div class="st-panel">
      <p class="st-lead">${s.lead}</p><p class="st-text">${s.text}</p>
      ${s.now ? `<div class="now"><span class="now-k"><i></i>${s.now.label}</span><b>${s.now.role}</b><span class="now-org">${s.now.org}</span></div>` : ''}
      <ul class="plist">${s.projects.map((p, k) => `<li><button class="prow" data-proj="${i}:${k}"><span class="p-n">${String(k + 1).padStart(2, '0')}</span><span class="p-t">${p.title}${p.sub ? `<em>${p.sub}</em>` : ''}</span><span class="p-k">${p.kind}</span><span class="p-a">→</span></button></li>`).join('')}</ul>
    </div></div>`;
});
const beats = [];
CH.forEach((c) => c.beats.forEach(([id, a, b]) => {
  const el = document.createElement('section'); el.className = `beat beat-${id.replace(/-\d$/, '')}`; el.innerHTML = beatHTML[id];
  host.appendChild(el); beats.push({ el, a: c.start + a * c.len, b: c.start + b * c.len, id, ch: c });
}));

// línea de metro (navegación lateral)
const line = $('#line');
line.innerHTML = `<div class="ln-track"><i class="ln-fill"></i></div>${STATIONS.map((s, i) => `<button class="ln-st" data-station="${i}" style="--y:${i / (STATIONS.length - 1)}"><span class="ln-dot"></span><span class="ln-lbl"><b>${s.n}</b>${s.name}</span></button>`).join('')}`;
const lnFill = line.querySelector('.ln-fill'), lnSts = [...line.querySelectorAll('.ln-st')];
const stCh = STATIONS.map((_, i) => CH.find((c) => c.station === i));
const stAt = (i) => stCh[i].start + 0.3 * stCh[i].len;

// ───────── WebGL + fotogramas
const canvas = $('#gl');
let film = null; try { film = createFilm(canvas); } catch (e) { console.error(e); }
if (!film) document.body.classList.add('nogl');
const frames = createFrames(SHOTS.map((s) => ({ id: s.id, frames: s.frames })), `./film/${MOBILE ? 'm' : 'd'}`);

// ───────── scroll
const UNIT = () => innerHeight;
const track = $('#track');
const sizeTrack = () => { track.style.height = `${TOTAL * UNIT() + innerHeight}px`; };
sizeTrack();
const lenis = new Lenis({ lerp: RM ? 1 : 0.075, wheelMultiplier: 0.85, touchMultiplier: 1.6 });
let P = 0;
lenis.on('scroll', ({ scroll }) => { P = clamp(scroll / UNIT(), 0, TOTAL); });
const goP = (v) => lenis.scrollTo(v * UNIT(), { duration: RM ? 0 : clamp(1.4 + Math.abs(v - P) * 0.16, 1.4, 4), easing: (x) => 1 - Math.pow(1 - x, 4) });
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-station]'); if (s) { e.preventDefault(); goP(stAt(+s.dataset.station)); return; }
  const g = e.target.closest('[data-go]'); if (!g) return; e.preventDefault();
  const v = g.dataset.go;
  if (v === 'top') goP(0); else if (v === 'journey') goP(CH[1].start + 0.35 * CH[1].len);
  else if (v === 'projects') goP(stAt(0)); else if (v === 'contact') goP(TOTAL);
});

// proyectos
const dlg = $('#proj');
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-proj]'); if (!c) return;
  const [i, k] = c.dataset.proj.split(':').map(Number); const s = STATIONS[i], p = s.projects[k];
  dlg.querySelector('.proj-kind').textContent = `Estación ${s.n} · ${s.name} — ${p.kind}`;
  dlg.querySelector('h3').textContent = p.title;
  dlg.querySelector('.proj-sub').textContent = p.sub || '';
  dlg.showModal(); lenis.stop();
});
dlg.addEventListener('close', () => lenis.start());
dlg.querySelector('.close').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

const mouse = [0, 0], mT = [0, 0];
if (FINE && !RM) addEventListener('pointermove', (e) => { mT[0] = e.clientX / innerWidth * 2 - 1; mT[1] = -(e.clientY / innerHeight * 2 - 1); });

// ───────── bucle
const st = { size: [16, 9], mouse, mist: 0, ready: 0, dim: 0, rm: RM ? 1 : 0 };
let last = performance.now(), t0 = 0, started = false, dpr = Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 1.5), fa = 0, fn = 0;
const prog = $('#prog i'), cue = $('#cue');
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  lenis.raf(now);
  mouse[0] += (mT[0] - mouse[0]) * Math.min(1, dt * 2.5); mouse[1] += (mT[1] - mouse[1]) * Math.min(1, dt * 2.5);

  let ci = CH.findIndex((c) => P < c.start + c.len); if (ci < 0) ci = CH.length - 1;
  const c = CH[ci], local = clamp((P - c.start) / c.len), nx = CH[ci + 1];
  const trStart = 1 - TR / c.len;
  const t = nx ? sm(trStart, 1, local) : 0;
  const [a0, a1, fA] = frames.get(c.s, local);
  const [b0, b1, fB] = nx ? frames.get(nx.s, 0) : [a0, a1, fA];
  Object.assign(st, { a0, a1, fa: fA, b0, b1, fb: fB, t: RM ? (t > 0.5 ? 1 : 0) : t, time: now / 1000, size: [SHOTS[c.s].w, SHOTS[c.s].h] });
  st.mist = ci === 0 ? clamp(0.55 * Math.exp(-(now - t0) / 1800) + 0.22 * (1 - sm(0, 0.22, local))) : 0;
  st.ready += ((started ? 1 : 0) - st.ready) * Math.min(1, dt * 1.5);
  if (film) {
    film.resize(dpr); film.draw(st);
    fa += dt; fn++; if (fa > 2) { if (fn / fa < 40 && dpr > 1) dpr = Math.max(1, dpr - 0.2); fa = fn = 0; }
  }

  for (const b of beats) {
    const on = started && P >= b.a && P <= b.b;
    if (b.el._on !== on) { b.el._on = on; b.el.classList.toggle('on', on); }
  }
  // en las estaciones: primero el nombre gigante, luego el panel con los proyectos
  document.body.classList.toggle('st-open', c.station !== undefined && local > 0.13 && local < 0.8);
  document.body.dataset.ch = c.station !== undefined ? 'station' : c.shot;

  const p0 = stAt(0), p4 = stAt(4);
  lnFill.style.transform = `scaleY(${clamp((P - p0) / (p4 - p0))})`;
  const cur = c.station ?? -1;
  lnSts.forEach((b, i) => { b.classList.toggle('on', i === cur); b.classList.toggle('done', P >= stAt(i) - 0.2); });
  line.classList.toggle('show', started && P > CH[2].start - 0.3 && P < CH[CH.length - 1].start + 0.4);
  prog.style.transform = `scaleX(${P / TOTAL})`;
  cue.classList.toggle('on', started && P < 0.08);
  requestAnimationFrame(frame);
}

// ───────── arranque: basta con los primeros fotogramas del primer plano
const bar = $('#ld-bar');
function boot() {
  const need = 4, t = performance.now();
  const tick = () => {
    const r = frames.firstReady(0) / need;
    bar.style.transform = `scaleX(${clamp(r)})`;
    if (r >= 1 || performance.now() - t > 8000) {
      document.body.classList.add('ready'); started = true; t0 = Q.has('shot') ? -1e9 : performance.now();
      if (Q.has('p')) { const v = +Q.get('p'); lenis.scrollTo(v * UNIT(), { immediate: true }); P = v; if (Q.has('shot')) st.ready = 1; }
    } else setTimeout(tick, 50);
  };
  tick();
}
addEventListener('resize', () => { sizeTrack(); lenis.resize(); });
requestAnimationFrame(frame);
boot();
window.__alt = { setP: (v) => { lenis.scrollTo(v * UNIT(), { immediate: true }); P = v; }, total: TOTAL, ch: CH, loaded: () => frames.progress() };
