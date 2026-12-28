// Procedural architecture for the Mamlaka Hill Chapel Ruaka compound, in metres.
// Forms follow the digitised plan; finishes follow church photographs. No
// photograph is used as a texture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { enhance, seededRandom } from './realism.js';
import { polygons, points, rects, toLocal, toWorld, hallLayout } from './mhc-data.js';

// ------------------------------------------------------------- textures
// Each painter returns [r,g,b,height] for a pixel; the texture repeats seamlessly.
function texture(size, paint) {
  const colour = new Uint8Array(size * size * 4), bump = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = paint(x / size, y / size), i = (y * size + x) * 4;
    for (let k = 0; k < 3; k++) { colour[i + k] = Math.max(0, Math.min(255, p[k])); bump[i + k] = Math.max(0, Math.min(255, p[3] * 255)); }
    colour[i + 3] = bump[i + 3] = 255;
  }
  return [colour, bump].map((d, j) => {
    const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (!j) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  });
}
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const shade = (c, k, h) => [c[0] * k, c[1] * k, c[2] * k, h];
const PAINT = {
  // Interlocking clay tiles: 8 across, 6 courses per repeat.
  tile: [2.0, 1.95, (u, v) => { const c = Math.floor(u * 8), r = Math.floor(v * 6), fu = u * 8 - c, fv = v * 6 - r, n = hash(c, r), roll = Math.sin(fu * Math.PI) ** .7;
    const lap = fv < .10 ? .48 : 1, moss = hash(c * 3, r * 7) > .86 ? .72 : 1; return shade([158 + 26 * n, 96 + 20 * n, 76 + 16 * n], (.62 + .42 * roll) * lap * moss, roll * .7 + (1 - fv) * .3); }],
  // Coursed machine-cut stone.
  stone: [2.4, 1.6, (u, v) => { const r = Math.floor(v * 8), x = (u * 6 + (r % 2) * .5) % 6, c = Math.floor(x), fu = x - c, fv = v * 8 - r, n = hash(c + 5, r), joint = fu < .025 || fu > .975 || fv < .05 || fv > .95;
    const g = hash(Math.floor(u * 256), Math.floor(v * 256)); return joint ? [150, 132, 112, .1] : shade([205 + 18 * n, 176 + 16 * n, 146 + 18 * n], .92 + .12 * g, .75 + .25 * g); }],
  // Half-round timber cladding.
  timber: [2.4, 1.28, (u, v) => { const r = Math.floor(v * 8), fv = v * 8 - r, roll = Math.sin(fv * Math.PI) ** .6, grain = hash(Math.floor(u * 40 + r * 9), Math.floor(v * 128)), n = hash(r, 2);
    return shade([150 + 24 * n, 96 + 16 * n, 58 + 10 * n], (.48 + .55 * roll) * (.88 + .2 * grain), roll); }],
  // Brown clay-coloured paving bricks laid in a stretcher pattern.
  brick: [1.6, 1.6, (u, v) => { const r = Math.floor(v * 16), x = (u * 8 + (r % 2) * .5) % 8, c = Math.floor(x), fu = x - c, fv = v * 16 - r, n = hash(c, r + 9), joint = fu < .05 || fv < .09;
    return joint ? [104, 84, 64, .1] : shade([186 + 22 * n, 142 + 20 * n, 104 + 16 * n], .92 + .14 * hash(u * 199, v * 211), .8); }],
  // Square concrete pads with grass between them.
  grasspaver: [1.6, 1.6, (u, v) => { const c = Math.floor(u * 4), r = Math.floor(v * 4), fu = u * 4 - c, fv = v * 4 - r, n = hash(u * 173, v * 191), pad = (c + r) % 2 === 0 && fu > .04 && fu < .96 && fv > .04 && fv < .96;
    return pad ? shade([196, 188, 170], .88 + .16 * n, .9) : shade([104, 118, 62], .6 + .5 * n, .3 * n); }],
  floor: [2.4, 2.4, (u, v) => { const fu = (u * 4) % 1, fv = (v * 4) % 1, joint = fu < .012 || fv < .012, n = hash(Math.floor(u * 4), Math.floor(v * 4)); return joint ? [170, 152, 126, .3] : [222 + 9 * n, 206 + 8 * n, 178 + 8 * n, .8]; }],
  drape: [1.2, 1.2, (u, v) => { const f = .62 + .38 * Math.sin(u * 6 * Math.PI * 2), a = Math.sin((u + v) * 25.13) * Math.sin((u - v) * 25.13); return a > .35 ? [214 * f, 138 * f, 62 * f, f] : [128 * f, 62 * f, 28 * f, f]; }]
};
export function createMhcMaterials() {
  const maps = {}, made = new Map();
  const mapped = (key, extra = {}, kind = 'weather', amount = .55) => {
    const [w, h, paint] = PAINT[key]; if (!maps[key]) { maps[key] = texture(key === 'tile' || key === 'stone' ? 512 : 256, paint); maps[key].forEach(t => t.repeat.set(1 / w, 1 / h)); }
    return enhance(new THREE.MeshStandardMaterial({ map: maps[key][0], bumpMap: maps[key][1], bumpScale: 2.2, roughness: .88, ...extra }), kind, { amount });
  };
  const flat = (color, roughness = .8, metalness = 0, kind = 'weather', amount = .4, extra = {}) => enhance(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }), kind, { amount });
  // Interior finishes carry a little of their own colour as emission. It stands in
  // for light scattered by the translucent roof, which the renderer does not trace.
  const glow = (key, k, extra = {}) => mapped(key, { emissive: 0xffffff, emissiveMap: null, emissiveIntensity: k, ...extra }, 'plain');
  const recipes = {
    tile: () => mapped('tile', { side: THREE.DoubleSide }), stone: () => mapped('stone', {}, 'weather', .35), timber: () => mapped('timber', { roughness: .7 }, 'weather', .45),
    brick: () => mapped('brick', { roughness: .95 }, 'weather', .7), grasspaver: () => mapped('grasspaver', { roughness: 1 }, 'weather', .5),
    cream: () => flat(0xd9c39a), white: () => flat(0xf1efe8, .62, 0, 'weather', .22), brownroof: () => flat(0x745748, .85, .05, 'weather', .8), greyroof: () => flat(0x8d8a82, .8, .1, 'weather', .8),
    greenroof: () => flat(0x3f5f57, .6, .2, 'weather', .6), blueroof: () => flat(0x6f8fae, .5, .3, 'weather', .5), concrete: () => flat(0xb9b0a0, .92, 0, 'weather', .8), step: () => flat(0x9d9080, .8, 0, 'weather', .35), nosing: () => flat(0xd2c6b2, .7, 0, 'plain'),
    frame: () => flat(0xe9eaea, .38, .35, 'plain'), dark: () => flat(0x24282b, .6, .3, 'plain'), wood: () => flat(0x6b4128, .7, 0, 'plain'), solar: () => flat(0x0d1a33, .12, .55, 'plain'),
    glass: () => { const m = new THREE.MeshStandardMaterial({ color: 0x6f8488, roughness: .05, metalness: .55, transparent: true, opacity: .34, depthWrite: false }); return enhance(m, 'plain'); },
    glassdark: () => flat(0x3a4d54, .06, .5, 'plain', 0, { envMapIntensity: 1.6 }),
    membrane: () => flat(0xffffff, .55, 0, 'plain', 0, { side: THREE.DoubleSide, emissive: 0xfff6e6, emissiveIntensity: .16 }),
    ceiling: () => flat(0xfdf8ee, .9, 0, 'plain', 0, { side: THREE.DoubleSide, emissive: 0xfff6ea, emissiveIntensity: .95 }),
    floor: () => mapped('floor', { roughness: .32, emissive: 0xcbb894, emissiveIntensity: .20 }, 'plain'), drape: () => glow('drape', .10, { emissive: 0xb06a30 }),
    carpet: () => flat(0xb3121f, .95, 0, 'plain', 0, { emissive: 0x9c0f1c, emissiveIntensity: .30 }), black: () => flat(0x0e0f12, .85, 0, 'plain'),
    water: () => { const t = texture(256, (u, v) => { let h = 0; for (const [a, b, p] of [[3, 2, 0], [-2, 5, 1.3], [5, -3, 2.1], [7, 4, .7], [-6, 7, 4.1]]) h += Math.sin((a * u + b * v) * 6.2832 + p + 1.4 * Math.sin((b * u - a * v) * 6.2832)); const c = Math.max(0, 1 - Math.abs(h) * .8) ** 3; return [50 + 120 * c, 178 + 60 * c, 206 + 44 * c, .5 + h * .1]; });
      t.forEach(x => x.repeat.set(.32, .32)); return enhance(new THREE.MeshStandardMaterial({ map: t[0], bumpMap: t[1], bumpScale: .6, roughness: .06, metalness: .05 }), 'plain'); }
  };
  return key => { if (!made.has(key)) made.set(key, recipes[key]()); return made.get(key); };
}

