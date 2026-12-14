// Película por scroll: secuencias de fotogramas reales (vuelos de dron) que se
// dibujan en WebGL. Entre dos fotogramas se mezcla (movimiento suave aunque el
// scroll sea lento) y entre dos planos la cámara «atraviesa» la imagen.

const VS = `#version 300 es
in vec2 p; out vec2 vUv;
void main(){ vUv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uA0, uA1, uB0, uB1;
uniform vec2 uRes, uSize, uMouse;
uniform float uFA, uFB, uT, uTime, uMist, uReady, uDim, uRM;

float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int k=0;k<5;k++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
vec2 cover(vec2 uv){
  float ra = uRes.x/uRes.y, ri = uSize.x/uSize.y;
  vec2 s = ra > ri ? vec2(1., ri/ra) : vec2(ra/ri, 1.);
  return (uv-.5)*s + .5;
}
vec3 frameAt(sampler2D a, sampler2D b, float f, vec2 q){
  return mix(texture(a, q).rgb, texture(b, q).rgb, f);
}
vec3 shot(sampler2D a, sampler2D b, float f, vec2 uv, float z, float blur){
  vec2 c = cover(uv);
  vec2 q = .5 + (c-.5)/z + uMouse*.006/z;
  if (blur < .001) return frameAt(a, b, f, clamp(q,.001,.999));
  vec3 col = vec3(0.); float w = 0.;
  vec2 d = (q-.5)*blur;
  for (int k=0;k<12;k++){ float s=float(k)/11.; float wk=1.-s*.5;
    col += frameAt(a, b, f, clamp(q-d*s,.001,.999))*wk; w += wk; }
  return col/w;
}
float ease(float x){ return x<.5 ? 4.*x*x*x : 1.-pow(-2.*x+2.,3.)/2.; }
void main(){
  vec2 uv = vUv;
  float t = uT, e = ease(t), bl = 1. - uRM;
  vec3 col;
  if (t <= 0.) col = shot(uA0, uA1, uFA, uv, 1.04, 0.);
  else {
    vec3 A = shot(uA0, uA1, uFA, uv, 1.04*mix(1., 2.4, e*e*bl), .18*e*bl);
    vec3 B = shot(uB0, uB1, uFB, uv, 1.04 + .5*(1.-smoothstep(0.,1.,t))*bl, .12*(1.-t)*bl);
    col = mix(A, B, smoothstep(.3, .75, t));
    col += vec3(1.,.94,.86) * sin(3.14159*t) * .12;
  }
  if (uMist > .001) {
    vec2 a = (uv-.5)*vec2(uRes.x/uRes.y,1.);
    float nn = fbm(a*2.2 + vec2(uTime*.02, 0.))*.75 + fbm(a*4.3 - vec2(uTime*.03, 1.))*.35;
    float thr = mix(1.05, .12, uMist);
    float dens = smoothstep(thr-.16, thr+.22, nn);
    col = mix(col, mix(vec3(.55,.48,.55), vec3(1.,.88,.78), smoothstep(.2,.9,nn+(uv.y-.45)*.5)), dens*.95);
  }
  float l = dot(col, vec3(.2126,.7152,.0722));
  col = mix(vec3(l), col, .9);
  col = col*col*(3.-2.*col)*.3 + col*.7;
  col *= 1. - uDim;
  vec2 v = uv-.5; col *= 1. - .5*dot(v,v)*1.4;
  col += (h(uv*uRes + fract(uTime)*91.) - .5)*.03;
  o = vec4(col*uReady, 1.);
}`;

export function createFilm(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const k of ['uA0', 'uA1', 'uB0', 'uB1', 'uRes', 'uSize', 'uMouse', 'uFA', 'uFB', 'uT', 'uTime', 'uMist', 'uReady', 'uDim', 'uRM']) U[k] = gl.getUniformLocation(pr, k);
  ['uA0', 'uA1', 'uB0', 'uB1'].forEach((k, i) => gl.uniform1i(U[k], i));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  // pequeña caché de texturas: los fotogramas se suben a la GPU solo cuando hacen falta
  const cache = new Map(); const MAX = 24;
  const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([18, 15, 13, 255]));
  function tex(img) {
    if (!img) return blank;
    let t = cache.get(img);
    if (t) { cache.delete(img); cache.set(img, t); return t; }
    if (cache.size >= MAX) { const [k, v] = cache.entries().next().value; gl.deleteTexture(v); cache.delete(k); }
    t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    cache.set(img, t);
    return t;
  }
  let W = 0, H = 0;
  function resize(dpr) {
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  // s: { a0,a1,fa, b0,b1,fb, t, size:[w,h], mouse, time, mist, ready, dim, rm }
  function draw(s) {
    const T = [tex(s.a0), tex(s.a1), tex(s.b0 || s.a0), tex(s.b1 || s.a1)];
    T.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.uniform2f(U.uRes, W, H); gl.uniform2f(U.uSize, s.size[0], s.size[1]); gl.uniform2f(U.uMouse, s.mouse[0], s.mouse[1]);
    gl.uniform1f(U.uFA, s.fa); gl.uniform1f(U.uFB, s.fb); gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uTime, s.time);
    gl.uniform1f(U.uMist, s.mist); gl.uniform1f(U.uReady, s.ready); gl.uniform1f(U.uDim, s.dim); gl.uniform1f(U.uRM, s.rm);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { resize, draw };
}

// Cargador de secuencias: primero 1 de cada 8 fotogramas (arranque inmediato),
// después el resto. Si falta un fotograma, se usa el más cercano ya cargado.
export function createFrames(shots, base) {
  const imgs = shots.map((s) => new Array(s.frames).fill(null));
  const queue = [];
  const order = (s, step) => { for (let k = 0; k < shots[s].frames; k += step) queue.push([s, k]); };
  shots.forEach((_, s) => order(s, 8));
  [4, 2, 1].forEach((st) => shots.forEach((_, s) => order(s, st)));
  let active = 0, loaded = 0; const total = shots.reduce((a, s) => a + s.frames, 0);
  const seen = new Set();
  function pump() {
    while (active < 6 && queue.length) {
      const [s, k] = queue.shift(); const key = s * 100000 + k;
      if (seen.has(key)) continue; seen.add(key);
      active++;
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { imgs[s][k] = im; loaded++; active--; pump(); }); };
      im.onerror = () => { active--; pump(); };
      im.src = `${base}/${shots[s].id}/${String(k).padStart(4, '0')}.webp`;
    }
  }
  pump();
  function near(s, k) {
    const a = imgs[s];
    if (a[k]) return a[k];
    for (let d = 1; d < 16; d++) { if (a[k - d]) return a[k - d]; if (a[k + d]) return a[k + d]; }
    return a.find(Boolean) || null;
  }
  return {
    get(s, x) { // x en [0,1] → dos fotogramas y mezcla
      const n = shots[s].frames, fx = Math.min(n - 1.001, Math.max(0, x * (n - 1)));
      const k = Math.floor(fx);
      return [near(s, k), near(s, k + 1), fx - k];
    },
    progress: () => loaded / total,
    firstReady: (s) => imgs[s].filter(Boolean).length,
  };
}
