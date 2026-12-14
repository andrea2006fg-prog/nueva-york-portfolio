import * as THREE from 'three';
import { ATMO_GLSL } from './sky.js';

// Uniformes compartidos por toda la escena
export const U = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uSunDir: { value: new THREE.Vector3(1, 0.1, 0) },
  uSunCol: { value: new THREE.Color() },
  uSunI: { value: 1 },
  uTop: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() },
  uFogD: { value: 0.0015 },
  uClouds: { value: new THREE.Color() },
  uAtlas: { value: null },
  uSkySun: { value: new THREE.Vector3(1, 0.1, 0) },
  uHaze: { value: new THREE.Color() },
  uTwi: { value: new THREE.Color() },
  uMie: { value: 21e-6 },
  uSkyK: { value: 3 },
  uSkyTex: { value: null },
};

// Bruma direccional (perspectiva aérea): hacia el sol la neblina se tiñe de su luz.
// Se aplica a todos los materiales estándar que llamen a hazeify().
const FC = THREE.ShaderChunk;
FC.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth;
  #ifdef HAZE
  varying vec3 vFogDir;
  #endif
#endif`;
FC.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  #ifdef HAZE
  vFogDir = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
  #endif
#endif`;
FC.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  #ifdef FOG_EXP2
  uniform float fogDensity;
  #else
  uniform float fogNear; uniform float fogFar;
  #endif
  #ifdef HAZE
  varying vec3 vFogDir; uniform vec3 uHaze, uSkySun;
  #endif
#endif`;
FC.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  vec3 _fogC = fogColor;
  #ifdef HAZE
  float _sd = max(dot(normalize(vFogDir.xz + 1e-5), normalize(uSkySun.xz + 1e-5)), 0.0);
  _fogC += uHaze * (pow(_sd, 10.0) * 0.8 + pow(_sd, 3.0) * 0.2);
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, _fogC, fogFactor );
#endif`;
export function hazeify(m) {
  if (!m || m.userData.haze || !m.fog || m.isShaderMaterial) return;
  m.userData.haze = true;
  m.defines = { ...(m.defines || {}), HAZE: '' };
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev?.call(m, sh, r); sh.uniforms.uHaze = U.uHaze; sh.uniforms.uSkySun = U.uSkySun; };
  m.needsUpdate = true;
}

// Horneado del cielo físico en una textura equirectangular (se recalcula al cambiar la hora)
export function skyBakeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    depthTest: false, depthWrite: false,
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: '#define PI 3.141592653589793\n' + ATMO_GLSL + /* glsl */`
      uniform vec3 uTwi; uniform float uNight;
      varying vec2 vUv;
      void main(){
        float phi = (vUv.x - 0.5) * 2. * PI, el = (vUv.y - 0.5) * PI;
        vec3 d = vec3(cos(phi) * cos(el), sin(el), sin(phi) * cos(el));
        vec3 q = d; q.y = max(q.y, 0.004); q = normalize(q);
        vec3 col = atmosphere(q) * uSkyK;
        float toward = pow(max(dot(normalize(q.xz + 1e-5), normalize(uSkySun.xz + 1e-5)), 0.), 2.);
        col += uTwi * mix(1.3, 1.0, smoothstep(0., 0.5, q.y)) * (0.6 + 0.6 * toward);
        col += uNight * mix(vec3(0.05, 0.034, 0.03), vec3(0.005, 0.007, 0.014), pow(smoothstep(0., 0.6, q.y), 0.6));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s; }
`;

