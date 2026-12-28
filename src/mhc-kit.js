// Geometry helpers shared by the Mamlaka Hill Chapel model.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toWorld } from './mhc-data.js';

// ------------------------------------------------------------- geometry
const X = new THREE.Vector3(), Yv = new THREE.Vector3();
export function metreBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = f * 4; k < f * 4 + 4; k++) uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  return g;
}
/** Roof faces from corner loops. v runs up the slope so tile courses lie level. */
export function faces(list) {
  const position = [], normal = [], uv = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const f of list) {
    a.subVectors(f[1], f[0]); b.subVectors(f[2], f[0]); n.crossVectors(a, b).normalize();
    X.set(n.z, 0, -n.x); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Yv.crossVectors(n, X);
    for (let i = 1; i < f.length - 1; i++) for (const p of [f[0], f[i], f[i + 1]]) { position.push(p.x, p.y, p.z); normal.push(n.x, n.y, n.z); uv.push(p.dot(X), p.dot(Yv)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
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
export function glazing(kit, r, x0, x1, z, y0, y1, bay = 1.45, transom = 2.4, glass = 'glass') {
  const w = x1 - x0, n = Math.max(1, Math.round(w / bay)), h = y1 - y0, t = .075;
  kit.box(glass, r, (x0 + x1) / 2, (y0 + y1) / 2, z, w, h, .02);
  for (let i = 0; i <= n; i++) kit.box('frame', r, x0 + i * w / n, (y0 + y1) / 2, z, t, h, .11);
  for (const y of [y0 + t / 2, y0 + transom, y1 - t / 2]) if (y < y1) kit.box('frame', r, (x0 + x1) / 2, y, z, w, t, .11);
}
export const turned = (r, x, z, quarter) => { const p = toWorld(r, x, z), ex = quarter ? -r.ez : r.ex, ez = quarter ? r.ex : r.ez; return { ...p, ex, ez, angle: Math.atan2(-ez, ex) }; };

export function instanced(group, geometry, material, items, name) {
  const m = new THREE.InstancedMesh(geometry, material, items.length), o = new THREE.Object3D();
  items.forEach((p, i) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(0, p.angle || 0, 0); o.scale.setScalar(p.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = m.receiveShadow = true; m.name = name; m.computeBoundingSphere(); group.add(m); return m;
}
export function coloured(parts) {
  const out = parts.map(([g, c]) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; });
  return mergeGeometries(out);
}
export const at = (g, x, y, z) => g.translate(x, y, z);