// ------------------------------------------------------------- geometry
const X = new THREE.Vector3(), Yv = new THREE.Vector3();
function metreBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = f * 4; k < f * 4 + 4; k++) uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  return g;
}
/** Roof faces from corner loops. v runs up the slope so tile courses lie level. */
function faces(list) {
  const position = [], normal = [], uv = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const f of list) {
    a.subVectors(f[1], f[0]); b.subVectors(f[2], f[0]); n.crossVectors(a, b).normalize();
    X.set(n.z, 0, -n.x); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Yv.crossVectors(n, X);
    for (let i = 1; i < f.length - 1; i++) for (const p of [f[0], f[i], f[i + 1]]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); uv.push(p.dot(X), p.dot(Yv)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Hipped (or gabled) roof over an L by D plan. Returns the surface and ridge height. */
export function pitchedRoof(L, D, eave, pitch, { over = .7, gable = false } = {}) {
  const swap = D > L, a = (swap ? D : L) / 2 + over, b = (swap ? L : D) / 2 + over, top = eave + b * pitch, r = gable ? a : Math.max(.01, a - b), q = (x, y, z) => swap ? V(z, y, -x) : V(x, y, z);
  const list = [[q(-a, eave, b), q(a, eave, b), q(r, top, 0), q(-r, top, 0)], [q(a, eave, -b), q(-a, eave, -b), q(-r, top, 0), q(r, top, 0)]];
  if (!gable) list.push([q(a, eave, b), q(a, eave, -b), q(r, top, 0)], [q(-a, eave, -b), q(-a, eave, b), q(-r, top, 0)]);
  return { geometry: faces(list), top, a, b, r, swap };
}
export function membraneHeight(p, peaks, edge) { let y = 3.1; for (const k of peaks) y += k.h * Math.max(0, 1 - Math.hypot(p.x - k.x, p.z - k.z) / k.r) ** 1.7; return y - .35 * Math.min(1, edge); }

/** Collects world-space parts per material and merges each material into one mesh. */
export class Kit {
  constructor(material) { this.material = material; this.parts = new Map(); }
  add(key, geometry, r, x = 0, y = 0, z = 0, ry = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry; if (geometry !== g) geometry.dispose();
    g.rotateY(ry); g.translate(x, y, z); if (r) { g.rotateY(r.angle); g.translate(r.x, 0, r.z); }
    if (!this.parts.has(key)) this.parts.set(key, []); this.parts.get(key).push(g);
  }
  box(key, r, x, y, z, w, h, d, ry = 0) { if (w > 0 && h > 0 && d > 0) this.add(key, metreBox(w, h, d), r, x, y, z, ry); }
  flush(group, cast = {}) {
    for (const [key, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), this.material(key)); list.forEach(g => g.dispose());
      mesh.castShadow = cast[key] ?? !['glass', 'water', 'floor', 'ceiling', 'carpet'].includes(key); mesh.receiveShadow = true; mesh.name = 'mhc ' + key; if (key === 'glass') mesh.renderOrder = 5; group.add(mesh);
    }
    this.parts.clear();
  }
}
/** Aluminium window wall between two local points on a wall running along X. */
function glazing(kit, r, x0, x1, z, y0, y1, bay = 1.45, transom = 2.4, glass = 'glass') {
  const w = x1 - x0, n = Math.max(1, Math.round(w / bay)), h = y1 - y0, t = .075;
  kit.box(glass, r, (x0 + x1) / 2, (y0 + y1) / 2, z, w, h, .02);
  for (let i = 0; i <= n; i++) kit.box('frame', r, x0 + i * w / n, (y0 + y1) / 2, z, t, h, .11);
  for (const y of [y0 + t / 2, y0 + transom, y1 - t / 2]) if (y < y1) kit.box('frame', r, (x0 + x1) / 2, y, z, w, t, .11);
}
const turned = (r, x, z, quarter) => { const p = toWorld(r, x, z), ex = quarter ? -r.ez : r.ex, ez = quarter ? r.ex : r.ez; return { ...p, ex, ez, angle: Math.atan2(-ez, ex) }; };

function cottage(kit, r, { eave = 2.7, pitch = .46, wall = 'timber', over = .85, gable = false, windows = true, plinth = true } = {}) {
  const roof = pitchedRoof(r.L, r.D, eave, pitch, { over, gable }); kit.add('tile', roof.geometry, r);
  kit.box(wall, r, 0, eave / 2 + .1, 0, r.L, eave, r.D); if (plinth) kit.box('stone', r, 0, .28, 0, r.L + .1, .56, r.D + .1);
  // White fascia board and gutter below the tiles, as photographed.
  for (const s of [-1, 1]) { kit.box('white', r, 0, eave - .07, s * (r.D / 2 + over), r.L + over * 2 + .05, .22, .05); kit.box('white', r, s * (r.L / 2 + over), eave - .07, 0, .05, .22, r.D + over * 2 + .05); }
  kit.box('white', r, 0, eave - .1, 0, r.L + over * 2 - .1, .04, r.D + over * 2 - .1);
  // Ridge and hip capping.
  const cap = (a, b) => { const d = b.clone().sub(a), len = d.length(), g = new THREE.CylinderGeometry(.12, .12, len, 7), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.applyMatrix4(m); const c = a.clone().add(b).multiplyScalar(.5); kit.add('tile', g, r, c.x, c.y, c.z); };
  const q = (x, y, z) => roof.swap ? V(z, y, -x) : V(x, y, z); cap(q(-roof.r, roof.top, 0), q(roof.r, roof.top, 0));
  if (!gable) for (const s of [-1, 1]) for (const t of [-1, 1]) cap(q(s * roof.a, eave, t * roof.b), q(s * roof.r, roof.top, 0));
  if (windows) for (const quarter of [0, 1]) {
    const len = quarter ? r.D : r.L, off = (quarter ? r.L : r.D) / 2 + .03, n = Math.floor(len / 3.4);
    for (const s of [-1, 1]) { const f = turned(r, quarter ? -s * off : 0, quarter ? 0 : s * off, quarter); for (let i = 0; i < n; i++) { const x = (i + .5) * len / n - len / 2; kit.box('frame', f, x, 1.62, 0, 1.75, 1.35, .10); for (const k of [-.41, .41]) kit.box('glassdark', f, x + k, 1.62, 0, .74, 1.2, .14); } }
  }
  return roof.top;
}

function signTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 2048; c.height = 430; const g = c.getContext('2d');
  g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, 2048, 430); g.fillStyle = '#26282b'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 150px "Helvetica Neue", Arial, sans-serif'; g.fillText('MAMLAKA HILL CHAPEL', 1024, 142, 1840); g.fillRect(190, 246, 1668, 10);
  g.font = '600 112px "Helvetica Neue", Arial, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '26px'; g.fillText('RUAKA', 1024, 340);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function screenTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 576);
  a.addColorStop(0, '#07143a'); a.addColorStop(.55, '#1c56b8'); a.addColorStop(1, '#0a2a5e'); g.fillStyle = a; g.fillRect(0, 0, 1024, 576);
  const b = g.createRadialGradient(512, 250, 10, 512, 250, 460); b.addColorStop(0, 'rgba(190,225,255,.75)'); b.addColorStop(1, 'rgba(190,225,255,0)'); g.fillStyle = b; g.fillRect(0, 0, 1024, 576);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 92px "Helvetica Neue", Arial, sans-serif'; g.fillText('KARIBU', 512, 290); g.font = '500 40px "Helvetica Neue", Arial, sans-serif'; g.fillText('Sunday services · 9 am & 12 noon', 512, 362);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function instanced(group, geometry, material, items, name) {
  const m = new THREE.InstancedMesh(geometry, material, items.length), o = new THREE.Object3D();
  items.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(0, p.angle || 0, 0); o.scale.setScalar(p.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = true; m.name = name; m.computeBoundingSphere(); group.add(m); return m;
}
function coloured(parts) {
  const out = parts.map(([g, c]) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; });
  return mergeGeometries(out);
}
const at = (g, x, y, z) => g.translate(x, y, z);

