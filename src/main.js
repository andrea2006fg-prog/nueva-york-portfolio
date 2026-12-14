import '@fontsource/cormorant-garamond/300.css';
import '@fontsource/cormorant-garamond/300-italic.css';
import '@fontsource/inter-tight/300.css';
import '@fontsource/inter-tight/400.css';
import '@fontsource/inter-tight/500.css';
import './style.css';
import Lenis from 'lenis';
import VanillaTilt from 'vanilla-tilt';
import { SITE, STATIONS, SCENES, HOME, LINE, FIDI } from './content.js';
import { CREDITS } from './credits.js';
import { createGL } from './gl.js';
import { buildMap } from './map.js';

const $ = (s, r = document) => r.querySelector(s);
const N = SCENES.length;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOBILE = matchMedia('(max-width: 760px)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
const Q = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const words = (s, d0 = 0) => s.split(' ').map((w, i) =>
  `<span class="w"><span class="wi" style="--d:${i + d0}">${w}</span></span>`).join(' ');

// ───────── escenas
const MAP = buildMap();
const host = $('#scenes');
function sceneHTML(s) {
  if (s.type === 'hero') return `<div class="hero-in">
      <h1 class="giant"><span class="g1">${words(HOME.title[0])}</span><span class="g2">${words(HOME.title[1], 2)}</span></h1>
      <p class="hero-text">${HOME.text}</p></div>`;
  if (s.type === 'statement') return `<div class="stmt-in">
      <h2 class="stmt">${words(HOME.answer[0])}<br><em>${words(HOME.answer[1], 3)}</em></h2></div>`;
  if (s.type === 'map') return `<div class="map-in">
      <div class="map-copy">
        <p class="eyebrow"><i></i>${LINE.kicker}</p>
        <h2 class="title">${words(LINE.title[0])}<br><em>${words(LINE.title[1], 2)}</em></h2>
        <p class="text">${LINE.text}</p>
        <ol class="stn-list">${STATIONS.map((t, i) => `<li><button data-go="station:${i}"><span>${t.n}</span><b>${t.name}</b><small>${t.area}</small></button></li>`).join('')}</ol>
      </div>
      <div class="map-big">${MAP.svg}</div></div>`;
  if (s.type === 'station') {
    const t = STATIONS[s.station];
    return `<div class="st-in">
      <div class="st-head">
        <p class="eyebrow"><span class="bullet">${t.n}</span>Estación ${t.n} · ${t.time}</p>
        <h2 class="st-title">${words(t.name)}</h2>
        <p class="st-area">${t.area}</p>
      </div>
      <div class="st-body">
        <p class="st-lead">${FIDI.lead}</p>
        <p class="text">${FIDI.text}</p>
        <div class="now"><span class="now-k"><i></i>${FIDI.now.label}</span><b>${FIDI.now.role}</b><span class="now-org">${FIDI.now.org}</span></div>
        <ul class="plist">${FIDI.projects.map((p, i) => `<li><button class="prow" data-proj="${i}">
          <span class="p-n">${String(i + 1).padStart(2, '0')}</span><span class="p-t">${p.title}${p.sub ? ` <em>— ${p.sub}</em>` : ''}</span><span class="p-k">${p.kind}</span><span class="p-a">→</span></button></li>`).join('')}</ul>
        <button class="next" data-go="soon">Próxima estación <b>02 · Lower East Side</b> <span>→</span></button>
        <p class="credit">Fotos: ${CREDITS.map((c) => `<a href="${c.page}" target="_blank" rel="noopener">${c.artist}</a> (${c.lic})`).join(' · ')}</p>
      </div></div>`;
  }
  return '';
}
SCENES.forEach((s) => {
  const el = document.createElement('section');
  el.className = `scene sc-${s.type}`; el.id = s.id;
  el.innerHTML = sceneHTML(s);
  host.appendChild(el);
});
const sceneEls = [...host.children];
const mapBig = $('.map-big'), mapSvg = mapBig.querySelector('svg');
$('#mini-map').innerHTML = MAP.svg.replace('id="mclip"', 'id="mclip2"').replace('url(#mclip)', 'url(#mclip2)');
const miniSvg = $('#mini-map svg');
const stationScene = (i) => SCENES.findIndex((s) => s.type === 'station' && s.station === i);

// ───────── WebGL
const canvas = $('#gl');
let G = null;
try { G = createGL(canvas); } catch (e) { console.error(e); }
if (!G) document.body.classList.add('nogl');
const tex = {}, loading = {};
const suffix = MOBILE ? '-m' : '';
function load(name) {
  if (loading[name]) return loading[name];
  return (loading[name] = new Promise((res) => {
    const im = new Image();
    im.onload = async () => { try { await im.decode(); } catch {} if (G) tex[name] = G.texture(im); document.documentElement.style.setProperty(`--img-${name}`, `url(${im.src})`); res(true); };
    im.onerror = () => res(false);
    im.src = `./img/${name}${suffix}.webp`;
  }));
}

// ───────── scroll
const UNIT = () => innerHeight * (MOBILE ? 1.1 : 1.25);
const track = $('#track');
const sizeTrack = () => { track.style.height = `${(N - 1) * UNIT() + innerHeight}px`; };
sizeTrack();
const lenis = new Lenis({ lerp: RM ? 1 : 0.09, wheelMultiplier: 0.9, touchMultiplier: 1.5 });
let p = 0, idle = 0;
lenis.on('scroll', ({ scroll }) => { p = clamp(scroll / UNIT(), 0, N - 1); idle = 0; });

function goTo(i) {
  i = clamp(i, 0, N - 1);
  lenis.scrollTo(i * UNIT(), { duration: RM ? 0 : Math.min(3, 1.1 + Math.abs(i - p) * 0.45), easing: (x) => 1 - Math.pow(1 - x, 4) });
}
const toast = $('#toast');
function say(msg) { toast.textContent = msg; toast.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => (toast.hidden = true), 2600); }
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (!g) return;
  e.preventDefault();
  const v = g.dataset.go;
  if (v.startsWith('station:')) { const k = stationScene(+v.split(':')[1]); k >= 0 ? goTo(k) : say('Pantalla de prueba: esta estación aún no está construida.'); }
  else if (v === 'soon') say('Pantalla de prueba: la estación 02 llegará en la versión completa.');
  else if (v === 'contact') say('Pantalla de prueba: «Let\'s connect» llegará en la versión completa.');
  else goTo(+v);
});
addEventListener('keydown', (e) => {
  if ($('#proj').open) return;
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); goTo(Math.floor(p + 0.05) + 1); }
  if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); goTo(Math.ceil(p - 0.05) - 1); }
});
function settle(dt) {
  idle += dt;
  if (idle < 0.3 || lenis.isScrolling) return;
  const f = p - Math.floor(p);
  if (f > 0.5 && f < 0.98) { idle = -9; goTo(f > 0.7 ? Math.ceil(p) : Math.floor(p) + 0.4); }
}

