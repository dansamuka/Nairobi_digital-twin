import assert from 'node:assert/strict';
import * as THREE from 'three';
import { osmSnapshot, siteLayout, polygons, lines, rects, rectCorners, project, fitRect, toWorld, toLocal, landmarks, presets, replacedWays, hallLayout, isRing, wayPoints, drivenRoads, MALL_WAY } from '../src/mhc-data.js';
import { buildCompound, createMhcMaterials, addPalms, palmMaterial } from '../src/mhc-buildings.js';
import { pitchedRoof } from '../src/mhc-kit.js';
import { TERRACE, height, groundHeight, walkHeight, drapeGeometry, riserAt, levelAt } from '../src/mhc-terrain.js';
import { createService, floorLevel } from '../src/mhc-people.js';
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
const turns = chairs.userData.turns, tally = { 0: 0, 45: 0, 90: 0 }, spots = [], entranceAxis = toLocal(a, p).x;
for (let i = 0; i < chairs.count; i++) {
  chairs.getMatrixAt(i, m4); facing.set(-1, 0, 0).transformDirection(m4); const c = { x: m4.elements[12], z: m4.elements[14] }, q = toLocal(a, c), f = toLocal(a, { x: c.x + facing.x, z: c.z + facing.z }), dx = f.x - q.x, dz = f.z - q.z, side = Math.sign(q.x - entranceAxis), turn = Math.atan2(-dx * side, -dz) * 180 / Math.PI;
  assert(Math.abs(turn - turns[i]) < .5 && turns[i] in tally, `chair turned ${turn.toFixed(1)}, expected ${turns[i]}`); tally[turns[i]]++;
  assert(q.z > -a.D / 2 + 4 && q.z < a.D / 2 - 2.6 && q.x > -a.L / 2 + hallLayout.partition + .9 && q.x < a.L / 2 - .9, 'chair clear of walls and aisles'); assert(!(Math.abs(q.x - entranceAxis) < 9 && q.z < -a.D / 2 + 9), 'no chair on the stage'); spots.push({ ...q, turn: turns[i], out: Math.abs(q.x - entranceAxis) });
}
const least = t => Math.min(...spots.filter(s => s.turn === t).map(s => s.out)); assert(tally[45] > 80 && tally[90] > 80 && least(0) < least(45) && least(45) < least(90), 'seats turn further towards the far edges');
for (let i = 0; i < spots.length; i++) for (let j = 0; j < i; j++) assert(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z) > .5, 'chairs do not overlap');
// Twenty-two risers in two equal flights with a landing, climbing from the road.
const st = hallLayout.stairs; assert(st.risers === 22 && Math.abs(riserAt(11) - riserAt(12) - st.landing) < 1e-6); for (let k = 1; k < 22; k++) assert(riserAt(k) > riserAt(k + 1) && levelAt(k + 1) - levelAt(k) - st.rise < 1e-9);
const foot = toWorld(p, 0, riserAt(1) + .4), porchAt = toWorld(p, 0, 3); assert(Math.abs(TERRACE + levelAt(0) - .14) < 1e-9 && height(foot.x, foot.z) < .35 && Math.abs(height(porchAt.x, porchAt.z) - TERRACE) < .01);
for (let k = 1; k < 22; k++) { const q = toWorld(p, 2, riserAt(k) - .3); assert(groundHeight(q.x, q.z) < TERRACE + levelAt(k) - .2, 'bank stays below step ' + k); assert(Math.abs(walkHeight(q.x, q.z) - TERRACE - levelAt(k) + .12) < 1e-6); }
// Buildings stand on the terrace, driven roads stay level, and draped ground hugs the bank.
for (const [k, r] of Object.entries(rects)) if (k !== 'driveway') for (const q of rectCorners(r)) assert(height(q.x, q.z) > TERRACE - .75, k + ' is on the terrace');
let highest = 0; for (const { route } of drivenRoads()) for (const q of route) highest = Math.max(highest, height(q.x, q.z)); assert(highest < .3, 'moving traffic drives on level ground, highest ' + highest);
const sheet = drapeGeometry(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2)), sp = sheet.attributes.position; assert(sp.count < 400000 && Math.max(...Array.from({ length: sp.count }, (_, i) => sp.getY(i))) > TERRACE - .01);
for (const k of ['granite', 'steel', 'gate', 'plaster']) assert(group.getObjectByName('mhc ' + k), k + ' is modelled'); assert(!group.getObjectByName('mhc step') && !group.getObjectByName('mhc grasspaver'));
// The service: everyone stands somewhere sensible, and walkers keep to doors and stairs.
const service = createService(), crew = service.counts; assert(crew.congregation > 700 && crew.congregation < chairs.count && crew.team === 8 && crew.band === 4 && crew.ushers === 8 && crew.walkers > 40);
for (const cast of service.casts) for (const q of cast.people) { if (q.loop) continue; const h = toLocal(a, q); if (cast.name === 'congregation') assert(Math.abs(h.x) < a.L / 2 && Math.abs(h.z) < a.D / 2 - 2 && !(Math.abs(h.x - entranceAxis) < 8.4 && h.z < -5.9), 'worshipper off the stage and inside'); if (['worship team', 'band'].includes(cast.name)) assert(h.z < -5.9 && h.z > -a.D / 2 + .6 && Math.abs(h.x - entranceAxis) < 8.5 && q.y > TERRACE + 1.1, cast.name + ' on the stage'); }
for (let i = 0; i < 900; i++) { service.update(.25); if (i % 3) continue; for (const w of service.walkers) { const h = toLocal(a, w.now), d = h.x - entranceAxis, y = floorLevel(w.now.x, w.now.z); assert(Number.isFinite(y) && y > 0 && y < TERRACE + .3); if (Math.abs(h.z - a.D / 2) < .25) assert(Math.abs(d) < .9, 'walker uses the second entrance, off by ' + d); const o = toLocal(p, w.now); if (Math.abs(o.z + .05) < .2) assert(Math.abs(o.x) < .95, 'walker uses the glass doors ' + o.x); if (o.z > 4.5 && o.z < 18.5 && Math.abs(o.x) < 15) assert(Math.abs(o.x) < 5, 'walker stays on the stairs'); } }
let moving = 0; service.group.traverse(o => { if (o.isInstancedMesh) moving += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * o.count; }); assert(moving < 450000, 'moving triangles ' + moving);
let triangles = 0; group.traverse(o => { if (!o.isMesh) return; const g = o.geometry, v = g.attributes.position; for (let i = 0; i < v.array.length; i++) assert(Number.isFinite(v.array[i]), o.name); triangles += (g.index ? g.index.count : v.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
assert(triangles > 20000 && triangles < 560000, 'triangle budget ' + triangles);
console.log(`OK: Mamlaka Hill Ruaka, ${Object.keys(rects).length} structures (worst corner fit ${worst.toFixed(1)} m), ${ways.filter(e => e.tags.building).length} mapped buildings, ${Math.round(triangles / 1000)}k compound triangles, ${chairs.count} seats (${tally[45]} at 45°, ${tally[90]} at 90°), 22 steps, ${crew.congregation} worshippers, ${crew.walkers} walkers, ${Math.round(moving / 1000)}k moving triangles`);