function auditorium(kit, group) {
  const r = rects.auditorium, { L, D } = r, { floor: fl, partition } = hallLayout, eave = 4.7, rise = 3.5, top = eave + rise, bays = 10, wall = .1;
  // White clear-span roof with a slight valance, and its lit underside.
  const slab = (key, lift, grow) => kit.add(key, faces([[V(-L / 2 - grow, eave + lift, D / 2 + grow), V(L / 2 + grow, eave + lift, D / 2 + grow), V(L / 2 + grow, top + lift, 0), V(-L / 2 - grow, top + lift, 0)], [V(L / 2 + grow, eave + lift, -D / 2 - grow), V(-L / 2 - grow, eave + lift, -D / 2 - grow), V(-L / 2 - grow, top + lift, 0), V(L / 2 + grow, top + lift, 0)]]), r);
  slab('membrane', .16, .35); slab('ceiling', -.04, 0);
  for (const s of [-1, 1]) {
    kit.box('white', r, 0, eave - .05, s * (D / 2 + .32), L + .7, .55, .08);
    const x = s * (L / 2 + .02); kit.add('white', faces([[V(x, eave - .25, D / 2), V(x, eave - .25, -D / 2), V(x, eave + .12, -D / 2), V(x, top + .12, 0), V(x, eave + .12, D / 2)]]), r);
    kit.add('white', faces([[V(x, eave - .25, -D / 2), V(x, eave - .25, D / 2), V(x, eave + .12, D / 2), V(x, top + .12, 0), V(x, eave + .12, -D / 2)]]), r);
  }
  // Portal frames, glazed bays and curtains.
  const slope = Math.atan2(rise, D / 2), rafter = Math.hypot(rise, D / 2);
  for (let i = 0; i <= bays; i++) {
    const x = -L / 2 + i * L / bays;
    for (const s of [-1, 1]) {
      kit.box('frame', r, x, eave / 2, s * (D / 2 - .14), .20, eave, .28);
      const g = metreBox(.18, .26, rafter); g.rotateX(s * slope); kit.add('frame', g, r, x, (eave + top) / 2 - .24, s * D / 4);
      if (i % 2 === 1) kit.box('drape', r, x, eave / 2, s * (D / 2 - .42), .75, eave - .2, .22);
    }
  }
  for (const s of [-1, 1]) { glazing(kit, r, -L / 2, L / 2, s * (D / 2 - wall), fl, eave, L / 40, 2.4); kit.box('concrete', r, 0, fl / 2, s * (D / 2 - .1), L + .1, fl, .3); }
  const east = turned(r, L / 2 - wall, 0, 1), west = turned(r, -L / 2 + wall, 0, 1);
  // East end: glazed, towards the canopy and courtyard. West end: glazed,
  // with a full-width glazed partition in front of a side room, as photographed.
  glazing(kit, east, -D / 2, D / 2, 0, fl, eave - .1, 1.5, 2.4);
  glazing(kit, west, -D / 2, D / 2, 0, fl, eave - .1, 1.5, 2.4);
  const room = turned(r, -L / 2 + partition, 0, 1); kit.box('white', room, 0, fl + .45, 0, D - .6, .9, .1); glazing(kit, room, -D / 2 + .3, D / 2 - .3, 0, fl + .9, 3.5, 1.9, 9); kit.box('white', room, 0, (3.5 + eave) / 2, 0, D - .6, eave - 3.5, .1);
  kit.box('white', room, D / 2 - 1.6, fl + 1.1, .02, 1.1, 2.2, .14);
  kit.box('floor', r, 0, fl - .05, 0, L, .1, D);
  // The stage stands against the north long wall, straight ahead of the main
  // entrance, with the pool terrace behind that wall. Frame q has its origin on
  // the entrance axis, +X towards the stage and +Z along the hall to the east.
  const axis = toLocal(r, rects.portico).x, o = toWorld(r, axis, 0), q = { ...o, ex: r.ez, ez: -r.ex, angle: Math.atan2(r.ex, r.ez) };
  const sx = D / 2 - 4.6, up = fl - .18;
  kit.box('black', q, sx, up + .62, 0, 8, .92, 17); kit.box('carpet', q, sx, up + 1.095, 0, 8, .03, 17);
  kit.box('black', q, D / 2 - .55, 2.7, 0, .12, 3.9, 19);
  const screen = new THREE.MeshBasicMaterial({ color: 0xffffff, map: screenTexture(), toneMapped: true }); if (!screen.map) screen.color.set(0x1c56b8);
  for (const [z, w, h] of [[0, 5.2, 2.92], [-6.2, 2.9, 1.63], [6.2, 2.9, 1.63]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screen), p = toWorld(q, D / 2 - .66, z); m.position.set(p.x, 3.15, p.z); m.rotation.y = q.angle - Math.PI / 2; group.add(m); }
  for (const x of [sx - 3.4]) { for (const y of [4.75, 5.1]) for (const d of [-.17, .17]) kit.box('frame', q, x + d, y, 0, .05, .05, 17); for (let z = -8.3; z < 8.4; z += .55) { const g = metreBox(.03, .62, .03); g.rotateX(.95 * (Math.round(z / .55) % 2 ? 1 : -1)); kit.add('frame', g, q, x, 4.92, z); } for (const z of [-8.4, 8.4]) kit.box('frame', q, x, 2.6, z, .3, 5.1, .3); for (let z = -7; z <= 7; z += 2) kit.box('black', q, x, 4.5, z, .28, .36, .28); }
  for (const z of [-5.4, -2.2, 2.2, 5.4]) { const g = metreBox(.7, .42, 1.05); g.rotateZ(.5); kit.add('black', g, q, sx - 3.4, up + 1.32, z); }
  for (const z of [-9.8, 9.8]) for (let k = 0; k < 4; k++) kit.box('black', q, sx - 3.2, up + 2.7 + k * .42, z, .7, .38, 1.1);
  kit.box('dark', q, sx - 2.4, up + 1.65, 1.2, .5, 1.1, .7);
  // Banquet chairs with gold frames and red covers, as photographed.
  const chair = coloured([[at(new THREE.BoxGeometry(.44, .07, .43), 0, .46, 0), 0xb1141f], [at(new THREE.BoxGeometry(.05, .46, .41), .21, .74, 0), 0xb1141f], [at(new THREE.BoxGeometry(.035, .06, .43), .22, .97, 0), 0xc79a3a],
    ...[-1, 1].flatMap(a => [[at(new THREE.BoxGeometry(.03, .46, .03), -.19, .22, a * .19), 0xc79a3a], [at(new THREE.BoxGeometry(.03, .95, .03), .2, .47, a * .205), 0xc79a3a]])]);
  // Rows run along the hall and face the stage. The centre aisle continues the
  // line of the main entrance; the row count and side aisles are indicative.
  const seats = [], z0 = -L / 2 + partition + 1.6 - axis, z1 = L / 2 - 1.6 - axis;
  for (let row = 0; row < 31; row++) { const x = sx - 7.0 - row * .98; if (x < -D / 2 + 2.8) break; for (let z = z0; z <= z1; z += .56) { if (Math.abs(z) < 1.1 || Math.abs(Math.abs(z) - 9.6) < .75) continue; seats.push({ ...toWorld(q, x, z), y: fl, angle: q.angle + Math.PI }); } }
  const cover = enhance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: 0x3a0a08, emissiveIntensity: .5 }), 'plain'); instanced(group, chair, cover, seats, 'auditorium chairs');

  // Stone front range: lower flat-roofed strips either side of the portico.
  const strip = rects.frontStrip, p = rects.portico, c = toLocal(strip, p).x, h = 4.0, front = strip.D / 2;
  for (const [a, b] of [[-strip.L / 2, c - p.L / 2], [c + p.L / 2, strip.L / 2]]) {
    const w = b - a, m = (a + b) / 2; kit.box('brownroof', strip, m, h, 0, w, .14, strip.D + .2); kit.box('white', strip, m, h - .02, front + .12, w, .32, .07); kit.box('stone', strip, m, .5, front - .1, w, .8, .22);
    const n = Math.max(1, Math.round(w / 4.2)); for (let i = 0; i <= n; i++) kit.box('stone', strip, a + .25 + i * (w - .5) / n, h / 2, front - .1, .5, h, .34);
    for (let i = 0; i < n; i++) { const s = (w - .5) / n; glazing(kit, strip, a + .5 + i * s, a + i * s + s, front - .1, .9, h - .1, 1.2, 1.7, 'glassdark'); }
  }
  // Portico: two stone piers, deep lintel with the sign, recessed glazing.
  const H = 6.3, open = 3.55, pier = 1.35, W2 = p.L / 2, F = p.D / 2, rec = F - 3.3;
  for (const s of [-1, 1]) { kit.box('stone', p, s * (W2 - pier / 2), H / 2, .4, pier, H, p.D - .8); kit.box('stone', p, s * (W2 - pier - .35), open / 2, rec + .3, .7, open, .6); }
  kit.box('stone', p, 0, (open + H) / 2, F - .3, p.L - pier * 2, H - open, .6); kit.box('stone', p, 0, (open + H) / 2, -F + 1, p.L - pier * 2, H - open, .4);
  kit.box('white', p, 0, open + .04, .4, p.L - pier * 2, .08, p.D - 1.4); kit.box('brownroof', p, 0, H - .35, .4, p.L - .4, .1, p.D - 1.2); kit.box('concrete', p, 0, H + .05, .4, p.L + .16, .12, p.D - .64);
  const w0 = -W2 + pier + .7, w1 = W2 - pier - .7; glazing(kit, p, w0, w1, rec, fl, open, 1.02, 2.15, 'glassdark');
  for (let i = 1; i < 4; i++) { const g = metreBox(.92, .5, .05); g.rotateX(-.5); kit.add('frame', g, p, w0 + (i + .5) * 1.02, 3.0, rec + .16); }
  kit.box('black', p, w1 - 1.1, fl + 1.07, rec + .04, 1.9, 2.14, .06); kit.box('concrete', p, 0, .07, F - 1.4, p.L, .1, 3.8); kit.box('concrete', p, 0, .06, F + .5, p.L + .6, .08, 1);
  // Steps across the full recess, up to the glazed doors. The photograph shows
  // two clear step edges and the door sill; riser height is estimated.
  const { risers, tread, landing } = hallLayout.steps, riser = (fl - .12) / risers, inner = p.L - pier * 2 - .02;
  for (let i = 0; i < risers; i++) { const top = .12 + riser * (i + 1), run = landing + tread * (risers - 1 - i); kit.box('step', p, 0, top - riser / 2, rec + run / 2, inner, riser, run); kit.box('nosing', p, 0, top + .004, rec + run - .03, inner, .012, .06); }
  const tex = signTexture(), sign = new THREE.Mesh(new THREE.BoxGeometry(p.L - 1.5, 1.86, .14), [0, 1, 2, 3, 5, 5].map((_, i) => enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5, map: i === 4 ? tex : null }), 'plain'))), sp = toWorld(p, 0, F + .07);
  sign.position.set(sp.x, open + 1.55, sp.z); sign.rotation.y = p.angle; sign.castShadow = sign.receiveShadow = true; sign.name = 'entrance sign'; group.add(sign);
  for (const s of [-1, 1]) { const q = toWorld(p, s * (W2 - .4), F + .7); kit.add('dark', new THREE.CylinderGeometry(.24, .17, .4, 14), null, q.x, .38, q.z); }
  // East side range towards the courtyard.
  const e = rects.eastStrip; kit.box('brownroof', e, 0, 3.6, 0, e.L + .3, .14, e.D + .2); for (const s of [-1, 0, 1]) kit.box('stone', e, e.L / 2 - .2, 1.8, s * (e.D / 2 - .3), .4, 3.6, .5); kit.box('white', e, e.L / 2 + .12, 3.55, 0, .06, .3, e.D);
}

