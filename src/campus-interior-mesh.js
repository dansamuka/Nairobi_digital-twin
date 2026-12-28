import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { campusInteriors } from './campus-interior-data.js';
import { isRing, ringPoints, spatialSnapshot } from './campus-spatial.js';

const P = (x, z) => ({x, z});
const next = (ring, i) => ring[(i + 1) % ring.length];
const lerp = (a, b, t) => P(THREE.MathUtils.lerp(a.x, b.x, t), THREE.MathUtils.lerp(a.z, b.z, t));
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const cross = (a, b) => a.x * b.z - a.z * b.x;
const sub = (a, b) => P(a.x - b.x, a.z - b.z);
const outlineArea = points => points.reduce((sum, point, i) => sum + cross(point, next(points, i)), 0);

function mappedRing(id) {
  const way = spatialSnapshot.elements.find(element => element.id === id && isRing(element));
  if (!way) throw new Error(`Missing mapped interior envelope ${id}`);
  // Published floor plans were fitted to the original mapped outline.
  return ringPoints({...way, geometry: way.mappedGeometry || way.geometry});
}

export function interiorEnvelope(id, kind) {
  const {ways} = campusInteriors[id];
  const envelope = id === 'library' ? 'library' : ['parking', 'lobby', 'lecture', 'dining', 'auditorium'].includes(kind) ? 'podium' : 'tower';
  const world = mappedRing(ways[envelope]);
  const axis = envelope === 'podium' ? mappedRing(ways.axis) : world;
  const [a, b] = {library: [14, 13], podium: [2, 9], tower: [4, 7]}[envelope];
  const origin = axis[a], direction = sub(axis[b], origin), length = distance(origin, axis[b]);
  const u = direction.x / length, v = direction.z / length;
  const ring = world.map(point => {
    const {x, z} = sub(point, origin);
    return P(x * u + z * v, z * u - x * v);
  });
  return {ring, envelope};
}

function contains(ring, {x, z}) {
  let inside = false;
  ring.forEach((a, i) => {
    const b = next(ring, i);
    if ((a.z > z) !== (b.z > z) && x < a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)) inside = !inside;
  });
  return inside;
}

function insetLine(ring, index, inset) {
  const a = ring[index], b = next(ring, index), d = sub(b, a), offset = inset * Math.sign(outlineArea(ring)) / distance(a, b);
  return {p: P(a.x - d.z * offset, a.z + d.x * offset), d};
}

function intersection(a, b) {
  const t = cross(sub(b.p, a.p), b.d) / cross(a.d, b.d);
  return P(a.p.x + a.d.x * t, a.p.z + a.d.z * t);
}

export function libraryAtrium(ring) {
  // Use the same three wing edges and wall offsets as the campus exterior.
  const west = insetLine(ring, 3, 17.5), east = insetLine(ring, 8, 15.5), north = insetLine(ring, 13, 14.5);
  return [intersection(west, north), intersection(north, east), intersection(east, west)];
}

const shades = {
  ivory: [0xd1c9b9, .76], concrete: [0x98948a, .86], tile: [0xe2cfad, .38], greyTile: [0xc4c5b8, .48],
  plaster: [0xebe5d7, .82], white: [0xf5eee3, .66], dark: [0x252b2d, .8], steel: [0x69767b, .44],
  timber: [0x8d5332, .52], paleWood: [0xc49266, .55], walnut: [0x533025, .63], redFrame: [0x863638, .55],
  ruby: [0xab1f29, .9], carpet: [0x222a47, 1], lecture: [0x425463, .94], glass: [0xb4d6dd, .32],
  paper: [0xe5d8b9, .86], green: [0x476251, .86], blue: [0x3a6582, .8], gold: [0xb5894c, .6],
  bright: [0xf3f2e7, .52], amber: [0xffd498, .45], black: [0x151c23, .75], foliage: [0x3f6848, .92],
};

function tileTexture() {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const line = x === 0 || y === 0;
    const value = line ? 166 : 237 + Math.round(10 * Math.sin((y + x * .45) * .29 + Math.cos(x * .25)));
    pixels.set([value, value, value, 255], (y * 64 + x) * 4);
  }
  const texture = new THREE.DataTexture(pixels, 64, 64);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

class FloorMesh {
  constructor(ring, eye) {
    this.ring = ring;
    this.root = new THREE.Group();
    this.enclosure = new THREE.Group();
    this.enclosure.visible = eye;
    this.root.add(this.enclosure);
    this.materials = new Map();
    this.batches = new Map();
    this.geometries = {
      box: new THREE.BoxGeometry(1, 1, 1), round: new THREE.CylinderGeometry(.5, .5, 1, 18),
      cushion: new RoundedBoxGeometry(1, 1, 1, 1, .17),
    };
  }

