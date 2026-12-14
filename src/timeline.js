import * as THREE from 'three';
import { sunFromElevation, transmittance, skyRadiance } from './sky.js';
import { FLOORS } from './content.js';

// 1 u = 10 m. Altura de planta: 3,8 m.
export const FLOOR_H = 0.38;
export const floorY = (n) => 0.9 + n * FLOOR_H;

// Claves del recorrido: en cada planta hay una pausa (dos claves iguales) para leer.
// [p, altura, guiñada (º, + = izquierda), cabeceo (º, + = arriba), elevación del sol (º)]
const HOLD = 0.032;
export const STOPS = FLOORS.map((f, i) => i / (FLOORS.length - 1));
const KEYS = [];
FLOORS.forEach((f, i) => {
  const p = STOPS[i];
  const k = [floorY(f.n), f.yaw, f.pitch, f.sun];
  if (i > 0) KEYS.push([p - HOLD, ...k]);
  KEYS.push([i === 0 ? 0 : Math.min(1, p + (i === FLOORS.length - 1 ? 0 : HOLD)), ...k]);
});
const ease = (t) => t * t * (3 - 2 * t);
const ease2 = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export function rigAt(p, out) {
  p = Math.min(1, Math.max(0, p));
  let a = KEYS[0], b = KEYS[KEYS.length - 1], t = 0;
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (p >= KEYS[i][0] && p <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; t = (p - a[0]) / Math.max(1e-6, b[0] - a[0]); break; }
  }
  const e = ease2(t), e1 = ease(t);
  out.y = a[1] + (b[1] - a[1]) * e;
  out.yaw = a[2] + (b[2] - a[2]) * e1;
  out.pitch = a[3] + (b[3] - a[3]) * e1;
  out.sun = a[4] + (b[4] - a[4]) * t;
  out.speed = (b[1] - a[1]) * 6 * t * (1 - t);
  return out;
}
export function floorAtY(y) { return Math.max(0, Math.round((y - 0.9) / FLOOR_H)); }

// ---------------- atmósfera (cielo físico, como un atardecer real)
const sat = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const addS = (c, o, k) => { c.r += o.r * k; c.g += o.g * k; c.b += o.b * k; return c; };
export const SKY_K = 3.0;
const _v = new THREE.Vector3(), _c = new THREE.Color();
const MOON = new THREE.Vector3(0.28, 0.5, -0.82).normalize();
const NIGHT_HOR = new THREE.Color(0.055, 0.036, 0.03), NIGHT_TOP = new THREE.Color(0.004, 0.006, 0.014);
export function makeAtmo() {
  return {
    top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), fog: new THREE.Color(), clouds: new THREE.Color(),
    haze: new THREE.Color(), amb: new THREE.Color(), twi: new THREE.Color(),
    sunDir: new THREE.Vector3(), skySun: new THREE.Vector3(), sunI: 0, fogD: 0, night: 0, exp: 1, bloom: 0, mie: 21e-6, elev: 0, moon: 0,
  };
}
export function atmoAt(el, out) {
  const s = sunFromElevation(el, out.skySun);
  out.elev = el;
  const low = 1 - smooth(4, 25, el);
  out.mie = 24e-6 + 8e-6 * low;
  out.night = smooth(2, -10, el);
  out.moon = smooth(-6, -14, el);
  _v.copy(s); if (_v.y < 0.012) { _v.y = 0.012; _v.normalize(); }
  transmittance(_v, 50, out.mie, out.sun);
  out.sunI = 3.4 * smooth(-0.6, 2.0, el);
  skyRadiance(_v.set(0, 1, 0), s, out.mie, out.top).multiplyScalar(SKY_K);
  out.hor.setRGB(0, 0, 0);
  for (const da of [0.5, 0.75, 1, 1.25, 1.5]) for (const sg of [-1, 1]) {
    const a = -Math.PI / 2 + sg * da * Math.PI;
    skyRadiance(_v.set(Math.cos(a), 0.04, Math.sin(a)).normalize(), s, out.mie, _c);
    out.hor.add(_c);
  }
  out.hor.multiplyScalar(SKY_K / 10);
  skyRadiance(_v.set(s.x, 0.04, s.z).normalize(), s, out.mie, out.haze).multiplyScalar(SKY_K);
  const tw = smooth(-15, -1, el) * (1 - smooth(-1, 8, el));
  out.twi.setRGB(0.02, 0.035, 0.09).multiplyScalar(tw);
  out.top.add(out.twi);
  addS(out.hor, out.twi, 1.3);
  addS(out.top, NIGHT_TOP, out.night);
  addS(out.hor, NIGHT_HOR, out.night);
  out.fog.copy(out.hor).multiplyScalar(0.9);
  out.haze.sub(out.hor);
  out.haze.r = Math.max(0, out.haze.r); out.haze.g = Math.max(0, out.haze.g); out.haze.b = Math.max(0, out.haze.b);
  out.haze.multiplyScalar(0.35);
  const hl = out.haze.r + out.haze.g + out.haze.b, hh = (out.hor.r + out.hor.g + out.hor.b) * 2.2 + 1e-6;
  if (hl > hh) out.haze.multiplyScalar(hh / hl);
  out.fogD = 0.0011 + 0.0006 * low + 0.0004 * out.night;
  out.amb.copy(out.top).lerp(out.hor, 0.5);
  _v.copy(s); _v.y = Math.max(0.02, Math.sin((el + 2.5) * Math.PI / 180)); _v.normalize();
  transmittance(_v, 6000, out.mie, out.clouds).multiplyScalar(2.6 * smooth(-5, 1, el));
  addS(addS(out.clouds, out.top, 1.2), NIGHT_HOR, out.night * 2.2);
  _v.copy(s); if (_v.y < 0.05) { _v.y = 0.05; _v.normalize(); }
  out.sunDir.copy(_v).lerp(MOON, out.night).normalize();
  if (out.night > 0.6) { out.sun.lerp(_c.setRGB(0.55, 0.66, 1.0), out.night); out.sunI = Math.max(out.sunI, 0.25 * out.night); }
  out.exp = 1.0 + 0.15 * smooth(25, 2, el) + 0.55 * smooth(1, -6, el) * (1 - smooth(-6, -12, el));
  out.bloom = 0.2 + 0.08 * low + 0.45 * out.night;
  return out;
}