const SKY = /* glsl */`
uniform vec3 uTop, uHor, uSunCol, uSunDir, uFog, uClouds, uSkySun, uHaze; uniform float uSunI, uNight, uTime;
uniform sampler2D uSkyTex;
vec3 skyBase(vec3 d){
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1., 1.)) * 0.31830989 + 0.5);
  return texture2D(uSkyTex, uv).rgb;
}
vec3 hazeCol(vec3 d){
  float sd = max(dot(normalize(d.xz + 1e-5), normalize(uSkySun.xz + 1e-5)), 0.);
  return uFog + uHaze * (pow(sd, 10.) * 0.8 + pow(sd, 3.) * 0.2);
}
vec3 skyColor(vec3 d, bool withSun){
  float y = d.y;
  vec3 col = skyBase(d);
  float sd = dot(d, uSkySun);
  // disco solar (con su color real, rojizo cerca del horizonte)
  if (withSun) col += uSunCol * smoothstep(0.99993, 0.99997, sd) * 60. * step(-0.005, uSkySun.y) * (1. - uNight);
  if (y > 0.0) {
    // nubes altas: iluminadas por el sol, con borde brillante a contraluz
    vec2 cp = d.xz / (y + 0.08) * 1.4 + vec2(uTime * 0.004, 0.);
    float c = smoothstep(0.5, 0.88, fbm(cp * vec2(0.6, 1.6)));
    vec3 cc = uClouds * (0.55 + 1.4 * pow(max(sd, 0.), 6.));
    col = mix(col, cc, c * 0.62 * smoothstep(0.0, 0.22, y));
    // estrellas (pocas: es Manhattan)
    vec2 sp = floor(d.xz / (y + 0.3) * 260.);
    float st = step(0.998, h21(sp)) * smoothstep(0.2, 0.6, y);
    col += vec3(0.9, 0.95, 1.0) * st * smoothstep(0.75, 1.0, uNight) * 0.25;
  }
  // el horizonte se funde con la bruma de la ciudad
  col = mix(col, hazeCol(d), (1. - smoothstep(-0.01, 0.07, y)) * 0.65);
  if (y < 0.) col = hazeCol(d);
  return col;
}
`;

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vDir = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`,
    fragmentShader: NOISE + SKY + /* glsl */`
      varying vec3 vDir;
      void main(){ gl_FragColor = vec4(skyColor(normalize(vDir), true), 1.); }`,
  });
}

export function waterMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    fog: false,
    vertexShader: /* glsl */`
      varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + SKY + /* glsl */`
      uniform float uFogD; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        float t = uTime;
        float e = 0.6;
        float n0 = fbm(p*0.12 + vec2(t*0.05, t*0.03));
        float nx = fbm((p+vec2(e,0.))*0.12 + vec2(t*0.05, t*0.03));
        float nz = fbm((p+vec2(0.,e))*0.12 + vec2(t*0.05, t*0.03));
        float m0 = vn(p*0.9 + t*0.4), mx = vn((p+vec2(.15,0.))*0.9 + t*0.4), mz = vn((p+vec2(0.,.15))*0.9 + t*0.4);
        vec3 N = normalize(vec3((n0-nx)*1.4 + (m0-mx)*0.35, 1.0, (n0-nz)*1.4 + (m0-mz)*0.35));
        vec3 V = normalize(cameraPosition - vW);
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        float fr = 0.03 + 0.97 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 deep = mix(vec3(0.03,0.06,0.08), uHor*0.18, 0.5);
        vec3 col = mix(deep, skyColor(R, false), fr);
        float spec = pow(max(dot(R, uSunDir), 0.), 260.) * 6. + pow(max(dot(R, uSunDir), 0.), 30.) * 0.25;
        col += uSunCol * spec * uSunI * 0.35 * (1. - uNight*0.7);
        // reflejo difuso de la ciudad iluminada de noche
        col += vec3(1., .62, .35) * uNight * 0.05 * fr;
        float d = length(cameraPosition - vW);
        float f = 1. - exp(-uFogD*uFogD*d*d);
        col = mix(col, uFog, f);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Material de edificios: geometría real fusionada + fachadas procedurales.
// aData (uint8 normalizado) = (semilla, tipo [0 piedra/hormigón, .33 vidrio, .67 ladrillo], variación, luces)
export function buildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0, envMapIntensity: 1.0, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aData; varying vec3 vWP; varying vec4 vData;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vData = aData;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight;
        varying vec3 vWP; varying vec4 vData;
        float bh(vec2 p){ p = fract(p*vec2(233.34, 851.73)); p += dot(p, p+23.45); return fract(p.x*p.y); }
        vec3 srgb(vec3 c){ return pow(c, vec3(2.2)); }
        vec3 facade(float type, float v){
          if (type < 0.5) { // piedra, hormigón, caliza
            vec3 a = srgb(vec3(0.72,0.68,0.62)), b = srgb(vec3(0.52,0.5,0.48)), c = srgb(vec3(0.82,0.79,0.73));
            return v < 0.4 ? mix(a, b, v / 0.4) : mix(b, c, (v - 0.4) / 0.6);
          } else if (type < 1.5) { // muro cortina
            return mix(srgb(vec3(0.30,0.36,0.42)), srgb(vec3(0.46,0.5,0.54)), v);
          }
          // ladrillo: del rojo al marrón y al beige
          vec3 a = srgb(vec3(0.55,0.27,0.2)), b = srgb(vec3(0.42,0.28,0.22)), c = srgb(vec3(0.7,0.58,0.45));
          return v < 0.6 ? mix(a, b, v / 0.6) : mix(b, c, (v - 0.6) / 0.4);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 _N = normalize(cross(dFdx(vWP), dFdy(vWP)));
        if (dot(_N, cameraPosition - vWP) < 0.0) _N = -_N;
        float _type = floor(vData.y * 3.0 + 0.5);
        float _glass = step(0.5, _type) * step(_type, 1.5);
        float _side = 1.0 - step(0.6, abs(_N.y));
        vec3 _T = normalize(vec3(-_N.z, 0.0, _N.x) + 1e-5);
        float _fh = _glass > 0.5 ? 0.39 : (_type > 1.5 ? 0.33 : 0.36);
        float _ww = mix(mix(0.46, 0.38, step(1.5, _type)), 0.32, _glass) * (0.85 + 0.3 * vData.z);
        vec2 _cell = vec2(dot(vWP, _T) / _ww, (vWP.y - 0.02) / _fh);
        vec2 _id = floor(_cell); vec2 _f = fract(_cell);
        vec2 _m = _glass > 0.5 ? vec2(0.04, 0.1) : vec2(0.25 + 0.08 * vData.z, 0.28);
        vec2 _fw = fwidth(_cell) + 1e-4;
        float _win = smoothstep(_m.x - _fw.x, _m.x + _fw.x, _f.x) * smoothstep(_m.x - _fw.x, _m.x + _fw.x, 1.0 - _f.x)
                   * smoothstep(_m.y - _fw.y, _m.y + _fw.y, _f.y) * smoothstep(_m.y - _fw.y, _m.y + _fw.y, 1.0 - _f.y);
        float _lod = clamp(max(_fw.x, _fw.y) * 2.0 - 0.45, 0.0, 1.0);
        _win = mix(_win, (1.0 - 2.0 * _m.x) * (1.0 - 2.0 * _m.y), _lod);
        float _above = step(_fh * 1.15, vWP.y);
        _win *= _side * _above;
        float _h = bh(_id + vData.x * 31.7 + floor(_N.xz * 2.0 + 0.5) * 7.0);
        vec3 _base = facade(_type, fract(vData.z * 1.7 + vData.x * 0.3));
        // envejecimiento: manchas verticales y suciedad a pie de calle
        _base *= 0.9 + 0.1 * bh(vec2(floor(dot(vWP, _T) * 1.5), vData.x));
        vec3 _glassCol = mix(srgb(vec3(0.16, 0.18, 0.2)), srgb(vec3(0.28, 0.31, 0.34)), _h);
        diffuseColor.rgb = mix(_base, _glassCol, _win);
        diffuseColor.rgb *= mix(1.0, 0.55, step(0.6, abs(_N.y)));   // azoteas más oscuras
        diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(0.0, 2.5, vWP.y));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.08 + 0.2 * _h, _win);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.85, _win * (0.25 + 0.75 * _glass));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // de noche: oficinas encendidas por plantas, viviendas ventana a ventana
        float _band = bh(vec2(_id.y, vData.x * 17.0 + floor(_N.x * 2.0 + 0.5) * 3.0 + floor(_N.z * 2.0 + 0.5)));
        float _office = 1.0 - step(1.5, _type);
        float _pick = _office > 0.5 ? (_h < 0.16 ? 1.0 : _band) : _h;
        float _ratio = uNight * vData.w * mix(0.5, 0.62, _office);
        float _lit = step(_pick, _ratio);
        vec3 _warm = mix(vec3(1.0, 0.7, 0.42), vec3(0.95, 0.88, 0.78), _office * step(0.35, fract(vData.x * 5.3)));
        // a distancia, la retícula se funde en un brillo medio (sin ruido)
        float _lod2 = clamp(max(_fw.x, _fw.y) * 2.2 - 0.5, 0.0, 1.0);
        float _cov = (1.0 - 2.0 * _m.x) * (1.0 - 2.0 * _m.y) * _side * _above;
        float _amp = mix(0.32 + 0.3 * fract(_h * 3.7), 0.16 + 0.12 * fract(_band * 5.1), _office);
        float _e = mix(_lit * _win * _amp, _ratio * _cov * mix(0.4, 0.22, _office), _lod2);
        totalEmissiveRadiance += _warm * _e * (0.15 + 0.85 * uNight);
        // reflejo de la calle iluminada en la parte baja de las fachadas
        totalEmissiveRadiance += vec3(1.0, 0.68, 0.42) * uNight * 0.06 * exp(-vWP.y * 0.35) * _side;
        float _store = _side * (1.0 - _above) * step(0.12, vWP.y) * step(0.35, fract(_id.x * 0.37 + vData.x));
        totalEmissiveRadiance += vec3(1.0, 0.78, 0.52) * _store * uNight * 1.1;`);
  };
  m.customProgramCacheKey = () => 'bld2';
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <opaque_fragment>', `#ifdef GLOW_ONLY
        outgoingLight = totalEmissiveRadiance;
        #endif
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#ifdef GLOW_ONLY
        #ifdef USE_FOG
        gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        #endif
        #else
        #include <fog_fragment>
        #endif`);
  };
  return m;
}

