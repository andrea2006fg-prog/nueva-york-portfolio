import * as THREE from 'three';
import { ShapeUtils } from 'three';
import { mulberry32, HeightGrid, toXZ } from './geo.js';
import { buildingMaterial, screenMaterial, carMaterial, waterMaterial, skyMaterial } from './materials.js';

// Ciudad construida con datos reales de Overture Maps (edificios, agua, parques, calles).
const Q = 0.05; // cuantización de coordenadas en los binarios (0,5 m)

async function fetchBin(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('No se pudo cargar ' + url);
  const total = +res.headers.get('content-length') || 0;
  if (!res.body || !total) { const b = await res.arrayBuffer(); onBytes(b.byteLength, b.byteLength); return b; }
  const reader = res.body.getReader();
  const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onBytes(got, total); }
  const out = new Uint8Array(got); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out.buffer;
}
// Los binarios se publican como texto base64 (.txt) para que cualquier hosting los sirva.
function fromB64(buf) {
  const s = new TextDecoder().decode(buf).trim();
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

// ---------------------------------------------------------------- edificios
function buildBuildings(buf, { mobile, grid }) {
  const dv = new DataView(buf);
  const n = dv.getUint32(0, true);
  const hdr = 4, ptsBase = 4 + n * 8;
  const pts = new Int16Array(buf, ptsBase, (buf.byteLength - ptsBase) >> 1);
  const TILE = 140;
  const tiles = new Map();
  let off = 0;
  for (let i = 0; i < n; i++) {
    const o = hdr + i * 8;
    const np = dv.getUint16(o, true), mh = dv.getUint16(o + 2, true) / 10, h = dv.getUint16(o + 4, true) / 10;
    const t = dv.getUint8(o + 6), seed = dv.getUint8(o + 7);
    const p0 = off; off += np * 2;
    const outer = (t & 128) !== 0, pyr = (t & 64) !== 0, type = t & 3;
    if (mobile && outer && h < 1.6) continue;
    let cx = 0, cz = 0;
    for (let k = 0; k < np; k++) { cx += pts[p0 + k * 2]; cz += pts[p0 + k * 2 + 1]; }
    cx = cx / np * Q; cz = cz / np * Q;
    const key = (outer ? 'o' : 'm') + Math.floor(cx / TILE) + ',' + Math.floor(cz / TILE);
    if (!tiles.has(key)) tiles.set(key, { outer, list: [], verts: 0, idx: 0 });
    const T = tiles.get(key);
    T.list.push({ p0, np, mh, h, type, seed, pyr, outer });
    T.verts += pyr ? np * 3 + 1 : np * 5;
    T.idx += pyr ? np * 3 : np * 6 + (np - 2) * 3;
    if (!outer) {
      let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9;
      for (let k = 0; k < np; k++) { const x = pts[p0 + k * 2] * Q, z = pts[p0 + k * 2 + 1] * Q; minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
      grid.addBox(minx, minz, maxx, maxz, h);
    }
  }
  const mat = buildingMaterial();
  const meshes = [];
  const S = 1 / Q;
  for (const T of tiles.values()) {
    const P = new Int16Array(T.verts * 3);
    const D = new Uint8Array(T.verts * 4);
    const I = new Uint32Array(T.idx);
    let v = 0, ii = 0;
    const vert = (x, y, z, b) => { P[v * 3] = x; P[v * 3 + 1] = Math.round(y * S); P[v * 3 + 2] = z; D.set(b, v * 4); return v++; };
    for (const B of T.list) {
      const { p0, np, mh, h } = B;
      const lit = B.type === 2 ? 200 : B.type === 1 ? 140 : 170;
      const dat = [B.seed, B.type * 85, (B.seed * 97) & 255, lit];
      // orientación del anillo
      let area = 0;
      for (let k = 0; k < np; k++) {
        const a = p0 + k * 2, b = p0 + ((k + 1) % np) * 2;
        area += pts[a] * pts[b + 1] - pts[b] * pts[a + 1];
      }
      const flip = area > 0;
      if (B.pyr) {
        let cx = 0, cz = 0;
        for (let k = 0; k < np; k++) { cx += pts[p0 + k * 2]; cz += pts[p0 + k * 2 + 1]; }
        const apex = vert(Math.round(cx / np), h, Math.round(cz / np), dat);
        const base = v;
        for (let k = 0; k < np; k++) vert(pts[p0 + k * 2], mh, pts[p0 + k * 2 + 1], dat);
        for (let k = 0; k < np; k++) {
          const a = base + k, b = base + (k + 1) % np;
          if (flip) { I[ii++] = b; I[ii++] = a; I[ii++] = apex; } else { I[ii++] = a; I[ii++] = b; I[ii++] = apex; }
        }
        continue;
      }
      // muros: cuatro vértices por lado (aristas vivas)
      for (let k = 0; k < np; k++) {
        const a = p0 + k * 2, b = p0 + ((k + 1) % np) * 2;
        const ax = pts[a], az = pts[a + 1], bx = pts[b], bz = pts[b + 1];
        const v0 = vert(ax, mh, az, dat), v1 = vert(bx, mh, bz, dat), v2 = vert(bx, h, bz, dat), v3 = vert(ax, h, az, dat);
        if (flip) { I[ii++] = v0; I[ii++] = v2; I[ii++] = v1; I[ii++] = v0; I[ii++] = v3; I[ii++] = v2; }
        else { I[ii++] = v0; I[ii++] = v1; I[ii++] = v2; I[ii++] = v0; I[ii++] = v2; I[ii++] = v3; }
      }
      // cubierta
      const contour = [];
      for (let k = 0; k < np; k++) contour.push(new THREE.Vector2(pts[p0 + k * 2], pts[p0 + k * 2 + 1]));
      const tris = np === 4 ? [[0, 1, 2], [0, 2, 3]] : ShapeUtils.triangulateShape(contour, []);
      const top = v;
      for (let k = 0; k < np; k++) vert(contour[k].x, h, contour[k].y, dat);
      for (const [a, b, c] of tris) {
        const A = contour[a], Bv = contour[b], C = contour[c];
        const ny = (Bv.y - A.y) * (C.x - A.x) - (Bv.x - A.x) * (C.y - A.y);
        if (ny >= 0) { I[ii++] = top + a; I[ii++] = top + b; I[ii++] = top + c; } else { I[ii++] = top + a; I[ii++] = top + c; I[ii++] = top + b; }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P.subarray(0, v * 3), 3));
    g.setAttribute('aData', new THREE.BufferAttribute(D.subarray(0, v * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(I.subarray(0, ii), 1));
    const mesh = new THREE.Mesh(g, mat);
    mesh.scale.setScalar(Q);
    mesh.castShadow = !T.outer || !mobile;
    mesh.receiveShadow = true;
    g.computeBoundingSphere();
    meshes.push(mesh);
  }
  return meshes;
}

// ---------------------------------------------------------------- suelo
function buildGround(buf) {
  const dv = new DataView(buf);
  const counts = [0, 1, 2, 3].map(i => dv.getUint32(i * 4, true));
  const all = new Int16Array(buf, 16);
  const layers = [
    { name: 'land', color: '#8b8781', y: 0.0, rough: 0.95 },
    { name: 'road', color: '#3b3c3f', y: 0.03, rough: 0.85, emissive: '#ffc994' },
    { name: 'plaza', color: '#9a948a', y: 0.035, rough: 0.9 },
    { name: 'green', color: '#5a6b45', y: 0.04, rough: 1.0 },
  ];
  const out = {};
  let o = 0;
  layers.forEach((L, li) => {
    const n = counts[li];
    const pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { pos[k * 3] = all[o + k * 2] * Q; pos[k * 3 + 1] = L.y; pos[k * 3 + 2] = all[o + k * 2 + 1] * Q; }
    o += n * 2;
    // orientar todos los triángulos hacia arriba
    for (let k = 0; k < n; k += 3) {
      const ax = pos[k * 3], az = pos[k * 3 + 2], bx = pos[k * 3 + 3], bz = pos[k * 3 + 5], cx = pos[k * 3 + 6], cz = pos[k * 3 + 8];
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) {
        pos[k * 3 + 3] = cx; pos[k * 3 + 5] = cz; pos[k * 3 + 6] = bx; pos[k * 3 + 8] = bz;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const nrm = new Float32Array(n * 3); for (let k = 0; k < n; k++) nrm[k * 3 + 1] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const mat = new THREE.MeshStandardMaterial({ color: L.color, roughness: L.rough, emissive: new THREE.Color(L.emissive || '#000'), emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -li, polygonOffsetUnits: -li * 2 });
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    g.computeBoundingSphere();
    out[L.name] = m;
  });
  return out;
}

function bridge(group, a, b, towerH, color, deckY = 4) {
  const [ax, az] = a, [bx, bz] = b;
  const A = new THREE.Vector3(ax, deckY, az), B = new THREE.Vector3(bx, deckY, bz);
  const len = A.distanceTo(B), ang = Math.atan2(bz - az, bx - ax);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 2.2), mat);
  deck.position.copy(A).lerp(B, 0.5); deck.rotation.y = -ang;
  deck.castShadow = deck.receiveShadow = true;
  group.add(deck);
  const tPts = [0.26, 0.74].map(t => A.clone().lerp(B, t));
  const nx = -Math.sin(ang), nz = Math.cos(ang);
  for (const p of tPts) {
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, towerH, 0.9), mat);
      leg.position.set(p.x + nx * s * 1.0, towerH / 2, p.z + nz * s * 1.0);
      leg.castShadow = true; group.add(leg);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 2.9), mat);
    beam.position.set(p.x, towerH - 0.35, p.z); beam.rotation.y = -ang; group.add(beam);
  }
  const pts = [];
  for (const s of [-1, 1]) {
    const off = new THREE.Vector3(nx * s * 1.0, 0, nz * s * 1.0);
    const seq = [A.clone().add(off), tPts[0].clone().add(off).setY(towerH), tPts[1].clone().add(off).setY(towerH), B.clone().add(off)];
    for (let k = 0; k < 3; k++) {
      const p = seq[k], q = seq[k + 1];
      for (let i = 0; i < 24; i++) {
        const t0 = i / 24, t1 = (i + 1) / 24;
        const sag = (t) => (k === 1 ? -Math.sin(Math.PI * t) * (towerH - deckY - 0.6) : 0);
        const p0 = p.clone().lerp(q, t0); p0.y += sag(t0);
        const p1 = p.clone().lerp(q, t1); p1.y += sag(t1);
        pts.push(p0, p1);
      }
    }
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#2e2e33' })));
}

