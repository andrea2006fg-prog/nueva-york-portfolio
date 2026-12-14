import * as THREE from 'three';
import { sunPosition, transmittance, skyRadiance } from './sky.js';

// Ruta de cámara: [p, posición, punto de mira]. Coordenadas reales (1 u = 10 m).
// Cada barrio tiene un tramo de "pausa" (dos claves cercanas): la cámara apenas deriva
// mientras se lee el contenido. Los traslados son altos, lentos y con giros suaves.
export const CAM_KEYS = [
  [0.0, [-175, 62, 430], [-25, 22, -10]],
  [0.055, [-150, 57, 385], [-22, 22, -15]],
  [0.12, [92, 54, 165], [-12, 24, -42]],
  [0.2, [72, 50, 128], [-16, 24, -48]],
  [0.255, [36, 45, 58], [-18, 30, -60]],
  [0.31, [146, 64, -22], [212, 6, -122]],
  [0.355, [170, 36, -60], [214, 3, -138]],
  [0.425, [184, 33, -80], [220, 3, -146]],
  [0.49, [150, 52, -232], [72, 5, -305]],
  [0.525, [120, 34, -266], [56, 2, -322]],
  [0.6, [106, 31, -288], [50, 2, -332]],
  [0.665, [126, 32, -414], [22, 6, -455]],
  [0.735, [118, 27, -444], [16, 5, -470]],
  [0.78, [118, 46, -480], [110, 18, -580]],
  [0.83, [150, 50, -560], [245, 16, -585]],
  [0.885, [196, 44, -612], [222, 8, -562]],
  [0.94, [226, 26, -592], [214, 6, -549]],
  [1.0, [220.5, 4.6, -566.5], [212.3, 9.5, -541]],
];
export const INTRO_FROM = { pos: [-330, 150, 760], look: [-30, 10, -20] };

const posCurve = new THREE.CatmullRomCurve3(CAM_KEYS.map(k => new THREE.Vector3(...k[1])), false, 'centripetal');
const lookCurve = new THREE.CatmullRomCurve3(CAM_KEYS.map(k => new THREE.Vector3(...k[2])), false, 'centripetal');

// Suavizado en cada tramo: arranca y frena despacio (evita tirones y mareo).
const easeSeg = t => { const s = t * t * (3 - 2 * t); return t * 0.35 + s * 0.65; };
function pToU(p) {
  p = Math.min(1, Math.max(0, p));
  const n = CAM_KEYS.length;
  for (let i = 0; i < n - 1; i++) {
    const a = CAM_KEYS[i][0], b = CAM_KEYS[i + 1][0];
    if (p <= b) return (i + easeSeg((p - a) / (b - a))) / (n - 1);
  }
  return 1;
}
export function camAt(p, pos, look) {
  const u = pToU(p);
  posCurve.getPoint(u, pos);
  lookCurve.getPoint(u, look);
}

// Hora del día a lo largo del recorrido
const HOUR_KEYS = [
  [0, 6.05], [0.085, 6.45], [0.17, 6.85], [0.27, 7.6], [0.355, 10.6], [0.425, 11.2], [0.525, 14.6], [0.6, 15.6], [0.655, 18.45], [0.7, 18.95], [0.765, 19.3], [0.83, 19.75], [0.885, 20.3], [0.94, 21.2], [1, 22.0],
];
export function hourAt(p) {
  for (let i = 0; i < HOUR_KEYS.length - 1; i++) {
    const [pa, ha] = HOUR_KEYS[i], [pb, hb] = HOUR_KEYS[i + 1];
    if (p <= pb) return ha + (hb - ha) * Math.max(0, (p - pa) / (pb - pa));
  }
  return HOUR_KEYS[HOUR_KEYS.length - 1][1];
}

