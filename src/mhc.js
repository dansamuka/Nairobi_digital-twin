// Interactive view of Mamlaka Hill Chapel Ruaka and its surroundings.
import * as THREE from 'three';
import { EarthControls } from './earth-controls.js';
import { createEarthHud, createPanels, layoutLabels } from './earth-hud.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { polygon, ribbonGeometries, addMergedRoads } from './view-geometry.js';
import { roadDetails, roundRoute, strip, kerbStrip, cornerSurface, mapUV } from './junctions.js';
import { createCampusMaterials } from './campus-visuals.js';
import { createSkyKit, enhance, enhanceTree, facadeMaterial, tagBuilding, wallColor, buildingSeed, buildTrees, buildShrubs, seededRandom } from './realism.js';
import { createProgressiveRenderer } from './campus-render.js';
import { addCampusLife, addTurf, insidePolygon, distanceToRoute } from './campus-life.js';
import { createTrafficLayer } from './campus-traffic.js';
import { polygonAreaXZ, centroidXZ } from './geo.js';
import { buildCompound, createMhcMaterials, addPalms, palmMaterial } from './mhc-buildings.js';
import { createService } from './mhc-people.js';
import { TERRACE, height, walkHeight, drape } from './mhc-terrain.js';
import { osmSnapshot, siteLayout, polygons, lines, points, rects, rectCorners, toWorld, toLocal, landmarks, presets, unproject, replacedWays, MALL_WAY, contextHeight, roadSpec, drivenRoads, near, wayPoints, isRing } from './mhc-data.js';

/** Evenly spaced positions along a line, with repeatable jitter. */
function along(route, step, jitter, random) {
  const out = []; let next = step / 2, run = 0;
  for (let i = 1; i < route.length; i++) { const a = route[i - 1], b = route[i], len = Math.hypot(b.x - a.x, b.z - a.z); while (next < run + len) { const t = (next - run) / len; out.push({ x: a.x + (b.x - a.x) * t + (random() - .5) * jitter, z: a.z + (b.z - a.z) * t + (random() - .5) * jitter }); next += step * (.8 + random() * .4); } run += len; }
  return out;
}
function scatter(area, spacing, random, keep = () => true) {
  const xs = area.map(p => p.x), zs = area.map(p => p.z), out = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing) for (let z = Math.min(...zs); z < Math.max(...zs); z += spacing) { const p = { x: x + (random() - .5) * spacing, z: z + (random() - .5) * spacing }; if (insidePolygon(p, area) && keep(p)) out.push(p); }
  return out;
}

