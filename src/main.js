import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import Lenis from 'lenis';
import { N8AOPass } from 'n8ao';
import { U, skyBakeMaterial } from './materials.js';
import { buildCity } from './city.js';
import { rigAt, atmoAt, makeAtmo, STOPS, floorAtY, FLOOR_H } from './timeline.js';
import { FLOORS } from './content.js';
import { fillSite, buildFloors, buildTicker, buildDial, makeProjectDialog, makeSound } from './ui.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const state = { phase: 'gate', pT: 0, pS: 0, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, idx: 0, arrived: 0, cutting: false };
document.body.classList.add('locked');
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
fillSite();

// ---------------------------------------------------------------- render
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') });
} catch (e) {
  $('#nogl').hidden = false; $('#gate').remove(); throw e;
}
let dpr = Math.min(devicePixelRatio, mobile ? 1.3 : 1.6);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffffff, 0.002);
const camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.04, 4000);
camera.rotation.order = 'YXZ';

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 60, bottom: -60, near: 1, far: 900 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5);
scene.add(hemi);

// cielo físico horneado → fondo, reflejos y luz ambiental
const skyRT = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, wrapS: THREE.RepeatWrapping });
skyRT.texture.mapping = THREE.EquirectangularReflectionMapping;
U.uSkyTex.value = skyRT.texture;
const bakeScene = new THREE.Scene();
bakeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyBakeMaterial()));
const bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pmrem = new THREE.PMREMGenerator(renderer);
let bakedEl = -99, envEl = -99, envRT = null;
function updateSky(el) {
  if (Math.abs(el - bakedEl) > 0.03) {
    bakedEl = el;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(skyRT); renderer.render(bakeScene, bakeCam); renderer.setRenderTarget(prev);
  }
  if (Math.abs(el - envEl) > 0.5) {
    envEl = el;
    const old = envRT; envRT = pmrem.fromEquirectangular(skyRT.texture); scene.environment = envRT.texture; old?.dispose();
  }
}

