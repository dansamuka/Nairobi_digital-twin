// Road drawing that understands junctions. Bends are rounded, corners get a
// curved kerb line, and paint stops where another carriageway crosses it.
// Centre lines are mapped; corner radii, give-way lines and zebra stripes are
// typical street dimensions, not measurements.
import * as THREE from 'three';

const key = p => Math.round(p.x * 4) + ',' + Math.round(p.z * 4), hyp = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
const same = (a, b) => key(a) === key(b);

/** Replace each sharp vertex with a short curve. The line moves by under a metre. */
export function roundRoute(route, cut = 8) {
  const pts = route.filter((p, i) => !i || hyp(p, route[i - 1]) > .05), closed = pts.length > 3 && same(pts[0], pts.at(-1)), n = pts.length, out = [];
  if (n < 3) return pts;
  const bend = (a, b, c) => {
    const l = hyp(a, b), m = hyp(b, c), turn = Math.acos(Math.max(-1, Math.min(1, ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / (l * m || 1))));
    if (turn < .03) return [b];
    const t = Math.min(cut, l * .48, m * .48), s = { x: b.x + (a.x - b.x) * t / l, z: b.z + (a.z - b.z) * t / l }, e = { x: b.x + (c.x - b.x) * t / m, z: b.z + (c.z - b.z) * t / m }, k = Math.max(3, Math.ceil(turn * 7));
    return Array.from({ length: k + 1 }, (_, i) => { const q = i / k, r = 1 - q; return { ...b, x: r * r * s.x + 2 * r * q * b.x + q * q * e.x, z: r * r * s.z + 2 * r * q * b.z + q * q * e.z }; });
  };
  if (closed) { for (let i = 0; i < n - 1; i++) out.push(...bend(pts[i ? i - 1 : n - 2], pts[i], pts[i + 1])); out.push({ ...out[0] }); }
  else { out.push(pts[0]); for (let i = 1; i < n - 1; i++) out.push(...bend(pts[i - 1], pts[i], pts[i + 1])); out.push(pts[n - 1]); }
  return out.filter((p, i) => !i || hyp(p, out[i - 1]) > .05);
}

/** Join mapped ways that continue one another, so paint and bends run through. */
export function joinRoads(roads) {
  const left = roads.map(r => ({ ...r, route: r.route.slice() })), out = [], like = (a, b) => a.name && a.name === b.name && a.width === b.width && !!a.oneway === !!b.oneway && a.lanes === b.lanes && !!a.painted === !!b.painted;
  const straight = (a, b, c) => { const l = hyp(a, b) * hyp(b, c) || 1; return ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / l > .5; };
  while (left.length) {
    const r = left.shift(); let grown = true;
    while (grown && !(r.route.length > 3 && same(r.route[0], r.route.at(-1)))) {
      grown = false;
      for (let i = 0; i < left.length; i++) {
        const o = left[i]; if (!like(r, o)) continue; let q = o.route;
        if (!r.oneway && !same(q[0], r.route.at(-1)) && (same(q.at(-1), r.route.at(-1)) || same(q[0], r.route[0]))) q = q.slice().reverse();
        if (same(q[0], r.route.at(-1)) && straight(r.route.at(-2), q[0], q[1])) r.route.push(...q.slice(1));
        else if (same(q.at(-1), r.route[0]) && straight(q.at(-2), r.route[0], r.route[1])) r.route.unshift(...q.slice(0, -1));
        else continue;
        left.splice(i, 1); grown = true; break;
      }
    }
    out.push(r);
  }
  return out;
}