  material(key) {
    if (!this.materials.has(key)) {
      const [color, roughness] = shades[key];
      const material = new THREE.MeshStandardMaterial({color, roughness, side: THREE.DoubleSide});
      if (key === 'tile' || key === 'greyTile') material.map = tileTexture();
      if (key === 'glass') Object.assign(material, {transparent: true, opacity: .24, depthWrite: false});
      if (key === 'bright' || key === 'amber') {material.emissive.set(color); material.emissiveIntensity = .7;}
      this.materials.set(key, material);
    }
    return this.materials.get(key);
  }

  part(key, position, scale, rotation = 0, overhead = false, primitive = 'box') {
    const id = `${key}/${overhead}/${primitive}`;
    if (!this.batches.has(id)) this.batches.set(id, {key, overhead, primitive, parts: []});
    this.batches.get(id).parts.push({position, scale, rotation});
  }

  box(key, x, y, z, width, height, depth, rotation = 0, overhead = false) {
    this.part(key, [x, y, z], [width, height, depth], rotation, overhead);
  }

  round(key, x, y, z, diameter, height, overhead = false) {
    this.part(key, [x, y, z], [diameter, height, diameter], 0, overhead, 'round');
  }

  edge(key, a, b, y, height, depth, overhead = false) {
    const center = lerp(a, b, .5);
    this.box(key, center.x, y, center.z, distance(a, b), height, depth, Math.atan2(a.z - b.z, b.x - a.x), overhead);
  }

  mesh(key, geometry, overhead = false) {
    const mesh = new THREE.Mesh(geometry, this.material(key));
    (overhead ? this.enclosure : this.root).add(mesh);
  }