// posproceso
const rt = new THREE.WebGLRenderTarget(innerWidth * dpr, innerHeight * dpr, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(dpr);
if (!mobile && !params.has('noao')) {
  const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
  Object.assign(ao.configuration, { aoRadius: 1.6, distanceFalloff: 1.0, intensity: 2.2, gammaCorrection: false, halfRes: false, depthMips: false });
  ao.setQualityMode('Low');
  composer.addPass(ao);
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); if (any(isnan(c)) || any(isinf(c))) c = vec4(0.,0.,0.,1.); gl_FragColor = vec4(min(c.rgb, vec3(60.)), c.a); }',
  }));
} else composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.4, 0.6, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());
if (!mobile) composer.addPass(new SMAAPass(innerWidth * dpr, innerHeight * dpr));
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float h(vec2 p){ p = fract(p*vec2(443.8, 441.4)); p += dot(p, p+19.19); return fract(p.x*p.y); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
      float v = smoothstep(1.2, 0.35, length((vUv - .5) * vec2(1.2, 1.)));
      c *= mix(0.72, 1.0, v);
      c += (h(vUv * 1000. + fract(uTime) * 37.) - .5) * 0.035;
      gl_FragColor = vec4(c, 1.); }`,
});
composer.addPass(finish);

function onResize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 62 : w / h < 1.3 ? 52 : 44;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
}
addEventListener('resize', onResize);
onResize();

// ---------------------------------------------------------------- mundo e interfaz
const world = buildCity(scene, { mobile });
world.cars.material.uniforms.uPR.value = dpr;
const setFloor = buildFloors(goTo);
buildTicker();
const MAXF = FLOORS[FLOORS.length - 1].n;
const setDial = buildDial(MAXF);
const sound = makeSound();
let lenis = null;
makeProjectDialog(() => lenis?.stop(), () => lenis?.start());

const A = makeAtmo();
const rig = { y: 0, yaw: 0, pitch: 0, sun: 0, speed: 0 };
const D2R = Math.PI / 180;
const warm = new THREE.Color('#6a4a32');

function applyFrame(p, t) {
  rigAt(p, rig);
  // leve balanceo vivo, casi imperceptible (sin mareo)
  const sway = state.reduced ? 0 : 1;
  camera.position.set(0, rig.y + Math.sin(t * 0.6) * 0.004 * sway, 0.15);
  camera.rotation.set((rig.pitch + Math.sin(t * 0.23) * 0.15 * sway) * D2R, (rig.yaw + Math.sin(t * 0.17) * 0.25 * sway) * D2R, 0);
  camera.updateMatrixWorld();
  world.cab.position.y = rig.y;
  world.brackets.position.y = Math.floor(rig.y / FLOOR_H) * FLOOR_H - rig.y + FLOOR_H * 0.5;

  atmoAt(rig.sun, A);
  U.uSunDir.value.copy(A.sunDir); U.uSkySun.value.copy(A.skySun);
  U.uSunCol.value.copy(A.sun); U.uSunI.value = A.sunI;
  U.uTop.value.copy(A.top); U.uHor.value.copy(A.hor); U.uFog.value.copy(A.fog);
  U.uHaze.value.copy(A.haze); U.uTwi.value.copy(A.twi); U.uMie.value = A.mie;
  U.uFogD.value = A.fogD; U.uNight.value = A.night; U.uClouds.value.copy(A.clouds); U.uMoon.value = A.moon;
  scene.fog.color.copy(A.fog); scene.fog.density = A.fogD;
  renderer.toneMappingExposure = A.exp;
  bloom.strength = A.bloom; bloom.threshold = 0.85 + (1 - A.night) * 0.2; bloom.radius = 0.4 + A.night * 0.25;
  scene.environmentIntensity = 0.45 + 0.3 * Math.min(1, Math.max(0, (rig.sun - 2) / 20));
  sun.target.position.set(0, 0, -55);
  sun.position.copy(sun.target.position).addScaledVector(A.sunDir, 420);
  sun.color.copy(A.sun); sun.intensity = A.sunI;
  hemi.color.copy(A.amb); hemi.groundColor.copy(A.fog).multiplyScalar(0.3).lerp(warm, A.night * 0.6);
  hemi.intensity = 0.45 + A.night * 0.35;
  world.sky.position.copy(camera.position);
  world.lightMat.opacity = A.night;
  world.beaconMat.opacity = A.night * (0.4 + 0.6 * Math.sin(t * 2.1) ** 8);
  world.bridgeLights.material.opacity = Math.min(1, A.night * 1.3);
  world.cabLight.intensity = 0.15 + A.night * 0.5;
  updateSky(rig.sun);
}

// ---------------------------------------------------------------- scroll y navegación
const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
function startLenis() {
  if (lenis || state.reduced) return;
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1.0, touchMultiplier: 1.6 });
}
function goTo(i) {
  if (state.phase !== 'live') return;
  const y = STOPS[i] * maxScroll();
  if (lenis) lenis.scrollTo(y, { duration: 1.6 + Math.abs(STOPS[i] - state.pS) * 4, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  else window.scrollTo(0, y);
}
addEventListener('keydown', (e) => {
  if (state.phase !== 'live' || $('#proj').open) return;
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); goTo(Math.min(FLOORS.length - 1, nearestIdx(state.pT) + 1)); }
  if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); goTo(Math.max(0, nearestIdx(state.pT) - 1)); }
  if (e.key === 'Home') { e.preventDefault(); goTo(0); }
  if (e.key === 'End') { e.preventDefault(); goTo(FLOORS.length - 1); }
});
const nearestIdx = (p) => STOPS.reduce((b, s, i) => (Math.abs(s - p) < Math.abs(STOPS[b] - p) ? i : b), 0);
document.addEventListener('click', (e) => {
  if (e.target.closest('#go-down') || e.target.closest('#home')) { e.preventDefault(); goTo(0); }
  if (e.target.closest('#copy-mail')) {
    const b = e.target.closest('#copy-mail');
    navigator.clipboard?.writeText(document.querySelector('.contact .mail').textContent).then(() => { b.textContent = 'Copiado'; setTimeout(() => (b.textContent = 'Copiar correo'), 1600); }).catch(() => {});
  }
});
const btnSound = $('#btn-sound'), btnMotion = $('#btn-motion');
const setSound = (v) => { const on = sound.toggle(v); btnSound.setAttribute('aria-pressed', on); $('#gate-sound').textContent = on ? 'activado' : 'activar'; };
btnSound.addEventListener('click', () => setSound());
$('#gate-sound').addEventListener('click', () => setSound(true));
function setReduced(v) {
  state.reduced = v;
  btnMotion.setAttribute('aria-pressed', v);
  if (v && lenis) { lenis.destroy(); lenis = null; } else if (!v && state.phase === 'live') startLenis();
}
btnMotion.addEventListener('click', () => setReduced(!state.reduced));
if (state.reduced) btnMotion.setAttribute('aria-pressed', 'true');

// ---------------------------------------------------------------- arranque
const bar = $('#load-bar'), enterBtn = $('#enter');
(async () => {
  bar.style.width = '30%';
  applyFrame(0, 0);
  await new Promise((r) => requestAnimationFrame(r));
  bar.style.width = '70%';
  renderer.compile(scene, camera);
  composer.render();
  bar.style.width = '100%';
  enterBtn.disabled = false;
  enterBtn.focus({ preventScroll: true });
  window.__asc = { state, setP: (p) => { state.pT = state.pS = p; }, stats: world.stats, world, scene, renderer, U };
  if (params.has('p')) enter(true);
})();
function enter(skip = false) {
  if (state.phase !== 'gate') return;
  $('#gate').classList.add('out');
  document.body.classList.add('in');
  if (skip) { $('#doors').classList.add('gone'); } else {
    sound.ding();
    setTimeout(() => document.body.classList.add('open'), state.reduced ? 0 : 500);
    setTimeout(() => $('#doors').classList.add('gone'), 3000);
  }
  state.phase = 'live';
  document.body.classList.remove('locked');
  if (params.has('p')) { const p = parseFloat(params.get('p')); state.pS = state.pT = p; window.scrollTo(0, p * maxScroll()); }
  startLenis();
}
enterBtn.addEventListener('click', () => enter());

// ---------------------------------------------------------------- bucle
const clock = new THREE.Clock();
let frames = 0, slow = 0, lastCheck = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime;
  U.uTime.value = t; finish.uniforms.uTime.value = t;
  lenis?.raf(t * 1000);
  if (state.phase === 'live' && !params.has('shot')) {
    const ms = maxScroll();
    state.pT = ms > 0 ? Math.min(1, Math.max(0, scrollY / ms)) : 0;
  }
  if (state.reduced && state.phase === 'live') {
    const target = STOPS[nearestIdx(state.pT)];
    if (Math.abs(target - state.pS) > 1e-4 && !state.cutting) {
      state.cutting = true;
      $('#gl').style.transition = 'opacity .35s'; $('#gl').style.opacity = '0';
      setTimeout(() => { state.pS = target; $('#gl').style.opacity = '1'; state.cutting = false; }, 380);
    }
  } else {
    state.pS += (state.pT - state.pS) * (1 - Math.exp(-dt * 4.2));
  }
  applyFrame(state.pS, t);

  // planta actual, llegada y aguja
  const fF = Math.min(MAXF, floorAtY(rig.y) + 0) ;
  const exactF = Math.max(0, (rig.y - 0.9) / FLOOR_H);
  let idx = -1;
  STOPS.forEach((s, i) => { if (Math.abs(state.pS - s) < 0.028) idx = i; });
  if (state.phase !== 'live') idx = -1;
  setFloor(idx);
  setDial(Math.min(MAXF, exactF), idx);
  if (idx >= 0 && idx !== state.arrived && Math.abs(state.pS - STOPS[idx]) < 0.006) { state.arrived = idx; sound.ding(); }
  if (idx < 0 && Math.abs(state.pS - STOPS[state.arrived]) > 0.05) state.arrived = -1;
  sound.motion(rig.speed * Math.abs(state.pT - state.pS) * 40);
  const next = FLOORS[Math.min(FLOORS.length - 1, nearestIdx(state.pS) + 1)];
  $('#hint span').textContent = nearestIdx(state.pS) === FLOORS.length - 1 ? 'Has llegado arriba' : `Desliza · siguiente: ${next.name}`;
  void fF;

  composer.render(dt);

  if (state.phase === 'live') {
    frames++; if (dt > 1 / 40) slow++;
    if (t - lastCheck > 3) {
      if (frames > 30 && slow / frames > 0.5) {
        if (dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); composer.setPixelRatio(dpr); onResize(); }
        else if (sun.castShadow) sun.castShadow = false;
      }
      frames = slow = 0; lastCheck = t;
    }
  }
}
loop();