/** Fast lookup of which carriageways cover a point. */
export class RoadIndex {
  constructor(roads, cell = 18) {
    this.cell = cell; this.map = new Map(); this.roads = roads;
    roads.forEach((r, road) => { const reach = r.width / 2 + 9; const n = r.route.length - 1, loop = same(r.route[0], r.route[n]); for (let i = 1; i <= n; i++) { const a = r.route[i - 1], b = r.route[i], ends = loop ? 0 : (i === 1 ? 1 : 0) + (i === n ? 2 : 0);
      for (let x = Math.floor((Math.min(a.x, b.x) - reach) / cell); x <= Math.floor((Math.max(a.x, b.x) + reach) / cell); x++) for (let z = Math.floor((Math.min(a.z, b.z) - reach) / cell); z <= Math.floor((Math.max(a.z, b.z) + reach) / cell); z++) { const k = x + ',' + z; if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push([a, b, road, ends]); } } });
  }
  near(p) { return this.map.get(Math.floor(p.x / this.cell) + ',' + Math.floor(p.z / this.cell)) || []; }
  /** Distance outside each nearby carriageway (negative inside), nearest first, with the direction away from it. */
  field(p) {
    const best = [], px = p.x, pz = p.z;
    for (const [a, b, road, ends] of this.near(p)) {
      const half = this.roads[road].width / 2, reach = half + 10;
      // Most listed segments are too far away to matter; reject them before any square root.
      if (px < Math.min(a.x, b.x) - reach || px > Math.max(a.x, b.x) + reach || pz < Math.min(a.z, b.z) - reach || pz > Math.max(a.z, b.z) + reach) continue;
      const dx = b.x - a.x, dz = b.z - a.z, along = ((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1), t = along < 0 ? 0 : along > 1 ? 1 : along, x = px - a.x - dx * t, z = pz - a.z - dz * t, q = x * x + z * z;
      if (q > reach * reach) continue;
      const l = Math.sqrt(q), size = Math.sqrt(dx * dx + dz * dz) || 1;
      const past = size * ((ends & 1) && along < 0 ? -along : (ends & 2) && along > 1 ? along - 1 : 0);
      // Roads end almost square, so a wide one does not spill over the far kerb.
      const d = past ? Math.max(Math.abs(x * dz - z * dx) / size - half, past - 1.5) : l - half;
      let old = null; for (const o of best) if (o.road === road) { old = o; break; }
      if (!old) best.push({ d, road, x: x / (l || 1), z: z / (l || 1), past }); else if (d < old.d) { old.d = d; old.x = x / (l || 1); old.z = z / (l || 1); old.past = past; }
    }
    return best.length > 1 ? best.sort((a, b) => a.d - b.d) : best;
  }
  /** True when another road covers the point, by more than `margin` metres. */
  covered(p, self, margin = .3, test = () => true) {
    for (const o of this.field(p)) if (o.road !== self && o.d < -margin && test(this.roads[o.road])) return true;
    return false;
  }
}

/** Blend of nearby road outlines: crossing roads get rounded corners, parallel ones stay apart. */
export function blend(index, p) {
  const near = index.field(p); if (!near.length) return { d: 99, raw: 99, near };
  let d = near[0].d;
  for (let i = 1; i < near.length && near[i].d < 9; i++) {
    const a = near[0], b = near[i], fade = Math.max(0, 1 - Math.max(a.past, b.past) / 3.2); // a road does not push out the kerb beyond its own end
    const wide = Math.min(8.5, (index.roads[a.road].width + index.roads[b.road].width) * .55), k = wide * Math.min(1, Math.abs(a.x * b.z - a.z * b.x) * 1.25) * fade; if (k < .15) continue;
    const h = Math.max(k - Math.abs(d - b.d), 0) / k; d = Math.min(d, b.d) - h * h * k * .25;
  }
  return { d, raw: near[0].d, near };
}
const CELL = .5, PAVED = 2.38;
const cellId = (i, j) => (i + 40000) * 100000 + j + 40000;
/** Made out here so that the test keeps only its cells, not the hundreds of megabytes of blended values beside them. */
const cellTest = marked => p => marked.has(cellId(Math.floor(p.x / CELL), Math.floor(p.z / CELL)));
/** Corner surfaces and outlines around every place where carriageways meet. */
function* junctionShapes(roads, index, obstructed) {
  const marked = new Set(), values = new Map(), id = cellId, tris = [], pavement = [], lines = { paint: [], kerb: [] };
  const value = (i, j) => { const k = id(i, j); let v = values.get(k); if (!v) values.set(k, v = blend(index, { x: i * CELL, z: j * CELL })); return v; };
  for (const [road, r] of roads.entries()) { yield; for (const side of [-1, 1]) for (const p of march(offsetLine(r.route, side * r.width / 2), 1.5)) {
    const own = { x: p.uz, z: -p.ux }; if (!index.field(p).some(o => o.road !== road && o.past < 3.2 && o.d < 6.5 && Math.abs(own.x * o.z - own.z * o.x) > .16)) continue;
    const i = Math.round(p.x / CELL), j = Math.round(p.z / CELL); for (let a = -7; a <= 7; a++) for (let b = -7; b <= 7; b++) marked.add(id(i + a, j + b));
  } }
  let count = 0;
  const segments = { paint: [], kerb: [] };
  for (const k of marked) {
    if (!(++count & 255)) yield;
    const i = Math.floor(k / 100000) - 40000, j = k % 100000 - 40000, corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = corner.map(([a, b]) => value(a, b)), at = corner.map(([a, b]) => ({ x: a * CELL, z: b * CELL }));
    const clip = (poly, level, below) => { const out = []; poly.forEach((p, e) => { const q = poly[(e + 1) % poly.length], a = p.d - level, b = q.d - level, on = below ? a < 0 : a >= 0, next = below ? b < 0 : b >= 0; if (on) out.push(p); if (on !== next) { const t = a / (a - b); out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, d: level }); } }); return out; }, fan = (poly, list) => { for (let q = 2; q < poly.length; q++) list.push([poly[0], poly[q - 1], poly[q]]); };
    const cross = (level, f) => { const out = []; for (let e = 0; e < 4; e++) { const n = (e + 1) % 4, a = v[e].d - level, b = v[n].d - level; if (a < 0 !== b < 0) { const t = a / (a - b); out.push({ x: at[e].x + (at[n].x - at[e].x) * t, z: at[e].z + (at[n].z - at[e].z) * t }); } } return f(out); };
    if (v.some(q => q.d < 0) && v.some(q => q.raw > -.25) && !obstructed(at[0])) {
      fan(clip(at.map((p, e) => ({ ...p, d: v[e].d })), 0, true), tris);
    }
    const nearest = v[0].near.filter(o => o.d < v[0].near[0].d + 1).map(o => roads[o.road]); if (!nearest.length) continue;
    if (nearest.every(r => r.pavement) && v.some(q => q.d > .18) && v.some(q => q.d < PAVED)) fan(clip(clip(at.map((p, e) => ({ ...p, d: v[e].d })), .18, false), PAVED, true), pavement);
    if (nearest.every(r => r.painted)) cross(-.23, p => { if (p.length === 2) segments.paint.push(p); });
    if (nearest.every(r => r.kerb)) cross(.09, p => { if (p.length === 2 && !obstructed(p[0])) segments.kerb.push(p); });
  }
  // Chain the short pieces into lines and take out the grid's stair-steps.
  const tag = p => Math.round(p.x * 200) + ',' + Math.round(p.z * 200);
  for (const name of ['paint', 'kerb']) {
    const ends = new Map(); segments[name].forEach((s, i) => s.forEach(p => { const k = tag(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); })); const used = new Set();
    segments[name].forEach((s, first) => {
      if (used.has(first)) return; used.add(first); let line = [...s];
      for (let pass = 0; pass < 2; pass++) { for (;;) { const k = tag(line.at(-1)), n = ends.get(k)?.find(i => !used.has(i)); if (n === undefined) break; used.add(n); const [a, b] = segments[name][n]; line.push(tag(a) === k ? b : a); } line.reverse(); }
      if (line.length < 5) return; for (let pass = 0; pass < 4; pass++) line = line.map((p, i) => i && i < line.length - 1 ? { x: (line[i - 1].x + 2 * p.x + line[i + 1].x) / 4, z: (line[i - 1].z + 2 * p.z + line[i + 1].z) / 4 } : p);
      const step = line.filter((p, i) => i % 2 === 0 || i === line.length - 1); lines[name].push({ line: step.filter((p, i) => !i || hyp(p, step[i - 1]) > .1) });
    });
  }
  return { tris, pavement, lines, marked: cellTest(marked) };
}

