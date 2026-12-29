// Grounds and planting of the Mamlaka Hill Chapel compound, shared by its own tab and
// the city view. Everything is in the site's own metres; see mhc-data.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { polygon, ribbonGeometries } from './view-geometry.js';
import { roundRoute } from './junctions.js';
import { TERRACE, height } from './mhc-terrain.js';
import { enhance, buildTrees, buildShrubs, seededRandom } from './realism.js';
import { addTurf, insidePolygon } from './campus-life.js';
import { centroidXZ } from './geo.js';
import { addPalms, palmMaterial } from './mhc-buildings.js';
import { osmSnapshot, polygons, lines, points, rects, rectCorners, toWorld, toLocal, presets, near, wayPoints, isRing } from './mhc-data.js';

const mapped = osmSnapshot.elements.filter(e => e.type === 'way');

/** Evenly spaced positions along a line, with repeatable jitter. */
export function along(route, step, jitter, random) {
  const out = []; let next = step / 2, run = 0;
  for (let i = 1; i < route.length; i++) { const a = route[i - 1], b = route[i], len = Math.hypot(b.x - a.x, b.z - a.z); while (next < run + len) { const t = (next - run) / len; out.push({ x: a.x + (b.x - a.x) * t + (random() - .5) * jitter, z: a.z + (b.z - a.z) * t + (random() - .5) * jitter }); next += step * (.8 + random() * .4); } run += len; }
  return out;
}
export function scatter(area, spacing, random, keep = () => true) {
  const xs = area.map(p => p.x), zs = area.map(p => p.z), out = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing) for (let z = Math.min(...zs); z < Math.max(...zs); z += spacing) { const p = { x: x + (random() - .5) * spacing, z: z + (random() - .5) * spacing }; if (insidePolygon(p, area) && keep(p)) out.push(p); }
  return out;
}

