// Driving on a road network. Every lane and every turn across a junction is a
// path of its own. A driver slows for bends, follows the vehicle in front, and
// may only enter a junction when its turn does not cross one already in use,
// when traffic with priority leaves a gap, and when there is room to leave it.
import { roundRoute, offsetLine } from './junctions.js';
import { seededRandom } from './realism.js';
import { findBays, onCurve } from './parking.js';

const key = p => Math.round(p.x * 4) + ',' + Math.round(p.z * 4), hyp = (a, b) => Math.hypot(b.x - a.x, b.z - a.z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const kinds = { car: { length: 4.3, pace: 1 }, matatu: { length: 5, pace: .94 }, boda: { length: 2, pace: 1.08 } };

function measure(points) { const cum = [0]; for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + hyp(points[i - 1], points[i])); return cum; }
function along(points, cum, s) { let lo = 1, hi = points.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < s) lo = m + 1; else hi = m; } const a = points[lo - 1], b = points[lo], t = (s - cum[lo - 1]) / (cum[lo] - cum[lo - 1] || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
function resample(points, step) { const cum = measure(points), n = Math.max(2, Math.ceil(cum.at(-1) / step)); return Array.from({ length: n + 1 }, (_, i) => along(points, cum, cum.at(-1) * i / n)); }
function slice(points, from, to) { const cum = measure(points), out = [along(points, cum, from)]; points.forEach((p, i) => { if (cum[i] > from + .05 && cum[i] < to - .05) out.push({ x: p.x, z: p.z }); }); out.push(along(points, cum, to)); return out; }
const toLine = (p, line) => { let best = Infinity; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t)); } return best; };

