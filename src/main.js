import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import Lenis from 'lenis';
import { N8AOPass } from 'n8ao';
import { buildCity } from './city.js';
import { U, skyBakeMaterial, hazeify, windowGlowMaterial } from './materials.js';
import { createPhotoreal, PU } from './photoreal.js';
import { camAt, hourAt, atmoAt, makeAtmo, INTRO_FROM } from './timeline.js';
import { BARRIOS } from './data.js';
import { buildChapters, buildMap, makeHUD, makeStickers, makeDialogs } from './ui.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
// Modo fotográfico (Google Photorealistic 3D Tiles): se activa si hay clave de API.
// En producción la clave va en VITE_GOOGLE_MAPS_KEY (archivo .env). ?classic fuerza la ciudad dibujada.
// Alternativa gratuita y sin tarjeta: token de Cesium ion en VITE_CESIUM_ION_TOKEN.
const GKEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || '';
const IONKEY = import.meta.env.VITE_CESIUM_ION_TOKEN || '';
let photoreal = !!(GKEY || IONKEY) && !params.has('classic');
let pr = null;
const mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
const state = {
  phase: 'gate', reduced: mqReduced.matches, pT: 0, pS: 0, introT: 0,
  mouse: { x: 0, y: 0 }, mouseS: { x: 0, y: 0 }, chapterP: 0, cutting: false,
};
document.body.classList.add('locked');
window.scrollTo(0, 0);

// ---------------------------------------------------------------- render
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') });
} catch (e) {
  noWebGL();
  throw e;
}
let dpr = Math.min(devicePixelRatio, mobile ? 1.25 : 1.5);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffffff, 0.0015);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.3, 5000);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 1, far: 900 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
scene.add(hemi);

// Cielo físico horneado en una textura equirectangular; de ella salen el fondo,
// los reflejos del agua y la luz ambiental (PMREM) de toda la escena.
const skyRT = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, wrapS: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
skyRT.texture.mapping = THREE.EquirectangularReflectionMapping;
U.uSkyTex.value = skyRT.texture;
const bakeScene = new THREE.Scene();
bakeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyBakeMaterial()));
const bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
let bakedHour = -99;
function bakeSky(hour) {
  if (Math.abs(hour - bakedHour) < 0.004) return;
  bakedHour = hour;
  const prev = renderer.getRenderTarget(), tm = renderer.toneMapping;
  renderer.setRenderTarget(skyRT); renderer.render(bakeScene, bakeCam); renderer.setRenderTarget(prev);
  renderer.toneMapping = tm;
}
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null, envHour = -99;
function updateEnv(hour) {
  bakeSky(hour);
  if (Math.abs(hour - envHour) < 0.08) return;
  envHour = hour;
  const old = envRT;
  envRT = pmrem.fromEquirectangular(skyRT.texture);
  scene.environment = envRT.texture;
  if (old) old.dispose();
}

