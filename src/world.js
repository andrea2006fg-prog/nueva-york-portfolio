// ─────────────────────────────────────────────────────────────
//  EL MUNDO: Manhattan dibujado a lápiz sobre papel, con el hilo rojo
//  y, encima, todo lo que Andrea ha ido dejando: carta, billete,
//  polaroids, post-its y fichas de proyecto.
//  1 unidad = 1 px a zoom 1. Norte arriba (la isla girada 29° para
//  que la cuadrícula quede vertical, como en los planos de metro).
// ─────────────────────────────────────────────────────────────
import { SITE, HOME, ABOUT, WHY, STATIONS, NEXT } from './content.js';

const LAT0 = 40.735, LON0 = -73.99, KX = Math.cos(LAT0 * Math.PI / 180), ROT = -29 * Math.PI / 180, S = 90000;
export function proj(lat, lon) {
  const x = (lon - LON0) * KX * S, y = -(lat - LAT0) * S;
  const c = Math.cos(ROT), s = Math.sin(ROT);
  return [x * c - y * s, x * s + y * c];
}
const SHORE = [
  [40.7009, -74.0163], [40.7046, -74.0188], [40.7100, -74.0170], [40.7175, -74.0138], [40.7255, -74.0118],
  [40.7340, -74.0110], [40.7420, -74.0098], [40.7505, -74.0085], [40.7585, -74.0035], [40.7660, -73.9975],
  [40.7712, -73.9940], [40.7700, -73.9660], [40.7655, -73.9545],
  [40.7590, -73.9590], [40.7500, -73.9680], [40.7420, -73.9720], [40.7330, -73.9730], [40.7250, -73.9715],
  [40.7180, -73.9745], [40.7105, -73.9770], [40.7085, -73.9900], [40.7060, -73.9985], [40.7030, -74.0060], [40.7009, -74.0120],
].map(([a, b]) => proj(a, b));
const GEO = {
  fidi: [40.7075, -74.0110], les: [40.7185, -73.9880], wv: [40.7340, -74.0050], chelsea: [40.7455, -74.0030], ts: [40.7580, -73.9855],
};
const fmtGeo = ([a, b]) => `${a.toFixed(4)}° N · ${Math.abs(b).toFixed(4)}° W`;

const f = (n) => n.toFixed(1);
function smooth(pts, closed, k = 6) {
  const n = pts.length; let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / k)} ${f(p1[1] + (p2[1] - p0[1]) / k)} ${f(p2[0] - (p3[0] - p1[0]) / k)} ${f(p2[1] - (p3[1] - p1[1]) / k)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? d + ' Z' : d;
}
// pequeño temblor de mano, reproducible
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jitter = (pts, a) => pts.map(([x, y]) => [x + (rnd() - 0.5) * a, y + (rnd() - 0.5) * a]);

// ───────── distribución (dos variantes: ordenador / móvil)
const CW = 1740, CH = 1220; // tamaño de cada estación
const ANCH = { fidi: [700, 2450], les: [1250, 650], wv: [-3400, 150], chelsea: [-3800, -1320], ts: [1000, -2720] };

