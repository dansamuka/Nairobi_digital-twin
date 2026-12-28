// Parking bays that moving cars use. A bay is reached from the lane beside it by
// one curved path: a car drives in along it, and reverses back out along the
// path of whichever lane it means to leave by. Which bays are in use is illustrative.
import { seededRandom } from './realism.js';

const hyp = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

/** For every piece of road, the next piece on the shortest way to `target`. */
export function directions(segments, target) {
  if (!segments.before) { segments.before = new Map(segments.map(s => [s, []])); for (const s of segments) for (const n of s.next) segments.before.get(n).push(s); }
  const cost = new Map([[target, 0]]), next = new Map([[target, null]]), open = [target];
  while (open.length) {
    let best = 0; for (let i = 1; i < open.length; i++) if (cost.get(open[i]) < cost.get(open[best])) best = i; const s = open.splice(best, 1)[0];
    for (const p of segments.before.get(s)) { const c = cost.get(s) + p.length + (p.link ? p.to.edge.ring && !p.from.edge.ring ? 160 : 3 : 0); if (!cost.has(p) || c < cost.get(p) - 1e-6) { if (!cost.has(p)) open.push(p); cost.set(p, c); next.set(p, s); } }
  }
  next.cost = cost; return next;
}
/** Curve from a lane into a bay, sampled with running length. */
function curveInto(from, u, bay, n, depth) {
  const r = Math.min(depth - .1, 4.4), q = { x: bay.x - n.x * (depth - r), z: bay.z - n.z * (depth - r) }, b = { x: from.x + u.x * r * .6, z: from.z + u.z * r * .6 }, c = { x: q.x - n.x * r * .56, z: q.z - n.z * r * .56 }, points = [];
  for (let i = 0; i <= 22; i++) { const t = i / 22, k = 1 - t; points.push({ x: k * k * k * from.x + 3 * k * k * t * b.x + 3 * k * t * t * c.x + t * t * t * q.x, z: k * k * k * from.z + 3 * k * k * t * b.z + 3 * k * t * t * c.z + t * t * t * q.z }); }
  if (depth - r > .15) points.push({ x: bay.x, z: bay.z }); const cum = [0]; for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + hyp(points[i - 1], points[i]));
  return { points, cum, length: cum.at(-1), start: Math.atan2(u.x, u.z), end: Math.atan2(n.x, n.z) };
}
export function onCurve(c, s) {
  s = Math.max(0, Math.min(c.length, s)); const at = v => { let i = 1; while (i < c.cum.length - 1 && c.cum[i] < v) i++; const a = c.points[i - 1], b = c.points[i], t = (v - c.cum[i - 1]) / (c.cum[i] - c.cum[i - 1] || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; };
  const p = at(s), a = at(Math.max(0, s - .5)), b = at(Math.min(c.length, s + .5)); let angle = s < .25 ? c.start : s > c.length - .25 ? c.end : Math.atan2(b.x - a.x, b.z - a.z);
  // Ease the heading into the lane and the bay so the body never snaps round.
  const mix = (g, h, t) => g + Math.atan2(Math.sin(h - g), Math.cos(h - g)) * t; if (s >= .25 && s < 1) angle = mix(c.start, angle, (s - .25) / .75); else if (s <= c.length - .25 && s > c.length - 1) angle = mix(c.end, angle, (c.length - .25 - s) / .75);
  return { ...p, angle };
}

/** Choose bays among parked-car positions that a car can really drive to and leave. */
export function findBays(segments, placements, { count = 40, random = seededRandom(87) } = {}) {
  const lanes = segments.filter(s => s.edge?.service && s.length > 7), doors = segments.filter(s => s.edge && !s.edge.service && s.edge.entry), exits = segments.filter(s => s.edge && !s.edge.service && !s.edge.choices.some(o => !o.service));
  const out = exits.map(s => directions(segments, s)), cache = new Map(), toward = l => { if (!cache.has(l)) cache.set(l, directions(segments, l)); return cache.get(l); }, found = [];
  const order = placements.map(p => [random(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  for (const p of order) {
    if (found.length >= count) break; if (found.some(b => hyp(b, p) < 6)) continue; const ways = [];
    for (const lane of lanes) {
      let best = null; for (let i = 1; i < lane.points.length; i++) { const a = lane.points[i - 1], b = lane.points[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (l * l); if (t < 0 || t > 1) continue; const q = { x: a.x + dx * t, z: a.z + dz * t }, d = hyp(q, p); if (!best || d < best.d) best = { q, d, s: lane.cum[i - 1] + l * t, u: { x: dx / l, z: dz / l } }; }
      if (!best || best.d < 3.3 || best.d > 6.9) continue; const n = { x: (p.x - best.q.x) / best.d, z: (p.z - best.q.z) / best.d }; if (Math.abs(n.x * Math.sin(p.angle) + n.z * Math.cos(p.angle)) < .93) continue;
      const back = Math.min(best.d - .1, 4.4) * 1.02, s0 = best.s - back; if (s0 < 1.7 || best.s > lane.length - .5) continue;
      const i = Math.max(1, lane.cum.findIndex(c => c >= s0)), a = lane.points[i - 1], b = lane.points[i], t = (s0 - lane.cum[i - 1]) / (lane.cum[i] - lane.cum[i - 1] || 1), from = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, l = hyp(a, b) || 1;
      ways.push({ lane, s: s0, curve: curveInto(from, { x: (b.x - a.x) / l, z: (b.z - a.z) / l }, p, n, best.d) });
    }
    const enter = ways.filter(w => doors.some(d => toward(w.lane).has(d))).map(w => ({ ...w, way: toward(w.lane) })), leave = ways.filter(w => out.some(m => m.has(w.lane))).map(w => ({ ...w, ways: out.filter(m => m.has(w.lane)).sort((a, b) => a.cost.get(w.lane) - b.cost.get(w.lane)) }));
    if (enter.length && leave.length) found.push({ x: p.x, z: p.z, angle: enter[0].curve.end, enter, leave, by: null });
  }
  return found;
}
/** True where a parked car would stand in the path of one using a bay. */
export function inTheWay(bays, p) {
  return bays.some(b => {
    if (hyp(b, p) > 13) return false; if (hyp(b, p) < 1.2) return true; const s = Math.sin(p.angle), c = Math.cos(p.angle);
    return [...b.enter, ...b.leave].some(({ curve }) => { for (let d = 0; d <= curve.length; d += .5) { const q = onCurve(curve, d); for (const k of [-2.2, -1.1, 0, 1.1, 2.2]) for (const w of [-.95, .95]) { const x = q.x + Math.sin(q.angle) * k + Math.cos(q.angle) * w - p.x, z = q.z + Math.cos(q.angle) * k - Math.sin(q.angle) * w - p.z; if (Math.abs(x * s + z * c) < 2.25 && Math.abs(x * c - z * s) < .95) return true; } } return false; });
  });
}