function canopy(kit) {
  const outline = polygons.canopy, peaks = points.canopyPeaks.map((p, i) => ({ ...p, h: i ? 4.1 : 3.3, r: i ? 13.5 : 9 })), contour = outline.map(p => new THREE.Vector2(p.x, p.z));
  const edge = p => { let best = 1e9; outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length], dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k)); }); return best; };
  let tris = THREE.ShapeUtils.triangulateShape(contour, []).map(t => t.map(i => outline[i]));
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  for (let i = 0; i < 5; i++) tris = tris.flatMap(([a, b, c]) => { const d = mid(a, b), e = mid(b, c), f = mid(c, a); return [[a, d, f], [d, b, e], [f, e, c], [d, e, f]]; });
  const h = p => membraneHeight(p, peaks, edge(p)), e = .05, position = [], normal = [], uv = [], n = V(0, 1, 0);
  for (const t of tris) { const up = (t[1].x - t[0].x) * (t[2].z - t[0].z) - (t[2].x - t[0].x) * (t[1].z - t[0].z) < 0; for (const p of up ? t : [t[0], t[2], t[1]]) { position.push(p.x, h(p), p.z); n.set(h({ x: p.x - e, z: p.z }) - h({ x: p.x + e, z: p.z }), 2 * e, h({ x: p.x, z: p.z - e }) - h({ x: p.x, z: p.z + e })).normalize(); normal.push(n.x, n.y, n.z); uv.push(p.x, p.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); kit.add('membrane', g, null);
  for (const p of peaks) { const y = h(p); kit.add('frame', new THREE.CylinderGeometry(.11, .13, y, 14), null, p.x, y / 2, p.z); kit.add('frame', new THREE.CylinderGeometry(.42, .55, .22, 18, 1, true), null, p.x, y - .02, p.z); }
  for (const p of outline) { const y = h(p); kit.add('frame', new THREE.CylinderGeometry(.06, .07, y, 10), null, p.x, y / 2, p.z); }
  outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length], pts = []; for (let k = 0; k <= 8; k++) { const q = { x: a.x + (b.x - a.x) * k / 8, z: a.z + (b.z - a.z) * k / 8 }; pts.push(V(q.x, h(q), q.z)); } kit.add('white', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .045, 5), null); });
}

