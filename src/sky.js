// Cielo físico: posición real del sol sobre Manhattan y dispersión atmosférica
// (Rayleigh + Mie, una sola dispersión). El mismo modelo se evalúa en GLSL para el cielo
// y aquí en JS para obtener el color de la luz del sol, el ambiente y la bruma.
import * as THREE from 'three';
import { LAT0, LON0 } from './geo.js';

export const ATMO = { R0: 6371e3, RA: 6471e3, BR: [5.8e-6, 13.5e-6, 33.1e-6], HR: 8e3, HM: 1.2e3, G: 0.76, SUN_E: 20 };

// Fecha: 10 de septiembre (horario de verano, UTC-4): amanecer ~6:35, puesta ~19:12.
const DOY = 253, TZ = -4;
const rad = Math.PI / 180;
export function sunPosition(hour, out = new THREE.Vector3()) {
  const g = (2 * Math.PI / 365) * (DOY - 1 + (hour - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const tst = hour * 60 + eq + 4 * LON0 - 60 * TZ;
  const ha = (tst / 4 - 180) * rad;
  const lat = LAT0 * rad;
  const cz = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  let el = Math.asin(Math.max(-1, Math.min(1, cz)));
  // refracción atmosférica (aprox.) cerca del horizonte
  el += 0.0098 * Math.max(0, 1 - Math.abs(el) / 0.1);
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) + Math.PI;
  // x = este, z = sur
  out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return out;
}

// ---------- modelo atmosférico en JS ----------
function raySphere(ox, oy, oz, dx, dy, dz, r) {
  const b = 2 * (dx * ox + dy * oy + dz * oz), c = ox * ox + oy * oy + oz * oz - r * r;
  const d = b * b - 4 * c;
  if (d < 0) return null;
  const s = Math.sqrt(d);
  return [(-b - s) / 2, (-b + s) / 2];
}
// Transmitancia desde un punto (altura h) hacia el sol
export function transmittance(dir, h = 50, mie = 21e-6, out = new THREE.Color()) {
  const { R0, RA, BR, HR, HM } = ATMO;
  const oy = R0 + h;
  const hit = raySphere(0, oy, 0, dir.x, dir.y, dir.z, RA);
  const L = hit ? hit[1] : 0;
  const n = 24, ds = L / n;
  let odR = 0, odM = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * ds;
    const px = dir.x * t, py = oy + dir.y * t, pz = dir.z * t;
    const alt = Math.sqrt(px * px + py * py + pz * pz) - R0;
    if (alt < -50) { odR = odM = 1e9; break; }
    odR += Math.exp(-Math.max(0, alt) / HR) * ds;
    odM += Math.exp(-Math.max(0, alt) / HM) * ds;
  }
  out.setRGB(
    Math.exp(-(BR[0] * odR + mie * 1.1 * odM)),
    Math.exp(-(BR[1] * odR + mie * 1.1 * odM)),
    Math.exp(-(BR[2] * odR + mie * 1.1 * odM)),
  );
  return out;
}
// Radiancia del cielo en una dirección (igual que el shader)
export function skyRadiance(dir, sun, mie, out = new THREE.Color()) {
  const { R0, RA, BR, HR, HM, G, SUN_E } = ATMO;
  const oy = R0 + 50;
  const hit = raySphere(0, oy, 0, dir.x, dir.y, dir.z, RA);
  if (!hit) return out.setRGB(0, 0, 0);
  let L = hit[1];
  const g2 = raySphere(0, oy, 0, dir.x, dir.y, dir.z, R0);
  if (g2 && g2[0] > 0) L = g2[0];
  const n = 16, ds = L / n;
  const mu = dir.x * sun.x + dir.y * sun.y + dir.z * sun.z;
  const pR = 3 / (16 * Math.PI) * (1 + mu * mu);
  const pM = 3 / (8 * Math.PI) * ((1 - G * G) * (mu * mu + 1)) / (Math.pow(1 + G * G - 2 * mu * G, 1.5) * (2 + G * G));
  let r0 = 0, r1 = 0, r2 = 0, m0 = 0, m1 = 0, m2 = 0, odR = 0, odM = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * ds;
    const px = dir.x * t, py = oy + dir.y * t, pz = dir.z * t;
    const alt = Math.sqrt(px * px + py * py + pz * pz) - R0;
    const hr = Math.exp(-alt / HR) * ds, hm = Math.exp(-alt / HM) * ds;
    odR += hr; odM += hm;
    const sh = raySphere(px, py, pz, sun.x, sun.y, sun.z, RA);
    const lj = sh ? sh[1] : 0, nj = 8, dj = lj / nj;
    let jR = 0, jM = 0, blocked = false;
    for (let j = 0; j < nj; j++) {
      const tj = (j + 0.5) * dj;
      const qx = px + sun.x * tj, qy = py + sun.y * tj, qz = pz + sun.z * tj;
      const aj = Math.sqrt(qx * qx + qy * qy + qz * qz) - R0;
      if (aj < 0) { blocked = true; break; }
      jR += Math.exp(-aj / HR) * dj; jM += Math.exp(-aj / HM) * dj;
    }
    if (blocked) continue;
    const a0 = Math.exp(-(mie * (odM + jM) * 1.1 + BR[0] * (odR + jR)));
    const a1 = Math.exp(-(mie * (odM + jM) * 1.1 + BR[1] * (odR + jR)));
    const a2 = Math.exp(-(mie * (odM + jM) * 1.1 + BR[2] * (odR + jR)));
    r0 += hr * a0; r1 += hr * a1; r2 += hr * a2;
    m0 += hm * a0; m1 += hm * a1; m2 += hm * a2;
  }
  return out.setRGB(
    SUN_E * (pR * BR[0] * r0 + pM * mie * m0),
    SUN_E * (pR * BR[1] * r1 + pM * mie * m1),
    SUN_E * (pR * BR[2] * r2 + pM * mie * m2),
  );
}