/** Yards, lawns and paving. `layer(mesh, order, y)` places one flat sheet. */
export function addSiteGrounds(layer, surfaces, lawn) {
  for (const k of ['motorYard', 'motorYard2', 'mallLot']) layer(new THREE.Mesh(polygon(polygons[k], 0), surfaces.base('asphalt', { color: k === 'mallLot' ? 0xd8d0c4 : 0xffffff })), -30, .03);
  const plot = rectCorners({ ...rects.auditorium }, 6); layer(new THREE.Mesh(polygon(plot, 0), surfaces.base('pavers', { color: 0xc9b49a })), -28, .03);
  for (const k of ['lawn', 'gardenNorth', 'gardenMain', 'gardenWest', 'frontWest', 'frontEast', 'eastLawn', 'verge', 'vergeWest']) layer(new THREE.Mesh(polygon(polygons[k], 0), lawn), ['gardenNorth', 'gardenMain', 'gardenWest', 'lawn'].includes(k) ? -18 : -26, k.startsWith('garden') || k === 'lawn' ? .16 : .07);
  // Grass banks either side of the staircase.
  for (const bank of [[[-38, 0], [-5.4, .4], [-5.4, 19.6], [-38, 27.5]], [[5.4, .4], [27, -2], [36, 8.4], [5.4, 19.4]]]) layer(new THREE.Mesh(polygon(bank.map(([x, z]) => toWorld(rects.portico, x, z)), 0), lawn), -27, .05);
  layer(new THREE.Mesh(polygon(polygons.carPark, 0), surfaces.base('pavers', { color: 0xcdb294 })), -25, .08);
}
export function addBays(roads) {
  // Car park bays: painted lines along both long sides and a double centre row.
  const bays = []; { const q = polygons.carPark, a = q[0], b = q.at(-1), f = Math.atan2(b.x - a.x, b.z - a.z), ux = Math.sin(f), uz = Math.cos(f), vx = -Math.cos(f) * -1, vz = -Math.sin(f);
    const inside = p => insidePolygon(p, q), c = centroidXZ(q); for (let v = -24; v <= 24; v += 8.4) for (let u = -26; u <= 26; u += 2.6) { const p = { x: c.x + ux * u + vx * v, z: c.z + uz * u + vz * v }; if (!inside({ x: p.x + vx * 2.6, z: p.z + vz * 2.6 }) || !inside({ x: p.x - vx * 2.6, z: p.z - vz * 2.6 })) continue; const g = new THREE.BoxGeometry(.1, .012, 5); g.rotateY(Math.atan2(vx, vz)); g.translate(p.x, .11, p.z); bays.push(g); } }
  if (bays.length) { const m = new THREE.Mesh(mergeGeometries(bays), enhance(new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: .9 }), 'plain')); m.receiveShadow = true; roads.add(m); }
}
/** Hedges, palms, specimen trees and turf. */
export function addSitePlanting(foliage, random) {
  const hedgeTrees = [...along(lines.hedgeSouth, 3.1, 1.4, random).map(p => ({ ...p, s: .72 + random() * .2 })), ...along(lines.hedgeWest, 3.2, 1.6, random).map(p => ({ ...p, s: .70 + random() * .25 })), ...along(lines.hedgeEast, 2.6, .8, random).map(p => ({ ...p, s: .55 + random() * .12 })), ...along(lines.hedgePortico, 2.8, .8, random).map(p => ({ ...p, s: .45 })), ...along(lines.hedgeLot, 3.2, 1.2, random).map(p => ({ ...p, s: .7 }))].filter(p => !insidePolygon(p, rectCorners(rects.auditorium, 3.2)) && !insidePolygon(p, rectCorners(rects.driveway, 1.5)));
  // Crowns are 3-4 m wide, so trees beside the hall's west end stand clear of the wall.
  { const a = rects.auditorium; for (const t of hedgeTrees) { const l = toLocal(a, t), edge = -a.L / 2 - 6.4; if (l.x < 0 && l.x > edge && Math.abs(l.z) < a.D / 2 + 3) Object.assign(t, toWorld(a, edge, l.z)); } }
  buildTrees(foliage, hedgeTrees, { seed: 41, cards: 320 });
  const one = (k, s) => points[k].map(p => ({ ...p, s }));
  buildTrees(foliage, [...one('treeNorth', 1.75), ...one('treeSouth', 1.85), ...one('treeLot', 1.25), ...one('westTrees', .95)], { seed: 9, cards: 620 });
  buildTrees(foliage, [...one('lotTrees', .42), ...one('fieldTrees', .85), ...along(lines.hedgeVerge, 6.5, 2.5, random).map(p => ({ ...p, s: .5 + random() * .22 })), ...along(lines.fieldRow, 7, 3, random).map(p => ({ ...p, s: .42 + random() * .25 })), ...along(lines.fieldEdge, 11, 4, random).map(p => ({ ...p, s: .4 + random() * .2 }))], { seed: 23, cards: 110 });
  // Two royal palms frame the portico, the taller one on the right.
  addPalms(foliage, [...points.palms, { ...toWorld(rects.portico, 7.1, 4.1), h: 8.6 }, { ...toWorld(rects.portico, -7.4, 4.4), h: 4.6 }], palmMaterial());
  // Croton hedges around the lawns, low and dense with a few warm tips.
  const hedge = []; const ring = (pts, h, w) => along([...pts, pts[0]], .42, .12, random).forEach(p => hedge.push({ ...p, y: .15, r: w, h })); ring(polygons.gardenMain, .85, .62); ring(polygons.gardenWest, .75, .55); ring(polygons.gardenNorth, .5, .45);
  for (const l of [lines.hedgeSouth, lines.hedgeVerge, lines.hedgeWest, lines.hedgeEast, lines.fieldRow]) along(l, l === lines.fieldRow ? 1.6 : 1.05, 1.2, random).forEach(p => hedge.push({ ...p, y: .05, r: 1.25, h: 1.5 }));
  const shrubs = buildShrubs(foliage, hedge, { seed: 5, cards: 5 }), tip = new THREE.Color(), ringCount = along([...polygons.gardenMain, polygons.gardenMain[0]], .42, 0, seededRandom(1)).length * 5;
  for (let i = 0; i < ringCount; i++) if (random() < .24) shrubs.setColorAt(i, tip.setHSL(.045 + random() * .06, .62, .30 + random() * .08));
  for (const [k, n] of [['lawn', 15000], ['gardenMain', 7000], ['frontWest', 11000]]) { const blades = addTurf(foliage, polygons[k], n); blades.scale.y = .5; blades.position.y = k === 'frontWest' ? .02 : .11; blades.material.color.setRGB(1.35, 1.75, 1.0); }
}
/** Red-soil shoulders beside the bypass and the field track, and grazing land north of it. */
export function addSiteLand(layer, surfaces, bypass) {
  const soil = enhance(new THREE.MeshStandardMaterial({ color: 0x9a6a48, roughness: 1 }), 'weather', { amount: 1 });
  layer(new THREE.Mesh(mergeGeometries([...bypass.flatMap(r => ribbonGeometries(roundRoute(r.route), r.width + 5, .0)), ...ribbonGeometries(lines.track, 3.4, .02)]), soil), -29, 0);
  const field = [...lines.track, { x: 900, z: 330 }, { x: 900, z: -900 }, { x: -700, z: -900 }, { x: -700, z: -480 }], fieldMat = surfaces.base('surround'); fieldMat.color.setRGB(.60, .78, .50); layer(new THREE.Mesh(polygon(field, 0), fieldMat), -38, -.04);
}
/** Trees of the mapped woods and parks around the compound. */
export function addSiteWoods(foliage, random, clear) {
  const woods = mapped.filter(e => isRing(e) && (e.tags.natural === 'wood' || e.tags.leisure === 'park')).flatMap(e => scatter(wayPoints(e).slice(0, -1), e.tags.natural === 'wood' ? 9.5 : 17, random, p => near(p) && clear(p)));
  const grove = woods.length > 620 ? woods.filter((_, i) => i % Math.ceil(woods.length / 620) === 0) : woods; buildTrees(foliage, grove.map(p => ({ ...p, s: .95 + random() * .5 })), { seed: 77, cards: 70 });
}
/** Paths that people stroll inside the compound. */
export function siteStrolls() {
  const walk = (r, list) => ({ route: list.map(([x, z]) => toWorld(r, x, z)), width: 2 });
  return [walk(rects.auditorium, [[27, 13], [30, 2], [33, -8]]), walk(rects.auditorium, [[28, 8], [34, 6], [40, 0]]), { route: [polygons.deck[0], polygons.deck[14] || polygons.deck[5], polygons.deck[12]], width: 2 }, { route: [polygons.court[0], polygons.court[8], polygons.court[4]], width: 2 }];
}
/** Spots where small groups stand and talk. */
export function siteGatherings() {
  const yard = (x, z, n) => ({ ...toWorld(rects.auditorium, x, z), n }), garden = centroidXZ(polygons.gardenMain);
  return [yard(31, 7, 3), yard(35, 1, 4), yard(30, -3, 3), { x: garden.x - 3, z: garden.z + 2, n: 4 }, { x: garden.x + 5, z: garden.z - 3, n: 3 }];
}
export const siteParking = () => [polygons.carPark, polygons.motorYard, polygons.motorYard2, polygons.mallLot, ...mapped.filter(e => isRing(e) && e.tags.amenity === 'parking').map(e => wayPoints(e).slice(0, -1))];
/** Camera for one of the viewpoints in mhc-data.js. */
export function presetPose(s) {
  const place = ([x, y, z]) => { if (s.on) { const q = toWorld(rects[s.on], x, z); return new THREE.Vector3(q.x, y + TERRACE, q.z); } const c = s.at ? centroidXZ(polygons[s.at]) : { x: 0, z: 0 }; return new THREE.Vector3(c.x + x, y + TERRACE, c.z + z); };
  return { eye: place(s.eye), target: place(s.target), inside: !!s.inside };
}
/** Camera for a landmark centred on c. */
export function focusPose(lm, c) {
  const s = { entrance: 1, courtyard: 2, pool: 3 }[lm.id]; if (s) return presetPose(presets[s]);
  const d = { tworivers: 230, mainbuilding: 52, auditorium: 62, canopy: 34, carpark: 52 }[lm.id] || 50, back = lm.id === 'canopy' || lm.id === 'tworivers' ? -1 : 1, up = height(c.x, c.z);
  return { eye: new THREE.Vector3(c.x - d * .45, up + d * .55, c.z + d * .85 * back), target: new THREE.Vector3(c.x, up + 2.5, c.z), inside: false };
}
const hall = rectCorners(rects.auditorium, 3.2);
/** True for a point inside the auditorium or its corridor. */
export const inHall = p => p.y < TERRACE + 8 && insidePolygon(p, hall);