  beam(key, from, to, h, d, overhead) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
    const geometry = new THREE.BoxGeometry(direction.length(), h, d);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction.normalize()));
    a.lerp(b, .5);
    geometry.translate(a.x, a.y, a.z);
    this.mesh(key, geometry, overhead);
  }

  slab(key, ring, y, depth, holes = [], overhead = false) {
    const path = points => points.map(({x, z}) => new THREE.Vector2(x, -z));
    const shape = new THREE.Shape(path(ring));
    shape.holes = holes.map(hole => new THREE.Path(path(hole)));
    const g = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false});
    g.rotateX(-Math.PI / 2).translate(0, y - depth, 0);
    const uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / .65, p.getZ(i) / .65);
    this.mesh(key, g, overhead);
  }

  fits(x, z, margin = .45, hole = []) {
    return [-margin, margin].every(dx => [-margin, margin].every(dz => {
      const point = P(x + dx, z + dz);
      return contains(this.ring, point) && !contains(hole, point);
    }));
  }

  finish() {
    const transform = new THREE.Object3D();
    for (const {key, overhead, primitive, parts} of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(this.geometries[primitive], this.material(key), parts.length);
      mesh.name = key;
      parts.forEach(({position, scale, rotation}, i) => {
        transform.position.set(...position);
        transform.scale.set(...scale);
        transform.rotation.y = rotation;
        transform.updateMatrix();
        mesh.setMatrixAt(i, transform.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      (overhead ? this.enclosure : this.root).add(mesh);
    }
    return this.root;
  }

  dispose() {
    const geometries = new Set(Object.values(this.geometries));
    this.root.traverse(node => {
      if (node.geometry) geometries.add(node.geometry);
      if (node.isInstancedMesh) node.dispose();
    });
    geometries.forEach(geometry => geometry.dispose());
    for (const material of this.materials.values()) { material.map?.dispose(); material.dispose(); }
  }
}

function perimeter(m, {height = 3.35, rail = .6, frame = 'steel', glazing = true, doors = []} = {}) {
  m.ring.forEach((a, i) => {
    const b = next(m.ring, i), length = distance(a, b), count = Math.max(1, Math.round(length / 2.6));
    for (let bay = 0; bay < count; bay++) {
      const left = lerp(a, b, bay / count), right = lerp(a, b, (bay + 1) / count);
      const door = doors.includes(i) && bay === Math.floor(count / 2);
      if (!door) m.edge('ivory', left, right, rail / 2, rail, .31);
      m.edge(glazing ? 'glass' : 'plaster', left, right, (height + rail) / 2, height - rail, .16, true);
      m.round(frame, left.x, height / 2, left.z, .09, height, true);
    }
    if (glazing) m.edge(frame, a, b, height - .10, .10, .16, true);
  });
}

function chair(m, x, z, {y = 0, color = 'dark', facing = 0, theatre = false} = {}) {
  const scale = theatre ? .53 : .43;
  const offset = theatre ? .22 : .17;
  const shape = theatre ? 'cushion' : 'box';
  m.part(color, [x, y + .44, z], [scale, .105, .43], facing, false, shape);
  m.part(color, [x + Math.sin(facing) * offset, y + .69, z + Math.cos(facing) * offset], [scale, .48, .11], facing, false, shape);
  if (theatre) {
    m.box('black', x, y + .205, z, .13, .41, .125, facing);
    for (const side of [-1, 1]) m.box('black', x + Math.cos(facing) * side * .272, y + .54, z - Math.sin(facing) * side * .272, .068, .095, .49, facing);
  } else {
    for (const dx of [-.17, .17]) for (const dz of [-.16, .16]) {
      m.box('black', x + dx * Math.cos(facing) + dz * Math.sin(facing), y + .2, z - dx * Math.sin(facing) + dz * Math.cos(facing), .045, .4, .045, facing);
    }
  }
}

function table(m, x, z, w, d, {color = 'paleWood', seats = 2, dividers = false, computers = false} = {}) {
  m.box(color, x, .75, z, w, .09, d);
  for (const end of [-1, 1]) for (const side of [-1, 1]) m.box('black', x + end * (w / 2 - .12), .35, z + side * (d / 2 - .11), .055, .7, .055);
  if (dividers) m.box(color, x, 1.02, z, w, .45, .047);
  for (let i = 0; i < seats; i++) {
    const px = x + ((i + .5) / seats - .5) * w;
    chair(m, px, z + d / 2 + .35);
    chair(m, px, z - d / 2 - .35, {facing: Math.PI});
    if (computers) {
      m.box('black', px, 1.04, z + .04, .48, .31, .065);
      m.box('blue', px, 1.04, z + .079, .42, .25, .018);
      m.box('dark', px, .817, z + .32, .34, .025, .13);
    }
  }
}

function shelves(m, x, z, {length = 2.65, archive = false} = {}) {
  const caseColor = archive ? 'steel' : 'paleWood';
  for (const end of [-1, 1]) m.box(caseColor, x + end * length * .5, 1.05, z, .085, 2.1, .59);
  for (let tier = 0; tier < 5; tier++) {
    const y = .13 + tier * .43;
    m.box(caseColor, x, y, z, length, .052, .59);
    if (tier === 4) continue;
    for (const side of [-1, 1]) for (let i = 0; i < 12; i++) {
      if ((i + tier * 2 + Math.round(x / 2)) % 9 === 0) continue;
      const h = .18 + Math.abs(Math.sin(i * 9.3 + tier * 2 + z)) * .18;
      const color = archive ? 'paper' : ['paper', 'walnut', 'green', 'redFrame', 'blue', 'gold'][(i + tier * 5 + side + 1) % 6];
      m.box(color, x + ((i + .5) / 12 - .5) * length, y + .03 + h / 2, z + side * .14, length / 12 - .03, h, .22);
    }
  }
}

function partition(m, x, z, w, d, glass = false) {
  const a = P(x - w / 2, z - d / 2), b = P(x + w / 2, z - d / 2);
  const c = P(x + w / 2, z + d / 2), e = P(x - w / 2, z + d / 2);
  for (const [start, end] of [[a, b], [b, c], [c, lerp(e, c, .62)], [lerp(e, c, .39), e], [e, a]]) {
    m.edge(glass ? 'glass' : 'plaster', start, end, 1.25, 2.5, .1);
    if (glass) {
      m.edge('steel', start, end, 2.5, .055, .13);
      m.edge('steel', start, end, .055, .11, .13);
      m.box('steel', start.x, 1.25, start.z, .058, 2.5, .058);
    }
  }
}

function desk(m, x, z) {
  table(m, x, z, 1.7, .76, {seats: 0});
  chair(m, x, z + .64);
  m.box('black', x - .32, 1.02, z - .14, .48, .34, .075);
  m.box('blue', x - .32, 1.02, z - .094, .42, .28, .02);
  m.box('paper', x + .33, .81, z + .14, .31, .055, .23);
}

function ceilingLights(m, x, z, width, height = 3.12) {
  m.box('steel', x, height + .03, z, width + .08, .095, .24, 0, true);
  m.box('bright', x, height - .026, z, width, .032, .17, 0, true);
}

function course(m, x, z, w, d, rows, cols) {
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const px = x + ((col + .5) / cols - .5) * (w - .85), pz = z + ((row + .8) / (rows + 1) - .38) * d;
    m.box('paleWood', px, .73, pz, (w - .85) / cols - .18, .1, .40);
    chair(m, px, pz + .44, {color: 'lecture'});
  }
  m.box('white', x, 1.75, z - d / 2 + .15, Math.min(3.2, w - .7), 1.15, .085);
}

function curvedLanding(x, z, r) {
  return [P(x - r, z - 1), P(x + r, z - 1), ...Array.from({length: 17}, (_, i) => {
    const angle = i * Math.PI / 16;
    return P(x + Math.cos(angle) * r, z + Math.sin(angle) * r);
  })];
}

function stair(m, x, z, y, rise, overhead) {
  const radius = 2.5, steps = 12, run = .35, half = rise / 2;
  const landing = curvedLanding(x, z, radius);
  m.slab('walnut', landing, y + half - .12, .19, [], overhead);
  m.slab('concrete', landing, y + half, .13, [], overhead);
  for (let i = 2; i < landing.length; i++) {
    m.edge('ivory', landing[i], next(landing, i), y + half + .39, .8, .15, overhead);
    m.edge('walnut', landing[i], next(landing, i), y + half + .81, .10, .18, overhead);
  }
  for (let side = 0; side < 2; side++) {
    const px = x + (side ? 1.27 : -1.27), rail = px + (side ? 1.08 : -1.08);
    const lowZ = z - (side ? 0 : steps - 1) * run, highZ = z - (side ? steps - 1 : 0) * run;
    const low = y + side * half + half / steps, high = y + (side + 1) * half;
    m.beam('concrete', [px, low - .18, lowZ], [px, high - .18, highZ], .24, 1.8, overhead);
    m.beam('walnut', [rail, low + .87, lowZ], [rail, high + .87, highZ], .073, .095, overhead);
    for (let i = 0; i < steps; i++) {
      const floor = y + (side * steps + i + 1) * half / steps;
      const end = z - (side ? i : steps - i - 1) * run;
      m.box('concrete', px, floor - .12, end - .11, 2.33, .24, .56, 0, overhead);
      m.box('walnut', px, floor + .005, end + .16, 2.31, .024, .048, 0, overhead);
      if (i % 3 === 0) m.box('redFrame', rail, floor + .45, end, .052, .91, .052, 0, overhead);
    }
  }
  m.round('ivory', x, y + half * .5, z + .9, .64, half, overhead);
}

function libraryRail(m, hole, y, overhead) {
  hole.forEach((a, i) => {
    const b = next(hole, i);
    // Break the north balustrade where the two flights meet the gallery.
    const sections = i === 0 ? [[a, P(36.35, a.z)], [P(41.65, a.z), b]] : [[a, b]];
    for (const [left, right] of sections) {
      m.edge('ivory', left, right, y + .47, .94, .19, overhead);
      m.edge('walnut', left, right, y + 1, .11, .23, overhead);
    }
  });
}

function atriumRoof(m, hole, y) {
  const [a, b, c] = hole;
  for (let i = 0; i < 5; i++) {
    const left = lerp(a, c, i / 5), right = lerp(b, c, i / 5);
    const leftHigh = lerp(a, c, (i + 1) / 5), rightHigh = lerp(b, c, (i + 1) / 5);
    const roof = new THREE.BufferGeometry();
    roof.setAttribute('position', new THREE.Float32BufferAttribute([
      left.x, y, left.z, right.x, y, right.z, rightHigh.x, y + 1.27, rightHigh.z,
      left.x, y, left.z, rightHigh.x, y + 1.27, rightHigh.z, leftHigh.x, y + 1.27, leftHigh.z,
    ], 3));
    roof.computeVertexNormals();
    m.mesh(i % 2 ? 'ivory' : 'glass', roof, true);
    m.edge('walnut', left, right, y - .32, .25, .18, true);
    const mid = lerp(left, right, .5);
    m.round('timber', mid.x, y + .24, mid.z, .14, 1.1, true);
    if (distance(leftHigh, rightHigh) > .3) m.edge('redFrame', leftHigh, rightHigh, y + 1.28, .13, .13, true);
  }
}

const shot = (name, position, target) => ({name, position, target});

function buildLibrary(m, level) {
  const hole = libraryAtrium(m.ring), basement = level.id === 'LG', ground = level.id === 'G';
  const upper = !basement && !ground, story = Number(level.id) || 0, rise = 4.05;
  m.slab(basement ? 'concrete' : 'greyTile', m.ring, 0, .36, upper ? [hole] : []);
  perimeter(m, {height: 3.7, rail: upper ? 1.65 : .14, frame: 'redFrame', glazing: !basement, doors: ground ? [8] : []});

  if (!basement) {
    // In eye-level views, all galleries are visible around the same open void.
    for (let index = Math.max(0, story - 1); index <= 3; index++) {
      const y = (index - story) * rise;
      if (index !== story && index > 0) {
        m.slab('timber', m.ring, y, .34, [hole], true);
        libraryRail(m, hole, y, true);
      }
      if (index === story && upper) libraryRail(m, hole, 0, false);
      if (index < 3) stair(m, 39, 18.4, y, rise, index !== story);
    }
    m.slab('timber', m.ring, (4 - story) * rise, .24, [hole], true);
    atriumRoof(m, hole, (4 - story) * rise);
  } else {
    m.slab('plaster', m.ring, 3.5, .28, [], true);
    stair(m, 39, 18.4, 0, rise, false);
  }

  for (let x = 3; x <= 65; x += 6.9) for (let z = 3.6; z <= 55; z += 6.8) {
    const clear = upper || ground ? hole : [];
    if (m.fits(x, z, .7, clear)) {
      m.round('ivory', x, 1.86, z, .63, 3.72);
      ceilingLights(m, x + 1.45, z + 1.3, 1.48, 3.66);
    }
  }

  for (let x = 4.7; x <= 63; x += 4.5) for (let z = 4.3; z < 57; z += 3.1) {
    if (!m.fits(x, z, 1.75, basement ? [] : hole)) continue;
    if (Math.abs(x - 39) < 4 && z > 10 && z < 24) continue;
    if (ground && ((x > 18 && x < 48 && z < 19) || (x >= 55 && z >= 21 && z <= 33) || (x < 16 && z < 12))) continue;
    if ((level.id === '1' || level.id === '3') && x > 51 && z < 12) continue;
    const reading = !basement && (z < 9 || x > 57 || x < 12 || (upper && z >= 37 && z <= 47));
    if (reading) table(m, x, z, 2.6, 1.28, {dividers: true});
    else shelves(m, x, z, {archive: basement || level.kind === 'special'});
  }

  if (ground) {
    // Catalogue counter occupies the naturally lit atrium. Clear an entrance
    // route from the red-framed wall to the main stair and circulation desks.
    m.box('walnut', 49, .54, 23, 6.2, 1.08, .83);
    m.box('paleWood', 49, 1.1, 23, 6.4, .12, 1.03);
    for (let x = 46.8; x <= 51.3; x += 1.45) {
      m.box('dark', x, 1.34, 23.11, .49, .34, .10);
      m.box('blue', x, 1.34, 23.18, .42, .27, .022);
      chair(m, x, 22.3, {facing: Math.PI});
    }
    for (const x of [17.8, 22, 26.2]) table(m, x, 8.7, 2.6, 1.45, {dividers: true, computers: true});
    partition(m, 10.7, 8.4, 13, 9.5, true);
    for (const x of [6.3, 10.6, 14.9]) for (const z of [5.7, 9.7]) table(m, x, z, 2.65, 1.40, {dividers: true});
    for (const x of [60.7, 65]) {
      m.box('steel', x, .84, 21.7, .23, 1.68, .48);
      m.box('steel', x, .88, 19.8, .23, 1.76, .4);
    }
    return [shot('Glazed entrance', [65.4, 1.69, 25.5], [46, 2.3, 24]),
      shot('Atrium staircase', [46.7, 1.69, 36], [38.7, 5.0, 17.9]),
      shot('Reading hall', [54, 1.69, 8.8], [21.9, 1.7, 6.3])];
  }

  if (level.id === '1' || level.id === '3') {
    for (const x of [55, 62]) {
      partition(m, x, 10.7, 5.8, 5.4, true);
      desk(m, x, 10.2);
    }
  }
  if (basement) return [shot('Archive aisles', [22.2, 1.69, 15.7], [43.2, 1.6, 15.7])];
  return [shot('Reading gallery', [62, 1.69, 29], [61.5, 1.6, 11]),
    shot('Atrium gallery', [54, 1.69, 11.5], [40.2, 2, 22.6])];
}

function performanceHall(m, {x, z, seats, width, depth, chandaria = false}) {
  const count = seats === 500 ? 17 : 13, front = z - depth / 2, back = z + depth / 2;
  const bend = chandaria ? 2.2 : .28, pitch = (depth - 5.4) / count;
  const curve = (dx, rowZ) => P(x + dx, rowZ - bend * (dx / (width / 2)) ** 2);
  const finish = chandaria ? 'carpet' : 'lecture';
  const seatColor = chandaria ? 'ruby' : 'lecture';
  const stage = [P(x - width * .4, front), P(x + width * .4, front), ...Array.from({length: 19}, (_, i) => {
    const angle = i * Math.PI / 18;
    return P(x + Math.cos(angle) * width * .4, front + 2.6 + Math.sin(angle) * (chandaria ? 1.45 : .2));
  })];
  m.slab('timber', stage, .29, .29);
  if (chandaria) {
    m.box('carpet', x, .033, front + 4.49, width - .32, .07, 2.9);
    m.box('walnut', x, 2.24, back + .13, width, 4.48, .25);
    m.box('walnut', x, 5.47, back + .13, width, 2.0, .25, 0, true);
    for (const s of [-1, 1]) m.box('walnut', x + s * width / 2, 4.45, z, .22, 3.47, depth, 0, true);
  }
  m.box(chandaria ? 'walnut' : 'plaster', x, 1.94, front - .12, width, 3.85, .27);
  m.box('white', x, 2.69, front + .04, Math.min(chandaria ? 8 : 5.2, width * .48), 2.2, .1);
  for (const s of [-1, 1]) {
    m.box(chandaria ? 'walnut' : 'plaster', x + s * width / 2, 1.36, z, .20, 2.72, depth);
    m.box('black', x + s * width * .32, 2.85, front + .15, .29, .67, .25);
    for (let n = 0; n < 9; n++) m.box(chandaria ? 'timber' : 'steel', x + s * (width / 2 - .13), 1.9, front + (n + .5) * depth / 9, .12, 2.38, depth / 9 - .19, 0, true);
  }
  for (let index = 0; index < count; index++) {
    const rowZ = front + 5.1 + index * pitch;
    const rise = index * (chandaria ? .195 : .115);
    const frontEdge = Array.from({length: 13}, (_, i) => curve((i / 12 - .5) * (width - .3), rowZ - pitch * .42));
    const rearEdge = frontEdge.map(p => P(p.x, p.z + pitch)).reverse();
    m.slab(finish, [...frontEdge, ...rearEdge], rise, index ? .24 : .075);
    const rowCount = Math.floor((index + 1) * seats / count) - Math.floor(index * seats / count);
    for (let bank = 0; bank < 3; bank++) {
      const number = Math.floor((bank + 1) * rowCount / 3) - Math.floor(bank * rowCount / 3);
      const bankWidth = (width - 3.6) / 3;
      const center = x + (bank - 1) * (bankWidth + 1.22);
      for (let seat = 0; seat < number; seat++) {
        const step = Math.min(.66, bankWidth / number);
        const px = center + (seat + .5 - number / 2) * step;
        const p = curve(px - x, rowZ - .08);
        const facing = chandaria ? Math.atan(-8 * bend * (px - x) / width ** 2) : 0;
        chair(m, p.x, p.z, {y: rise, color: seatColor, facing, theatre: true});
        if (!chandaria) m.box('paleWood', p.x, rise + .73, p.z - .48, step - .026, .068, .36);
      }
    }
    if (chandaria) for (const s of [-1, 1]) {
      const p = curve(s * ((width - 3.6) / 6 + .61), rowZ - pitch * .38);
      m.box('blue', p.x, rise + .03, p.z, .10, .026, .09);
    }
  }

  if (chandaria) for (let strip = 0; strip < 5; strip++) {
    const band = front + 2 + strip * (depth - 4) / 5;
    const edge = Array.from({length: 17}, (_, i) => curve((i / 16 - .5) * (width - .75), band));
    m.slab('white', [...edge, ...edge.map(p => P(p.x, p.z + 2.35)).reverse()], 6.55 - strip * .12, .27, [], true);
    for (let i = 1; i < 16; i += 2) m.round('amber', edge[i].x, 6.27 - strip * .12, edge[i].z + .76, .15, .04, true);
  }
  else for (let row = front + 2; row < back; row += 3.6) for (const s of [-1, 0, 1]) ceilingLights(m, x + s * width * .28, row, 1.5, 4.32);

  return shot(chandaria ? 'Chandaria stage' : `${seats}-seat lecture theatre`, [x - width * .19, 1.7, front + 2], [x + width * .1, 2.75, back - 4]);
}

function podiumCore(m) {
  partition(m, 32.6, 37.1, 15.2, 7.1);
  for (const x of [27, 30.6, 34.2, 37.8]) {
    m.box('steel', x, 1.34, 40.78, 1.6, 2.55, .13);
    m.box('dark', x, 1.34, 40.86, .03, 2.5, .02);
  }
  m.box('ivory', 21.5, 1.53, 36.5, .22, 3.06, 6.6);
  for (let i = 0; i < 10; i++) m.box('concrete', 22.2, (i + 1) * .15, 33.9 + i * .38, 1.6, (i + 1) * .3, .40);
}

function stageDining(m) {
  const stage = [P(13, 3), P(38, 3), P(38, 5.4), P(33, 7.4), P(25.5, 8.1), P(18, 7.4), P(13, 5.4)];
  m.slab('timber', stage, .31, .31);
  m.box('walnut', 25.5, 1.9, 2.9, 25, 3.8, .26);
  m.box('white', 25.5, 2.64, 3.05, 7.8, 2.2, .10);
  m.box('carpet', 25.5, .068, 10.05, 28, .14, 4.3);
  stair(m, 48, 12, 0, 3.95, false);
  for (const [x, z] of [[7.7, 12.5], [12, 16], [18, 16], [24, 16], [30, 16], [36, 16], [10.7, 21.4], [16.6, 21.5], [22.5, 21.5], [28.4, 21.5], [34.3, 21.5], [40.2, 21.5], [18.6, 26.5], [24.5, 26.5], [30.4, 26.5], [36.3, 26.5], [42.2, 26.5]]) {
    if (!m.fits(x, z, 1.75)) continue;
    m.round((Math.round(x) % 3) ? 'black' : 'ruby', x, .72, z, 1.73, .10);
    m.round('timber', x, .34, z, .25, .68);
    m.round('gold', x, .84, z, .17, .13);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      chair(m, x + Math.sin(a) * 1.15, z + Math.cos(a) * 1.15, {facing: a, color: 'white'});
    }
  }
  m.box('ruby', 42, .55, 28.8, 6.9, 1.1, .93);
  m.box('white', 42, 1.13, 28.8, 7, .1, 1.03);
  partition(m, 25.5, 44.5, 5.3, 4.8);
  partition(m, 32.2, 44.5, 5.3, 4.8);
  partition(m, 39, 44.5, 5.3, 4.8);
  return [shot('Dining room and stair', [38.1, 1.7, 24.8], [46.8, 2.4, 12.7]),
    shot('Auditorium stage level', [39, 1.7, 11.3], [25.5, 2.1, 4.6])];
}

