// Ground levels around Mamlaka Hill Chapel. The chapel stands on a terrace above
// the road, reached by the grand staircase. The rise is worked out from the step
// count; the shape of the bank and how it fades out are estimates, not a survey.
import * as THREE from 'three';
import { rects, toLocal, hallLayout } from './mhc-data.js';

const { stairs, floor } = hallLayout, porch = rects.portico, clamp = v => Math.max(0, Math.min(1, v));
/** Terrace height above the road: all the risers, less the porch and road levels. */
export const TERRACE = stairs.risers * stairs.rise - floor + .14;
// Foot and top of the front bank as depths in front of the portico, west to east.
const FOOT = [[-130, 60], [-60, 36], [-37, 28], [-10, 19.4], [8, 19.2], [33, 10], [71, -2], [105, -10], [154, -23], [210, -37], [249, -53]];
const TOP = [[-130, 0], [-60, 0], [-45, -5], [-38, 3], [-8, 3.3], [7, 3.3], [27, 0], [35, -3], [54, -17], [78, -15], [99, -14], [105, -24], [112, -38], [154, -45], [210, -60], [249, -75]];
const across = (line, x) => { if (x <= line[0][0]) return line[0][1]; for (let i = 1; i < line.length; i++) if (x <= line[i][0]) { const [a, b] = line[i - 1], [c, d] = line[i]; return b + (d - b) * (x - a) / (c - a); } return line.at(-1)[1]; };
export function height(x, z) {
  const l = toLocal(porch, { x, z }), away = Math.hypot(l.x - 45, l.z + 40); if (away > 265) return 0;
  const foot = across(FOOT, l.x), top = across(TOP, l.x), fade = clamp((265 - away) / 130);
  return TERRACE * clamp((foot - l.z) / (foot - top)) * fade * fade * (3 - 2 * fade);
}
/** Depth of riser k (1 at the bottom) in front of the portico centre. */
export const riserAt = k => stairs.top + (stairs.risers - k) * stairs.tread + (k <= stairs.risers / 2 ? stairs.landing - stairs.tread : 0);
/** Height of step k above the terrace. */
export const levelAt = k => floor - (stairs.risers - k) * stairs.rise;
const onStairs = l => Math.abs(l.x) < stairs.width / 2 && l.z > stairs.top - .4 && l.z < riserAt(1);
/** Bare ground, dropped out of sight beneath the staircase. */
export function groundHeight(x, z) {
  const l = toLocal(porch, { x, z }), inside = Math.min(stairs.width / 2 - Math.abs(l.x), l.z - stairs.top + .2, riserAt(1) - .2 - l.z);
  return height(x, z) - 1.4 * clamp(inside / .7);
}
/** The level a person or vehicle stands on. */
export function walkHeight(x, z) {
  const l = toLocal(porch, { x, z }); if (!onStairs(l)) return height(x, z); let k = 0; while (k < stairs.risers && l.z < riserAt(k + 1)) k++; return TERRACE + levelAt(k) - .12;
}

