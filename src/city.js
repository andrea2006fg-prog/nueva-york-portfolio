// Ciudad procedural de inspiración neoyorquina (no es un mapa real): calles en cuadrícula
// alineadas con el sol poniente, rascacielos con retranqueos, río, puente y tres torres icónicas.
import * as THREE from 'three';
import { U, buildingMaterial, waterMaterial, skyMaterial, carMaterial, hazeify } from './materials.js';

export function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Trazado: calles transversales cada 8 u en x (anchas 1,8), avenidas cada 25 u en z (anchas 3).
export const GRID = { sx: 8, sw: 0.9, az0: -14, adz: 25, aw: 1.5, river: [-246, -208] };
const avenueZ = (j) => GRID.az0 - GRID.adz * j;

function heightAt(x, z, r) {
  const dx = x / 95, dz = (z + 45) / 85;
  const base = 3 + 27 * Math.exp(-(dx * dx + dz * dz));
  let h = base * (0.35 + 1.25 * Math.pow(r(), 1.6));
  if (r() < 0.02 && base > 12) h *= 1.5;
  return Math.max(1.1, h);
}

export function buildCity(scene, { mobile = false } = {}) {
  const r = mulberry32(20260);
  const boxes = []; // [cx, cz, w, d, y0, h, seed, type, var, lit]
  const LAND = [
    [12, -28, 3.4], [-16, -62, 2.2], [30, -132, 5.0],
  ];
  const reserved = (x, z) => LAND.some(([lx, lz, rr]) => Math.abs(x - lx) < rr + 1.4 && Math.abs(z - lz) < rr + 1.4);

  function addBuilding(cx, cz, w, d, h, far) {
    const seed = Math.floor(r() * 255);
    let type = h > 18 ? (r() < 0.55 ? 1 : 0) : h > 7 ? (r() < 0.55 ? 0 : 2) : (r() < 0.75 ? 2 : 0);
    if (far && h < 4) type = 2;
    const v = Math.floor(r() * 255);
    const lit = type === 1 ? 150 : type === 2 ? 200 : 175;
    if (h > 12 && type !== 1 && r() < 0.8) {
      // retranqueos tipo «tarta de boda» (art déco)
      const t1 = h * (0.3 + r() * 0.15), t2 = h * (0.62 + r() * 0.12);
      boxes.push([cx, cz, w, d, 0, t1, seed, type, v, lit]);
      boxes.push([cx, cz, w * 0.8, d * 0.8, t1, t2 - t1, seed, type, v, lit]);
      boxes.push([cx, cz, w * 0.58, d * 0.58, t2, h - t2, seed, type, v, lit]);
      if (r() < 0.35) boxes.push([cx, cz, w * 0.18, d * 0.18, h, 1.2 + r() * 2.5, seed, 0, v, 0]);
    } else {
      boxes.push([cx, cz, w, d, 0, h, seed, type, v, lit]);
      if (type === 1 && h > 20 && r() < 0.4) boxes.push([cx, cz, w * 0.86, d * 0.86, h, 0.6 + r() * 0.8, seed, 1, v, lit]);
    }
    // maquinaria y depósitos en azoteas
    if (h < 16 && r() < 0.55) boxes.push([cx + (r() - 0.5) * w * 0.4, cz + (r() - 0.5) * d * 0.4, 0.5 + r() * 0.5, 0.5 + r() * 0.5, h, 0.3 + r() * 0.3, seed, 0, v, 0]);
  }

  const KX = mobile ? 26 : 40;
  for (let k = -KX; k < KX; k++) {
    const x0 = GRID.sx * k + GRID.sw, x1 = GRID.sx * (k + 1) - GRID.sw;
    for (let j = -1; j < 22; j++) {
      const zA = j < 0 ? -2.2 : avenueZ(j) - GRID.aw, zB = avenueZ(j + 1) + GRID.aw;
      if (zA < zB) continue;
      const far = zA < GRID.river[1];
      if (zA <= GRID.river[1] + 1 && zB >= GRID.river[0] - 1) continue; // río
      if (zB < GRID.river[0] && zA > GRID.river[0] - 3) continue;
      if (far && (Math.abs(k) > (mobile ? 16 : 26) || zA < -520)) continue;
      let z = zA;
      while (z > zB + 1) {
        const dd = Math.min(z - zB, 1.8 + r() * 3);
        const cz = z - dd / 2;
        const halves = r() < 0.6 ? 2 : 1;
        const near = Math.abs(cz) < 120 && (k === 0 || k === -1);
        for (let hI = 0; hI < halves; hI++) {
          const w = (x1 - x0) / halves;
          const cx = x0 + w * (hI + 0.5);
          if (reserved(cx, cz)) continue;
          let h;
          if (far) {
            const jc = cx > 18 && cx < 95 && cz > -285;
            h = jc ? 9 + r() * 20 : 0.8 + Math.pow(r(), 3) * 6;
          } else {
            h = heightAt(cx, cz, r);
            // las paredes del «cañón» de nuestra calle
            const edge = halves === 1 || (k === 0 ? hI === 0 : hI === halves - 1);
            if (near && edge && cz > -110) h = Math.max(h, 12 + r() * 20);
            // deja ver la corona art déco desde las plantas altas
            if (cx > 0 && cz > -62 && cz < -8) h = Math.min(h, 13 + r() * 5);
            if (cx > 7 && cx < 18 && cz > -45 && cz < -12) h = Math.min(h, 10 + r() * 4);
          }
          addBuilding(cx, cz, w - 0.08, dd - 0.08, h, far);
        }
        z -= dd;
      }
    }
  }

  // Torres icónicas (bases con las mismas fachadas)
  // 1 · Torre de corona art déco
  const deco = { x: 12, z: -28 };
  boxes.push([deco.x, deco.z, 4.4, 4.4, 0, 19.5, 41, 0, 120, 190]);
  boxes.push([deco.x, deco.z, 3.8, 3.8, 19.5, 3.2, 41, 0, 120, 190]);
  boxes.push([deco.x, deco.z, 3.2, 3.2, 22.7, 2.3, 41, 0, 120, 190]);
  // 2 · Aguja de cristal
  boxes.push([-16, -62, 2.3, 2.3, 0, 44, 77, 1, 40, 140]);
  // 3 · Rascacielos clásico con mástil
  boxes.push([30, -132, 7.6, 5.6, 0, 8, 99, 0, 200, 185]);
  boxes.push([30, -132, 5.8, 4.3, 8, 19, 99, 0, 200, 185]);
  boxes.push([30, -132, 4.2, 3.2, 27, 5, 99, 0, 200, 185]);
  boxes.push([30, -132, 2.8, 2.2, 32, 2.6, 99, 0, 200, 185]);

  // ---------- malla instanciada de edificios
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mat = buildingMaterial();
  const im = new THREE.InstancedMesh(geo, mat, boxes.length);
  const data = new Uint8Array(boxes.length * 4);
  const M = new THREE.Matrix4();
  boxes.forEach((b, i) => {
    M.makeScale(b[2], b[5], b[3]); M.setPosition(b[0], b[4], b[1]);
    im.setMatrixAt(i, M);
    data.set([b[6], b[7] * 85, b[8], b[9]], i * 4);
  });
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4, true));
  im.castShadow = true; im.receiveShadow = true;
  im.frustumCulled = false;
  scene.add(im);

  // ---------- corona art déco: anillos escalonados con ventanas en abanico
  const crownMat = new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.92, roughness: 0.22, envMapIntensity: 1.3 });
  crownMat.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCU;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCU = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCU; uniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float _u = fract(vCU.x * 24.0);
        float _tri = step(abs(_u - 0.5) * 2.0, 1.0 - (vCU.y - 0.12) / 0.7) * step(0.12, vCU.y) * step(vCU.y, 0.82);
        float _gap = step(0.18, _u) * step(_u, 0.82);
        totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * _tri * _gap * (0.03 + 0.95 * uNight);
        totalEmissiveRadiance += vec3(0.9, 0.85, 0.75) * 0.06 * uNight;`);
  };
  const crown = new THREE.Group();
  let cy = 25.0;
  const radii = [1.5, 1.32, 1.14, 0.96, 0.78, 0.6];
  radii.forEach((rad, i) => {
    const h = 0.78;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.84, rad, h, 8, 1, false), crownMat);
    ring.position.set(deco.x, cy + h / 2, deco.z);
    ring.rotation.y = Math.PI / 8;
    crown.add(ring);
    cy += h * (i === radii.length - 1 ? 1 : 0.92);
  });
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 4.2, 8), crownMat);
  spire.position.set(deco.x, cy + 2.1, deco.z);
  crown.add(spire);
  crown.children.forEach(m => { m.castShadow = true; });
  scene.add(crown);

  // ---------- mástil del rascacielos clásico y remate de la aguja
  const lightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.8), transparent: true, opacity: 0 });
  const mastMat = new THREE.MeshStandardMaterial({ color: '#8d8a85', metalness: 0.6, roughness: 0.4 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 2.4, 12), mastMat);
  mast.position.set(30, 34.6 + 1.2, -132); scene.add(mast);
  const mastGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 2.0, 12, 1, true), lightMat);
  mastGlow.position.copy(mast.position); scene.add(mastGlow);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 5.2, 6), mastMat);
  antenna.position.set(30, 37 + 2.6, -132); scene.add(antenna);
  const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.25, 0.15), transparent: true, opacity: 0 });
  const beacons = [[30, 42.3, -132], [-16, 44.5, -62], [12, cy + 4.3, -28]].map(([x, y, z]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), beaconMat); b.position.set(x, y, z); scene.add(b); return b;
  });
  const needleTop = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.5, 2.36), lightMat);
  needleTop.position.set(-16, 43.6, -62); scene.add(needleTop);

  // ---------- suelo: asfalto, aceras y farolas (de noche)
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: 0.25 });
  groundMat.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGW; uniform float uNight;
      float gh(vec2 p){ p = fract(p*vec2(127.1, 311.7)); p += dot(p, p+19.19); return fract(p.x*p.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float _river = step(${GRID.river[0].toFixed(1)}, vGW.z) * step(vGW.z, ${GRID.river[1].toFixed(1)});
        if (_river > 0.5) discard;
        float _dx = abs(vGW.x - ${GRID.sx.toFixed(1)} * floor(vGW.x / ${GRID.sx.toFixed(1)} + 0.5));
        float _zr = vGW.z - (${GRID.az0.toFixed(1)});
        float _dz = abs(_zr - ${GRID.adz.toFixed(1)} * floor(_zr / ${GRID.adz.toFixed(1)} + 0.5));
        float _road = max(step(_dx, ${GRID.sw.toFixed(2)}), step(_dz, ${GRID.aw.toFixed(2)})) ;
        if (vGW.z > -2.2) _road = 1.0;
        float _walk = max(step(_dx, ${GRID.sw.toFixed(2)} + 0.28), step(_dz, ${GRID.aw.toFixed(2)} + 0.28)) - _road;
        vec3 _asph = vec3(0.028, 0.029, 0.032), _side = vec3(0.16, 0.15, 0.14), _blk = vec3(0.09, 0.088, 0.085);
        diffuseColor.rgb = _road > 0.5 ? _asph : (_walk > 0.5 ? _side : _blk);
        // líneas de carril
        float _lane = (1.0 - step(0.04, abs(_dx))) * step(0.5, fract(vGW.z * 0.5)) * step(_dz, 50.0) * (1.0 - step(_dz, ${GRID.aw.toFixed(2)}));
        diffuseColor.rgb += vec3(0.25, 0.22, 0.15) * _lane * 0.4;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // farolas: charcos de luz cálida a lo largo de calles y avenidas
        float _lx = fract(vGW.z / 2.2), _lz = fract(vGW.x / 2.6);
        float _pool = max(_road, _walk) * (exp(-pow((_lx - 0.5) * 2.2, 2.0) * 6.0) * step(_dx, 1.3) + exp(-pow((_lz - 0.5) * 2.6, 2.0) * 6.0) * step(_dz, 1.9));
        totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * uNight * (_pool * 0.38 + max(_road, _walk) * 0.06);
        // luces lejanas (la otra orilla y el horizonte)
        vec2 _c = floor(vGW.xz * 1.3);
        float _sp = step(0.93, gh(_c)) * step(vGW.z, ${GRID.river[0].toFixed(1)});
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * _sp * uNight * 0.9;`);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), groundMat);
  ground.position.y = 0.01;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- agua y cielo
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), waterMaterial());
  water.position.y = -0.05;
  scene.add(water);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), skyMaterial());
  sky.frustumCulled = false; sky.renderOrder = -1;
  scene.add(sky);

  // ---------- puente colgante sobre el río (luces en los cables)
  const bridge = new THREE.Group();
  const bx = -118, zN = GRID.river[1] + 1, zS = GRID.river[0] - 1;
  const steel = new THREE.MeshStandardMaterial({ color: '#4a4c52', roughness: 0.6, metalness: 0.4 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, zN - zS + 24), steel);
  deck.position.set(bx, 1.4, (zN + zS) / 2); bridge.add(deck);
  const towers = [zN - 6, zS + 6];
  towers.forEach(tz => { [-1.1, 1.1].forEach(ox => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.7), steel); t.position.set(bx + ox, 4.5, tz); bridge.add(t); }); });
  const bPts = [];
  for (const ox of [-1.1, 1.1]) {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, z = towers[0] + (towers[1] - towers[0]) * t;
      const y = 9 - 6.2 * 4 * t * (1 - t);
      bPts.push(bx + ox, y, z);
    }
    for (let i = 0; i <= 50; i++) bPts.push(bx + ox, 1.75, zS - 12 + (zN - zS + 24) * i / 50);
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bPts, 3));
  const bridgeLights = new THREE.Points(bg, new THREE.PointsMaterial({ color: new THREE.Color(2.2, 1.5, 0.9), size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0 }));
  bridge.add(bridgeLights);
  scene.add(bridge);

  // ---------- tráfico
  const P = [], D = [], C = [];
  const lane = (x, z, dx, dz, len, n) => { for (let i = 0; i < n; i++) { const red = (dx + dz) > 0 ? 1 : 0; P.push(x, 0.06, z); D.push(dx, 0, dz); C.push(r() * len, 0.9 + r() * 1.2, len, red); } };
  for (let j = 0; j < 8; j++) { const z = avenueZ(j); lane(-300, z - 0.55, 1, 0, 600, 70); lane(300, z + 0.55, -1, 0, 600, 70); }
  for (let k = -18; k <= 18; k++) { if (k === 0) continue; lane(GRID.sx * k - 0.35, -2, 0, -1, 200, 12); lane(GRID.sx * k + 0.35, -202, 0, 1, 200, 12); }
  lane(-0.35, -2, 0, -1, 200, 16); lane(0.35, -202, 0, 1, 200, 16);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  cg.setAttribute('aDir', new THREE.Float32BufferAttribute(D, 3));
  cg.setAttribute('aCar', new THREE.Float32BufferAttribute(C, 4));
  const cars = new THREE.Points(cg, carMaterial(1));
  cars.frustumCulled = false;
  scene.add(cars);

  // ---------- el ascensor de cristal (marco en primer plano que sube con la cámara)
  const cab = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#8a6a3c', metalness: 1, roughness: 0.42, envMapIntensity: 0.55 });
  const black = new THREE.MeshStandardMaterial({ color: '#0c0c0e', metalness: 0.5, roughness: 0.45 });
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.2, 0.035), black);
    post.position.set(sx * 0.36, 0.05, -0.42); cab.add(post);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.008, 1.2, 0.04), brass);
    trim.position.set(sx * 0.342, 0.05, -0.42); cab.add(trim);
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 10).rotateZ(Math.PI / 2), brass);
  rail.position.set(0, -0.27, -0.4); cab.add(rail);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.06), black);
  sill.position.set(0, -0.3, -0.42); cab.add(sill);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.03, 0.06), black);
  top.position.set(0, 0.62, -0.42); cab.add(top);
  // ménsulas de la guía: pasan una por planta y dan sensación de velocidad
  const brackets = new THREE.Group();
  for (let i = -6; i <= 6; i++) for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.06), black);
    b.position.set(sx * 0.4, i * 0.38, -0.46); brackets.add(b);
  }
  cab.add(brackets);
  const cabLight = new THREE.PointLight('#ffcf99', 0.0, 1.2, 2);
  cabLight.position.set(0, 0.25, -0.2); cab.add(cabLight);
  scene.add(cab);

  [mat, crownMat, groundMat, steel, mastMat, brass, black].forEach(hazeify);

  return {
    im, water, sky, cars, cab, brackets, cabLight, lightMat, beaconMat, beacons, bridgeLights, ground,
    stats: { boxes: boxes.length },
  };
}