// proyectos
const dlg = $('#proj');
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-proj]'); if (!c) return;
  const pr = FIDI.projects[+c.dataset.proj];
  dlg.querySelector('.proj-kind').textContent = pr.kind + (pr.sub ? ` · ${pr.sub}` : '');
  dlg.querySelector('h3').textContent = pr.title;
  dlg.querySelector('.proj-text').textContent = pr.text;
  dlg.showModal(); lenis.stop();
});
dlg.addEventListener('close', () => lenis.start());
dlg.querySelector('.close').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
if (FINE && !RM) VanillaTilt.init(document.querySelectorAll('.now'), { max: 6, speed: 900, glare: true, 'max-glare': 0.15, perspective: 900 });

const mouse = [0, 0], mT = [0, 0];
if (FINE && !RM) addEventListener('pointermove', (e) => { mT[0] = e.clientX / innerWidth * 2 - 1; mT[1] = -(e.clientY / innerHeight * 2 - 1); });

// ───────── bucle
const state = { A: null, B: null, focA: [0.5, 0.5], focB: [0.5, 0.5], t: 0, push: 0, time: 0, cloudA: 1, cloudB: 1, same: 0, z0A: 1, z0B: 1, dimA: 0, dimB: 0, rm: RM ? 1 : 0, ready: 0, haze: 1, mouse };
let last = performance.now(), t0 = 1e12, started = false, dpr = Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 1.75), fa = 0, fn = 0;
const shade = $('#shade'), cue = $('#cue'), mini = $('#mini');
const route = mapSvg.querySelector('.m-route'), shoreP = mapSvg.querySelector('.m-shore');
const miniRoute = miniSvg.querySelector('.m-route');
const DW = 0.5;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  lenis.raf(now);
  if (started && !RM) settle(dt);
  mouse[0] += (mT[0] - mouse[0]) * Math.min(1, dt * 3); mouse[1] += (mT[1] - mouse[1]) * Math.min(1, dt * 3);

  const i = Math.min(N - 2, Math.floor(p)), f = p - i;
  const a = SCENES[i], b = SCENES[i + 1];
  const t = p >= N - 1 ? 1 : (RM ? (f > 0.75 ? 1 : 0) : smooth(DW, 1, f));
  Object.assign(state, {
    A: tex[a.img], B: tex[b.img] || tex[a.img], focA: a.focus, focB: b.focus, t,
    push: Math.min(1, f / DW), time: now / 1000, same: a.img === b.img ? 1 : 0,
    z0A: a.z0, z0B: b.z0, cloudA: a.cloud, cloudB: b.cloud, dimA: a.dim, dimB: b.dim,
  });
  // en la portada, las nubes empiezan a abrirse ya mientras lees
  if (i === 0) state.cloudA = 0.5 + 0.28 * Math.exp(-Math.max(0, now - t0) / 1400) - 0.18 * smooth(0, DW, f);
  state.ready += ((started ? 1 : 0) - state.ready) * Math.min(1, dt * 1.4);
  if (G) {
    G.resize(dpr); G.draw(state);
    fa += dt; fn++; if (fa > 2) { if (fn / fa < 40 && dpr > 1) dpr = Math.max(1, dpr - 0.25); fa = fn = 0; }
  }

  // texto visible en el tramo de «estar» de cada escena
  const near = f < DW + 0.06 ? i : (f > 0.9 ? i + 1 : -1);
  sceneEls.forEach((el, k) => {
    const on = started && (k === near || (p >= N - 1 && k === N - 1));
    if (el._on !== on) { el._on = on; el.classList.toggle('on', on); }
    el.style.setProperty('--d', (p - k).toFixed(4));
  });
  const cur = Math.round(p);
  document.body.dataset.scene = SCENES[cur].type;
  shade.style.opacity = near === -1 ? 0.3 : 1;
  cue.classList.toggle('on', started && p < 0.05);

  // plano grande: se dibuja al llegar y vuela hacia la estación 01 al salir
  const mi = SCENES.findIndex((s) => s.type === 'map');
  const dm = p - mi;
  const draw = smooth(-0.85, -0.05, dm);
  shoreP.style.strokeDashoffset = 1 - draw;
  route.style.strokeDashoffset = 1 - smooth(-0.35, 0.3, dm) * 0.06;
  const out = smooth(DW + 0.02, 0.95, dm);
  const fx = MAP.stations[0][0] / MAP.W, fy = MAP.stations[0][1] / MAP.H;
  mapBig.style.transformOrigin = `${fx * 100}% ${fy * 100}%`;
  mapBig.style.transform = `scale(${1 + out * 3.2})`;
  mapBig.style.opacity = (1 - smooth(DW + 0.15, 0.85, dm)).toFixed(3);

  // mini plano (estaciones)
  const inSt = SCENES[cur].type === 'station' && p > N - 1 - 0.6;
  mini.classList.toggle('on', started && inSt);
  miniRoute.style.strokeDashoffset = 1 - 0.06;
  miniSvg.querySelectorAll('.stn').forEach((g, k) => g.classList.toggle('cur', k === 0));
  mapSvg.querySelectorAll('.stn').forEach((g, k) => g.classList.toggle('lit', dm > -0.55 + k * 0.08));

  requestAnimationFrame(frame);
}

// ───────── arranque
const bar = $('#ld-bar');
async function boot() {
  bar.style.transform = 'scaleX(.15)';
  await load('ciudad');
  bar.style.transform = 'scaleX(1)';
  await new Promise((r) => setTimeout(r, Q.has('shot') ? 0 : 350));
  document.body.classList.add('ready');
  started = true; t0 = Q.has('shot') ? -1e9 : performance.now();
  if (Q.has('p')) { const v = +Q.get('p'); lenis.scrollTo(v * UNIT(), { immediate: true }); p = v; if (Q.has('shot')) state.ready = 1; }
  SCENES.forEach((s) => load(s.img));
}
addEventListener('resize', () => { sizeTrack(); lenis.resize(); });
requestAnimationFrame(frame);
boot();
window.__alt = { setP: (v) => { lenis.scrollTo(v * UNIT(), { immediate: true }); p = v; }, loaded: () => Object.keys(tex).length };
