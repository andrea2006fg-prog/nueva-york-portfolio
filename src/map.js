// Plano de la línea: contorno simplificado del sur de Manhattan (coordenadas reales),
// girado 29° para que la cuadrícula quede vertical, como los planos de metro.
import { STATIONS } from './content.js';

const SHORE = [
  [40.7009, -74.0163], [40.7046, -74.0188], [40.7100, -74.0170], [40.7175, -74.0138], [40.7255, -74.0118],
  [40.7340, -74.0110], [40.7420, -74.0098], [40.7505, -74.0085], [40.7585, -74.0035], [40.7660, -73.9975],
  // corte superior del plano (hacia la calle 65)
  [40.7712, -73.9940], [40.7700, -73.9660], [40.7655, -73.9545],
  // East River hacia el sur
  [40.7590, -73.9590], [40.7500, -73.9680],
  [40.7420, -73.9720], [40.7330, -73.9730], [40.7250, -73.9715], [40.7180, -73.9745], [40.7105, -73.9770],
  [40.7085, -73.9900], [40.7060, -73.9985], [40.7030, -74.0060], [40.7009, -74.0120],
];

const LAT0 = 40.735, LON0 = -73.99, KX = Math.cos(LAT0 * Math.PI / 180), ROT = 29 * Math.PI / 180;
const S = 2600;
function proj([lat, lon]) {
  const x = (lon - LON0) * KX * S, y = -(lat - LAT0) * S;
  const c = Math.cos(-ROT), s = Math.sin(-ROT);
  return [x * c - y * s, x * s + y * c];
}

export function buildMap() {
  const shore = SHORE.map(proj);
  const st = STATIONS.map((s) => proj([s.lat, s.lon]));
  const all = shore.concat(st);
  const minX = Math.min(...all.map((p) => p[0])), maxX = Math.max(...all.map((p) => p[0]));
  const minY = Math.min(...all.map((p) => p[1])), maxY = Math.max(...all.map((p) => p[1]));
  const pad = 34, W = maxX - minX + pad * 2, H = maxY - minY + pad * 2;
  const T = ([x, y]) => [x - minX + pad, y - minY + pad];
  const sh = shore.map(T), sp = st.map(T);

  const smooth = (pts, closed) => {
    // Catmull-Rom → Bézier: trazo suave, como dibujado a mano
    const n = pts.length; let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    const P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return closed ? d + ' Z' : d;
  };
  const shoreD = smooth(sh, true);
  const routeD = smooth(sp, false);

  let grid = '';
  for (let x = -20; x < W + 20; x += 13) grid += `<line x1="${x}" y1="-20" x2="${x}" y2="${H + 20}"/>`;
  for (let y = -20; y < H + 20; y += 7) grid += `<line x1="-20" y1="${y}" x2="${W + 20}" y2="${y}"/>`;

  const labels = sp.map((p, i) => {
    const left = i === 2 || i === 3;
    return `<g class="stn" data-i="${i}" transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})">
      <circle class="stn-halo" r="5"/><circle class="stn-dot" r="2.6"/>
      <text class="stn-n" x="${left ? -7 : 7}" y="-2.5" text-anchor="${left ? 'end' : 'start'}">${STATIONS[i].n}</text>
      <text class="stn-t" x="${left ? -7 : 7}" y="6" text-anchor="${left ? 'end' : 'start'}">${STATIONS[i].name}</text>
    </g>`;
  }).join('');

  const svg = `<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" class="map-svg" aria-hidden="true">
    <defs><clipPath id="mclip"><path d="${shoreD}"/></clipPath></defs>
    <g class="m-grid" clip-path="url(#mclip)">${grid}</g>
    <path class="m-shore" d="${shoreD}" pathLength="1"/>
    <text class="m-river" x="${(sh[9][0] - 16).toFixed(0)}" y="${(sh[9][1]).toFixed(0)}" text-anchor="end">Hudson River</text>
    <text class="m-river" x="${(sh[16][0] + 10).toFixed(0)}" y="${(sh[16][1]).toFixed(0)}">East River</text>
    <path class="m-route-bg" d="${routeD}"/>
    <path class="m-route" d="${routeD}" pathLength="1"/>
    ${labels}
  </svg>`;
  return { svg, W, H, stations: sp };
}