/** Points every `step` metres with direction, for laying paint along a road. */
function march(route, step) {
  const out = []; let next = 0, run = 0;
  for (let i = 1; i < route.length; i++) { const a = route[i - 1], b = route[i], l = hyp(a, b); if (l < 1e-6) continue; const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l; while (next <= run + l) { const t = next - run; out.push({ x: a.x + ux * t, z: a.z + uz * t, ux, uz, d: next }); next += step; } run += l; }
  return out;
}
export function offsetLine(route, offset) {
  return route.map((p, i) => { const a = route[Math.max(0, i - 1)], b = route[Math.min(route.length - 1, i + 1)], l = hyp(a, b) || 1; return { ...p, x: p.x + (b.z - a.z) / l * offset, z: p.z - (b.x - a.x) / l * offset }; });
}

/** Run a job written in steps to its end. */
export const finish = job => { let s; do s = job.next(); while (!s.done); return s.value; };
export const roadDetails = (...a) => finish(roadDetailSteps(...a));
export function* roadDetailSteps(input, { obstructed = () => false } = {}) {
  const roads = joinRoads(input).map(r => ({ ...r, mapped: r.route, route: roundRoute(r.route) })), index = new RoadIndex(roads), nodes = new Map();
  const edges = [], kerbs = [], dashes = [], stops = [];
  roads.forEach((r, road) => {
    const pts = r.mapped, closed = same(pts[0], pts.at(-1)), n = pts.length;
    pts.forEach((p, i) => {
      if (closed && i === n - 1) return; const k = key(p); if (!nodes.has(k)) nodes.set(k, { p, arms: [] });
      for (const step of [-1, 1]) {
        // Direction a few metres along, so tiny mapped segments do not decide the corner.
        let j = i, d = 0; const at = q => closed ? pts[(q + n - 1) % (n - 1)] : pts[q]; while (d < 7 && at(j + step) && Math.abs(j + step - i) < n) { d += hyp(at(j), at(j + step)); j += step; } if (d < 2) continue;
        const e = at(j), l = hyp(p, e) || 1; nodes.get(k).arms.push({ x: (e.x - p.x) / l, z: (e.z - p.z) / l, half: r.width / 2, room: Math.max(d, l), road, r, end: !closed && (i === 0 || i === n - 1), out: step === 1 });
      }
    });
  });
  for (const { p, arms } of nodes.values()) {
    if (arms.length < 3 || new Set(arms.map(a => a.road)).size < 2) continue;
    const list = arms;
    // Give-way line where a painted road ends at this junction.
    for (const a of list) {
      if (!a.end || !a.r.painted || a.r.oneway && a.out) continue; if (list.some(b => b.road !== a.road && b.end && a.x * b.x + a.z * b.z < -.9 && Math.abs(b.half - a.half) < 1.7) && list.length < 4) continue;
      const across = Math.max(...list.filter(b => b.road !== a.road).map(b => { const s = Math.abs(a.x * b.z - a.z * b.x); return s > .35 ? b.half / s : 0; })); if (!across || across > a.room + 6) continue;
      // Traffic keeps left, so a two-way approach is marked on its left half only.
      const d = across + 2.6, span = a.r.oneway ? a.half * 2 - .9 : a.half - .5, shift = a.r.oneway ? 0 : a.half / 2; stops.push({ x: p.x + a.x * d - a.z * shift, z: p.z + a.z * d + a.x * shift, angle: Math.atan2(a.x, a.z), length: span });
    }
  }
  const shapes = yield* junctionShapes(roads, index, obstructed); edges.push(...shapes.lines.paint); kerbs.push(...shapes.lines.kerb);
  const runs = (line, keep, push) => { let from = -1; for (let i = 0; i <= line.length; i++) { const on = i < line.length && keep(line[i]); if (on && from < 0) from = i; else if (!on && from >= 0) { if (i - from > 1) push(line.slice(Math.max(0, from - 1), i + 1)); from = -1; } } };
  for (const [road, r] of roads.entries()) {
    yield;
    const total = r.route.slice(1).reduce((s, p, i) => s + hyp(p, r.route[i]), 0), clear = p => !shapes.marked(p) && !index.covered(p, road);
    for (const side of [-1, 1]) {
      if (r.painted) runs(march(offsetLine(r.route, side * (r.width / 2 - .23)), .8), clear, line => edges.push({ line }));
      if (r.kerb) runs(march(offsetLine(r.route, side * (r.width / 2 + .09)), .8), p => clear(p) && !obstructed(p), line => kerbs.push({ line }));
    }
    const lanes = r.lanes || Math.max(1, Math.round(r.width / 3.2)); if (!r.painted || lanes < 2 || lanes > 8) continue;
    // The wider road keeps its lane lines past a side turning; equal roads both stop.
    const crossed = p => index.covered(p, road, .2, o => o.width >= r.width - .5) || stops.some(q => hyp(p, q) < 3.4);
    for (let j = 1; j < lanes; j++) {
      const line = march(offsetLine(r.route, r.width * (j / lanes - .5)), 1); for (let i = 4; i + 3 < line.length && line[i].d < total - 3; i += 9) { const p = line[i + 1]; if (![line[i], p, line[i + 3]].some(crossed)) dashes.push({ x: p.x, z: p.z, angle: Math.atan2(p.ux, p.uz), length: 3 }); }
    }
  }
  return { roads, corners: shapes.tris, pavement: shapes.pavement, edges, kerbs, dashes, stops, index };
}

