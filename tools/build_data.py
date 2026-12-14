"""Convierte los datos de Overture Maps (edificios, agua, parques, calles) en binarios compactos para la web.
Coordenadas locales: 1 unidad = 10 m, origen en Wall Street, x = este, z = sur."""
import sys, json, math, struct, random
import numpy as np, pyarrow.parquet as pq, shapely, shapely.wkb as W
from shapely.geometry import box, Polygon, MultiPolygon, LineString, Point
from shapely.ops import unary_union
import mapbox_earcut as earcut

SRC = sys.argv[1]; OUT = sys.argv[2]
LAT0, LON0 = 40.7075, -74.0113
KX = math.cos(math.radians(LAT0)) * 111320 / 10
KZ = 110540 / 10
BBL = (-74.065, 40.675, -73.925, 40.80)
def proj(coords):
    a = np.asarray(coords, dtype=np.float64)[:, :2]
    return np.stack([(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KZ], 1)
def tproj(g):
    return shapely.transform(g, lambda c: proj(c))
BB = tproj(box(*BBL))
random.seed(7)

def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'): return [p for x in g.geoms for p in polys(x)]
    return []

def tri(polys_list):
    out = []
    for p in polys_list:
        if p.area < 0.05: continue
        rings = [np.asarray(p.exterior.coords)[:-1]] + [np.asarray(r.coords)[:-1] for r in p.interiors]
        verts = np.concatenate(rings).astype(np.float64)
        ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
        idx = earcut.triangulate_float64(verts, ends)
        out.append(verts[idx].astype(np.float32))
    return np.concatenate(out) if out else np.zeros((0, 2), np.float32)

# ------------------------------------------------ agua y tierra
wt = pq.read_table(f'{SRC}/water.parquet').to_pylist()
ws = [W.loads(r['geometry']) for r in wt if r['class'] not in ('swimming_pool', 'wastewater', 'fountain', 'drain', 'ditch')]
water = unary_union([tproj(g) for g in ws if g.geom_type in ('Polygon', 'MultiPolygon')]).intersection(BB)
land = BB.difference(water).simplify(0.3)
land_tris = tri(polys(land))
print('land tris', len(land_tris) // 3)
MANH = max([q for q in polys(land) if q.contains(Point(150, -300)) and q.contains(Point(218, -558))] or polys(land), key=lambda q: q.area)
MANH_P = shapely.prepared.prep(MANH) if hasattr(shapely, 'prepared') else MANH

# ------------------------------------------------ parques
lu = pq.read_table(f'{SRC}/land_use.parquet').to_pylist()
GREEN = {'park', 'garden', 'grass', 'playground', 'dog_park', 'recreation_ground', 'pitch', 'flowerbed', 'cemetery', 'village_green', 'meadow', 'golf_course', 'track'}
PLAZA = {'pedestrian', 'plaza'}
green = unary_union([tproj(W.loads(r['geometry'])) for r in lu if r['class'] in GREEN and W.loads(r['geometry']).geom_type in ('Polygon', 'MultiPolygon')]).intersection(land).simplify(0.2)
plaza = unary_union([tproj(W.loads(r['geometry'])) for r in lu if r['class'] in PLAZA and W.loads(r['geometry']).geom_type in ('Polygon', 'MultiPolygon')]).intersection(land).simplify(0.2)
green_tris, plaza_tris = tri(polys(green)), tri(polys(plaza))
print('green tris', len(green_tris) // 3, 'plaza', len(plaza_tris) // 3)
# árboles dentro de los parques grandes
trees = []
for p in polys(green):
    a = p.area
    if a < 2: continue
    n = int(a / (9 if a > 40 else 5))
    minx, miny, maxx, maxy = p.bounds
    pp = shapely.prepared.prep(p) if hasattr(shapely, 'prepared') else None
    tries = 0
    while n > 0 and tries < n * 4:
        tries += 1
        x, y = random.uniform(minx, maxx), random.uniform(miny, maxy)
        if p.contains(Point(x, y)): trees.append((x, y)); n -= 1

# ------------------------------------------------ calles
sg = pq.read_table(f'{SRC}/segment.parquet').to_pylist()
WID = {'motorway': 2.6, 'trunk': 2.4, 'primary': 2.2, 'secondary': 1.9, 'tertiary': 1.6, 'residential': 1.3, 'unclassified': 1.2, 'living_street': 1.0, 'service': 0.7}
roads = {}
lanes = []  # tramos para el tráfico: x0,z0,x1,z1,clase
for r in sg:
    if r['subtype'] != 'road' or r['class'] not in WID: continue
    g = tproj(W.loads(r['geometry']))
    if not g.intersects(BB): continue
    roads.setdefault(r['class'], []).append(g)
    if r['class'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary'):
        c = np.asarray(g.coords)
        for i in range(len(c) - 1):
            if np.hypot(*(c[i + 1] - c[i])) > 2.5: lanes.append((*c[i], *c[i + 1], r['class'] in ('motorway', 'trunk')))
road_poly = unary_union([unary_union(gs).buffer(WID[k] / 2, cap_style='flat', quad_segs=2) for k, gs in roads.items()]).intersection(land).simplify(0.15)
road_tris = tri(polys(road_poly))
print('road tris', len(road_tris) // 3, 'lanes', len(lanes))

# ------------------------------------------------ edificios
bt = pq.read_table(f'{SRC}/building.parquet').to_pylist()
pt = pq.read_table(f'{SRC}/building_part.parquet').to_pylist()
parts_by = {}
for r in pt: parts_by.setdefault(r['building_id'], []).append(r)
MAT = {'glass': 1, 'brick': 2, 'concrete': 0, 'stone': 0, 'metal': 1}
recs = []  # (anillo, base, altura, tipo, semilla)
def H(r):
    h = r.get('height')
    if h is None and r.get('num_floors'): h = r['num_floors'] * 3.4
    return h
for r in bt:
    g = W.loads(r['geometry'])
    use_parts = r.get('has_parts') and r['id'] in parts_by
    items = parts_by[r['id']] if use_parts else [r]
    h0 = H(r) or 9.0
    for it in items:
        gg = tproj(W.loads(it['geometry'])) if use_parts else tproj(g)
        h = H(it) if use_parts else h0
        if h is None: continue
        mh = it.get('min_height') or 0
        if h - mh < 1.5: continue
        for p in polys(gg):
            if p.area < 0.15: continue  # < 15 m²
            p = p.simplify(0.06)
            if p.is_empty or p.geom_type != 'Polygon': continue
            ring = np.asarray(p.exterior.coords)[:-1]
            if len(ring) < 3: continue
            outer = not MANH.contains(p.representative_point())
            if outer and h < 26:
                p = p.minimum_rotated_rectangle
                if p.geom_type != 'Polygon': continue
                ring = np.asarray(p.exterior.coords)[:-1]
            if shapely.is_ccw(Polygon(ring).exterior): ring = ring[::-1]
            fm = r.get('facade_material')
            hh = h
            typ = MAT.get(fm, -1)
            if typ < 0:
                typ = 1 if hh > 110 and random.random() < 0.55 else (2 if hh < 30 and random.random() < 0.7 else 0)
            pyr = use_parts and (it.get('roof_shape') in ('pyramidal', 'dome', 'onion', 'spire', 'cone')) and p.area < 25
            recs.append((ring, mh / 10, hh / 10, typ | (128 if outer else 0) | (64 if pyr else 0), random.random()))
print('buildings', len(recs))

# Pantallas de Times Square: fachadas que miran al eje Broadway/7ª Av entre las calles 42 y 47
A, Bp = np.array([212.5, -542.0]), np.array([222.5, -571.0])  # eje real de la plaza (calle 42 → 47)
ax = Bp - A; L = np.linalg.norm(ax); ax /= L
screens = []
for ring, mh, h, typ, s in recs:
    if typ & 192: continue
    c = ring.mean(0)
    t = np.dot(c - A, ax)
    if t < -6 or t > L + 4: continue
    perp = c - A - ax * t
    if np.linalg.norm(perp) > 9: continue
    n = len(ring)
    for i in range(n):
        p0, p1 = ring[i], ring[(i + 1) % n]
        e = p1 - p0; el = np.linalg.norm(e)
        if el < 1.2: continue
        nrm = np.array([-e[1], e[0]]) / el  # anillo horario → normal exterior (a la izquierda)
        mid = (p0 + p1) / 2
        tt = np.dot(mid - A, ax); pp = mid - A - ax * tt
        toward = -pp / (np.linalg.norm(pp) + 1e-6)
        ok = np.dot(nrm, toward) > 0.55 or (tt < 9 and nrm @ ax > 0.7) or (tt > L - 6 and nrm @ (-ax) > 0.7)
        if not ok: continue
        y = 0.4 + mh + random.random() * 0.4
        top = min(h - 0.3, mh + (13 if tt < 9 else 10))
        while y < top - 0.8:
            sh = min(top - y, 1.4 + random.random() * 3.2)
            sw = el * (0.75 + random.random() * 0.22)
            off = (random.random() - 0.5) * (el - sw)
            cpos = mid + e / el * off + nrm * 0.03
            screens.append((cpos[0], y + sh / 2, cpos[1], sw, sh, math.atan2(nrm[0], nrm[1])))
            y += sh + 0.06 + random.random() * 0.35
print('screens', len(screens))

# ------------------------------------------------ escritura
def wq(a): return np.round(np.asarray(a) / 0.05).astype(np.int16)
with open(f'{OUT}/ground.bin', 'wb') as f:
    parts = [land_tris, road_tris, plaza_tris, green_tris]
    f.write(struct.pack('<4I', *[len(x) for x in parts]))
    for x in parts: f.write(wq(x).tobytes())
with open(f'{OUT}/buildings.bin', 'wb') as f:
    f.write(struct.pack('<I', len(recs)))
    hdr = bytearray(); pts = bytearray()
    for ring, mh, h, typ, s in recs:
        hdr += struct.pack('<HHHBB', len(ring), int(round(mh * 10)), int(round(h * 10)), typ, int(s * 255))
        pts += wq(ring).tobytes()
    f.write(hdr); f.write(pts)
json.dump({
    'origin': [LAT0, LON0], 'trees': np.round(np.asarray(trees), 2).tolist(),
    'lanes': np.round(np.asarray([l[:4] for l in lanes]), 2).tolist(), 'fast': [int(l[4]) for l in lanes],
    'screens': np.round(np.asarray(screens), 3).tolist(),
    'manhattan': np.round(np.asarray(MANH.intersection(box(-1000, -720, 2000, 1000)).buffer(0).simplify(2.5).exterior.coords), 1).tolist(),
}, open(f'{OUT}/extras.json', 'w'), separators=(',', ':'))

import base64
for nm in ('buildings', 'ground'):
    open(f'{OUT}/{nm}.b64.txt', 'w').write(base64.b64encode(open(f'{OUT}/{nm}.bin', 'rb').read()).decode())