export function createMhc(host) {
  host.innerHTML = `<div class="app-shell campus-shell">
    <div class="viewport campus-viewport" aria-label="Interactive 3D model of Mamlaka Hill Chapel Ruaka"></div>
    <header class="topbar"><h1>Mamlaka Hill Chapel</h1><div class="top-actions"><button type="button" class="primary-button clean-toggle" aria-pressed="false">Hide panels</button></div></header>
    <aside class="phase-panel glass-panel campus-landmarks"><div class="panel-title">Places</div><div class="camera-list campus-list"></div><div class="separator"></div><div class="panel-title">Viewpoints</div><div class="camera-list campus-presets"></div></aside>
    <aside class="control-panel glass-panel campus-controls"><div class="panel-title">Layers</div>
      <label class="toggle-row"><input type="checkbox" data-layer="labels" checked> Labels</label>
      <label class="toggle-row"><input type="checkbox" data-layer="foliage" checked> Trees &amp; hedges</label>
      <label class="toggle-row"><input type="checkbox" data-layer="life" checked> Vehicles &amp; people <span class="muted-note">illustrative</span></label>
      <label class="toggle-row"><input type="checkbox" class="campus-traffic" checked> Movement <span class="muted-note">cars drive, people walk</span></label>
      <label class="toggle-row"><input type="checkbox" data-layer="context" checked> Surrounding buildings</label>
      <div class="separator"></div><div class="panel-title">Lighting</div><label class="control-row"><span>Time of day <strong class="campus-time">Early afternoon</strong></span><input aria-label="Lighting time" type="range" min="0" max="2" step="1" value="1" class="campus-light"></label>
      <div class="separator"></div><details><summary>About this model</summary><span class="pill campus-source" data-mode="snapshot" role="status">OSM snapshot · ${osmSnapshot.metadata.extracted}</span><p class="campus-note campus-confidence"></p><p class="campus-note"><a href="https://www.openstreetmap.org/?mlat=-1.20647&amp;mlon=36.79503#map=18/-1.20647/36.79503" target="_blank" rel="noopener noreferrer">Compare on OpenStreetMap</a></p></details>
    </aside>
    <section class="inspector glass-panel hidden campus-inspector" aria-live="polite"><button class="inspector-close" aria-label="Close details">×</button><div class="eyebrow">SITE INSPECTOR</div><h2></h2><div class="inspector-grid"></div><p></p><div class="campus-links"></div></section>
    <footer class="footer-note">© OpenStreetMap contributors (ODbL 1.0) · Layout read from Esri World Imagery · Unofficial model, not a survey</footer>
  </div>`;
  const $ = q => host.querySelector(q), viewport = $('.campus-viewport');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace; viewport.append(renderer.domElement);
  const scene = new THREE.Scene(), surfaces = createCampusMaterials(), material = createMhcMaterials(), skyKit = createSkyKit(renderer, scene);
  scene.fog = new THREE.FogExp2(0xc9d4d6, .0003);
  const camera = new THREE.PerspectiveCamera(49, 1, .3, 9000), controls = new EarthControls(camera, viewport, { bounds: { x: 0, z: 60, radius: 620 }, isActive: () => active, ground: height, surface: ray => insideHall() ? null : ray.intersectObjects([...entries.values()].filter(e => e.lm.h > 2).map(e => e.mesh), false)[0]?.point });
  controls.maxDistance = 1100; controls.minDistance = 4; controls.maxPolarAngle = Math.PI * .6;
  const ambient = new THREE.HemisphereLight(0xd8eaff, 0xa59b79, 1), sun = new THREE.DirectionalLight(0xfff4df, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .07; sun.shadow.radius = 1.5; scene.add(ambient, sun, sun.target);
  const ground = new THREE.Group(), compound = new THREE.Group(), roads = new THREE.Group(), foliage = new THREE.Group(), life = new THREE.Group(), context = new THREE.Group(); scene.add(ground, compound, roads, foliage, life, context);
  let active = false;
  const traffic = createTrafficLayer({ isActive: () => active });
  const view = createProgressiveRenderer({ renderer, scene, camera, sun, controls, onPresent: placeLabels, minShadow: 62, overlay: traffic.scene }); traffic.attach(view);
  const labelPane = document.createElement('div'); labelPane.className = 'campus-labels'; viewport.append(labelPane);
  const labels = [], entries = new Map(), vec = new THREE.Vector3(), random = seededRandom(2016);
  let pending = false, selected = null, hovered = null, labelVisible = true;

  // ------------------------------------------------------------ ground
  // Flat layers almost share one plane, so they are ordered explicitly to avoid
  // flicker. Only the base writes depth, which also keeps the sky behind them.
  const layer = (mesh, order, y) => { mesh.position.y = y; mesh.renderOrder = order; mesh.receiveShadow = true; mesh.material.depthWrite = order === -40; ground.add(mesh); return mesh; };
  const base = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), surfaces.base('surround')); layer(base, -40, -.06);
  const soil = enhance(new THREE.MeshStandardMaterial({ color: 0x9a6a48, roughness: 1 }), 'weather', { amount: 1 }), lawn = surfaces.base('grass'), lawnTop = surfaces.base('grass'), wild = surfaces.base('grass', { color: 0xffffff }), tar = surfaces.base('asphalt'), pond = createMhcMaterials()('water');
  const mapped = osmSnapshot.elements.filter(e => e.type === 'way');
  let green = 0;
  for (const e of mapped) {
    const t = e.tags; if (!isRing(e) || t.building) continue; const pts = wayPoints(e).slice(0, -1);
    const kind = ['park', 'pitch'].includes(t.leisure) || ['grass', 'village_green'].includes(t.landuse) || t.natural === 'wood' ? wild : t.amenity === 'parking' ? tar : t.natural === 'water' ? pond : null;
    if (!kind) continue; layer(new THREE.Mesh(polygon(pts, 0), kind), kind === wild ? -36 : -34, kind === wild ? -.02 : 0); green++;
  }
  for (const k of ['motorYard', 'motorYard2', 'mallLot']) layer(new THREE.Mesh(polygon(polygons[k], 0), surfaces.base('asphalt', { color: k === 'mallLot' ? 0xd8d0c4 : 0xffffff })), -30, .03);
  // Red-soil shoulders beside the bypass and the field track.
  const bypass = mapped.filter(e => e.tags.name === 'Northern Bypass'), shoulder = bypass.flatMap(e => ribbonGeometries(roundRoute(wayPoints(e)), roadSpec(e).width + 5, .0)), trackGeo = ribbonGeometries(lines.track, 3.4, .02);
  layer(new THREE.Mesh(mergeGeometries([...shoulder, ...trackGeo]), soil), -29, 0);
  // Open grazing land north of the track.
  const field = [...lines.track, { x: 900, z: 330 }, { x: 900, z: -900 }, { x: -700, z: -900 }, { x: -700, z: -480 }], fieldMat = surfaces.base('surround'); fieldMat.color.setRGB(.60, .78, .50); layer(new THREE.Mesh(polygon(field, 0), fieldMat), -38, -.04);
  const plot = rectCorners({ ...rects.auditorium }, 6); layer(new THREE.Mesh(polygon(plot, 0), surfaces.base('pavers', { color: 0xc9b49a })), -28, .03);
  for (const k of ['lawn', 'gardenNorth', 'gardenMain', 'gardenWest', 'frontWest', 'frontEast', 'eastLawn', 'verge', 'vergeWest']) layer(new THREE.Mesh(polygon(polygons[k], 0), lawn), ['gardenNorth', 'gardenMain', 'gardenWest', 'lawn'].includes(k) ? -18 : -26, k.startsWith('garden') || k === 'lawn' ? .16 : .07);
  // Grass banks either side of the staircase.
  for (const bank of [[[-38, 0], [-5.4, .4], [-5.4, 19.6], [-38, 27.5]], [[5.4, .4], [27, -2], [36, 8.4], [5.4, 19.4]]]) layer(new THREE.Mesh(polygon(bank.map(([x, z]) => toWorld(rects.portico, x, z)), 0), lawn), -27, .05);
  layer(new THREE.Mesh(polygon(polygons.carPark, 0), surfaces.base('pavers', { color: 0xcdb294 })), -25, .08);
  // Lawns laid into the paving are drawn after it and write depth as usual.
  for (const m of ground.children) if (m.position.y === .16) { m.renderOrder = 0; m.material = lawnTop; }
  const wallLine = lines.wallNorth; buildCompound(compound, material, wallLine); compound.position.y = TERRACE;

  // ------------------------------------------------------------- roads
  const paving = [], tarmac = [], worn = [], drives = [], lanes = [], service = [], paths = []; let roadCount = 0;
  for (const e of mapped) {
    if (!e.tags.highway || e.geometry.length < 2 || e.tags.tunnel === 'yes') continue; const route = wayPoints(e); if (!route.some(near)) continue;
    const s = roadSpec(e); roadCount++;
    // The path mapped along the north wall and the drive beside it are drawn as part of the compound paving.
    if (s.path) { paving.push(...ribbonGeometries(roundRoute(route, 2), s.width, .10)); if (e.tags.highway !== 'path') paths.push({ route, width: s.width }); continue; }
    const old = !s.lanes && route.some(q => insidePolygon(q, polygons.frontage)) || e.id === 1046739686;
    drives.push({ route, width: s.width, old, painted: s.lanes && s.width >= 7, kerb: s.lanes && s.width >= 7 && e.tags.name !== 'Northern Bypass', lanes: s.lanes ? 2 : 1, oneway: s.oneway, name: old ? '' : e.tags.name || '' }); (s.lanes ? lanes : service).push({ route, width: s.width, oneway: s.oneway });
  }
  // Every junction is drawn as one piece: rounded corners, kerbs and paint that stop at the crossing road.
  const detail = roadDetails(drives), stone = [], white = [];
  for (const r of detail.roads) (r.old ? worn : tarmac).push(...ribbonGeometries(r.route, r.width, .115).map(mapUV));
  tarmac.push(cornerSurface(detail.corners, .1522));
  for (const { line } of detail.edges) white.push(strip(line, .12, .172)); for (const { line } of detail.kerbs) stone.push(kerbStrip(line, .04, .24));
  for (const d of [...detail.dashes.map(d => ({ ...d, w: .13, l: d.length })), ...detail.stops.map(d => ({ ...d, w: d.length, l: .34 }))]) { const x = Math.sin(d.angle) * d.l / 2, z = Math.cos(d.angle) * d.l / 2; white.push(strip([{ x: d.x - x, z: d.z - z }, { x: d.x + x, z: d.z + z }], d.w, .172)); }
  addMergedRoads(roads, white, enhance(new THREE.MeshStandardMaterial({ color: 0xd2ccb6, roughness: .92 }), 'plain')); addMergedRoads(roads, stone, surfaces.base('ivory', { color: 0xb9b4a8 }));
  addMergedRoads(roads, paving, surfaces.base('pavers')); addMergedRoads(roads, tarmac.map(g => { const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); return q; }), surfaces.base('asphalt', { color: 0xffffff }));
  const wornAsphalt = () => { const m = surfaces.base('asphalt'); m.color.setRGB(2.5, 2.35, 2.1); return m; }, frontageMat = wornAsphalt(); addMergedRoads(roads, worn, wornAsphalt());
  layer(new THREE.Mesh(polygon(polygons.frontage, 0), frontageMat), -20, .14);
  // Car park bays: painted lines along both long sides and a double centre row.
  const bays = []; { const q = polygons.carPark, a = q[0], b = q.at(-1), f = Math.atan2(b.x - a.x, b.z - a.z), ux = Math.sin(f), uz = Math.cos(f), vx = -Math.cos(f) * -1, vz = -Math.sin(f);
    const inside = p => insidePolygon(p, q), c = centroidXZ(q); for (let v = -24; v <= 24; v += 8.4) for (let u = -26; u <= 26; u += 2.6) { const p = { x: c.x + ux * u + vx * v, z: c.z + uz * u + vz * v }; if (!inside({ x: p.x + vx * 2.6, z: p.z + vz * 2.6 }) || !inside({ x: p.x - vx * 2.6, z: p.z - vz * 2.6 })) continue; const g = new THREE.BoxGeometry(.1, .012, 5); g.rotateY(Math.atan2(vx, vz)); g.translate(p.x, .11, p.z); bays.push(g); } }
  if (bays.length) { const m = new THREE.Mesh(mergeGeometries(bays), enhance(new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: .9 }), 'plain')); m.receiveShadow = true; roads.add(m); }

  // --------------------------------------------- surrounding buildings
  const obstacles = [...Object.entries(rects).filter(([k]) => !['driveway', 'hallUpper'].includes(k)).map(([, r]) => rectCorners(r, .5)), polygons.pool, polygons.splash], shells = []; let buildingCount = 0;
  let mallCentre = { x: 0, z: 480 };
  for (const e of mapped) {
    if (!e.tags.building || !isRing(e) || replacedWays.has(e.id)) continue; const pts = wayPoints(e).slice(0, -1), c = centroidXZ(pts); if (!near(c)) continue;
    const { height: tall } = contextHeight(e, polygonAreaXZ(pts)), g = polygon(pts, tall); tagBuilding(g, e.id, tall, wallColor(buildingSeed(e.id))); { const up = Math.min(...pts.map(q => height(q.x, q.z))), info = g.attributes.aBld; if (up > .01) { g.translate(0, up, 0); for (let i = 0; i < info.count; i++) info.setZ(i, up); } } shells.push(g.index ? g.toNonIndexed() : g); obstacles.push(pts); buildingCount++; if (e.id === MALL_WAY) mallCentre = c;
  }
  const shell = new THREE.Mesh(mergeGeometries(shells), facadeMaterial()); shell.position.y = .1; shell.castShadow = shell.receiveShadow = true; context.add(shell); shells.forEach(g => g.dispose());

  // ----------------------------------------------------------- planting
  const allRoutes = [...lanes, ...service], clear = p => !obstacles.some(o => insidePolygon(p, o)) && !allRoutes.some(r => distanceToRoute(p, r.route) < r.width / 2 + 2.5);
  const hedgeTrees = [...along(lines.hedgeSouth, 3.1, 1.4, random).map(p => ({ ...p, s: .72 + random() * .2 })), ...along(lines.hedgeWest, 3.2, 1.6, random).map(p => ({ ...p, s: .70 + random() * .25 })), ...along(lines.hedgeEast, 2.6, .8, random).map(p => ({ ...p, s: .55 + random() * .12 })), ...along(lines.hedgePortico, 2.8, .8, random).map(p => ({ ...p, s: .45 })), ...along(lines.hedgeLot, 3.2, 1.2, random).map(p => ({ ...p, s: .7 }))].filter(p => !insidePolygon(p, rectCorners(rects.auditorium, 3.2)) && !insidePolygon(p, rectCorners(rects.driveway, 1.5)));
  // Crowns are 3-4 m wide, so trees beside the hall's west end stand clear of the wall.
  { const a = rects.auditorium; for (const t of hedgeTrees) { const l = toLocal(a, t), edge = -a.L / 2 - 6.4; if (l.x < 0 && l.x > edge && Math.abs(l.z) < a.D / 2 + 3) Object.assign(t, toWorld(a, edge, l.z)); } }
  buildTrees(foliage, hedgeTrees, { seed: 41, cards: 320 });
  const one = (k, s) => points[k].map(p => ({ ...p, s }));
  buildTrees(foliage, [...one('treeNorth', 1.75), ...one('treeSouth', 1.85), ...one('treeLot', 1.25), ...one('westTrees', .95)], { seed: 9, cards: 620 });
  buildTrees(foliage, [...one('lotTrees', .42), ...one('fieldTrees', .85), ...along(lines.hedgeVerge, 6.5, 2.5, random).map(p => ({ ...p, s: .5 + random() * .22 })), ...along(lines.fieldRow, 7, 3, random).map(p => ({ ...p, s: .42 + random() * .25 })), ...along(lines.fieldEdge, 11, 4, random).map(p => ({ ...p, s: .4 + random() * .2 }))], { seed: 23, cards: 110 });
  const woods = mapped.filter(e => isRing(e) && (e.tags.natural === 'wood' || e.tags.leisure === 'park')).flatMap(e => scatter(wayPoints(e).slice(0, -1), e.tags.natural === 'wood' ? 9.5 : 17, random, p => near(p) && clear(p)));
  const grove = woods.length > 620 ? woods.filter((_, i) => i % Math.ceil(woods.length / 620) === 0) : woods; buildTrees(foliage, grove.map(p => ({ ...p, s: .95 + random() * .5 })), { seed: 77, cards: 70 });
  // Two royal palms frame the portico, the taller one on the right.
  addPalms(foliage, [...points.palms, { ...toWorld(rects.portico, 7.1, 4.1), h: 8.6 }, { ...toWorld(rects.portico, -7.4, 4.4), h: 4.6 }], palmMaterial());
  // Croton hedges around the lawns, low and dense with a few warm tips.
  const hedge = []; const ring = (pts, h, w) => along([...pts, pts[0]], .42, .12, random).forEach(p => hedge.push({ ...p, y: .15, r: w, h })); ring(polygons.gardenMain, .85, .62); ring(polygons.gardenWest, .75, .55); ring(polygons.gardenNorth, .5, .45);
  for (const l of [lines.hedgeSouth, lines.hedgeVerge, lines.hedgeWest, lines.hedgeEast, lines.fieldRow]) along(l, l === lines.fieldRow ? 1.6 : 1.05, 1.2, random).forEach(p => hedge.push({ ...p, y: .05, r: 1.25, h: 1.5 }));
  const shrubs = buildShrubs(foliage, hedge, { seed: 5, cards: 5 }), tip = new THREE.Color(), ringCount = along([...polygons.gardenMain, polygons.gardenMain[0]], .42, 0, seededRandom(1)).length * 5;
  for (let i = 0; i < ringCount; i++) if (random() < .24) shrubs.setColorAt(i, tip.setHSL(.045 + random() * .06, .62, .30 + random() * .08));
  for (const [k, n] of [['lawn', 15000], ['gardenMain', 7000], ['frontWest', 11000]]) { const blades = addTurf(foliage, polygons[k], n); blades.scale.y = .5; blades.position.y = k === 'frontWest' ? .02 : .11; blades.material.color.setRGB(1.35, 1.75, 1.0); }

  // ------------------------------------------------- vehicles and people
  const p = rects.portico, walk = (r, list) => ({ route: list.map(([x, z]) => toWorld(r, x, z)), width: 2 });
  const strolls = [walk(rects.auditorium, [[27, 13], [30, 2], [33, -8]]), walk(rects.auditorium, [[28, 8], [34, 6], [40, 0]]), { route: [polygons.deck[0], polygons.deck[14] || polygons.deck[5], polygons.deck[12]], width: 2 }, { route: [polygons.court[0], polygons.court[8], polygons.court[4]], width: 2 }];
  addCampusLife(life, { roads: lanes.filter(r => r.route.some(near)), service, paths: [...strolls, ...paths], parking: [polygons.carPark, polygons.motorYard, polygons.motorYard2, polygons.mallLot, ...mapped.filter(e => isRing(e) && e.tags.amenity === 'parking').map(e => wayPoints(e).slice(0, -1))], obstacles: [...obstacles, polygons.canopy] });
  // The service itself: congregation, worship team, band, ushers, comings and goings.
  const congregation = createService({ few: !!globalThis.matchMedia?.('(pointer: coarse)').matches }); traffic.addActors(congregation);
  traffic.setRoads(drivenRoads(), 60, { y: .157 });
  const yard = (r, x, z, n) => ({ ...toWorld(r, x, z), n }), solid = q => obstacles.some(o => insidePolygon(q, o)), garden = centroidXZ(polygons.gardenMain), driven = drivenRoads();
  traffic.setPeople([...strolls, ...paths], 90, { y: .17, level: walkHeight, gatherings: [yard(rects.auditorium, 31, 7, 3), yard(rects.auditorium, 35, 1, 4), yard(rects.auditorium, 30, -3, 3), { x: garden.x - 3, z: garden.z + 2, n: 4 }, { x: garden.x + 5, z: garden.z - 3, n: 3 }], blocked: solid, onRoad: q => driven.some(r => distanceToRoute(q, r.route) < r.width / 2) });
  drape(ground); drape(roads); drape(foliage); drape(life, walkHeight);
  enhanceTree(scene);

  // ---------------------------------------------- landmarks and labels
  const pickMaterial = new THREE.MeshBasicMaterial({ visible: false }), outlineMaterial = new THREE.LineBasicMaterial({ color: 0xe8b754, depthTest: false, transparent: true, opacity: .9 });
  for (const lm of landmarks) {
    const pts = lm.rect ? rectCorners(rects[lm.rect]) : lm.poly ? polygons[lm.poly] : wayPoints(mapped.find(e => e.id === lm.way)).slice(0, -1), geo = polygon(pts, lm.h), mesh = new THREE.Mesh(geo, pickMaterial), outline = new THREE.LineSegments(new THREE.EdgesGeometry(geo), outlineMaterial);
    mesh.userData.id = lm.id; outline.visible = false; outline.renderOrder = 20; scene.add(mesh, outline); const centre = lm.rect ? { x: rects[lm.rect].x, z: rects[lm.rect].z } : lm.way ? mallCentre : centroidXZ(pts), up = height(centre.x, centre.z); mesh.position.y = outline.position.y = up + .2;
    const button = document.createElement('button'); button.className = 'camera-button'; button.textContent = lm.name; button.onclick = () => { inspect(lm.id); focus(lm, centre); }; $('.campus-list').append(button);
    entries.set(lm.id, { lm, mesh, outline, button, centre }); label(lm.short, centre.x, up + lm.h + (lm.h > 2 ? 3 : 2), centre.z, () => inspect(lm.id), lm.id);
  }
  const bypassMid = wayPoints(mapped.find(e => e.id === 231503034)).filter(near); label('Northern Bypass', bypassMid.at(-4)?.x ?? 0, 2, bypassMid.at(-4)?.z ?? 60);
  function label(name, x, y, z, click, id = '') { const el = document.createElement(click ? 'button' : 'span'); el.className = 'campus-label' + (click ? '' : ' road-label'); el.textContent = name; if (click) el.onclick = click; labelPane.append(el); labels.push({ el, x, y, z, id }); }
  $('.campus-confidence').textContent = `${buildingCount} surrounding building outlines and ${roadCount} roads and paths come from OpenStreetMap. The compound (${Object.keys(siteLayout.rects).length} structures, pool, canopy, lawns and hedges) was digitised by eye from an overhead view, to about 1–2 m. Heights are estimated; the chapel terrace is raised 3.2 m to suit the 22 entrance steps and the wider ground is simplified. Staircase, façade, courtyard and stage finishes follow photos; other finishes, seat numbers and vehicles are illustrative. The people are generic figures: about ${Math.round(congregation.counts.congregation / 10) * 10} worshippers, a worship team, band, ushers and passers-by, not a record of any service.`;

  // ------------------------------------------------------- interaction
  function placeLabels() {
    const street = camera.position.y < height(camera.position.x, camera.position.z) + 7; for (const l of labels) l.show = !street || l.id === selected;
    layoutLabels(labels, { camera, viewport, shell: host.firstElementChild, visible: labelVisible && !insideHall() && !host.classList.contains('clean-view') });
  }
  function insideHall() { return camera.position.y < TERRACE + 8 && insidePolygon(camera.position, rectCorners(rects.auditorium, 3.2)); }
  function draw() { pending = false; if (!active) return; const low = walkHeight(camera.position.x, camera.position.z) + .7; if (camera.position.y < low) { camera.position.y = low; camera.lookAt(controls.target); } congregation.watch(camera); view.draw(); }
  function requestDraw() { if (active && !pending) { pending = true; requestAnimationFrame(draw); } }
  function resize() { if (!active) return; const w = Math.max(1, viewport.clientWidth), h = Math.max(1, viewport.clientHeight); camera.aspect = w / h; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(24.5)) * Math.max(1, 1.45 / camera.aspect))); camera.updateProjectionMatrix(); renderer.setSize(w, h, false); view.setSize(w, h); requestDraw(); }
  window.addEventListener('resize', resize); controls.addEventListener('change', requestDraw);
  // Inside the auditorium, dragging looks around the hall instead of moving the ground.
  function go(eye, target, { inside = false, fly = true } = {}) { controls.setMode(inside ? 'orbit' : 'earth'); controls.maxDistance = inside ? 26 : 1100; controls.flyTo(eye, target, fly ? {} : { duration: 0 }); requestDraw(); }
  function jump(s, fly = true) {
    const place = ([x, y, z]) => { if (s.on) { const q = toWorld(rects[s.on], x, z); return new THREE.Vector3(q.x, y + TERRACE, q.z); } const c = s.at ? centroidXZ(polygons[s.at]) : { x: 0, z: 0 }; return new THREE.Vector3(c.x + x, y + TERRACE, c.z + z); };
    go(place(s.eye), place(s.target), { inside: s.inside, fly });
  }
  function focus(lm, c) {
    const s = { entrance: 1, courtyard: 2, pool: 3 }[lm.id]; if (s) return jump(presets[s]);
    const d = { tworivers: 230, mainbuilding: 52, auditorium: 62, canopy: 34, carpark: 52 }[lm.id] || 50, back = lm.id === 'canopy' || lm.id === 'tworivers' ? -1 : 1; const up = height(c.x, c.z); go(new THREE.Vector3(c.x - d * .45, up + d * .55, c.z + d * .85 * back), new THREE.Vector3(c.x, up + 2.5, c.z));
  }
  for (const s of presets) { const b = document.createElement('button'); b.className = 'camera-button'; b.textContent = s.name; b.onclick = () => { inspect(null); jump(s); }; $('.campus-presets').append(b); }
  function paint() { for (const [id, e] of entries) { e.outline.visible = id === hovered || (id === selected && !insideHall()); e.button.classList.toggle('active', id === selected); } requestDraw(); }
  const inspector = $('.campus-inspector');
  function inspect(id) {
    selected = id; paint(); inspector.classList.toggle('hidden', !id); if (!id) return; const { lm } = entries.get(id);
    inspector.querySelector('h2').textContent = lm.name; inspector.querySelector('p').textContent = lm.notes; const grid = inspector.querySelector('.inspector-grid'); grid.replaceChildren();
    for (const [k, v] of [['Use', lm.use], ['Position', lm.position], ['Appearance', lm.photo], ['Height', lm.h < 2 ? 'Ground level' : `About ${Math.round(lm.h)} m · estimated`]]) { const a = document.createElement('span'), b = document.createElement('strong'); a.textContent = k; b.textContent = v; grid.append(a, b); }
    const links = inspector.querySelector('.campus-links'); links.replaceChildren(); for (const [text, url] of lm.refs) { const a = document.createElement('a'); a.textContent = text; a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; links.append(a); }
  }
  inspector.querySelector('button').onclick = () => inspect(null);
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(); let start = null;
  function pick(e) { if (insideHall()) return null; const r = renderer.domElement.getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(pointer, camera); const hits = ray.intersectObjects([...entries.values()].map(x => x.mesh), false); return (hits.find(h => h.object.userData.id === 'entrance' && h.distance < hits[0].distance + 8) || hits[0])?.object.userData.id || null; }
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => { if (start && e.button === 0 && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) inspect(pick(e)); start = null; });
  canvas.addEventListener('pointermove', e => { if (e.buttons) return; const id = pick(e); if (id !== hovered) { hovered = id; canvas.style.cursor = id ? 'pointer' : 'grab'; paint(); } });
  canvas.addEventListener('pointerleave', () => { start = null; if (hovered) { hovered = null; paint(); } });
  host.querySelectorAll('[data-layer]').forEach(el => el.onchange = () => { if (el.dataset.layer === 'labels') labelVisible = el.checked; else { ({ foliage, life, context })[el.dataset.layer].visible = el.checked; traffic.setVisible(life.visible); view.invalidate(); } requestDraw(); });
  function lighting(i) {
    const [name, dir, color, intensity, sky, skyIntensity, air, exposure, fill] = [
      ['Morning', [.70, .62, .30], 0xffe3bd, 4.2, [.72, .83, 1], 2.1, { turbidity: 3.6, rayleigh: 1.55, mie: .0035 }, .64, 1.5],
      ['Early afternoon', [-.30, .84, .38], 0xfff1dc, 4.4, [.74, .85, 1], 2.3, { turbidity: 2.8, rayleigh: 1.35, mie: .003 }, .62, 1.75],
      ['Golden Hour', [-.90, .30, .26], 0xffb272, 4.4, [.74, .79, .96], 1.7, { turbidity: 5.5, rayleigh: 2.1, mie: .005 }, .92, 1.35]][i];
    const direction = new THREE.Vector3(...dir).normalize(), horizon = skyKit.update(direction, air); scene.environmentIntensity = .42; if (horizon) scene.fog.color.copy(horizon);
    ambient.color.setRGB(...sky); ambient.groundColor.set(0x8c7a5c); ambient.intensity = fill; view.setDaylight({ direction, color: new THREE.Color(color), intensity, sky: new THREE.Color(...sky), skyIntensity });
    congregation.setLighting({ direction, color, intensity, sky, fill }); traffic.setLighting(scene, ambient, { direction, color, intensity }); renderer.toneMappingExposure = exposure; $('.campus-time').textContent = name; view.invalidate(); requestDraw();
  }
  traffic.bindToggle($('.campus-traffic'));
  $('.campus-light').oninput = e => lighting(Number(e.target.value));
  $('.clean-toggle').onclick = e => { const on = host.classList.toggle('clean-view'); e.currentTarget.textContent = on ? 'Show panels' : 'Hide panels'; e.currentTarget.setAttribute('aria-pressed', String(on)); requestDraw(); };
  const frame = host.firstElementChild; createPanels(frame, requestDraw);
  const hud = createEarthHud(frame, viewport, controls, { home: () => { inspect(null); jump(presets[0]); }, unproject });
  lighting(1); jump(presets[0], false);
  if(import.meta.env?.DEV)globalThis.twin={controls,camera,traffic,view,scene,THREE};
  return {
    goTo(id) { const e = entries.get(id); if (e) { inspect(id); focus(e.lm, e.centre); } }, places: () => landmarks.map(({ id, name, short }) => ({ id, name, short })),
    setActive(value) { active = value; view.setEnabled(value); if (value) { resize(); hud.refresh(); traffic.run(); } else controls.stop(); }
  };
}