/** Flat strip along a line. */
export function strip(line, width, y) {
  const a = offsetLine(line, width / 2), b = offsetLine(line, -width / 2), position = [], uv = [];
  for (let i = 1; i < line.length; i++) for (const q of [a[i - 1], b[i - 1], b[i], a[i - 1], b[i], a[i]]) { position.push(q.x, y, q.z); uv.push(q.x, q.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  if (g.attributes.normal.count && g.attributes.normal.getY(0) < 0) { for (let i = 0; i < position.length; i += 9) for (let k = 0; k < 3; k++) [position[i + 3 + k], position[i + 6 + k]] = [position[i + 6 + k], position[i + 3 + k]]; g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.computeVertexNormals(); }
  return g;
}
/** Low raised kerb: a top face and the two sides. */
export function kerbStrip(line, y0, y1, width = .18) {
  const a = offsetLine(line, width / 2), b = offsetLine(line, -width / 2), position = [], uv = [], quad = (p, q, r, s) => { position.push(...p, ...q, ...r, ...p, ...r, ...s); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }, at = (q, y) => [q.x, y, q.z];
  for (let i = 1; i < line.length; i++) { const [p, q, r, s] = [a[i - 1], b[i - 1], b[i], a[i]]; quad(at(p, y1), at(q, y1), at(r, y1), at(s, y1)); quad(at(q, y1), at(q, y0), at(r, y0), at(r, y1)); quad(at(s, y1), at(s, y0), at(p, y0), at(p, y1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** Corner triangles, with map-aligned texture so they match the roads they join. */
export function cornerSurface(tris, y) {
  const position = [], uv = [];
  for (const [a, b, c] of tris) { const turn = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x); if (Math.abs(turn) > 1e-4) for (const q of turn > 0 ? [a, c, b] : [a, b, c]) { position.push(q.x, y, q.z); uv.push(q.x, q.z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
/** Align a surface's texture to the map, so overlapping roads look continuous. */
export function mapUV(g) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); return g; }
