import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { polygonAreaXZ } from './geo.js';
import { enhance, facadeMaterial, tagBuilding } from './realism.js';
import { insidePolygon } from './campus-life.js';

const BBOX = { south: -1.2985, west: 36.8145, north: -1.2785, east: 36.8310 };
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

function query() {
  const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
  return `[out:json][timeout:22];(way["building"](${b});way["highway"](${b});way["railway"](${b});way["leisure"="park"](${b});way["leisure"="garden"](${b});way["natural"="water"](${b});way["waterway"](${b}););out tags geom;`;
}

async function fetchEndpoint(url, signal) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: `data=${encodeURIComponent(query())}`,
    signal
  });
  if (!response.ok) throw new Error(`Overpass ${response.status}`);
  return response.json();
}

export async function fetchOsm() {
  for (const url of OVERPASS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try { return await fetchEndpoint(url, controller.signal); }
    catch (err) { console.warn('OSM endpoint failed', url, err); }
    finally { clearTimeout(timer); }
  }
  throw new Error('All Overpass endpoints failed');
}

function numberTag(value) {
  if (value == null) return null;
  const n = Number.parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function deterministicHeight(el) {
  const direct = numberTag(el.tags?.height);
  if (direct) return Math.min(240, Math.max(3.5, direct));
  const levels = numberTag(el.tags?.['building:levels']);
  if (levels) return Math.min(180, Math.max(3.5, levels * 3.35));
  const hash = Number(el.id) % 11;
  return 8 + hash * 2.2;
}

function lineRibbon(points, width, y = 0.18) {
  const positions = [], uvs = [], widths = [];
  // Mitre shared vertices so bends have no notches; uv is in metres for lane paint.
  const directions = points.slice(1).map((b, i) => { const a = points[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l, l }; });
  const normals = points.map((_, i) => {
    const p = directions[Math.max(0, i - 1)], n = directions[Math.min(directions.length - 1, i)];
    let x = -(p.z + n.z), z = p.x + n.x; const l = Math.hypot(x, z);
    if (l < .5) return { x: -n.z * width / 2, z: n.x * width / 2 };
    x /= l; z /= l; const k = width / 2 / Math.max(.55, x * -n.z + z * n.x); return { x: x * k, z: z * k };
  });
  let along = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], m = normals[i], n = normals[i + 1], end = along + directions[i].l, h = width / 2;
    positions.push(a.x + m.x, y, a.z + m.z, a.x - m.x, y, a.z - m.z, b.x + n.x, y, b.z + n.z, b.x + n.x, y, b.z + n.z, a.x - m.x, y, a.z - m.z, b.x - n.x, y, b.z - n.z);
    uvs.push(h, along, -h, along, h, end, h, end, -h, along, -h, end); for (let k = 0; k < 6; k++) widths.push(width);
    along = end;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('aWidth', new THREE.Float32BufferAttribute(widths, 1));
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

function roadWidth(tags = {}) {
  const v = tags.highway;
  if (['motorway','trunk'].includes(v)) return 18;
  if (['primary'].includes(v)) return 15;
  if (['secondary'].includes(v)) return 11;
  if (['tertiary'].includes(v)) return 9;
  if (['residential','service'].includes(v)) return 6;
  return 4;
}

function toPoints(el, projection) {
  return (el.geometry || []).map(p => projection.project(p.lon, p.lat));
}

function polygonGeometry(points) {
  if (points.length < 3) return null;
  const shape = new THREE.Shape();
  shape.moveTo(points[0].x, -points[0].z);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i].x, -points[i].z);
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

const roadMaterial = () => enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }), 'road');
// `anchors` are landmark positions; mapped outlines beneath a hero model are skipped
// so the same building is not drawn twice.
export function buildOsmLayers(data, projection, anchors = []) {
  const sourceContext = new THREE.Group(); sourceContext.name = 'osm-source-context';
  const roads = new THREE.Group(); roads.name = 'roads';
  const parks = new THREE.Group(); parks.name = 'parks';
  const rail = new THREE.Group(); rail.name = 'rail';
  const buildings = new THREE.Group(); buildings.name = 'osm-buildings';

  const roadGeos = [], railGeos = [], parkGeos = [], buildingGeos = [];
  let roadCount = 0, buildingCount = 0, parkCount = 0, railCount = 0;

  for (const el of data.elements || []) {
    if (el.type !== 'way' || !el.geometry?.length) continue;
    const pts = toPoints(el, projection);
    const tags = el.tags || {};
    if (tags.building && pts.length >= 4) {
      const area = polygonAreaXZ(pts);
      if (area < 20 || area > 50000) continue;
      if (anchors.some(a => insidePolygon(a, pts))) continue;
      const shape = new THREE.Shape();
      shape.moveTo(pts[0].x, -pts[0].z);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x, -pts[i].z);
      const h = deterministicHeight(el);
      const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 1, steps: 1 });
      g.rotateX(-Math.PI / 2);
      buildingGeos.push(tagBuilding(g, el.id, h));
      buildingCount++;
    } else if (tags.highway && pts.length >= 2) {
      roadGeos.push(lineRibbon(pts, roadWidth(tags), 0.16 + roadWidth(tags) * 0.008)); roadCount++;
    } else if (tags.railway && pts.length >= 2) {
      railGeos.push(lineRibbon(pts, 3.2, 0.34)); railCount++;
    } else if ((tags.leisure === 'park' || tags.leisure === 'garden' || tags.natural === 'water') && pts.length >= 3) {
      const g = polygonGeometry(pts); if (g) { parkGeos.push(g); parkCount++; }
    }
  }

  if (buildingGeos.length) {
    const merged = mergeGeometries(buildingGeos, false);
    const wire = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ color: 0x6f8189, wireframe: true, transparent: true, opacity: 0.16 }));
    sourceContext.add(wire);
    const mesh = new THREE.Mesh(merged, facadeMaterial());
    mesh.castShadow = true; mesh.receiveShadow = true; buildings.add(mesh);
  }
  if (roadGeos.length) {
    const mesh = new THREE.Mesh(mergeGeometries(roadGeos, false), roadMaterial());
    mesh.receiveShadow = true; roads.add(mesh);
  }
  if (railGeos.length) {
    rail.add(new THREE.Mesh(mergeGeometries(railGeos, false), new THREE.MeshStandardMaterial({ color: 0x6a5845, roughness: 0.9 })));
  }
  if (parkGeos.length) {
    parks.add(new THREE.Mesh(mergeGeometries(parkGeos, false), enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), 'grass')));
  }

  return { sourceContext, roads, parks, rail, buildings, stats: { roadCount, buildingCount, parkCount, railCount } };
}