// Atmósfera por hora, a partir de la posición real del sol (10 de septiembre en Manhattan)
// y de un modelo físico de dispersión. Nada de paletas inventadas: el color del cielo, de la
// luz y de la bruma sale del mismo cálculo.
const ss = t => t * t * (3 - 2 * t);
const sat = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => ss(sat((x - a) / (b - a)));
const DEG = Math.PI / 180;
const addS = (c, o, k) => { c.r += o.r * k; c.g += o.g * k; c.b += o.b * k; return c; };
export const SKY_K = 3.0;
const _v = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const MOON = new THREE.Vector3(-0.35, 0.72, 0.6).normalize();
const NIGHT_HOR = new THREE.Color(0.05, 0.034, 0.03), NIGHT_TOP = new THREE.Color(0.005, 0.007, 0.014);
export function makeAtmo() {
  return {
    top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), fog: new THREE.Color(), clouds: new THREE.Color(),
    haze: new THREE.Color(), amb: new THREE.Color(), twi: new THREE.Color(),
    sunDir: new THREE.Vector3(), skySun: new THREE.Vector3(), sunI: 0, fogD: 0, night: 0, exp: 1, bloom: 0, hour: 6, mie: 21e-6, elev: 0,
  };
}
export function atmoAt(hour, out) {
  out.hour = hour;
  const s = sunPosition(hour, out.skySun);
  const el = Math.asin(s.y) / DEG;
  out.elev = el;
  // bruma: más densa al amanecer y al atardecer (humedad, contaminación)
  const low = 1 - smooth(4, 25, el);
  out.mie = 21e-6 + 6e-6 * low;
  // noche: empieza a encenderse la ciudad en el crepúsculo civil
  out.night = smooth(3, -9, el);
  // luz directa = transmitancia real hacia el sol (anaranjada cuando está bajo)
  _v.copy(s); if (_v.y < 0.012) { _v.y = 0.012; _v.normalize(); }
  transmittance(_v, 50, out.mie, out.sun);
  const up = smooth(-0.8, 2.5, el);
  out.sunI = 3.6 * up;
  // cielo: cénit, horizonte medio, horizonte hacia el sol
  skyRadiance(_v.set(0, 1, 0), s, out.mie, out.top).multiplyScalar(SKY_K);
  // horizonte medio: lejos del sol (el pico de Mie hacia el sol se añade por dirección)
  out.hor.setRGB(0, 0, 0);
  const saz = Math.atan2(s.z, s.x);
  for (const da of [0.5, 0.75, 1, 1.25, 1.5]) {
    for (const sg of [-1, 1]) {
      const a = saz + sg * da * Math.PI;
      skyRadiance(_v.set(Math.cos(a), 0.04, Math.sin(a)).normalize(), s, out.mie, _c);
      out.hor.add(_c);
    }
  }
  out.hor.multiplyScalar(SKY_K / 10);
  _v.set(s.x, 0.04, s.z).normalize();
  skyRadiance(_v, s, out.mie, out.haze).multiplyScalar(SKY_K);
  // crepúsculo: dispersión múltiple aproximada (azul profundo que el modelo simple pierde)
  const tw = smooth(-14, -1, el) * (1 - smooth(-1, 8, el));
  out.twi.setRGB(0.018, 0.03, 0.075).multiplyScalar(tw * 1.0);
  out.top.add(out.twi);
  addS(out.hor, out.twi, 1.3);
  // resplandor de la ciudad de noche (contaminación lumínica cálida)
  addS(out.top, NIGHT_TOP, out.night);
  addS(out.hor, NIGHT_HOR, out.night);
  // bruma = horizonte; el exceso hacia el sol se añade por dirección en el shader
  out.fog.copy(out.hor).multiplyScalar(0.9);
  out.haze.sub(out.hor); out.haze.r = Math.max(0, out.haze.r); out.haze.g = Math.max(0, out.haze.g); out.haze.b = Math.max(0, out.haze.b);
  out.haze.multiplyScalar(0.3);
  const hl = out.haze.r + out.haze.g + out.haze.b, hh = (out.hor.r + out.hor.g + out.hor.b) * 1.6 + 1e-6;
  if (hl > hh) out.haze.multiplyScalar(hh / hl);
  out.fogD = 0.0007 + 0.0001 * low + 0.0003 * out.night;
  // luz ambiente = cielo
  out.amb.copy(out.top).lerp(out.hor, 0.5);
  // nubes altas: iluminadas por el sol (siguen rosadas un rato tras la puesta)
  _v.copy(s); _v.y = Math.max(0.02, Math.sin((el + 2.5) * DEG)); _v.normalize();
  transmittance(_v, 6000, out.mie, out.clouds).multiplyScalar(2.4 * smooth(-4.5, 1, el));
  addS(addS(out.clouds, out.top, 1.2), NIGHT_HOR, out.night * 2.5);
  // dirección de la luz: el sol de día; la luna (fría y suave) de noche
  _v.copy(s); if (_v.y < 0.06) { _v.y = 0.06; _v.normalize(); }
  out.sunDir.copy(_v).lerp(MOON, out.night).normalize();
  if (out.night > 0.6) { out.sun.lerp(_c2.setRGB(0.55, 0.65, 1.0), out.night); out.sunI = Math.max(out.sunI, 0.22 * out.night); }
  // exposición: el ojo se adapta al anochecer (hora azul luminosa), sin quemar el mediodía
  out.exp = 1.0 + 0.15 * smooth(25, 2, el) + 0.6 * smooth(1, -6, el) * (1 - smooth(-6, -12, el));
  out.bloom = 0.16 + 0.06 * low + 0.39 * out.night;
  return out;
}