export const ATMO_GLSL = /* glsl */`
uniform vec3 uSkySun; uniform float uMie, uSkyK;
vec2 rsi(vec3 r0, vec3 rd, float sr){ float a=dot(rd,rd), b=2.*dot(rd,r0), c=dot(r0,r0)-sr*sr; float d=b*b-4.*a*c;
  if(d<0.) return vec2(1e5,-1e5); return vec2((-b-sqrt(d))/(2.*a), (-b+sqrt(d))/(2.*a)); }
vec3 atmosphere(vec3 r){
  const float R0=${ATMO.R0.toFixed(1)}, RA=${ATMO.RA.toFixed(1)}, HR=${ATMO.HR.toFixed(1)}, HM=${ATMO.HM.toFixed(1)}, G=${ATMO.G};
  const vec3 BR=vec3(${ATMO.BR.map(v => v.toExponential(3)).join(',')});
  vec3 r0 = vec3(0., R0 + 50., 0.);
  vec3 pSun = uSkySun;
  vec2 p = rsi(r0, r, RA); if (p.x > p.y) return vec3(0.);
  vec2 pg = rsi(r0, r, R0); float L = p.y; if (pg.x < pg.y && pg.x > 0.) L = pg.x;
  const int ISTEPS = 16; const int JSTEPS = 6;
  float ds = L / float(ISTEPS);
  float mu = dot(r, pSun), mumu = mu*mu, gg = G*G;
  float pR = 3. / (16. * PI) * (1. + mumu);
  float pM = 3. / (8. * PI) * ((1. - gg) * (mumu + 1.)) / (pow(1. + gg - 2. * mu * G, 1.5) * (2. + gg));
  vec3 tR = vec3(0.), tM = vec3(0.); float odR = 0., odM = 0.;
  for (int i = 0; i < ISTEPS; i++) {
    vec3 ps = r0 + r * (float(i) + .5) * ds;
    float alt = length(ps) - R0;
    float hr = exp(-alt / HR) * ds, hm = exp(-alt / HM) * ds;
    odR += hr; odM += hm;
    float lj = rsi(ps, pSun, RA).y, dj = lj / float(JSTEPS);
    float jR = 0., jM = 0.; bool ok = true;
    for (int j = 0; j < JSTEPS; j++) {
      vec3 q = ps + pSun * (float(j) + .5) * dj;
      float aj = length(q) - R0;
      if (aj < 0.) { ok = false; break; }
      jR += exp(-aj / HR) * dj; jM += exp(-aj / HM) * dj;
    }
    if (ok) {
      vec3 att = exp(-(uMie * 1.1 * (odM + jM) + BR * (odR + jR)));
      tR += hr * att; tM += hm * att;
    }
  }
  return ${ATMO.SUN_E.toFixed(1)} * (pR * BR * tR + pM * uMie * tM);
}
`;