function parking(m, level) {
  const banks = [8, 7];
  banks.forEach((count, row) => {
    const z = 6.7 + row * 14.2;
    for (let i = 0; i <= count; i++) m.box('white', 2.5 + i * 2.7, .013, z, .075, .024, 4.95);
    m.box('white', 2.5 + count * 1.35, .013, z + (row ? 2.5 : -2.5), count * 2.7, .024, .075);
    for (let i = 0; i < count; i++) m.box('gold', 3.85 + i * 2.7, .075, z + (row ? 2.1 : -2.1), 1.35, .15, .18);
  });
  m.box('concrete', 46.9, .1, 10.8, 6, .20, 15.4);
  for (const x of [44, 49.8]) m.box('gold', x, .19, 10.8, .10, .03, 15.3);
  for (const x of [29, 36.2]) {
    partition(m, x, 15.2, 6.3, 6.8);
    if (level.id === 'B2') m.round('steel', x, 1.24, 15.2, 2, 2.45);
    else m.box('steel', x, .93, 15.2, 2.6, 1.86, 1.65);
  }
  return [shot('Parking aisle', [7, 1.75, 13.8], [34.7, 1.75, 13.8])];
}

function buildPodium(m, level) {
  const indoors = level.kind !== 'parking';
  const height = level.kind === 'auditorium' ? 6.8 : 3.8;
  m.slab(indoors ? 'tile' : 'concrete', m.ring, 0, .40);
  perimeter(m, {height, rail: indoors ? .4 : .68, glazing: indoors, doors: level.kind === 'lobby' ? [12, 18, 23] : []});
  podiumCore(m);
  if (level.kind !== 'auditorium') m.slab('plaster', m.ring, level.kind === 'lecture' ? 4.55 : 4.0, .22, [], true);
  for (const [x, z] of [[5, 3.2], [13, 3.2], [25, 3.2], [37, 3.2], [48, 3.2], [45, 29.6], [34, 31.6], [22, 30.3], [11, 23.9]]) {
    if (level.kind !== 'auditorium' && level.kind !== 'lecture') m.round('ivory', x, 1.94, z, .70, 3.88);
    if (level.kind !== 'auditorium') ceilingLights(m, x, z + 1.35, 1.6, 3.77);
  }
  if (level.kind === 'parking') return parking(m, level);
  if (level.kind === 'dining') return stageDining(m);
  if (level.kind === 'auditorium') {
    const hall = performanceHall(m, {x: 28, z: 17, seats: 500, width: 33.4, depth: 26, chandaria: true});
    partition(m, 25.5, 44.5, 5.3, 4.8);
    partition(m, 38.5, 44.5, 5.3, 4.8);
    return [hall, shot('Rear seating bank', [41, 4.6, 26.9], [26.3, 1.05, 6.2])];
  }
  if (level.kind === 'lobby') {
    m.box('walnut', 24.8, .57, 14.8, 6.9, 1.13, 1.03);
    m.box('paleWood', 24.8, 1.16, 14.8, 7.12, .15, 1.21);
    for (const x of [23.1, 26.6]) {
      m.box('dark', x, 1.44, 14.92, .5, .33, .07);
      chair(m, x, 15.7);
    }
    partition(m, 39.8, 15.2, 13.7, 15.7, true);
    m.box('paleWood', 40.2, 1.05, 10.1, 10.5, 1.0, .85);
    for (const x of [36.5, 40, 43.5]) desk(m, x, 8.7);
    for (const z of [11.4, 15, 18.6]) for (const x of [8.2, 9, 9.8]) chair(m, x, z, {facing: 1.55, color: 'lecture'});
    return [shot('Reception lobby', [22, 1.7, 6.6], [25.5, 1.48, 15.5]),
      shot('Banking hall', [39.3, 1.7, 20.7], [40, 1.4, 10.3])];
  }

  const theatreViews = level.seats.map((seats, i) => performanceHall(m, {
    x: level.seats.length > 1 ? 12.1 + i * 25.3 : 14.2,
    z: 13.5, seats, width: seats === 500 ? 23 : 21.5, depth: 22.2,
  }));
  if (level.seminars) {
    for (const [x, z] of [[33.3, 5.2], [46.6, 5.2], [33.3, 15.3], [46.6, 15.3], [41.4, 25.5]]) {
      partition(m, x, z, 10.7, 8.35);
      course(m, x, z, 10.7, 8.35, 6, 10);
    }
    theatreViews.push(shot('Seminar room', [47.8, 1.7, 8.64], [45.0, 1.6, 1.31]));
  } else if (level.id === '2') {
    for (const x of [32.4, 39.4, 46.4]) {
      partition(m, x, 13.5, 5.7, 7.6);
      desk(m, x, 12.6);
    }
    partition(m, 41, 22.5, 13.1, 4.3);
  }
  return theatreViews;
}

