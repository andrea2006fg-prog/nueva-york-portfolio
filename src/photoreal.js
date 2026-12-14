// Nueva York fotográfica: Photorealistic 3D Tiles de Google, reorientadas al sistema local
// de la escena (1 u = 10 m, x = este, z = sur, origen en Wall St) y re-iluminadas según la hora.
import * as THREE from 'three';
import { TilesRenderer } from '3d-tiles-renderer';
import { GoogleCloudAuthPlugin, CesiumIonAuthPlugin, GLTFExtensionsPlugin, TileCompressionPlugin, ReorientationPlugin, UnloadTilesPlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { LAT0, LON0 } from './geo.js';
import { U, hazeify } from './materials.js';

// Altura elipsoidal del nivel del mar en Manhattan (ondulación del geoide ≈ -32,7 m)
const H0 = -32.7;

export const PU = {
  uPAmb: { value: new THREE.Color(0.7, 0.7, 0.7) },
  uDirK: { value: 0.35 },
  uGround: { value: 0 },
};

// Material de las teselas: la foto actúa como albedo; la luz del sol (con sombras reales
// calculadas en tiempo real) y del cielo la tiñen según la hora. De noche: calles encendidas.
function photoMaterial(map) {
  const m = new THREE.MeshLambertMaterial({ map, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPAmb = PU.uPAmb;
    sh.uniforms.uDirK = PU.uDirK;
    sh.uniforms.uGround = PU.uGround;
    sh.uniforms.uNight = U.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPW; uniform vec3 uPAmb; uniform float uDirK, uNight, uGround;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 _N = normalize(cross(dFdx(vPW), dFdy(vPW)));
        float _flat = smoothstep(0.55, 0.9, abs(_N.y));
        float _lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        float _low = exp(-max(vPW.y - uGround, 0.0) * 0.45);
        // asfalto y aceras bañados por farolas y escaparates
        totalEmissiveRadiance += vec3(1.0, 0.6, 0.3) * uNight * _flat * _low * (0.05 + 0.5 * _lum);
        // fachadas bajas: reflejo cálido de la calle
        totalEmissiveRadiance += vec3(1.0, 0.66, 0.38) * uNight * (1.0 - _flat) * _low * 0.12 * (0.3 + _lum);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= uDirK;
        reflectedLight.indirectDiffuse = diffuseColor.rgb * uPAmb;`);
  };
  m.customProgramCacheKey = () => 'photo1';
  return m;
}

// Id del recurso "Google Photorealistic 3D Tiles" en Cesium ion
const ION_GOOGLE_ASSET = '2275207';

export function createPhotoreal({ renderer, camera, scene, apiKey, ionToken, mobile, shadows }) {
  const tiles = new TilesRenderer();
  // Dos vías: clave propia de Google Cloud, o token gratuito de Cesium ion (que sirve las mismas teselas de Google)
  if (apiKey) tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: apiKey, autoRefreshToken: true }));
  else tiles.registerPlugin(new CesiumIonAuthPlugin({ apiToken: ionToken, assetId: ION_GOOGLE_ASSET, autoRefreshToken: true }));
  const draco = new DRACOLoader().setDecoderPath('./draco/');
  tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
  tiles.registerPlugin(new TileCompressionPlugin());
  tiles.registerPlugin(new UnloadTilesPlugin());
  tiles.registerPlugin(new ReorientationPlugin({ lat: LAT0 * THREE.MathUtils.DEG2RAD, lon: LON0 * THREE.MathUtils.DEG2RAD, height: H0 }));
  tiles.errorTarget = mobile ? 24 : 12;
  tiles.addEventListener('load-root-tileset', () => { tiles.errorTarget = mobile ? 24 : 12; });
  if (tiles.lruCache) {
    tiles.lruCache.minSize = mobile ? 300 : 900;
    tiles.lruCache.maxSize = mobile ? 600 : 1800;
    if ('maxBytesSize' in tiles.lruCache) tiles.lruCache.maxBytesSize = (mobile ? 0.35 : 0.9) * 2 ** 30;
  }
  tiles.setCamera(camera);
  tiles.setResolutionFromRenderer(camera, renderer);

  // el marco del plugin tiene x = oeste, z = norte y metros: giramos 180° y pasamos a decámetros
  const root = new THREE.Group();
  root.rotation.y = Math.PI;
  root.scale.setScalar(0.1);
  root.add(tiles.group);
  scene.add(root);

  tiles.addEventListener('load-model', ({ scene: s }) => {
    s.traverse((o) => {
      if (!o.isMesh) return;
      const old = o.material;
      o.material = photoMaterial(old.map || null);
      hazeify(o.material);
      old.dispose();
      o.castShadow = !!shadows;
      o.receiveShadow = !!shadows;
    });
  });

  let failed = null;
  tiles.addEventListener('load-error', (e) => { failed = e.error || e; });

  // Altura real del suelo / tejado bajo un punto (para anclar etiquetas y luces)
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
  function heightAt(x, z) {
    o.set(x, 400, z);
    ray.set(o, down);
    const hit = ray.intersectObject(tiles.group, true)[0];
    return hit ? hit.point.y : null;
  }

  function update() {
    camera.updateMatrixWorld();
    tiles.setResolutionFromRenderer(camera, renderer);
    tiles.update();
  }

  function attributions() {
    const out = tiles.getAttributions ? tiles.getAttributions() : [];
    return out.filter(a => a.type === 'string').map(a => a.value).join(' · ');
  }

  return { tiles, root, update, heightAt, attributions, get progress() { return tiles.loadProgress ?? 1; }, get failed() { return failed; } };
}
