import assert from 'node:assert/strict';
import * as THREE from 'three';
import { osmSnapshot, siteLayout, polygons, lines, rects, rectCorners, project, fitRect, toWorld, toLocal, landmarks, presets, replacedWays, hallLayout, isRing, wayPoints, MALL_WAY } from '../src/mhc-data.js';
import { buildCompound, createMhcMaterials, pitchedRoof, addPalms, palmMaterial } from '../src/mhc-buildings.js';
import { insidePolygon } from '../src/campus-life.js';
import { polygonAreaXZ, centroidXZ } from '../src/geo.js';

const ways = osmSnapshot.elements.filter(e => e.type === 'way');
assert.equal(osmSnapshot.metadata.license, 'ODbL-1.0');
assert(ways.length > 600 && new Set(ways.map(e => e.id)).size === ways.length);
// The public pin for the chapel must fall on or beside the modelled buildings.
const pin = project([36.7951754, -1.2067538]), hall = rects.hall, l = toLocal(hall, pin);
assert(Math.abs(l.x) < hall.L / 2 + 12 && Math.abs(l.z) < hall.D / 2 + 12, 'chapel pin is near the main building');
// Fitted rectangles stay close to every digitised corner.
let worst = 0;
for (const [k, q] of Object.entries(siteLayout.rects)) {
  const pts = q.map(project), c = rectCorners(fitRect(pts)); pts.forEach((p, i) => { const d = Math.hypot(p.x - c[i].x, p.z - c[i].z); worst = Math.max(worst, d); assert(d < 2.6, `${k} corner ${i} is ${d.toFixed(1)} m off`); });
}
// The mapped main building and the digitised one overlap, so both frames agree.
const old = wayPoints(ways.find(e => e.id === 1293418517)).slice(0, -1); assert(insidePolygon({ x: hall.x, z: hall.z }, old), 'main hall lies inside its OSM outline');
for (const id of replacedWays) { const e = ways.find(w => w.id === id), c = e && centroidXZ(wayPoints(e)); assert(c && Math.hypot(c.x, c.z) < 130, id + " is not on site"); }
// Bypass and front entrance are both south of the hall; the entrance faces the road.
const p = rects.portico, out = toWorld(p, 0, 10), a = rects.auditorium; assert(toLocal(a, out).z > toLocal(a, p).z && out.z > p.z);
assert(Math.abs(a.L - 50) < 4 && Math.abs(a.D - 28.5) < 3 && polygonAreaXZ(polygons.pool) > 60);
for (const lm of landmarks) assert(lm.rect ? rects[lm.rect] : lm.poly ? polygons[lm.poly] : isRing(ways.find(e => e.id === MALL_WAY)), lm.id);
for (const s of presets) assert((!s.on || rects[s.on]) && (!s.at || polygons[s.at]) && s.eye.every(Number.isFinite));
const roof = pitchedRoof(20, 10, 3, .4, { over: 0 }); assert(Math.abs(roof.top - 5) < 1e-6); const n = roof.geometry.attributes.normal; for (let i = 0; i < n.count; i++) assert(n.getY(i) > .5, 'roof faces point up');
const group = new THREE.Group(); buildCompound(group, createMhcMaterials(), lines.wallNorth); addPalms(group, [{ x: 0, z: 0 }], palmMaterial());
// The stage is on the wall facing the main entrance, the pool lies behind that
// wall, and every chair faces the stage without standing on it.
const chairs = group.getObjectByName('auditorium chairs'), m4 = new THREE.Matrix4(), facing = new THREE.Vector3(); assert(hallLayout.stageWall === 'north' && chairs.count > 500);
const poolAt = toLocal(a, centroidXZ(polygons.pool)); assert(poolAt.z < -a.D / 2 && Math.abs(poolAt.x) < a.L / 2, 'pool is behind the stage wall'); assert(toLocal(a, p).z > a.D / 2, 'entrance is on the opposite wall');
for (let i = 0; i < chairs.count; i++) { chairs.getMatrixAt(i, m4); facing.set(-1, 0, 0).transformDirection(m4); const c = { x: m4.elements[12], z: m4.elements[14] }, q = toLocal(a, c), f = toLocal(a, { x: c.x + facing.x, z: c.z + facing.z }); assert(f.z - q.z < -.99, 'chair faces the stage wall'); assert(q.z > -a.D / 2 + 9 && q.z < a.D / 2 - 2 && q.x > -a.L / 2 + hallLayout.partition + 1 && q.x < a.L / 2 - 1); }
assert(group.getObjectByName('mhc step'), 'entrance steps are modelled');
let triangles = 0; group.traverse(o => { if (!o.isMesh) return; const g = o.geometry, v = g.attributes.position; for (let i = 0; i < v.array.length; i++) assert(Number.isFinite(v.array[i]), o.name); triangles += (g.index ? g.index.count : v.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
assert(triangles > 20000 && triangles < 400000, 'triangle budget ' + triangles);
console.log(`OK: Mamlaka Hill Ruaka, ${Object.keys(rects).length} structures (worst corner fit ${worst.toFixed(1)} m), ${ways.filter(e => e.tags.building).length} mapped buildings, ${Math.round(triangles / 1000)}k compound triangles`);