// Postproceso: bloom para luces y pantallas, grano y viñeta editoriales
const rt = new THREE.WebGLRenderTarget(innerWidth * dpr, innerHeight * dpr, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(dpr);
// Oclusión ambiental (sustituye al render normal): el contacto entre edificios y calle da mucho realismo
let ao = null;
if (!mobile && !params.has('noao')) {
  ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
  ao.configuration.aoRadius = 2.0;
  ao.configuration.distanceFalloff = 1.0;
  ao.configuration.intensity = 2.0;
  ao.configuration.gammaCorrection = false;
  ao.setQualityMode('Low');
  ao.configuration.halfRes = params.has('aohalf');
  ao.configuration.depthMips = false;
  composer.addPass(ao);
  // limpia píxeles NaN/inf que el bloom convertiría en bloques negros
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.,0.,0.,1.); gl_FragColor = vec4(min(c.rgb, vec3(60.)), c.a); }',
  }));
} else {
  composer.addPass(new RenderPass(scene, camera));
}
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.4, 0.55, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());
if (!mobile && !params.has('nosmaa')) composer.addPass(new SMAAPass(innerWidth * dpr, innerHeight * dpr));
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: mobile ? 0.02 : 0.035 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uGrain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.13) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float v = smoothstep(1.15, 0.35, length((vUv - .5) * vec2(1.15, 1.)));
      c.rgb *= mix(.72, 1., v);
      c.rgb += (h(vUv * 1000.) - .5) * uGrain;
      gl_FragColor = c; }`,
});
composer.addPass(finish);

// Textura de rótulos para las pantallas
async function makeAtlas() {
  try { await document.fonts.load('800 100px "Inter Tight"'); } catch (e) { /* sin fuente: usa la del sistema */ }
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024);
  const rows = ['NUEVA YORK', 'PORTFOLIO 2026', 'DEL AMANECER A LA NOCHE', 'WALL ST → TIMES SQ', 'DISEÑO · DIRECCIÓN DE ARTE · 3D', 'HABLEMOS', '40°45′N  73°59′O', 'CINCO BARRIOS · UN DÍA'];
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  rows.forEach((t, i) => {
    g.font = '800 92px "Inter Tight", Arial, sans-serif';
    const text = t + '   ·   ';
    const w = g.measureText(text).width;
    const n = Math.max(1, Math.round(2048 / w));
    g.save();
    g.translate(0, i * 128 + 66);
    g.scale(2048 / (w * n), 1);
    for (let k = 0; k < n; k++) g.fillText(text, k * w, 0);
    g.restore();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------- interfaz
const setChapters = buildChapters();
let setMap = () => {};
const setHUD = makeHUD();
const dialogs = makeDialogs(() => lenis?.stop(), () => { lenis?.start(); focus.target = 0; if (state.reduced) focus.w = 0; }, goTo);
let setStickers = () => {};

let lenis = null;
function startLenis() {
  if (lenis || state.reduced) return;
  lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1.15, touchMultiplier: 1.8 });
}
function stopLenis() { if (lenis) { lenis.destroy(); lenis = null; } }

function maxScroll() { return document.documentElement.scrollHeight - innerHeight; }
function goTo(p) {
  const y = Math.round(p * maxScroll());
  if (lenis && !state.reduced) lenis.scrollTo(y, { duration: 1.4 + Math.abs(p - state.pS) * 3, easing: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  else window.scrollTo(0, y);
}

const motionBtn = $('#btn-motion');
function setReduced(v) {
  state.reduced = v;
  motionBtn.setAttribute('aria-pressed', String(v));
  motionBtn.textContent = v ? 'Activar movimiento' : 'Reducir movimiento';
  if (v) stopLenis(); else if (state.phase === 'live') startLenis();
}
motionBtn.addEventListener('click', () => setReduced(!state.reduced));
setReduced(state.reduced);
mqReduced.addEventListener('change', e => setReduced(e.matches));
$('#btn-list').addEventListener('click', () => dialogs.openList());
$('#skip').addEventListener('click', (e) => { e.preventDefault(); dialogs.openList(); });
$('#brand').addEventListener('click', (e) => { e.preventDefault(); goTo(0); });
$('#again').addEventListener('click', () => goTo(0));

addEventListener('pointermove', (e) => {
  state.mouse.x = (e.clientX / innerWidth) * 2 - 1;
  state.mouse.y = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

// Teclado: flechas y espacio avanzan por el recorrido (nativo); números saltan a un barrio
addEventListener('keydown', (e) => {
  if (state.phase !== 'live' || dialogs.anyOpen()) return;
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= BARRIOS.length) goTo(BARRIOS[n - 1].station);
});

function onResize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 58 : w / h < 1.2 ? 48 : 40;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
}
addEventListener('resize', onResize);
onResize();

// ---------------------------------------------------------------- arranque
const loadBar = $('#load-bar'), loadTxt = $('#load-txt'), enterBtn = $('#enter');
const progress = (v, t) => { loadBar.style.width = Math.round(v * 100) + '%'; loadTxt.textContent = t; };
let world;
// ---- ciudad fotográfica
let glowMat = null, classicVis = [];
function setClassic(on) {
  for (const o of world.city.children) {
    const k = o.userData.kind;
    if (k === 'screens' || k === 'light') continue;
    if (k === 'bld') { if (!o.userData.mat) o.userData.mat = o.material; o.material = on ? o.userData.mat : glowMat; o.castShadow = on; o.receiveShadow = on; continue; }
    o.visible = on;
  }
}
async function startPhotoreal() {
  progress(0.9, 'Conectando con la ciudad fotográfica…');
  glowMat = windowGlowMaterial();
  hazeify(glowMat);
  pr = createPhotoreal({ renderer, camera, scene, apiKey: GKEY, ionToken: IONKEY, mobile, shadows: !mobile });
  setClassic(false);
  // Google ya trae su propia agua; la nuestra inundaba muelles y orillas bajas
  world.water.visible = false;
  applyFrame(0, 0);
  const t0 = performance.now();
  // esperamos a que la primera vista esté descargada (máx. 35 s)
  while (performance.now() - t0 < 35000) {
    await new Promise(r => setTimeout(r, 120));
    pr.update();
    if (pr.failed && pr.tiles.visibleTiles.size === 0) break;
    const v = pr.progress;
    progress(0.9 + 0.08 * v, `Descargando Manhattan fotográfica… ${Math.round(v * 100)}%`);
    if (v >= 0.999 && pr.tiles.visibleTiles.size > 0 && performance.now() - t0 > 1500) break;
  }
  if (pr.tiles.visibleTiles.size === 0) {
    // sin acceso (clave inválida, cuota, red): volvemos a la ciudad dibujada
    console.warn('Google 3D Tiles no disponible; usando la ciudad dibujada.', pr.failed);
    pr.root.removeFromParent(); pr.tiles.dispose(); pr = null; photoreal = false;
    setClassic(true); world.water.visible = true;
    document.body.classList.remove('photo');
    return;
  }
  document.body.classList.add('photo');
}
let groundT = 0, groundS = null;
const _look = new THREE.Vector3();
function photoTick(t, look) {
  if (!pr) return;
  pr.update();
  if (t - groundT > 0.7) {
    groundT = t;
    // suelo real bajo el punto de mira: mínimo de varias muestras (calles, no azoteas)
    let g = Infinity;
    for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]]) {
      const h = pr.heightAt(look.x + dx, look.z + dz);
      if (h !== null) g = Math.min(g, h);
    }
    if (g < Infinity && g < 6) groundS = groundS === null ? g : groundS + (g - groundS) * 0.5;
    // etiquetas: se apoyan en el tejado real cuando la tesela cercana ya está cargada
    for (const it of setStickers.items || []) {
      if (it.pj.anchor.length === 3) continue;
      if (it.anchor.distanceTo(camera.position) > 160) continue;
      const h = pr.heightAt(it.pj.anchor[0], it.pj.anchor[1]);
      if (h !== null) it.anchor.y = h + 0.4;
    }
    const a = pr.attributions();
    const el = $('#gattr');
    if (el && el.dataset.v !== a) { el.dataset.v = a; el.textContent = a ? (/google/i.test(a) ? a : 'Google · ' + a) : 'Google'; }
  }
  if (groundS !== null) { world.city.position.y = groundS; PU.uGround.value = groundS; }
  if (glowMat) for (const o of world.city.children) if (o.userData.kind === 'bld') o.visible = U.uNight.value > 0.02;
}
(async () => {
  progress(0.05, 'Preparando la ciudad…');
  U.uAtlas.value = await makeAtlas();
  world = await buildCity(scene, { mobile, progress, screenOffset: photoreal ? 0.3 : 0 });
  scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(hazeify); });
  if (photoreal) await startPhotoreal();
  setMap = buildMap((b) => goTo(b.station), world.outline);
  setStickers = makeStickers(world.topAt, (pj, anchor) => flyTo(pj, anchor));
  world.city.userData.cars.material.uniforms.uPR.value = dpr;
  applyFrame(0, 0);
  updateEnv(hourAt(0));
  progress(0.96, 'Compilando la luz…');
  await new Promise(r => requestAnimationFrame(r));
  renderer.compile(scene, camera);
  composer.render();
  progress(1, 'Lista.');
  enterBtn.disabled = false;
  enterBtn.focus({ preventScroll: true });
  if (params.has('p')) { enter(true); }
  window.__nyc = { state, world, renderer, setP: (p) => { state.pT = state.pS = p; }, pr: () => pr,
    tilesIdle: () => !pr || (pr.progress >= 0.999),
    clearance: () => { const P = new THREE.Vector3(), L = new THREE.Vector3(), bad = [];
      for (let i = 0; i <= 2000; i++) { camAt(i / 2000, P, L); const top = world.grid.at(P.x, P.z, 3); if (top > P.y - 2) bad.push([+(i / 2000).toFixed(3), +P.y.toFixed(1), +top.toFixed(1)]); }
      return bad; } };
})();

function enter(skip = false) {
  if (state.phase !== 'gate') return;
  $('#gate').classList.add('out');
  document.body.classList.add('in');
  setTimeout(() => $('#gate').remove(), 1600);
  if (skip || state.reduced) {
    state.phase = 'live';
    document.body.classList.remove('locked');
    if (params.has('p')) { const p = parseFloat(params.get('p')); state.pS = state.pT = p; window.scrollTo(0, p * maxScroll()); }
    startLenis();
  } else {
    state.phase = 'intro';
    state.introT = 0;
  }
}
enterBtn.addEventListener('click', () => enter());

function noWebGL() {
  $('#gate')?.remove();
  document.body.classList.remove('locked');
  document.body.classList.add('in');
  $('#ls-note').textContent = 'Tu navegador no puede mostrar la ciudad en 3D. Aquí tienes todos los proyectos.';
  setTimeout(() => $('#lista').showModal(), 50);
}

// ---------------------------------------------------------------- vuelo hacia un proyecto
const focus = { w: 0, target: 0, pos: new THREE.Vector3(), look: new THREE.Vector3() };
function flyTo(pj, anchor) {
  const dir = camera.position.clone().sub(anchor); dir.y = 0; dir.normalize();
  const dist = Math.min(camera.position.distanceTo(anchor) * 0.6, 26);
  focus.look.copy(anchor);
  focus.pos.copy(anchor).addScaledVector(dir, dist);
  focus.pos.y = Math.max(anchor.y + dist * 0.35, (world ? world.grid.at(focus.pos.x, focus.pos.z, 2) : 0) + 4);
  focus.target = 1;
  if (state.reduced) focus.w = 1;
  setTimeout(() => dialogs.openProject(pj), state.reduced ? 0 : 900);
}

// ---------------------------------------------------------------- bucle
const A = makeAtmo();
const warmGlow = new THREE.Color('#6a4a32');
const pos = new THREE.Vector3(), look = new THREE.Vector3();
const iPos = new THREE.Vector3(...INTRO_FROM.pos), iLook = new THREE.Vector3(...INTRO_FROM.look);
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const STOPS = [0, ...BARRIOS.map(b => b.station)];

function applyFrame(p, introK = 1) {
  camAt(p, pos, look);
  if (introK < 1) {
    const k = ease(introK);
    pos.lerpVectors(iPos, pos, k);
    look.lerpVectors(iLook, look, k);
  }
  // acercamiento a un proyecto al pulsar su pegatina
  if (focus.w > 0.001) {
    const k = ease(focus.w);
    pos.lerp(focus.pos, k);
    look.lerp(focus.look, k);
  }
  camera.position.copy(pos);
  camera.lookAt(look);
  (camera.userData.look ||= new THREE.Vector3()).copy(look);
  camera.updateMatrixWorld();

  const hour = hourAt(p);
  atmoAt(hour, A);
  U.uSunDir.value.copy(A.sunDir);
  U.uSkySun.value.copy(A.skySun);
  U.uSunCol.value.copy(A.sun);
  U.uSunI.value = A.sunI;
  U.uTop.value.copy(A.top);
  U.uHor.value.copy(A.hor);
  U.uFog.value.copy(A.fog);
  U.uHaze.value.copy(A.haze);
  U.uTwi.value.copy(A.twi);
  U.uMie.value = A.mie;
  U.uFogD.value = A.fogD;
  U.uNight.value = A.night;
  U.uClouds.value.copy(A.clouds);
  scene.fog.color.copy(A.fog);
  scene.fog.density = A.fogD * (pr ? 0.55 : 1);
  renderer.toneMappingExposure = A.exp;
  bloom.strength = A.bloom;
  bloom.threshold = 0.9 + (1 - A.night) * 0.15;
  bloom.radius = 0.35 + A.night * 0.2;
  scene.environmentIntensity = 0.8;

  // el sol acompaña a la cámara para que la sombra caiga siempre donde se mira
  const sunFocus = look.clone().lerp(pos, 0.35); sunFocus.y = 0;
  sun.target.position.copy(sunFocus);
  sun.position.copy(sunFocus).addScaledVector(A.sunDir, 400);
  sun.color.copy(A.sun);
  sun.intensity = A.sunI;
  hemi.color.copy(A.amb);
  hemi.groundColor.copy(A.fog).multiplyScalar(0.35).lerp(warmGlow, A.night * 0.6);
  hemi.intensity = 0.45 + A.night * 0.35;
  // gradación de la ciudad fotográfica: la foto es de mediodía; la tiñen el cielo y el sol de cada hora
  {
    // luminosidad del ambiente según la altura del sol (no la física pura: la foto ya trae su sombreado)
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lum = 0.07 + 0.71 * sm(-9, 14, A.elev);
    // tono: solo un 35 % del color del cielo, para que la foto conserve sus colores
    const a = A.top, l = 0.3 * a.r + 0.59 * a.g + 0.11 * a.b + 1e-5;
    const tint = (c) => 1 + ((c / l) - 1) * 0.35;
    PU.uPAmb.value.setRGB(lum * tint(a.r), lum * tint(a.g), lum * tint(a.b));
    PU.uPAmb.value.r += 0.02 * A.night; PU.uPAmb.value.g += 0.025 * A.night; PU.uPAmb.value.b += 0.04 * A.night;
    // sol bajo: más peso a la luz directa (fachadas doradas, sombras largas)
    PU.uDirK.value = 0.35 + 0.3 * (1 - sm(5, 30, A.elev));
  }
  if (world) {
    world.sky.position.copy(camera.position);
    world.ground.road.material.emissiveIntensity = A.night * 0.1;
    world.ground.land.material.emissiveIntensity = 0;
    world.spireMat.opacity = A.night * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.2) ** 8);
    world.esCrown.material.opacity = A.night * 0.9;
  }
  return hour;
}

const clock = new THREE.Clock();
let frames = 0, slow = 0, lastQualityCheck = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  U.uTime.value = t;
  finish.uniforms.uTime.value = t;
  if (!world) return;
  lenis?.raf(t * 1000);

  // progreso objetivo
  if (state.phase === 'live') {
    const ms = maxScroll();
    state.pT = ms > 0 ? Math.min(1, Math.max(0, scrollY / ms)) : 0;
  }
  if (state.reduced && state.phase === 'live') {
    // modo sin movimiento: planos fijos por barrio con fundido
    let idx = 0;
    for (let i = 0; i < STOPS.length; i++) if (state.pT >= (i === 0 ? 0 : (STOPS[i - 1] + STOPS[i]) / 2)) idx = i;
    const target = STOPS[idx];
    if (Math.abs(target - state.pS) > 1e-4 && !state.cutting) {
      state.cutting = true;
      $('#veil').classList.add('on');
      setTimeout(() => { state.pS = target; $('#veil').classList.remove('on'); state.cutting = false; }, 450);
    }
  } else {
    const k = 1 - Math.exp(-dt * 4.5);
    state.pS += (state.pT - state.pS) * k;
  }
  const mk = 1 - Math.exp(-dt * 2);
  state.mouseS.x += (state.mouse.x - state.mouseS.x) * mk;
  state.mouseS.y += (state.mouse.y - state.mouseS.y) * mk;

  focus.w += (focus.target - focus.w) * (1 - Math.exp(-dt * 1.6));
  if (Math.abs(focus.target - focus.w) < 0.001) focus.w = focus.target;
  let introK = 1;
  if (state.phase === 'intro') {
    state.introT += dt / 4.6;
    introK = Math.min(1, state.introT);
    if (introK >= 1) { state.phase = 'live'; document.body.classList.remove('locked'); startLenis(); }
  } else if (state.phase === 'gate') introK = 0;

  const p = state.pS;
  const hour = applyFrame(p, introK);
  updateEnv(hour);
  const shown = state.phase === 'gate' ? -1 : state.phase === 'intro' ? (introK > 0.75 ? 0 : -1) : p;
  setChapters(shown);
  $('#outro').classList.toggle('on', state.phase === 'live' && p > 0.978);
  setMap(p, camera.position);
  setHUD(p, hour, camera.position);
  setStickers(camera, state.phase === 'live' ? p : -1, dt, state.mouseS, state.reduced);

  photoTick(t, camera.userData.look || _look);
  composer.render(dt);

  // calidad adaptativa
  if (state.phase === 'live') {
    frames++; if (dt > 1 / 38) slow++;
    if (t - lastQualityCheck > 3) {
      if (frames > 30 && slow / frames > 0.5) {
        if (dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); onResize(); }
        else if (sun.castShadow) { sun.castShadow = false; }
      }
      frames = slow = 0; lastQualityCheck = t;
    }
  }
}
loop();