export function buildWorld(M) {
  seed = 7;
  const st = STATIONS.map((s) => ({ ...s, p: proj(...GEO[s.id]), a: ANCH[s.id], geo: fmtGeo(GEO[s.id]) }));

  // ── mapa
  const shoreD = smooth(SHORE, true);
  const shoreD2 = smooth(jitter(SHORE, 26), true);
  let grid = '';
  for (let x = -2000; x <= 3600; x += 210) grid += `M${x} -3700V3700`;
  for (let y = -3700; y <= 3700; y += 72) grid += `M-3200 ${y}H3600`;
  const cp = [proj(40.7681, -73.9819), proj(40.7644, -73.9730)];
  const cpTop = -3700, cpPath = `M${f(cp[0][0])} ${f(cp[0][1])} L${f(cp[1][0])} ${f(cp[1][1])} L${f(cp[1][0])} ${cpTop} L${f(cp[0][0])} ${cpTop}Z`;
  const heroPin = [0, M ? 3700 : 3800], endPin = [0, M ? -3720 : -3780];
  const route = [heroPin, ...st.map((s) => s.p), endPin];
  // el hilo: curvas que cuelgan un poco entre chinchetas
  let thread = `M${f(route[0][0])} ${f(route[0][1])}`;
  for (let i = 1; i < route.length; i++) {
    const [x0, y0] = route[i - 1], [x1, y1] = route[i], len = Math.hypot(x1 - x0, y1 - y0);
    thread += ` Q${f((x0 + x1) / 2 + len * 0.06)} ${f((y0 + y1) / 2 + len * 0.1)} ${f(x1)} ${f(y1)}`;
  }
  // líneas guía (lápiz) de cada estación a su polaroid
  const leaders = st.map((s) => {
    const t = [s.a[0] + 310, s.a[1] + 440];
    const mx = (s.p[0] + t[0]) / 2, my = (s.p[1] + t[1]) / 2 - 120;
    return `<path class="lead" d="M${f(s.p[0])} ${f(s.p[1])} Q${f(mx)} ${f(my)} ${f(t[0])} ${f(t[1])}"/>`;
  }).join('');
  const marks = st.map((s) => `<g class="mk" transform="translate(${f(s.p[0])} ${f(s.p[1])})">
      <circle class="mk-h" r="58"/><circle class="mk-o" r="30"/><circle class="mk-i" r="13"/>
      <text class="mk-n" x="${s.id === 'les' || s.id === 'ts' ? 60 : -60}" y="-38" text-anchor="${s.id === 'les' || s.id === 'ts' ? 'start' : 'end'}">${s.n} · ${s.time}</text></g>`).join('');

  const map = `<svg class="map" viewBox="-4200 -5400 7600 10800" style="left:-4200px;top:-5400px;width:7600px;height:10800px" aria-hidden="true">
    <defs><clipPath id="isl"><path d="${shoreD}"/></clipPath></defs>
    <g clip-path="url(#isl)"><path class="grid" d="${grid}"/><path class="park" d="${cpPath}"/></g>
    <path class="shore" d="${shoreD}"/><path class="shore s2" d="${shoreD2}"/>
    <path class="cut" d="M${f(SHORE[10][0] - 160)} ${f(SHORE[10][1] - 40)} L${f(SHORE[12][0] + 160)} ${f(SHORE[12][1] + 10)}"/>
    <text class="lbl park-l" x="${f((cp[0][0] + cp[1][0]) / 2)}" y="${f(cp[0][1] - 260)}" text-anchor="middle">Central Park</text>
    <text class="lbl river" transform="translate(-2150 -1900) rotate(-90)">Hudson River</text>
    <text class="lbl river" transform="translate(1520 -700) rotate(-62)">East River</text>
    <text class="lbl land" x="-3300" y="-3000">New Jersey</text>
        <text class="lbl land" x="-60" y="1200" text-anchor="middle" transform="rotate(0)">Manhattan</text>
    <g class="compass" transform="translate(2500 -3300)">
      <path d="M0 -150 L36 40 L0 10 L-36 40Z"/><text y="-180" text-anchor="middle">N</text>
      <path class="sc" d="M-200 170 H${f(-200 + 810)} M-200 150 V190 M${f(-200 + 405)} 158 V182 M${f(-200 + 810)} 150 V190"/>
      <text class="sct" x="-200" y="240">0</text><text class="sct" x="${f(-200 + 810)}" y="240" text-anchor="middle">1 km</text>
    </g>
    ${leaders}
    <path class="thread-sh" d="${thread}"/>
    <path class="thread" d="${thread}" pathLength="1"/>
    ${marks}
    ${[heroPin, endPin].map(([x, y]) => `<g class="pin" transform="translate(${x} ${y})"><circle r="22"/><circle class="pin-l" cx="-7" cy="-7" r="7"/></g>`).join('')}
  </svg>`;

  // ── objetos sobre el papel
  const words = (s) => s;
  const heroW = M ? 1180 : 2600;
  const hero = `<section class="obj hero" data-stop="hero" style="left:${-heroW / 2}px;top:${M ? 3760 : 3880}px;width:${heroW}px">
    <p class="mono">${fmtGeo([40.7033, -74.017])} — Battery Park, 07:12</p>
    <h1 class="h-big"><span>${HOME.title[0]}</span> <span class="strike">${HOME.title[1]}<svg viewBox="0 0 100 20" preserveAspectRatio="none"><path pathLength="1" d="M1 13 C 20 9, 40 12, 60 9 S 90 8, 99 10"/><path pathLength="1" d="M2 9 C 25 12, 45 8, 70 11 S 92 12, 98 7"/></svg></span></h1>
    <p class="hand h-ans">${HOME.answer.join(' ')}</p>
    <p class="h-text">${HOME.text}</p>
  </section>`;

  const lw = M ? 840 : 1040;
  const about = `<article class="obj paper letter" data-stop="about" style="left:${M ? -3050 : -3450}px;top:${M ? 3300 : 3250}px;width:${lw}px;--r:-2deg">
    <i class="clip"></i>
    <p class="kick">${ABOUT.kicker}</p>
    <h2 class="l-t">${ABOUT.title}</h2>
    ${ABOUT.text.map((t) => `<p class="l-p">${t}</p>`).join('')}
    <p class="l-q">${ABOUT.quote}</p>
    <p class="hand l-sig">— Andrea</p>
  </article>`;

  const tw = M ? 900 : 1300;
  const why = `<article class="obj ticket" data-stop="why" style="left:${M ? 1200 : 1500}px;top:${M ? 3650 : 3850}px;width:${tw}px;--r:2.5deg">
    <i class="pin"></i>
    <div class="t-main">
      <p class="kick">${WHY.kicker}</p>
      <h2 class="t-t">${WHY.title[0]}<br><em>${WHY.title[1]}</em></h2>
      <p class="t-p">${WHY.text}</p>
    </div>
    <div class="t-stub"><span class="mono">Admit one</span><b>NYC</b><span class="mono">5 estaciones · 1 día</span>
      <ol>${st.map((s) => `<li><button data-go="st-${s.id}"><span>${s.n}</span>${s.name}</button></li>`).join('')}</ol></div>
  </article>`;

  const cluster = (s, i) => {
    const flip = i % 2 ? 1 : -1;
    const cards = s.projects.map((p, k) => {
      const x = 900 + (k % 2) * 440, y = 300 + Math.floor(k / 2) * 290, r = ((rnd() - 0.5) * 3).toFixed(2);
      return `<button class="card" data-card style="left:${x}px;top:${y}px;--r:${r}deg" aria-label="${p.title}">
        <span class="card-in">
          <span class="face front"><span class="c-k">${p.kind}</span><span class="c-n">${String(k + 1).padStart(2, '0')}</span>
            <span class="c-t">${p.title}</span>${p.sub ? `<span class="c-s">${p.sub}</span>` : ''}<span class="c-f">Dar la vuelta ↻</span></span>
          <span class="face back"><span class="c-k">${s.n} · ${s.name}</span><span class="c-t2">${p.title}</span>
            <span class="c-row"><b>El reto</b></span><span class="c-row"><b>Qué hice</b></span><span class="c-row"><b>Resultado</b></span>
            <span class="hand c-note">ficha en preparación</span></span>
        </span></button>`;
    }).join('');
    return `<section class="obj station" id="st-${s.id}" data-stop="st-${s.id}" style="left:${s.a[0]}px;top:${s.a[1]}px;width:${CW}px;height:${CH}px">
      <header class="s-head"><p class="s-n"><i></i>Estación ${s.n} <span class="mono">${s.geo}</span></p>
        <h2 class="s-name">${s.name}</h2><p class="s-area">${s.area}</p></header>
      <figure class="pol" style="--r:${flip * 2.6}deg"><i class="tape"></i>
        <div class="ph"><img src="./img/${s.id}.webp" alt="${s.name}, Nueva York, a vista de dron" draggable="false" loading="lazy">
          <img class="bp" src="./img/${s.id}-bp.webp" alt="" draggable="false" loading="lazy"><i class="ring"></i></div>
        <figcaption><span class="hand">${s.name}, ${s.time}</span><span class="mono">foto ↔ plano: mueve la lupa</span></figcaption></figure>
      <div class="postit" style="--r:${-flip * 4}deg"><p class="hand">${s.lead}</p></div>
      <div class="s-right"><p class="s-text">${s.text}</p>
        ${s.now ? `<p class="now"><span class="now-k"><i></i>${s.now.label}</span><b>${s.now.role}</b><span>${s.now.org}</span></p>` : ''}</div>
      ${cards}
    </section>`;
  };

  const cw = M ? 960 : 2700;
  const connect = `<section class="obj end" data-stop="end" style="left:${-cw / 2}px;top:${M ? -5600 : -5000}px;width:${cw}px">
    <div class="e-l"><p class="kick">${NEXT.kicker}</p>
      <h2 class="e-big">${NEXT.title[0]} <em>${NEXT.title[1]}</em></h2>
      <p class="e-p">${NEXT.text}</p><p class="hand e-open">${NEXT.open}</p></div>
    <div class="bcard" style="--r:-3deg">
      <p class="mono">${NEXT.connect}</p>
      <p class="b-name">${SITE.name}</p><p class="b-sign">${SITE.sign}</p>
      <p class="b-ask">${NEXT.ask}</p>
      <p class="b-links">${SITE.email ? `<a href="mailto:${SITE.email}">${SITE.email}</a>` : '<span class="todo">tu correo profesional</span>'}
        ${SITE.linkedin ? `<a href="${SITE.linkedin}" target="_blank" rel="noopener">LinkedIn ↗</a>` : '<span class="todo">LinkedIn</span>'}
        <span>${SITE.location}</span></p>
    </div>
    <p class="credit">Fotografías aéreas: <a href="https://commons.wikimedia.org/wiki/User:The_Dronalist" target="_blank" rel="noopener">the Dronalist</a> · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a> · Wikimedia Commons</p>
  </section>`;

  const html = map + hero + about + why + st.map(cluster).join('') + connect;

  // ── paradas del recorrido (rectángulos en coordenadas del mundo)
  const stops = [{ id: 'hero', label: 'Inicio' }, { id: 'about', label: 'About me' }, { id: 'why', label: '¿Por qué Nueva York?' },
    { id: 'map', label: 'El recorrido', rect: [-3900, -4000, 7000, 8000] }];
  st.forEach((s) => {
    if (M) {
      stops.push({ id: `st-${s.id}`, label: `${s.n} · ${s.name}`, rect: [s.a[0] - 20, s.a[1] - 20, 880, CH + 40] });
      stops.push({ id: `st-${s.id}`, sub: 1, label: `${s.n} · ${s.name}`, rect: [s.a[0] + 880, s.a[1] - 20, 880, CH + 40] });
    } else stops.push({ id: `st-${s.id}`, label: `${s.n} · ${s.name}` });
  });
  stops.push({ id: 'end', label: "Let's connect" });
  return { html, stops, bounds: [-3900, -5700, 7000, 10900] };
}