function poolside(kit, group, addSlab) {
  addSlab('white', polygons.pool, 1.13, .20, 14); addSlab('water', polygons.pool, 1, .235); addSlab('white', polygons.splash, 1.25, .20); addSlab('water', polygons.splash, 1, .235);
  const s = rects.solar; kit.box('stone', s, 0, 1.7, 0, s.L - .8, 3.3, s.D - .8); glazing(kit, s, -s.L / 2 + .8, s.L / 2 - .8, s.D / 2 - .36, .4, 3, 1.4, 2.2, 'glassdark');
  kit.add('greyroof', pitchedRoof(s.L, s.D, 3.35, .16, { over: .3, gable: true }).geometry, s);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const g = metreBox(1.62, .05, 1.0); g.rotateX(-Math.atan(.16)); kit.add('solar', g, s, -s.L / 2 + 2.1 + i * 1.72, 3.35 + (1.35 + j * 1.05) * .16 + .1, -s.D / 2 + 1.05 + j * 1.05); }
  for (const s1 of [-1]) { const g = metreBox(s.L, .03, 2.6); g.rotateX(Math.atan(.16)); kit.add('blueroof', g, s, 0, 3.35 + .26, s.D / 2 - 1.2); }
  const lean = (key, k) => { const q = rects[k]; for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box('wood', q, a * (q.L / 2 - .2), 1.4, b * (q.D / 2 - .2), .16, 2.8, .16); kit.box('cream', q, 0, 1.35, -q.D / 2 + .3, q.L - .3, 2.6, .18); kit.box(key, q, 0, 2.86, 0, q.L, .1, q.D); kit.box('white', q, 0, 2.8, q.D / 2, q.L, .2, .05); };
  lean('greyroof', 'poolGrey'); lean('greenroof', 'poolGreen'); cottage(kit, rects.poolRed, { eave: 2.6, wall: 'cream', over: .3, gable: true });
  // Terrace tables and parasols; positions near the small tables visible overhead.
  const random = seededRandom(71), r = rects.solar, spots = []; for (let i = 0; i < 9; i++) spots.push(toWorld(r, -r.L / 2 + 5 + (i % 3) * 3 + random(), r.D / 2 + 2.4 + Math.floor(i / 3) * 2.3 + random() * .8));
  const set = coloured([[at(new THREE.CylinderGeometry(.42, .42, .05, 16), 0, .74, 0), 0x5b3a26], [at(new THREE.CylinderGeometry(.04, .04, .74, 8), 0, .37, 0), 0x2a2a2a], ...[0, 1, 2, 3].map(k => [at(new THREE.BoxGeometry(.4, .46, .4), Math.cos(k * 1.57) * .82, .23, Math.sin(k * 1.57) * .82), 0x6d4a31])]);
  instanced(group, set, enhance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), 'plain'), spots.map(p => ({ ...p, y: .17, angle: random() * 3 })), 'terrace tables');
}