export function buildFallbackContext(projection, anchors = []) {
  const sourceContext = new THREE.Group(); sourceContext.name = 'osm-source-context';
  const roads = new THREE.Group(); roads.name = 'roads';
  const parks = new THREE.Group(); parks.name = 'parks';
  const rail = new THREE.Group(); rail.name = 'rail';
  const buildings = new THREE.Group(); buildings.name = 'osm-buildings';
  const roadMat = roadMaterial();
  const contextGrid = new THREE.GridHelper(2200, 22, 0x647780, 0x647780);
  contextGrid.material.transparent = true; contextGrid.material.opacity = 0.16; contextGrid.position.y = 0.12;
  sourceContext.add(contextGrid);

  const routes = [
    [[36.8136,-1.2867],[36.8195,-1.2864],[36.8244,-1.2858],[36.8294,-1.2847]],
    [[36.8180,-1.2928],[36.8207,-1.2895],[36.8232,-1.2868],[36.8254,-1.2837],[36.8268,-1.2808]],
    [[36.8217,-1.2970],[36.8227,-1.2924],[36.8237,-1.2887],[36.8245,-1.2846],[36.8252,-1.2802]],
    [[36.8160,-1.2920],[36.8217,-1.2914],[36.8264,-1.2912],[36.8300,-1.2910]],
    [[36.8173,-1.2812],[36.8210,-1.2837],[36.8240,-1.2860],[36.8276,-1.2887]]
  ];
  for (const route of routes) {
    const pts = route.map(([lon,lat]) => projection.project(lon,lat));
    roads.add(new THREE.Mesh(lineRibbon(pts, 12, 0.25), roadMat));
  }

  const parkPolys = [
    [[36.8137,-1.2928],[36.8160,-1.2863],[36.8192,-1.2872],[36.8183,-1.2929]],
    [[36.8166,-1.2860],[36.8192,-1.2838],[36.8196,-1.2862],[36.8178,-1.2871]]
  ];
  for (const poly of parkPolys) {
    const g = polygonGeometry(poly.map(([lon,lat]) => projection.project(lon,lat)));
    if (g) parks.add(new THREE.Mesh(g, enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), 'grass')));
  }

  const railRoute = [[36.817,-1.2962],[36.822,-1.2941],[36.8284,-1.2918],[36.832,-1.2920]];
  rail.add(new THREE.Mesh(lineRibbon(railRoute.map(([lon,lat])=>projection.project(lon,lat)), 3.2, 0.34), new THREE.MeshStandardMaterial({ color: 0x6b5949, roughness: 1 })));

  const boxes = [];
  for (let ix = -5; ix <= 6; ix++) {
    for (let iz = -5; iz <= 5; iz++) {
      const x = ix * 155 + ((iz % 2) * 28);
      const z = iz * 155 + ((ix % 3) * 24);
      if (Math.hypot(x,z) < 110 || (x < -220 && z > 0) || anchors.some(a => Math.abs(a.x - x) < 92 && Math.abs(a.z - z) < 84)) continue;
      const h = 18 + ((Math.abs(ix*7 + iz*11) % 8) * 8);
      const g = new THREE.BoxGeometry(72, h, 58).toNonIndexed(); g.translate(x, h / 2, z); boxes.push(tagBuilding(g, ix * 97 + iz * 13 + 4001, h));
    }
  }
  const blocks = new THREE.Mesh(mergeGeometries(boxes), facadeMaterial()); blocks.castShadow = blocks.receiveShadow = true; buildings.add(blocks);
  return { sourceContext, roads, parks, rail, buildings, stats: { roadCount: routes.length, buildingCount: boxes.length, parkCount: parkPolys.length, railCount: 1 }, fallback: true };
}
