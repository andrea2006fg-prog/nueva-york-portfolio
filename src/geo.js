// Proyección local: 1 unidad = 10 m, origen en Wall Street. x = este, z = sur.
export const LAT0 = 40.7075, LON0 = -74.0113;
export const KX = Math.cos(LAT0 * Math.PI / 180) * 111320 / 10;
export const KZ = 110540 / 10;
export const toXZ = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const toLatLon = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mapa de alturas aproximado (celdas de 20 m) para colocar pegatinas y comprobar la ruta.
export class HeightGrid {
  constructor(x0 = -470, z0 = -1040, x1 = 740, z1 = 380, cell = 2) {
    Object.assign(this, { x0, z0, cell });
    this.w = Math.ceil((x1 - x0) / cell); this.h = Math.ceil((z1 - z0) / cell);
    this.d = new Float32Array(this.w * this.h);
  }
  addBox(minx, minz, maxx, maxz, top) {
    const c = this.cell;
    const i0 = Math.max(0, Math.floor((minx - this.x0) / c)), i1 = Math.min(this.w - 1, Math.floor((maxx - this.x0) / c));
    const j0 = Math.max(0, Math.floor((minz - this.z0) / c)), j1 = Math.min(this.h - 1, Math.floor((maxz - this.z0) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.w + i; if (this.d[k] < top) this.d[k] = top; }
  }
  at(x, z, r = 0) {
    const c = this.cell, n = Math.ceil(r / c);
    const i = Math.floor((x - this.x0) / c), j = Math.floor((z - this.z0) / c);
    let m = 0;
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
      const ii = i + a, jj = j + b;
      if (ii >= 0 && jj >= 0 && ii < this.w && jj < this.h) m = Math.max(m, this.d[jj * this.w + ii]);
    }
    return m;
  }
}