function tiledBuildings(kit) {
  const main = { eave: 3.5, wall: 'cream', over: .9 };
  cottage(kit, rects.hall, { ...main, eave: 3.7, pitch: .34 });
  // Raised upper roof with a glazed band below it.
  const u = rects.hallUpper; kit.box('cream', u, 0, 6.0, 0, u.L - 1.4, 2.4, u.D - 1.4); for (const s of [-1, 1]) glazing(kit, u, -u.L / 2 + .9, u.L / 2 - .9, s * (u.D / 2 - .68), 6.3, 7.1, 1.3, 9, 'glassdark');
  cottage(kit, u, { eave: 7.2, pitch: .40, over: .5, windows: false, plinth: false, wall: 'cream' });
  cottage(kit, rects.northWing, main); cottage(kit, rects.westWing, main); cottage(kit, rects.midWing, { ...main, pitch: .5 }); cottage(kit, rects.eastWing, main);
  cottage(kit, rects.porchUpper, { eave: 3.0, wall: 'stone', gable: true, over: .5 }); cottage(kit, rects.porchLower, { eave: 2.7, wall: 'stone', gable: true, over: .5 });
  cottage(kit, rects.timberWest, { eave: 2.7 }); cottage(kit, rects.timberNorth, { eave: 2.7 });
  cottage(kit, rects.serviceA, { eave: 2.8, wall: 'cream', gable: true, over: .4 }); cottage(kit, rects.serviceB, { eave: 2.8, wall: 'cream', gable: true, over: .4 }); cottage(kit, rects.gatehouse, { eave: 2.6, wall: 'stone', over: .4 });
  cottage(kit, rects.lotRed, { eave: 2.7, wall: 'cream', over: .3 }); cottage(kit, rects.lotBrown, { eave: 2.7, wall: 'timber', over: .3 });
  const w = rects.lotWhite; kit.box('white', w, 0, 1.6, 0, w.L, 3.1, w.D);
  // Round walled patio at the east end.
  const c = points.patio[0]; const ring = new THREE.LatheGeometry([[3.7, 0], [3.95, 0], [3.95, 1.05], [3.7, 1.05], [3.7, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 40); kit.add('white', ring, null, c.x, .1, c.z); kit.add('brick', new THREE.CylinderGeometry(3.72, 3.72, .08, 40), null, c.x, .18, c.z);
}
function perimeter(kit, wall) {
  for (let i = 1; i < wall.length; i++) { const a = wall[i - 1], b = wall[i], len = Math.hypot(b.x - a.x, b.z - a.z), f = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, angle: Math.atan2(-(b.z - a.z), b.x - a.x) }; kit.box('stone', f, 0, 1.1, 0, len, 2.2, .22); kit.box('concrete', f, 0, 2.25, 0, len, .1, .34); for (let x = -len / 2; x <= len / 2; x += 3) kit.box('stone', f, x, 1.2, 0, .36, 2.4, .36); }
}
/** Palms with arching fronds, as seen around the courtyard. */
export function addPalms(group, list, material) {
  const random = seededRandom(17), trunks = [], fronds = [];
  const leaf = new THREE.PlaneGeometry(.95, 3.1, 6, 9), p = leaf.attributes.position; leaf.translate(0, 1.55, 0);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), k = y / 3.1; p.setXYZ(i, x * Math.sin(Math.min(1, k * 1.2 + .12) * 2.7), y * (1 - .22 * k), -1.55 * k * k - Math.abs(x) * .45); } leaf.computeVertexNormals();
  for (const q of list) { const h = 3.2 + random() * 2.6; trunks.push({ ...q, h }); for (let k = 0; k < 17; k++) fronds.push({ x: q.x, y: h, z: q.z, a: k * 2.4 + random() * .4, tilt: .2 + (k / 17) * 1.0, s: .8 + random() * .35 }); }
  const o = new THREE.Object3D(), bark = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, .20, 1, 10), enhance(new THREE.MeshStandardMaterial({ color: 0x8a7a63, roughness: 1 }), 'weather'), trunks.length);
  trunks.forEach((t, i) => { o.position.set(t.x, t.h / 2, t.z); o.rotation.set(0, 0, 0); o.scale.set(1, t.h, 1); o.updateMatrix(); bark.setMatrixAt(i, o.matrix); });
  const crown = new THREE.InstancedMesh(leaf, material, fronds.length), c = new THREE.Color(); o.rotation.order = 'YXZ';
  fronds.forEach((f, i) => { o.position.set(f.x, f.y, f.z); o.rotation.set(-f.tilt, f.a, 0); o.scale.setScalar(f.s); o.updateMatrix(); crown.setMatrixAt(i, o.matrix); crown.setColorAt(i, c.setHSL(.235 + random() * .04, .42, .20 + random() * .09)); });
  for (const m of [bark, crown]) { m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'palms'; group.add(m); }
}
export function palmMaterial() {
  const [map] = texture(128, (u, v) => [0, 0, 0, 0]), d = map.image.data; // feather-cut leaflets
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4, u = Math.abs(x - 63.5) / 63.5, slot = (y + u * 26) % 7, on = u < .05 || slot < 4.4; d[i] = d[i + 1] = d[i + 2] = u < .05 ? 235 : 190 + slot * 12; d[i + 3] = on ? 255 : 0; }
  map.needsUpdate = true; return enhance(new THREE.MeshStandardMaterial({ map, alphaTest: .4, side: THREE.DoubleSide, roughness: .6 }), 'plain');
}
/** Build the whole compound into `group`. `addSlab(key, polygon, scale, y)` lays flat surfaces. */
export function buildCompound(group, material, wall) {
  const kit = new Kit(material);
  const addSlab = (key, pts, scale = 1, y = .1) => {
    const c = pts.reduce((s, p) => ({ x: s.x + p.x / pts.length, z: s.z + p.z / pts.length }), { x: 0, z: 0 }), curve = pts.length > 8 && (key === 'water' || key === 'white') ? new THREE.CatmullRomCurve3(pts.map(p => V(p.x, 0, p.z)), true).getPoints(64).slice(0, -1) : pts;
    const g = new THREE.ShapeGeometry(new THREE.Shape(curve.map(p => new THREE.Vector2(c.x + (p.x - c.x) * scale, -(c.z + (p.z - c.z) * scale))))).rotateX(-Math.PI / 2); kit.add(key, g, null, 0, y, 0);
  };
  const d = rects.driveway; addSlab('brick', polygons.deck, 1, .115); addSlab('brick', polygons.court, 1, .11); addSlab('brick', polygons.yard, 1, .105); addSlab('brick', polygons.eastPatio, 1, .12);
  for (const s of [-1, 1]) kit.box('grasspaver', d, s * d.L / 4, .09, 0, d.L / 2 - .25, .06, d.D); for (const s of [-1, 1]) kit.box('concrete', d, s * d.L / 2, .11, 0, .2, .12, d.D);
  auditorium(kit, group); canopy(kit); poolside(kit, group, addSlab); tiledBuildings(kit); perimeter(kit, wall); kit.flush(group);
  return group;
}