const CENTRE = (() => { const l = { x: 45, z: -40 }, p = porch; return { x: p.x + p.ex * l.x - p.ez * l.z, z: p.z + p.ez * l.x + p.ex * l.z }; })();
const STEPS = { x: porch.x - porch.ez * 11.6, z: porch.z + porch.ex * 11.6 };
function edgeNeedsSplit(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (len < 1.1) return false;
  const gap = p => { const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (len * len)); return Math.hypot(ax + dx * t - p.x, az + dz * t - p.z); };
  if (gap(CENTRE) > 270) return false; if (gap(STEPS) < 10.5) return true;
  const a = groundHeight(ax, az), b = groundHeight(bx, bz), n = Math.min(26, Math.ceil(len / 1.5) + 1);
  for (let i = 1; i < n; i++) { const t = i / n; if (Math.abs(groundHeight(ax + dx * t, az + dz * t) - a - (b - a) * t) > .022) return true; } return false;
}
/** Large triangles near the site are quartered first; far ones stay whole. */
function coarse(t, P) {
  const [a, b, c] = t, x = (a[P] + b[P] + c[P]) / 3, z = (a[P + 2] + b[P + 2] + c[P + 2]) / 3, reach = Math.max(...t.map(v => Math.hypot(v[P] - x, v[P + 2] - z)));
  return reach > 32 && Math.hypot(x - CENTRE.x, z - CENTRE.z) < 270 + reach;
}
/** Thin enough that splitting it again would not improve the surface. */
const sliver = ([a, b, c], P) => Math.abs((b[P] - a[P]) * (c[P + 2] - a[P + 2]) - (c[P] - a[P]) * (b[P + 2] - a[P + 2])) < .12;
/** Split a surface where the ground bends, then lay it over the terrain. */
export function drapeGeometry(source, lift = groundHeight) {
  const g = source.index ? source.toNonIndexed() : source, names = Object.keys(g.attributes), sizes = names.map(n => g.attributes[n].itemSize), stride = sizes.reduce((a, b) => a + b, 0), at = names.map((_, i) => sizes.slice(0, i).reduce((a, b) => a + b, 0));
  const P = at[names.indexOf('position')], N = at[names.indexOf('normal')], out = [], stack = [], count = g.attributes.position.count;
  const vertex = i => { const v = new Array(stride); names.forEach((n, k) => { for (let c = 0; c < sizes[k]; c++) v[at[k] + c] = g.attributes[n].array[i * sizes[k] + c]; }); return v; };
  const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), split = (a, b) => edgeNeedsSplit(a[P], a[P + 2], b[P], b[P + 2]);
  for (let i = 0; i < count; i += 3) {
    stack.push([vertex(i), vertex(i + 1), vertex(i + 2)]);
    while (stack.length) {
      let t = stack.pop(), s = coarse(t, P) ? [true, true, true] : sliver(t, P) ? [] : [split(t[0], t[1]), split(t[1], t[2]), split(t[2], t[0])]; const n = s.filter(Boolean).length;
      if (!n) { for (const v of t) out.push(v.slice()); continue; }
      while (n < 3 && !(s[0] && !s[2])) { t = [t[1], t[2], t[0]]; s = [s[1], s[2], s[0]]; }
      const [a, b, c] = t, d = mid(a, b);
      if (n === 1) stack.push([a, d, c], [d, b, c]); else { const e = mid(b, c); if (n === 2) stack.push([a, d, c], [d, e, c], [d, b, e]); else { const f = mid(c, a); stack.push([a, d, f], [d, b, e], [f, e, c], [d, e, f]); } }
    }
  }
  for (const v of out) { const x = v[P], z = v[P + 2], y = lift(x, z); v[P + 1] += y; if (v[N + 1] > .5) { const e = .4, gx = lift(x + e, z) - lift(x - e, z), gz = lift(x, z + e) - lift(x, z - e), k = Math.hypot(gx, gz, 2 * e), steep = Math.hypot(gx, gz) / (2 * e) > .6; if (!steep) { v[N] = -gx / k; v[N + 1] = 2 * e / k; v[N + 2] = -gz / k; } } }
  const r = new THREE.BufferGeometry(); names.forEach((n, k) => { const array = new Float32Array(out.length * sizes[k]); out.forEach((v, i) => { for (let c = 0; c < sizes[k]; c++) array[i * sizes[k] + c] = v[at[k] + c]; }); r.setAttribute(n, new THREE.BufferAttribute(array, sizes[k])); });
  r.computeBoundingSphere(); if (g !== source) g.dispose(); return r;
}
/** Lift everything in a group: surfaces are draped, instances move as a whole. */
export function drape(group, lift = height) {
  const m = new THREE.Matrix4();
  group.traverse(o => {
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.elements[13] += lift(m.elements[12], m.elements[14]) / o.scale.y; o.setMatrixAt(i, m); } o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); }
    else if (o.isMesh) { const was = o.geometry; o.geometry = drapeGeometry(was); was.dispose(); }
  });
}