// Solo las ventanas encendidas, sumadas sobre la ciudad fotográfica (modo Google 3D)
export function windowGlowMaterial() {
  const m = buildingMaterial();
  m.defines = { ...(m.defines || {}), GLOW_ONLY: '' };
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.AdditiveBlending;
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8;
  return m;
}

// Pantallas de Times Square
export function screenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    fog: false,
    vertexShader: /* glsl */`
      attribute vec4 aScreen; // semilla, tipo, aspecto, fila de texto
      varying vec2 vUv; varying vec4 vS; varying vec3 vW;
      void main(){ vUv = uv; vS = aScreen; vec4 w = modelMatrix * instanceMatrix * vec4(position,1.); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uTime, uNight, uFogD; uniform vec3 uFog; uniform sampler2D uAtlas;
      varying vec2 vUv; varying vec4 vS; varying vec3 vW;
      vec3 pal(float t){ t = fract(t);
        vec3 c[6]; c[0]=vec3(1.,.18,.42); c[1]=vec3(.05,.85,.95); c[2]=vec3(1.,.82,.25); c[3]=vec3(1.,.45,.2); c[4]=vec3(.5,.25,1.); c[5]=vec3(.95,.95,1.);
        float f = t*6.; int i = int(f); vec3 a = c[0], b = c[1];
        for(int k=0;k<6;k++){ if(k==i){ a=c[k]; b=c[(k+1)-6*((k+1)/6)]; } }
        return mix(a, b, smoothstep(.7, 1., fract(f)));
      }
      float textMask(vec2 uv, float row, float scroll, float kx){
        vec2 a = vec2(fract(uv.x * kx + scroll), (row + clamp(uv.y, 0.03, 0.97)) / 8.0);
        return texture(uAtlas, a).r;
      }
      void main(){
        float seed = vS.x, type = vS.y, asp = vS.z, row = vS.w;
        float t = uTime + seed * 40.;
        vec2 uv = vUv;
        vec3 base = pal(seed * 1.7 + floor(t / 6.) * 0.37);
        vec3 alt = pal(seed * 1.7 + 0.5 + floor(t / 6.) * 0.37);
        vec3 col;
        if (type < 0.5) { // campo de color que respira
          float g = sin(uv.y * 3. + t * 0.8) * 0.5 + 0.5;
          col = mix(base, alt, g) * (0.65 + 0.35 * sin(t * 0.5 + uv.x * 2.));
        } else if (type < 1.5) { // marquesina de texto
          float m = textMask(uv, row, t * 0.05, asp / 16.);
          col = mix(base * 0.12, vec3(1.), m);
        } else if (type < 2.5) { // texto grande y lento sobre degradado
          float y = (uv.y - 0.5) * 1.6 + 0.5;
          float m = textMask(vec2(uv.x, y), mod(row + floor(t / 9.), 8.), t * 0.02, asp / 16. * 1.6) * step(abs(uv.y - 0.5), 0.31);
          col = mix(mix(base, alt, uv.y), vec3(1.), m);
        } else if (type < 3.5) { // franjas geométricas
          float s = step(0.5, fract(uv.x * 4. - uv.y * 2. + t * 0.35));
          col = mix(base, alt * 0.3, s);
        } else { // destello de píxeles
          vec2 g = floor(uv * vec2(asp * 10., 10.));
          float f = step(0.55, vn(g * 0.35 + t * 0.9));
          col = mix(alt * 0.2, base, f);
        }
        // retícula LED
        vec2 led = fract(uv * vec2(asp * 60., 60.));
        col *= 0.78 + 0.22 * step(0.18, led.x) * step(0.18, led.y);
        // marco
        float edge = step(0.015, uv.x) * step(uv.x, 0.985) * step(0.02, uv.y) * step(uv.y, 0.98);
        col *= mix(0.05, 1., edge);
        float I = mix(0.75, 1.25, uNight);
        col *= I;
        float d = length(cameraPosition - vW);
        col = mix(col, uFog, 1. - exp(-uFogD*uFogD*d*d));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

// Tráfico: puntos de luz que circulan por las avenidas
export function carMaterial(pixelRatio) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uPR: { value: pixelRatio } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */`
      attribute vec4 aCar; // offset, velocidad, longitud del tramo, color (0 blanco / 1 rojo)
      attribute vec3 aDir;
      uniform float uTime, uPR; varying float vC; varying float vD;
      void main(){
        float s = mod(aCar.x + uTime * aCar.y, aCar.z);
        vec3 p = position + aDir * s;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(55. / -mv.z, 1.2, 7.) * uPR;
        vC = aCar.w; vD = -mv.z;
      }`,
    fragmentShader: /* glsl */`
      uniform float uNight, uFogD; varying float vC; varying float vD;
      void main(){
        float r = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .0, r);
        vec3 c = mix(vec3(1., .86, .62), vec3(1., .12, .06), vC);
        float fog = exp(-uFogD*uFogD*vD*vD);
        gl_FragColor = vec4(c * a * (0.15 + uNight * 2.4) * fog, 1.);
      }`,
  });
}