function upperCore(m) {
  partition(m, 7.3, 10.45, 9.8, 5.95);
  for (const x of [4.05, 6.20, 8.35, 10.50]) {
    m.box('steel', x, 1.28, 13.48, 1.69, 2.45, .13);
    m.box('black', x, 1.28, 13.57, .026, 2.4, .019);
  }
  for (const x of [-8.3, 22.2]) {
    partition(m, x, 10.3, 4.3, 6.6);
    for (let i = 0; i < 11; i++) m.box('concrete', x + .65, (i + 1) * .09, 7.55 + i * .47, 1.5, (i + 1) * .18, .49);
  }
}

function buildShaft(m, level) {
  const roof = ['solar', 'helipad'].includes(level.kind);
  m.slab(roof || level.kind === 'plant' ? 'concrete' : 'greyTile', m.ring, 0, .30);
  if (roof) {
    m.ring.forEach((a, i) => m.edge('ivory', a, next(m.ring, i), .49, .98, .21));
    if (level.kind === 'solar') {
      for (const z of [5, 9, 13, 17]) for (const x of [-7, -3, 1, 5, 9, 13]) {
        m.box('steel', x, .35, z, 1.6, .7, .79);
        m.box('blue', x, .76, z, 2.85, .11, 1.49);
        for (let i = -1; i <= 1; i++) m.box('steel', x + i * .69, .826, z, .035, .025, 1.42);
      }
      for (const z of [8, 12.2]) m.round('steel', 20.5, .82, z, 1.9, 1.65);
    } else {
      const corners = Array.from({length: 6}, (_, i) => P(7.3 + 8.2 * Math.cos(i * Math.PI / 3), 11.6 + 8.2 * Math.sin(i * Math.PI / 3)));
      m.slab('dark', corners, .24, .23);
      corners.forEach((a, i) => m.edge('white', a, next(corners, i), .245, .014, .16));
      for (const dx of [-.93, .93]) m.box('white', 7.3 + dx, .249, 11.6, .30, .018, 3.8);
      m.box('white', 7.3, .249, 11.6, 1.86, .018, .32);
      partition(m, 23.6, 13.5, 4.9, 4.9);
    }
    return [shot('Roof deck', [19.9, 1.72, 18.4], [3.2, 1.3, 10.2])];
  }

  perimeter(m, {height: 3.12, rail: .68, frame: 'steel', glazing: level.kind !== 'plant'});
  m.slab('plaster', m.ring, 3.16, .21, [], true);
  upperCore(m);
  for (const x of [-8.5, -3.1, 2.5, 8, 13.5, 19]) for (const z of [4.4, 17.5]) {
    if (m.fits(x, z, .6)) {
      m.round('ivory', x, 1.54, z, .57, 3.08);
      ceilingLights(m, x + 1.7, z + .4, 1.2, 2.94);
    }
  }
  for (const z of [1.9, 18.5]) m.box('steel', 8.5, 2.41, z, 22, .14, .39, 0, true);

  if (level.kind === 'plant') {
    for (const x of [-4.5, 1.2, 14.7, 19.4]) {
      m.round('steel', x, 1.04, 5.6, 2.48, 2.08);
      m.box('steel', x, .83, 17.8, 2.95, 1.64, 2.22);
    }
    return [shot('Service floor', [-5.4, 1.69, 13.8], [18.5, 1.53, 17.5])];
  }

  const executive = level.kind === 'executive';
  for (const [x, z] of [[-5.5, 4.5], [2.8, 4.5], [12.2, 4.5], [21.0, 4.5], [-5.5, 16.8], [2.8, 18.0], [12.2, 19], [20.9, 14.9]]) {
    const w = x > 18 ? 5.7 : 7.65;
    const d = z > 16 ? 5.0 : 5.6;
    partition(m, x, z, w, d, true);
    if (executive) {
      if (x > 9 && x < 19) table(m, x, z, 3.8, 1.23, {seats: 3});
      else {desk(m, x - .65, z - .75); m.box('walnut', x, .46, z - 2.35, 3.4, .92, .42);}
    } else if (z < 8) course(m, x, z, w, d, 3, Math.floor(w - 1));
    else desk(m, x, z);
  }
  if (level.kind === 'institute') {
    m.box('walnut', -2.5, 1.08, 11.8, 2.9, .96, .56);
    m.box('ruby', -2.5, 1.71, 11.83, 2.58, .33, .17);
    for (const x of [-5, -.6]) m.round('foliage', x, .59, 11.1, .54, 1.07);
  }
  return [shot(executive ? 'Executive office corridor' : 'Teaching and office corridor', [-8.05, 1.69, 14.1], [16.1, 1.45, 12.2]),
    shot(executive ? 'Meeting room' : 'Classroom', [11.15, 1.69, 6.7], [12.8, 1.51, 2.2])];
}

export function buildInteriorFloor(id, level, eye = false) {
  const {ring, envelope} = interiorEnvelope(id, level.kind);
  const model = new FloorMesh(ring, eye);
  const views = envelope === 'library' ? buildLibrary(model, level) : envelope === 'podium' ? buildPodium(model, level) : buildShaft(model, level);
  const object = model.finish();
  const envelopeBounds = new THREE.Box2().setFromPoints(ring.map(p => new THREE.Vector2(p.x, p.z)));
  const center = envelopeBounds.getCenter(new THREE.Vector2());
  object.position.set(-center.x, 0, -center.y);
  return {
    object, views, center, width: envelopeBounds.getSize(new THREE.Vector2()).length(),
    setEye(value) { model.enclosure.visible = value; },
    dispose() { model.dispose(); },
  };
}