export function buildNetwork(roads) {
  const uses = new Map(), edges = [], outs = new Map(), ins = new Map(), add = (m, k, e) => { if (!m.has(k)) m.set(k, []); m.get(k).push(e); };
  for (const { route } of roads) route.forEach((p, i) => { const k = key(p); if (i && k === key(route[i - 1])) return; uses.set(k, (uses.get(k) || 0) + (i && i < route.length - 1 ? 2 : 1)); });
  const edge = (points, road, lanes, offset) => {
    const e = { id: edges.length, points: roundRoute(points), lanes, offset, from: key(points[0]), to: key(points.at(-1)), name: road.name || '', half: road.width / 2, ring: road.ring ?? /Round ?About/i.test(road.name || ''), service: !!road.service, crowd: 0, feeds: !!road.feeds, speed: road.speed || (/Highway/.test(road.name) ? 12 : /University/.test(road.name) ? 9.5 : 7) };
    e.length = measure(e.points).at(-1); edges.push(e); add(outs, e.from, e); add(ins, e.to, e); return e;
  };
  // `queue` marks a road that is jammed: {gap: metres per vehicle, speed, toward: 'end' | 'start' | undefined for both}.
  const jam = (e, road, back) => { const q = road.queue; if (q && (!q.toward || (q.toward === 'end') !== back)) { e.crowd = q.gap; e.speed = Math.min(e.speed, q.speed); } };
  for (const road of roads) {
    const total = Math.max(1, road.lanes || Math.round(road.width / 3.2)), w = road.width; let run = [road.route[0]];
    for (let i = 1; i < road.route.length; i++) {
      run.push(road.route[i]); if (i < road.route.length - 1 && uses.get(key(road.route[i])) < 3) continue;
      if (key(run[0]) !== key(run.at(-1))) {
        if (road.oneway) jam(edge(run, road, total, l => (l + .5) * w / total - w / 2), road, false);
        else { const each = Math.max(1, Math.floor(total / 2)), offset = l => -w / 2 + (l + .5) * w / 2 / each, a = edge(run, road, each, offset), b = edge([...run].reverse(), road, each, offset); a.twin = b; b.twin = a; jam(a, road, false); jam(b, road, true); } // drive on the left
      }
      run = [road.route[i]];
    }
  }
  const way = (e, end) => { const p = e.points, d = Math.min(e.length, 6), cum = measure(p), a = end ? along(p, cum, e.length - d) : p[0], b = end ? p.at(-1) : along(p, cum, d), l = hyp(a, b) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  for (const e of edges) { e.head = way(e, false); e.tail = way(e, true); }
  const turn = (a, b) => ({ cos: a.tail.x * b.head.x + a.tail.z * b.head.z, side: a.tail.x * b.head.z - a.tail.z * b.head.x });
  for (const e of edges) { e.choices = (outs.get(e.to) || []).filter(o => o !== e.twin && turn(e, o).cos > -.62); e.entry = !e.service && !(ins.get(e.from) || []).some(i => i !== e.twin && !i.service); }

  // Lanes end where the roads they meet begin to overlap them.
  const lead = (e, end) => {
    const k = end ? e.to : e.from, own = end ? { x: -e.tail.x, z: -e.tail.z } : e.head, others = [...(ins.get(k) || []).map(o => [o, { x: -o.tail.x, z: -o.tail.z }]), ...(outs.get(k) || []).map(o => [o, o.head])].filter(([o]) => o !== e && o !== e.twin);
    const limit = Math.min(e.length * .42, 24), cum = measure(e.points); let need = 0;
    for (const [o, d] of others) { const cos = own.x * d.x + own.z * d.z; if (cos < -.93) continue; for (let t = 0; t <= limit; t += 1) if (toLine(along(e.points, cum, end ? e.length - t : t), o.points) < o.half + e.half * .7 + .8) need = Math.max(need, t); }
    return Math.min(limit, need ? need + 1 : others.length ? Math.min(2, limit) : 0);
  };
  const segments = [];
  const segment = (points, more) => {
    const s = { id: segments.length, points, cum: measure(points), users: [], ...more }; s.length = s.cum.at(-1);
    s.limit = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]; if (a === p || b === p) return 99; const u = Math.atan2(p.x - a.x, p.z - a.z), v = Math.atan2(b.x - p.x, b.z - p.z), bend = Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))); return bend < .01 ? 99 : Math.max(2.6, Math.sqrt(2.1 * (hyp(a, p) + hyp(p, b)) / 2 / bend)); });
    s.limit[0] = s.limit[1] ?? 99; s.limit[s.limit.length - 1] = s.limit.at(-2) ?? 99; segments.push(s); return s;
  };
  for (const e of edges) { const a = lead(e, false), b = lead(e, true), centre = resample(slice(e.points, a, e.length - b), 1.5); e.track = Array.from({ length: e.lanes }, (_, l) => segment(offsetLine(centre, -e.offset(l)), { lane: l, edge: e, next: [], into: [] })); }
  const links = [];
  function link(a, b) {
    const p = a.points.at(-1), q = b.points[0], u = a.points.at(-2), v = b.points[1], d = hyp(p, q), l = hyp(u, p) || 1, m = hyp(q, v) || 1, h = d * .39; if (d < .3) { q.x += .3; }
    const c = { x: p.x + (p.x - u.x) / l * h, z: p.z + (p.z - u.z) / l * h }, f = { x: q.x - (v.x - q.x) / m * h, z: q.z - (v.z - q.z) / m * h }, n = Math.max(3, Math.ceil(d));
    const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = 1 - t; return { x: r * r * r * p.x + 3 * r * r * t * c.x + 3 * r * t * t * f.x + t * t * t * q.x, z: r * r * r * p.z + 3 * r * r * t * c.z + 3 * r * t * t * f.z + t * t * t * q.z }; });
    const { cos } = turn(a.edge, b.edge), s = segment(pts, { link: true, from: a, to: b, next: [b], conflicts: new Map(), holders: new Set(), straight: cos > .8 });
    s.priority = a.edge.ring ? 100 : a.edge.speed * 2 + a.edge.half + (cos > .8 ? 6 : 0); a.next.push(s); b.into.push(s); links.push(s);
  }
  for (const e of edges) {
    const n = e.lanes, through = e.choices.filter(o => !o.service || e.service).length;
    for (const a of e.track) {
      for (const o of e.choices) {
        const t = turn(e, o), m = o.lanes, fair = n === 1 ? m - 1 - (m - 1 >> 1) : Math.round(a.lane * (m - 1) / (n - 1));
        const sole = through === 1 && (e.service || !o.service);
        if (sole || t.cos > .8 || e.ring && !o.ring) { link(a, o.track[n === m ? a.lane : fair]); if (n === 1 && m > 1) link(a, o.track[0] === o.track[fair] ? o.track[m - 1] : o.track[0]); }
        else if (t.side < 0 ? a.lane === 0 : a.lane === n - 1) link(a, o.track[t.side < 0 ? 0 : m - 1]);
      }
      if (!a.next.length && e.choices.length) { const o = [...e.choices].sort((x, y) => turn(e, y).cos - turn(e, x).cos)[0]; link(a, o.track[Math.min(a.lane, o.lanes - 1)]); }
    }
  }
  // Two turns conflict when their paths come within a vehicle's width.
  // Each remembers how far along the other must be before the way is clear.
  const cells = new Map(), samples = s => resample(s.points, 1).map((p, i, all) => ({ x: p.x, z: p.z, s: s.length * i / (all.length - 1) }));
  for (const s of links) for (const p of samples(s)) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) add(cells, Math.floor(p.x / 3 + i) + ',' + Math.floor(p.z / 3 + j), [s, p]);
  for (const s of links) for (const p of samples(s)) for (const [o, q] of cells.get(Math.floor(p.x / 3) + ',' + Math.floor(p.z / 3)) || []) if (o !== s && o.from !== s.from && (o.to === s.to || hyp(p, q) < 2.3)) s.conflicts.set(o, Math.max(s.conflicts.get(o) || 0, o.to === s.to ? o.length : q.s + .8));
  return { edges, segments, links };
}