// ---------------------------------------------------------------- construcción
export async function buildCity(scene, { mobile = false, progress = () => {}, base = './data/', screenOffset = 0 } = {}) {
  const r = mulberry32(20261214);
  const tick = () => new Promise(res => requestAnimationFrame(() => res()));
  const city = new THREE.Group();
  scene.add(city);
  const grid = new HeightGrid();

  // Descarga con progreso real
  const sizes = { b: 5.5e6, g: 2.6e6, e: 0.5e6 }, got = { b: 0, g: 0, e: 0 };
  const report = () => {
    const tot = sizes.b + sizes.g + sizes.e, g = got.b + got.g + got.e;
    progress(0.05 + 0.55 * Math.min(1, g / tot), `Descargando Manhattan · ${(g / 1e6).toFixed(1)} de ${(tot / 1e6).toFixed(1)} MB`);
  };
  const [bBuf, gBuf, eBuf] = await Promise.all([
    fetchBin(base + 'buildings.b64.txt', (a, t) => { got.b = a; sizes.b = t; report(); }),
    fetchBin(base + 'ground.b64.txt', (a, t) => { got.g = a; sizes.g = t; report(); }),
    fetchBin(base + 'extras.json', (a, t) => { got.e = a; sizes.e = t; report(); }),
  ]);
  const extras = JSON.parse(new TextDecoder().decode(eBuf));
  const bBin = fromB64(bBuf), gBin = fromB64(gBuf);

  // Cielo y mar
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), skyMaterial());
  sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), waterMaterial());
  water.rotation.x = -Math.PI / 2; water.position.y = -0.05;
  scene.add(water);

  progress(0.64, 'Trazando calles, parques y orillas');
  await tick();
  const ground = buildGround(gBin);
  Object.values(ground).forEach(m => city.add(m));

  progress(0.7, 'Levantando 150.000 edificios');
  await tick();
  const meshes = buildBuildings(bBin, { mobile, grid });
  meshes.forEach(m => { m.userData.kind = 'bld'; city.add(m); });

  progress(0.84, 'Plantando árboles y tendiendo puentes');
  await tick();
  // Árboles de los parques
  {
    const T = extras.trees;
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95 }), T.length);
    const M = new THREE.Matrix4(), greens = ['#4b6236', '#566e3c', '#3e5430', '#62783f', '#4f6838'].map(c => new THREE.Color(c));
    T.forEach(([x, z], i) => {
      const s = 0.35 + r() * 0.35;
      M.makeScale(s, s * 1.1, s); M.setPosition(x, 0.05 + s * 1.15, z);
      im.setMatrixAt(i, M); im.setColorAt(i, greens[Math.floor(r() * greens.length)]);
    });
    im.castShadow = !mobile; im.receiveShadow = true;
    im.computeBoundingSphere();
    city.add(im);
  }
  // Puentes (extremos aproximados en coordenadas reales)
  bridge(city, toXZ(40.7117, -74.0039), toXZ(40.6999, -73.9897), 8.4, '#8d8370');
  bridge(city, toXZ(40.7146, -73.9957), toXZ(40.7031, -73.9862), 10.4, '#5d6a72');
  bridge(city, toXZ(40.7170, -73.9838), toXZ(40.7107, -73.9625), 10.2, '#6a676c');

  // Estatua de la Libertad sobre su base real
  {
    const [sx, sz] = toXZ(40.68924, -74.04454);
    const stone = new THREE.MeshStandardMaterial({ color: '#b9ab94', roughness: 0.9 });
    const cu = new THREE.MeshStandardMaterial({ color: '#7fae9e', roughness: 0.55 });
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 3.7, 8), stone); ped.position.y = 1.0 + 1.85;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 3.2, 12), cu); body.position.y = 4.7 + 1.6;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), cu); head.position.y = 8.1;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.5, 6), cu); arm.position.set(0.3, 8.5, 0); arm.rotation.z = -0.18;
    const torch = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: '#e9c46a', emissive: new THREE.Color('#ffb347'), emissiveIntensity: 2 }));
    torch.position.set(0.45, 9.3, 0);
    g.add(ped, body, head, arm, torch);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.position.set(sx, 0, sz); g.rotation.y = -0.6;
    city.add(g);
  }

  // Corona iluminada del Empire State y luz de aviso de las agujas
  const [ex, ez] = toXZ(40.74844, -73.98566);
  const esCrown = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 4.5, 4, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.0, 0.55), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  esCrown.position.set(ex, 33 + 2.2, ez); esCrown.rotation.y = Math.PI / 4;
  esCrown.userData.kind = 'light'; city.add(esCrown);
  const spireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.2), transparent: true, opacity: 0 });
  for (const [la, lo, y] of [[40.71274, -74.01338, 54.2], [40.74844, -73.98566, 44.4]]) {
    const [x, z] = toXZ(la, lo);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), spireMat); s.position.set(x, y, z); s.userData.kind = 'light'; city.add(s);
  }

  progress(0.9, 'Encendiendo Times Square');
  await tick();
  // Pantallas sobre fachadas reales de Times Square
  {
    const S = extras.screens;
    const geo = new THREE.PlaneGeometry(1, 1);
    const im = new THREE.InstancedMesh(geo, screenMaterial(), S.length);
    const data = new Float32Array(S.length * 4);
    const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    S.forEach(([x, y, z, w, h, ry], i) => {
      Qn.setFromAxisAngle(Y, ry);
      const off = screenOffset;
      M.compose(new THREE.Vector3(x + Math.sin(ry) * off, y, z + Math.cos(ry) * off), Qn, new THREE.Vector3(w, h, 1));
      im.setMatrixAt(i, M);
      const asp = w / h;
      let type = Math.floor(r() * 5);
      if (asp > 2.4 && r() < 0.6) type = 1;
      if (asp < 0.8 && type === 1) type = 2;
      data.set([r(), type, asp, Math.floor(r() * 8)], i * 4);
    });
    geo.setAttribute('aScreen', new THREE.InstancedBufferAttribute(data, 4));
    im.computeBoundingSphere();
    im.userData.kind = 'screens';
    city.add(im);
  }

  // Tráfico por las avenidas y autopistas reales
  {
    const L = extras.lanes, F = extras.fast;
    const pos = [], dir = [], car = [];
    const dens = mobile ? 0.09 : 0.17;
    L.forEach(([x0, z0, x1, z1], i) => {
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      const n = Math.max(1, Math.round(len * dens * (F[i] ? 1.6 : 1)));
      for (let k = 0; k < n; k++) {
        const fwd = r() < 0.5;
        const side = fwd ? 0.35 : -0.35;
        pos.push((fwd ? x0 : x1) - uz * side, 0.18, (fwd ? z0 : z1) + ux * side);
        dir.push(fwd ? ux : -ux, 0, fwd ? uz : -uz);
        car.push(r() * len, (F[i] ? 5 : 2.2) + r() * 2.5, len, fwd ? 1 : 0);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
    g.setAttribute('aCar', new THREE.Float32BufferAttribute(car, 4));
    const pts = new THREE.Points(g, carMaterial(1));
    pts.frustumCulled = false;
    city.add(pts);
    city.userData.cars = pts;
  }
  progress(0.95, 'Últimos detalles');
  await tick();

  return {
    city, sky, water, grid, esCrown, spireMat, ground, outline: extras.manhattan,
    topAt: (x, z) => grid.at(x, z, 1) + 0.2,
    stats: { buildingMeshes: meshes.length, trees: extras.trees.length, lanes: extras.lanes.length, screens: extras.screens.length },
  };
}
