// Motor de imagen: dos fotografías en WebGL con «vuelo» entre escenas.
// La escena actual se acerca hacia su punto focal; la siguiente llega desde un
// encuadre más cerrado. Desenfoque radial, nubes al descender y un grade común.

const VS = `#version 300 es
in vec2 p; out vec2 vUv;
void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB;
uniform vec2 uRes, uSizeA, uSizeB, uFocA, uFocB, uMouse;
uniform float uT, uPush, uTime, uCloudA, uCloudB, uRM, uReady, uHaze, uSame, uZ0A, uZ0B, uDimA, uDimB;

float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int k=0;k<6;k++){ s+=a*n(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }

vec2 cover(vec2 uv, vec2 size){
  float ra = uRes.x/uRes.y, ri = size.x/size.y;
  vec2 s = ra > ri ? vec2(1., ri/ra) : vec2(ra/ri, 1.);
  return (uv-.5)*s + .5;
}
vec3 look(sampler2D t, vec2 uv, vec2 size, vec2 foc, float z, float blur){
  vec2 c = cover(uv, size);
  vec2 m = uMouse * .010 / z;
  vec2 q = foc + (c - foc)/z + m;
  vec3 col = vec3(0.); float w = 0.;
  vec2 d = (q - foc) * blur;
  for(int k=0;k<14;k++){
    float s = float(k)/13.;
    float wk = 1. - s*.6;
    col += texture(t, clamp(q - d*s, .001, .999)).rgb * wk; w += wk;
    if (blur < .0005) break;
  }
  return col / w;
}
float ease(float x){ return x<.5 ? 4.*x*x*x : 1.-pow(-2.*x+2.,3.)/2.; }

void main(){
  vec2 uv = vUv;
  float t = uT, e = ease(t);
  float bl = 1. - uRM;
  float zA, zB; vec3 col; float m;
  if (uSame > .5) {
    zA = mix(uZ0A + .06*uPush, uZ0B, e);
    col = look(uA, uv, uSizeA, mix(uFocA, uFocB, e), zA, .03*sin(3.14159*t)*bl);
    col *= 1. - mix(uDimA, uDimB, e);
    m = 0.;
  } else {
    zA = (uZ0A + .06*uPush) * mix(1., 2.6, e*e*bl);
    zB = uZ0B + .55*(1.-smoothstep(0., 1., t))*bl;
    vec3 A = look(uA, uv, uSizeA, uFocA, zA, .16*e*bl) * (1. - uDimA);
    vec3 B = look(uB, uv, uSizeB, uFocB, zB, .10*(1.-t)*smoothstep(0.,.25,t)*bl) * (1. - uDimB);
    m = smoothstep(.32, .78, t);
    col = mix(A, B, m);
  }
  float uCloud = mix(uCloudA, uCloudB, uSame > .5 ? smoothstep(0., 1., t) : m);
  // velo de luz en el cruce
  float bump = sin(3.14159*t);
  col += vec3(1.,.93,.84) * bump * .10 * uHaze * (1. - uSame);

  // nubes (descenso inicial y deriva de la portada)
  if (uCloud > .001) {
    vec2 a = (uv-.5) * vec2(uRes.x/uRes.y, 1.);
    float r = length(a);
    float open = 1. - uCloud;
    float drift = uTime*.015;
    // al bajar, las capas se agrandan (te acercas) y se abren desde el centro
    vec2 q1 = a*(2.2 - 1.1*open) + vec2(drift, .2);
    vec2 q2 = a*(3.0 - 1.9*open) + vec2(-drift*1.6, 4.1);
    float nn = fbm(q1*1.5)*.75 + fbm(q2*1.7)*.35;
    nn -= open * .55 * (1.2 - r);
    float thr = mix(1.05, .12, uCloud);
    float dens = smoothstep(thr - .16, thr + .22, nn);
    vec3 lit = vec3(1., .87, .76), sh = vec3(.42, .36, .44);
    float k = clamp((nn - fbm(q1*1.5 + vec2(.0, -.09))*.75 - fbm(q2*1.7 + vec2(0., -.12))*.35)*3.2 + .45 + (vUv.y - .45)*.5, 0., 1.);
    k = smoothstep(0., 1., k);
    vec3 cc = mix(sh, lit, k);
    col = mix(col, cc, clamp(dens, 0., 1.) * .98);
  }

  // grade común: menos saturación, sombras cálidas, contraste suave
  float l = dot(col, vec3(.2126,.7152,.0722));
  col = mix(vec3(l), col, .86);
  col = mix(col, col*vec3(1.04,1.,.93), .6);
  col = col*col*(3.-2.*col)*.35 + col*.65;
  col = mix(vec3(.055,.05,.045), col, .96);
  // viñeta + grano
  vec2 v = uv-.5; col *= 1. - .55*dot(v,v)*1.3;
  col += (h(uv*uRes + fract(uTime)*91.) - .5) * .035;
  col *= uReady;
  o = vec4(col, 1.);
}`;

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['uA','uB','uRes','uSizeA','uSizeB','uFocA','uFocB','uMouse','uT','uPush','uTime','uCloudA','uCloudB','uRM','uReady','uHaze','uSame','uZ0A','uZ0B','uDimA','uDimB'])
    U[n] = gl.getUniformLocation(pr, n);
  gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);

  const blank = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20,18,16,255]));

  function texture(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return { tex: t, w: img.width, h: img.height };
  }

  let W = 0, H = 0;
  function resize(dpr) {
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (w !== W || h !== H) { W = canvas.width = w; H = canvas.height = h; gl.viewport(0, 0, w, h); }
  }

  function draw(s) {
    const a = s.A || { tex: blank, w: 16, h: 9 }, b = s.B || a;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.tex);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform2f(U.uSizeA, a.w, a.h); gl.uniform2f(U.uSizeB, b.w, b.h);
    gl.uniform2f(U.uFocA, s.focA[0], 1 - s.focA[1]); gl.uniform2f(U.uFocB, s.focB[0], 1 - s.focB[1]);
    gl.uniform2f(U.uMouse, s.mouse[0], s.mouse[1]);
    gl.uniform1f(U.uT, s.t); gl.uniform1f(U.uPush, s.push); gl.uniform1f(U.uTime, s.time);
    gl.uniform1f(U.uCloudA, s.cloudA); gl.uniform1f(U.uCloudB, s.cloudB); gl.uniform1f(U.uSame, s.same); gl.uniform1f(U.uZ0A, s.z0A); gl.uniform1f(U.uZ0B, s.z0B); gl.uniform1f(U.uDimA, s.dimA); gl.uniform1f(U.uDimB, s.dimB); gl.uniform1f(U.uRM, s.rm); gl.uniform1f(U.uReady, s.ready); gl.uniform1f(U.uHaze, s.haze);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { gl, texture, resize, draw };
}