export class TrafficModel {
  constructor(roads, { limit = 130, placements = [], visitors = 0, queue = 0, random = seededRandom(311) } = {}) {
    Object.assign(this, buildNetwork(roads)); this.random = random; this.vehicles = []; this.removed = 0; this.capacity = Infinity;
    /** People standing on a carriageway; drivers stop for them. */
    this.walkers = [];
    const lanes = this.segments.filter(s => !s.link && !s.edge.service), total = lanes.reduce((s, l) => s + l.length, 0), spacing = Math.max(26, total / limit); let carry = random() * spacing;
    for (const lane of lanes) { let s = carry; for (; s < lane.length - 4; s += spacing * (.6 + random() * .8)) if (s > 3 && this.vehicles.length < limit) { const n = this.vehicles.length, kind = n % 5 === 2 ? 'matatu' : n % 9 === 4 ? 'boda' : 'car'; this.vehicles.push(this.place({ kind, ...kinds[kind], id: n, taste: .88 + random() * .24 }, lane, s)); } carry = Math.max(0, s - lane.length); }
    // Queues: jammed lanes are filled bumper to bumper, up to `queue` vehicles.
    const full = lanes.filter(l => l.edge.crowd), room = full.reduce((s, l) => s + l.length / l.edge.crowd, 0), stretch = Math.max(1, room / (queue || 1));
    if (queue) for (const lane of full) { this.vehicles = this.vehicles.filter(v => v.seg !== lane); }
    this.vehicles.forEach((v, i) => { v.id = i; });
    if (queue) for (const lane of full) for (let s = 4 + random() * 3; s < lane.length - 4; s += lane.edge.crowd * stretch * (.8 + random() * .4)) { const n = this.vehicles.length, kind = n % 4 === 1 ? 'matatu' : n % 11 === 4 ? 'boda' : 'car'; this.vehicles.push(this.place({ kind, ...kinds[kind], id: n, taste: .88 + random() * .24, queued: true }, lane, s)); }
    this.stretch = stretch; this.clock = 0;
    const ring = this.edges.filter(e => e.ring); this.ringRoom = Math.max(3, Math.floor(ring.reduce((s, e) => s + e.length * e.lanes, 0) / +16));
    this.entries = this.edges.filter(e => e.entry && e.length > 12); if (!this.entries.length) this.entries = this.edges;
    // Visitors drive in, park for a while and leave again.
    this.bays = visitors ? findBays(this.segments, placements, { count: Math.round(visitors * 1.6) }) : []; const cars = this.bays.length ? visitors : 0;
    for (let i = 0; i < cars; i++) { const v = { kind: 'car', ...kinds.car, id: this.vehicles.length, taste: .88 + random() * .2, visitor: true, active: false, route: [], trail: [], grants: new Set(), born: 0, v: 0, s: 0, wait: 0, idle: 0, gone: 0, seg: lanes[0] }; this.vehicles.push(v); const bay = this.bays[i]; if (bay && i < cars * .55) { bay.by = v; Object.assign(v, { active: true, born: 9, trip: { bay, stage: 'parked', time: 4 + random() * 95 }, curve: bay.enter[0].curve, along: bay.enter[0].curve.length }); } }
    for (let i = 0; i < (queue ? 160 : 400); i++) this.update(.1);
  }
  place(v, seg, s) { Object.assign(v, { seg, s, v: seg.edge.speed * (seg.edge.speed > 20 ? .9 : .5), route: [], trail: [], grants: new Set(), active: true, curve: null, born: 0, wait: 0, idle: 0, gone: 0 }); this.plan(v); return v; }
  /** Decide the way ahead early enough to be in the right place for it. */
  plan(v, reach = 60) {
    let ahead = v.seg.length - v.s; for (const s of v.route) ahead += s.length;
    if (v.trip) { while (ahead < reach && v.route.length < 24) { const n = v.trip.way.get(v.route.at(-1) || v.seg); if (!n) return; v.route.push(n); ahead += n.length; } return; }
    while (ahead < reach && v.route.length < 16) { const last = v.route.at(-1) || v.seg; const next = this.onward(last); if (!next.length) break; const weight = next.map(n => !n.link ? 1 : n.from.edge.ring ? n.to.edge.ring ? 1 : 1.3 : n.straight ? 3 : 1); let r = this.random() * weight.reduce((a, b) => a + b, 0), i = 0; while ((r -= weight[i]) > 0 && i < weight.length - 1) i++; v.route.push(next[i]); ahead += next[i].length; }
  }
  /** Ways on for through traffic, which has no business in the car parks. */
  onward(s) { return s.link || s.edge.service ? s.next : s.next.filter(n => !n.to.edge.service); }
  /** About to drive off the edge of the map. */
  ending(v) { return !v.curve && !v.route.length && !this.onward(v.seg).length; }
  at(v, ds) {
    let seg = v.seg, s = v.s + ds, i = 0;
    while (s < 0 && i < v.trail.length) { seg = v.trail[i++]; s += seg.length; }
    if (i === 0) { let k = 0; while (s > seg.length && k < v.route.length) { s -= seg.length; seg = v.route[k++]; } }
    return along(seg.points, seg.cum, s);
  }
  /** Front and rear axles both stay on the path, so the body swings through a bend like a real one. */
  pose(v) { if (v.curve) return onCurve(v.curve, v.along); const h = v.length * .3, a = this.at(v, -h), b = this.at(v, h); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, angle: Math.atan2(b.x - a.x, b.z - a.z) }; }
  release(v, seg) { seg.holders.delete(v); v.grants.delete(seg); }
  /** How far along a turn a vehicle has come; negative before it starts. */
  progress(v, seg) { if (v.seg === seg) return v.s; let past = v.s; for (const t of v.trail) { past += t.length; if (t === seg) return past; } return -1; }
  /** Ask to enter the junction ahead. */
  request(v, first) {
    const chain = [first]; let k = v.route.indexOf(first) + 1, exit = v.route[k];
    // A short piece of road between two junctions is no place to wait.
    while (exit && exit.length < v.length + 2.5 && exit.next.length && !(v.trip?.stage === 'in' && exit === v.trip.use.lane)) {
      if (!v.route[k + 1]) { this.plan(v, 140); if (!v.route[k + 1]) break; }
      if (exit.users.some(u => u !== v && u.route[0] && !u.grants.has(u.route[0]))) return false; chain.push(v.route[k + 1]); k += 2; exit = v.route[k]; }
    if (first.to.edge.ring && !first.from.edge.ring && this.circulating >= this.ringRoom) return false;
    if (exit) {
      // Room to stand clear of the junction, after everyone already on the way there.
      const credit = exit.length > 24 ? 1.6 : 0; let back = exit.users.reduce((m, u) => u === v ? m : Math.min(m, u.s - u.length / 2 + Math.max(0, u.v - 1.5) * credit), exit.length > 24 ? Infinity : exit.length);
      if (exit.length <= 24 || back < 24) for (const l of exit.into) for (const u of l.holders) if (u !== v && u.seg !== exit && !u.trail.includes(exit)) back -= u.length + 1.8;
      if (back < v.length + (exit.length > 24 ? 1.2 : .5)) return false;
    }
    for (const s of chain) for (const [c, clear] of s.conflicts) {
      for (const u of c.holders) if (u !== v && this.progress(u, c) - u.length / 2 < clear) return false;
      if (v.wait > 14) continue; // after a long wait others let you in
      for (const u of c.from.users) {
        if (u === v || u.route[0] !== c) continue; const d = c.from.length - u.s - u.length / 2;
        if (u.wait > 12 && u.wait > v.wait + 6 && !(s.from.edge.ring && !c.from.edge.ring)) return false;
        if (c.priority > s.priority + 2 && u.wait < 1.5 && d < 4 + u.v * (s.length + v.length + 3) / Math.max(4, Math.min(8, v.v + 4))) return false;
      }
    }
    for (const s of chain) { s.holders.add(v); v.grants.add(s); } return true;
  }
  update(dt) {
    dt = Math.min(.12, dt); this.clock += dt; for (const s of this.segments) s.users.length = 0;
    const live = this.vehicles.filter(v => v.active && !v.curve);
    this.blocks = [...this.walkers]; for (const v of this.vehicles) if (v.active && v.curve && v.trip.stage !== 'parked') { const p = this.pose(v); for (const k of [-1.7, 0, 1.7]) this.blocks.push({ x: p.x + Math.sin(p.angle) * k, z: p.z + Math.cos(p.angle) * k }); }
    for (const v of live) v.seg.users.push(v);
    this.circulating = live.filter(v => (v.seg.edge || v.seg.to.edge).ring || [...v.grants].some(s => s.to.edge.ring && !s.from.edge.ring)).length;
    // Those who have waited longest are asked first.
    for (const v of [...live].sort((a, b) => b.wait - a.wait || a.id - b.id)) {
      let d = v.seg.length - v.s - v.length / 2; v.stop = Infinity;
      // Give up a turn that cannot be started, and never claim one from behind someone still waiting.
      if (!v.seg.link && v.seg.length > v.length + 2.5 && v.idle > 3 && d > .1 && ![...v.grants].some(s => v.trail.includes(s))) for (const s of [...v.grants]) this.release(v, s);
      if (!v.seg.link && v.seg.users.some(u => u.s > v.s && !u.grants.has(u.route[0]) && u.route.length)) { if (v.route[0] && !v.grants.has(v.route[0])) v.stop = d; continue; }
      for (const s of v.route) { if (d > v.v * v.v / 3.6 + 9) break; if (s.link && !v.grants.has(s) && !this.request(v, s)) { v.stop = d; break; } d += s.length; }
    }
    for (const v of this.vehicles) {
      if (!v.active) { this.spawn(v); continue; }
      if (v.curve) { this.manoeuvre(v, dt); continue; }
      let gap = Infinity, speed = 0; const see = (u, d) => { const g = d - (v.length + u.length) / 2; if (g < gap) { gap = g; speed = u.v; } };
      for (const u of v.seg.users) if (u !== v && (u.s > v.s || u.s === v.s && u.id < v.id)) see(u, u.s - v.s);
      const beside = (from, base, mine) => { for (const n of from.next) if (n !== mine) for (const u of n.users) if (u.s < 8 && base + u.s > 0) see(u, base + u.s); };
      if (v.seg.link) beside(v.seg.from, -v.s, v.seg);
      let base = v.seg.length - v.s, prev = v.seg;
      for (const s of v.route) { if (base > 48) break; if (s.link) beside(prev, base, s); for (const u of s.users) if (u !== v) see(u, base + u.s); base += s.length; prev = s; }
      if (this.blocks.length) { const p = this.pose(v), x = Math.sin(p.angle), z = Math.cos(p.angle); for (const w of this.blocks) { const dx = w.x - p.x, dz = w.z - p.z, d = dx * x + dz * z; if (d > 0 && d < 16 && Math.abs(dx * z - dz * x) < 1.7) see({ v: 0, length: 1.4 }, d); } }
      if (v.stop + 1.3 < gap) { gap = Math.max(.02, v.stop + 1.3); speed = 0; }
      // Slow down before a bend rather than in it.
      let wish = (v.seg.edge || v.seg.to.edge).speed * v.pace * v.taste, from = v.s, seg = v.seg, k = 0;
      // A jam creeps in waves that travel back along the queue.
      if (v.seg.edge?.crowd) wish *= .35 + .65 * (.5 + .5 * Math.sin(v.s * .045 + this.clock * .22 + v.seg.edge.id));
      for (let d = 0; d < v.v * v.v / 3 + 5; d += 2.5) { let s = from + d; while (s > seg.length && k < v.route.length) { from -= seg.length; s -= seg.length; seg = v.route[k++]; } if (s > seg.length) break; const lim = seg.limit[Math.min(seg.limit.length - 1, Math.round(s / seg.length * (seg.limit.length - 1)))]; wish = Math.min(wish, Math.sqrt(lim * lim + 3 * d)); }
      // Slow to the turning point for the chosen bay, and turn in when nobody is in the way.
      if (v.trip?.stage === 'in' && v.seg === v.trip.use.lane) { const d = v.trip.use.s - v.s; if (d < .12) { v.v = 0; v.born += dt; v.wait += dt; if (this.free(v, v.trip.use)) { Object.assign(v, { curve: v.trip.use.curve, along: 0, wait: 0 }); v.trip.stage = 'parking'; for (const s of [...v.grants]) this.release(v, s); } else if (v.wait > 90) this.drop(v); continue; } wish = Math.min(wish, .25 + Math.sqrt(2.2 * d)); }
      const desired = 1.7 + v.v * 1.05 + Math.max(0, v.v * (v.v - speed) / 4), pull = 1.8 * (1 - (v.v / wish) ** 4 - (gap === Infinity ? 0 : (desired / Math.max(.3, gap)) ** 2));
      v.v = Math.max(0, v.v + clamp(pull, -7.5, 1.8) * dt); if (gap < .5) v.v = 0;
      v.wait = v.v < .25 ? v.wait + dt : Math.max(0, v.wait - dt * 6); v.idle = v.v < .2 && v.grants.size ? v.idle + dt : 0; v.born += dt; v.s += v.v * dt;
      while (v.s >= v.seg.length) { const next = v.route.shift(); if (!next) { v.active = false; break; } v.s -= v.seg.length; v.trail.unshift(v.seg); v.trail.length = Math.min(3, v.trail.length); v.seg = next; }
      // The junction is free again once the back of the vehicle has left it.
      for (const s of [...v.grants]) { const i = v.trail.indexOf(s); if (i < 0) { if (s !== v.seg && !v.route.includes(s)) this.release(v, s); continue; } let past = v.s; for (let j = 0; j < i; j++) past += v.trail[j].length; if (past > v.length / 2 + .4) this.release(v, s); }
      // Someone still stuck at the front of a queue after a minute and a half leaves; those behind only wait their turn.
      if (v.wait > 90 && !(v.queued && v.seg.edge && v.seg.users.some(u => u !== v && u.s > v.s)) || v.id >= this.capacity) { v.gone += dt; if (v.gone > .8) { v.active = false; if (v.id < this.capacity) this.removed++; } } else v.gone = 0;
      if (!v.active) this.drop(v); else this.plan(v);
    }
  }
  /** Take a vehicle off the road and give back what it had claimed. */
  drop(v) { for (const s of [...v.grants]) this.release(v, s); v.active = false; v.curve = null; if (v.trip) { if (v.trip.bay.by === v) v.trip.bay.by = null; v.trip = null; } }
  /** Is the space swept between lane and bay clear, with nobody close behind? */
  free(v, use) {
    const { lane, s, curve } = use, points = curve.points.filter((_, i) => i % 4 === 0);
    for (const u of this.vehicles) {
      if (u === v || !u.active || u.trip?.stage === 'parked') continue; const p = this.pose(u); if (Math.hypot(p.x - points[0].x, p.z - points[0].z) > 24) continue;
      const behind = !v.curve && u.seg === v.seg && !u.curve && u.s < v.s; if (behind) continue;
      if (points.some(q => Math.hypot(p.x - q.x, p.z - q.z) < (u.v < .3 && !u.curve ? 3.7 : 5.2))) return false;
      if (u.curve) continue; const q = points[Math.min(2, points.length - 1)], dx = q.x - p.x, dz = q.z - p.z, ahead = dx * Math.sin(p.angle) + dz * Math.cos(p.angle); if (ahead > 0 && ahead < 5 + u.v * 3 && Math.abs(dx * Math.cos(p.angle) - dz * Math.sin(p.angle)) < 3.4) return false;
    }
    return !this.walkers.some(w => points.some(q => Math.hypot(w.x - q.x, w.z - q.z) < 2.4)) && !(v.curve && lane.users.some(u => u.s > s - 13 && u.s < s + 7));
  }
  /** Turning into a bay, standing in it, and reversing back out. */
  manoeuvre(v, dt) {
    const t = v.trip; v.born += dt;
    if (t.stage === 'parked') { v.v = 0; if ((t.time -= dt) > 0) return; const use = t.bay.leave[Math.floor(this.random() * t.bay.leave.length)]; if (!this.free(v, use)) { t.time = 1.5; return; } Object.assign(t, { stage: 'leaving', use }); v.curve = use.curve; v.along = use.curve.length; return; }
    const back = t.stage === 'leaving', left = back ? v.along : v.curve.length - v.along, wish = Math.min(back ? 1.15 : 1.7, .12 + Math.sqrt(1.6 * left)); v.v += Math.max(-1.6 * dt, Math.min(.9 * dt, wish - v.v)); v.along += v.v * dt * (back ? -1 : 1);
    if (!back && v.along >= v.curve.length - .02) { v.along = v.curve.length; v.v = 0; t.stage = 'parked'; t.time = 14 + this.random() * 70; }
    else if (back && v.along <= .02) { const { lane, s, ways } = t.use; t.bay.by = null; Object.assign(v, { curve: null, seg: lane, s, v: 0, route: [], trail: [], wait: 0, idle: 0 }); t.stage = 'out'; t.way = ways[Math.floor(this.random() ** 2.5 * ways.length)]; lane.users.push(v); this.plan(v); }
  }
  /** A new visitor picks a free bay and starts from a road that leads there. */
  visit(v) {
    const open = this.bays.filter(b => !b.by); if (!open.length || this.random() > .06) return; const bay = open[Math.floor(this.random() * open.length)], use = bay.enter[Math.floor(this.random() * bay.enter.length)];
    const doors = this.entries.flatMap(e => e.track).filter(l => use.way.has(l) && !l.users.some(u => u.s < 16) && l.users.length < l.length / 24); if (!doors.length) return;
    // Most people come by the road that suits the car park, not across the whole roundabout.
    doors.sort((a, b) => use.way.cost.get(a) - use.way.cost.get(b)); const lane = doors[Math.floor(this.random() ** 2.5 * doors.length)];
    bay.by = v; v.trip = { bay, use, way: use.way, stage: 'in' }; this.place(v, lane, v.length * .3); lane.users.push(v);
  }
  spawn(v) {
    if (v.id >= this.capacity) return; if (v.visitor) { this.visit(v); return; }
    const jammed = v.queued ? this.jammed ??= this.entries.filter(e => e.crowd || e.feeds) : [], pool = jammed.length ? jammed : this.entries, e = pool[Math.floor(this.random() * pool.length)], lane = e.track[Math.floor(this.random() * e.lanes)];
    if (lane.users.some(u => u.s < (v.queued && e.feeds || e.crowd ? 9 : 16)) || lane.users.length > lane.length / (e.crowd ? e.crowd * this.stretch : v.queued && e.feeds ? 13 : 24)) return; this.place(v, lane, v.length * .3); lane.users.push(v);
  }
}
