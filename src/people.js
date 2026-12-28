// People who walk the mapped footways, wait to cross, and stop to talk.
// Each figure is one small mesh posed on the graphics card: hips, knees,
// shoulders, elbows and head all move. Numbers and behaviour are illustrative.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from './realism.js';
import { roundRoute } from './junctions.js';

const { clamp } = THREE.MathUtils, turnTo = (a, b, step) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + clamp(d, -step, step); }, hyp = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

// ------------------------------------------------------------------ figure
const BODY = 0, THIGH = 1, SHIN = 3, UPPER = 5, FORE = 7, HEAD = 9, SHIRT = 0, TROUSERS = 1, SKIN = 2, HAIR = 3, SHOE = 4, BAG = 5;
/** Standing figure facing +z, 1.75 m tall. `kind`: man, woman (dress) or student (backpack). */
export function figureGeometry(kind = 'man', far = false) {
  // The distant version keeps the shape and drops the detail.
  const seg = n => far ? Math.max(4, Math.round(n * .45)) : n;
  const parts = [], add = (g, bone, tint) => { const n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('aPart', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => i % 2 ? tint : bone), 2)); parts.push(g.index ? g.toNonIndexed() : g); };
  /** Tapered limb between two heights with rounded ends. */
  const limb = (r0, r1, y0, y1, x, z, bone, tint, flat = 1) => { const h = y0 - y1, pts = [[.001, r1 * .9], [r1 * .75, r1 * .55], [r1, 0]].map(([r, d]) => new THREE.Vector2(r, -d)); pts.push(new THREE.Vector2((r0 + r1) / 2 * 1.06, h * .55), new THREE.Vector2(r0, h), new THREE.Vector2(r0 * .7, h + r0 * .5), new THREE.Vector2(.001, h + r0 * .8)); const g = new THREE.LatheGeometry(far ? [pts[0], pts[2], pts[4], pts[6]] : pts, seg(8)); g.scale(1, 1, flat); g.translate(x, y1, z); add(g, bone, tint); };
  const lathe = (rings, bone, tint, flat, segments = 12) => { const g = new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), seg(segments)); g.scale(1, 1, flat); add(g, bone, tint); return g; };
  const woman = kind === 'woman', w = woman ? .92 : 1;
  for (const s of [-1, 1]) {
    const k = s < 0 ? 0 : 1, leg = woman ? SKIN : TROUSERS;
    limb((woman ? .070 : .082) * w, .056 * w, .90, .50, s * .085, 0, THIGH + k, leg); limb(.057 * w, .040 * w, .49, .10, s * .085, 0, SHIN + k, leg);
    const shoe = new THREE.SphereGeometry(.052, seg(8), seg(6)); shoe.scale(.86, .72, 2.35); shoe.translate(s * .085, .045, .052); add(shoe, SHIN + k, SHOE);
    limb(.050 * w, .040 * w, 1.40, 1.13, s * .205 * w, 0, UPPER + k, SHIRT); limb(.038 * w, .028 * w, 1.12, .89, s * .205 * w, 0, FORE + k, woman ? SKIN : SHIRT);
    const hand = new THREE.SphereGeometry(.040, seg(7), seg(6)); hand.scale(.62, 1.35, .95); hand.translate(s * .205 * w, .82, .008); add(hand, FORE + k, SKIN);
  }
  if (woman) lathe([[.001, .47], [.235, .48], [.215, .66], [.178, .86], [.140, 1.02], [.128, 1.10], [.160, 1.27], [.168, 1.36], [.115, 1.44], [.052, 1.48]], BODY, SHIRT, .74);
  else { lathe([[.001, .82], [.120, .83], [.158, .90], [.156, 1.00]], BODY, TROUSERS, .68); lathe([[.160, .95], [.160, 1.02], [.158, 1.10], [.178, 1.26], [.186, 1.37], [.135, 1.445], [.056, 1.48]], BODY, SHIRT, .66); }
  lathe([[.050, 1.44], [.046, 1.50], [.050, 1.56]], BODY, SKIN, 1, 8);
  const head = new THREE.SphereGeometry(.100, seg(14), seg(12)); head.scale(.84, 1.20, .98); head.translate(0, 1.635, .012); add(head, HEAD, SKIN);
  if (!far) { const nose = new THREE.SphereGeometry(.016, seg(6), seg(5)); nose.translate(0, 1.625, .112); add(nose, HEAD, SKIN); }
  if (!far) for (const s of [-1, 1]) { const eye = new THREE.SphereGeometry(.0105, seg(6), seg(5)); eye.translate(s * .034, 1.652, .100); add(eye, HEAD, HAIR); }
  if (!far) for (const s of [-1, 1]) { const ear = new THREE.SphereGeometry(.02, seg(6), seg(5)); ear.scale(.5, 1, .8); ear.translate(s * .085, 1.63, .005); add(ear, HEAD, SKIN); }
  const hair = new THREE.SphereGeometry(woman ? .114 : .105, seg(14), seg(8), 0, Math.PI * 2, 0, woman ? 1.72 : 1.30); hair.scale(.88, 1.18, 1.02); hair.rotateX(woman ? -.36 : -.44); hair.translate(0, 1.645, -.004); add(hair, HEAD, HAIR);
  if (woman) { const bun = new THREE.SphereGeometry(.052, seg(8), seg(7)); bun.translate(0, 1.70, -.115); add(bun, HEAD, HAIR); }
  if (kind === 'student') { const bag = new THREE.CapsuleGeometry(.115, .20, far ? 1 : 3, seg(10)); bag.scale(1.08, 1, .62); bag.translate(0, 1.20, -.165); add(bag, BODY, BAG); if (!far) for (const s of [-1, 1]) { const strap = new THREE.TorusGeometry(.125, .015, 5, 10, Math.PI); strap.rotateZ(-Math.PI / 2); strap.rotateY(-Math.PI / 2); strap.translate(s * .105, 1.29, .012); add(strap, BODY, BAG); } }
  const g = mergeGeometries(parts); parts.forEach(p => p.dispose()); return g;
}

const pose = /* glsl */`
  attribute vec2 aPart; attribute vec4 iMove; attribute vec3 iShirt, iLegs; attribute vec2 iLook; uniform float uTime; varying vec3 vTint;
  mat3 turnX(float a){ float s=sin(a),c=cos(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 turnY(float a){ float s=sin(a),c=cos(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  mat3 turnZ(float a){ float s=sin(a),c=cos(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
  // iMove: step phase, how much of a walk, mode (0 calm, 1 talking, 2 on the phone), personal offset
  void bend(inout vec3 p, inout vec3 n){
    float bone=aPart.x, side=mod(bone,2.)>.5?-1.:1., ph=iMove.x+(side>0.?3.14159:0.), w=iMove.y, still=1.-w, t=uTime+iMove.w*37.;
    float talk=(1.-step(.5,abs(iMove.z-1.)))*still, phone=(1.-step(.5,abs(iMove.z-2.)))*still;
    // One person speaks at a time; hands move with the words.
    float speak=talk*smoothstep(.1,.5,sin(t*.55)), beat=sin(t*4.1)*.5+sin(t*2.3+1.)*.5;
    mat3 m=mat3(1.);
    if(bone>.5&&bone<4.5){
      if(bone>2.5){ mat3 k=turnX(w*(.10+.95*pow(max(0.,cos(ph)),1.4))+still*.03); p=k*(p-vec3(0.,.50,0.))+vec3(0.,.50,0.); n=k*n; }
      m=turnX(-w*(aPart.y>1.5&&aPart.y<2.5?.36:.50)*sin(ph)); p=m*(p-vec3(0.,.91,0.))+vec3(0.,.91,0.); n=m*n;
    } else if(bone>4.5&&bone<8.5){
      float right=side>0.?1.:0., lift=right*(speak*(.55+.22*beat)+phone*.55)+(1.-right)*speak*.22*max(0.,beat);
      vec3 shoulder=vec3(side*.19,1.39,0.), elbow=vec3(side*.205,1.13,0.);
      if(bone>6.5){ mat3 k=turnX(-(w*(.30+.30*max(0.,-sin(ph)))+still*.16+right*(speak*(1.0+.35*beat)+phone*1.75)+(1.-right)*speak*.55)); p=k*(p-elbow)+elbow; n=k*n; }
      m=turnZ(side*(.05+speak*.12))*turnX(w*.44*sin(ph)-lift); p=m*(p-shoulder)+shoulder; n=m*n;
    } else if(bone>8.5){
      m=turnY(talk*.30*sin(t*.41)+still*.18*sin(t*.23))*turnX(speak*.07*sin(t*3.1)+phone*.38+.03); vec3 c=vec3(0.,1.52,0.); p=m*(p-c)+c; n=m*n;
    }
    // A skirt gives way to the stride.
    if(bone<.5&&p.y<.84&&aPart.y<.5) p.z*=1.+w*1.5*abs(sin(iMove.x))*(.84-p.y)/.36;
    if(bone<.5||bone>4.5){ // upper body: slight lean and counter-turn while walking, weight shift while standing
      mat3 b=turnY(-w*.10*sin(iMove.x))*turnX(w*.045); vec3 c=vec3(0.,.92,0.); p=b*(p-c)+c; n=b*n;
    }
    p.x+=still*.018*sin(t*.37)*smoothstep(.1,1.,p.y); p.y+=w*.017*cos(iMove.x*2.)-w*.012;
    float part=aPart.y; vec3 skin=mix(vec3(.078,.040,.024),vec3(.225,.122,.074),iLook.x);
    vTint=part<.5?iShirt:part<1.5?iLegs:part<2.5?skin:part<3.5?vec3(.010,.008,.008):part<4.5?mix(vec3(.012),vec3(.55,.53,.50),step(.72,iLook.y)):mix(vec3(.02,.03,.07),vec3(.16,.02,.02),step(.5,iLook.y));
  }`;
export function peopleMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: .86 }); m.userData.time = { value: 0 };
  m.onBeforeCompile = s => {
    s.uniforms.uTime = m.userData.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + pose)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal), posed=vec3(position); bend(posed,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=posed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <color_fragment>', 'diffuseColor.rgb*=vTint;');
  };
  m.customProgramCacheKey = () => 'people'; return m;
}

// --------------------------------------------------------------- behaviour
/** Footways as a network of straight pieces sampled every half metre. */
export function footNetwork(paths) {
  const key = p => Math.round(p.x * 2) + ',' + Math.round(p.z * 2) + (p.y === undefined ? '' : 'up'), uses = new Map(), edges = [], at = new Map();
  for (const { route } of paths) route.forEach((p, i) => { const k = key(p); uses.set(k, (uses.get(k) || 0) + (i && i < route.length - 1 ? 2 : 1)); });
  const put = (k, e) => { if (!at.has(k)) at.set(k, []); at.get(k).push(e); };
  for (const { route, width, raised, people = 0 } of paths) {
    let run = [route[0]];
    for (let i = 1; i < route.length; i++) {
      run.push(route[i]); if (i < route.length - 1 && uses.get(key(route[i])) < 3) continue;
      const line = roundRoute(run, 1.5), cum = [0]; for (let j = 1; j < line.length; j++) cum.push(cum[j - 1] + hyp(line[j - 1], line[j]));
      if (cum.at(-1) > 1.5) { const e = { line, cum, length: cum.at(-1), width: width || 1.8, raised, people, a: key(run[0]), b: key(run.at(-1)) }; edges.push(e); put(e.a, e); put(e.b, e); } run = [route[i]];
    }
  }
  return { edges, at };
}
function onLine(e, s) { const c = e.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++; const a = e.line[i - 1], b = e.line[i], l = c[i] - c[i - 1] || 1, t = clamp((s - c[i - 1]) / l, 0, 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y === undefined ? undefined : a.y + (b.y - a.y) * t, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l }; }

const RAISED = .21; // standing height above flat paving
export class PeopleModel {
  /** `gatherings` are places where a few people stand and talk: {x, z, n}. */
  constructor(paths, { limit = 120, gatherings = [], blocked = () => false, onRoad = () => false, level = () => 0, focus = null, traffic = () => [], random = seededRandom(4099) } = {}) {
    Object.assign(this, footNetwork(paths), { random, blocked, level, traffic, roadAt: onRoad, people: [], groups: [], time: 0 });
    // Look up once where each footway crosses a road.
    for (const e of this.edges) { e.road = e.raised ? null : Uint8Array.from({ length: Math.ceil(e.length * 2) + 1 }, (_, i) => onRoad(onLine(e, Math.min(e.length, i / 2))) ? 1 : 0); const m = onLine(e, e.length / 2); e.pull = e.length * (focus && Math.hypot(m.x - focus.x, m.z - focus.z) < focus.r ? focus.weight : 1); }
    const person = (g, x, z, angle) => { const kinds = ['man', 'woman', 'student'], p = { id: this.people.length, kind: kinds[Math.floor(random() * 2.99)], x, z, angle, v: 0, phase: random() * 6.28, walk: 0, mode: 0, seed: random(), size: .93 + random() * .12, group: g, slot: g.members.length }; if (p.kind === 'woman') p.size -= .05; g.members.push(p); this.people.push(p); };
    for (const { x, z, n = 3 } of gatherings) { if (this.people.length + n > limit) break; const g = { members: [], still: true, x, z, turn: random() * 6.28, spread: .46 + n * .07 }; for (let i = 0; i < n; i++) person(g, x, z, 0); this.groups.push(g); this.settle(g); }
    const total = this.edges.reduce((s, e) => s + e.pull, 0);
    for (let tries = 0; this.edges.length && this.people.length < limit && tries < limit * 4; tries++) {
      let r = random() * total, e = this.edges.find(e => e.people > 0); if (!e) for (e of this.edges) if ((r -= e.pull) < 0) break; const s = random() * e.length, q = onLine(e, s); if (q.y === undefined && (blocked(q) || onRoad(q))) continue;
      const n = Math.min(limit - this.people.length, random() < .52 ? 1 : random() < .78 ? 2 : 3), g = { members: [], edge: e, dir: random() < .5 ? 1 : -1, s, speed: 1.02 + random() * .42 - n * .05, rest: 0, next: 8 + random() * 60, cool: random() * 30 }; e.people -= n;
      for (let i = 0; i < n; i++) person(g, q.x, q.z, 0); this.groups.push(g); for (const p of g.members) { const t = this.slot(g, p); Object.assign(p, { x: t.x, z: t.z, angle: t.angle }); }
    }
  }
  crosses(e, s) { return !!e.road?.[Math.round(clamp(s, 0, e.length) * 2)]; }
  onRoad(q) { return q.y === undefined && this.roadAt(q); }
  /** Stand people in a loose ring facing one another. */
  settle(g) { for (const p of g.members) { const t = this.slot(g, p); Object.assign(p, { x: t.x, z: t.z, angle: t.angle, mode: 1 }); } }
  slot(g, p) {
    const n = g.members.length, c = g.chat || (g.still ? g : null);
    if (c) { const count = c.count || n, i = (c.first || 0) + p.slot, a = c.turn + i / count * Math.PI * 2 + (p.seed - .5) * .35, r = count === 1 ? 0 : (c.spread || .5) + (p.seed - .5) * .1; return { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, angle: count === 1 ? c.turn : a + Math.PI, stand: true }; }
    const q = onLine(g.edge, g.s), ux = q.ux * g.dir, uz = q.uz * g.dir, half = g.edge.width / 2, gap = Math.min(.68, Math.max(.52, half * .9)), keep = clamp(half * .42, .15, .7); // walk on the left, side by side
    const row = n === 3 && half < 1.4 ? (p.slot === 2 ? 1 : 0) : 0, side = keep + (n - 1) * gap * .15 - (row ? .5 : p.slot) * gap * (n > 1 ? 1 : 0) + (p.seed - .5) * .12;
    return { x: q.x + uz * side - ux * row * .95, z: q.z - ux * side - uz * row * .95, angle: Math.atan2(ux, uz) };
  }
  clear(q) { return !this.traffic().some(v => { const dx = q.x - v.x, dz = q.z - v.z, d = Math.hypot(dx, dz); if (d > 26) return false; const ahead = dx * Math.sin(v.angle) + dz * Math.cos(v.angle); return d < 4 || ahead > -2 && ahead < 5 + v.v * 3.6 && Math.abs(dx * Math.cos(v.angle) - dz * Math.sin(v.angle)) < 5; }); }
  advance(g, dt) {
    g.waiting = false; const road = this.crosses(g.edge, g.s); g.crossing = road;
    if (!road && this.crosses(g.edge, g.s + g.dir * .9)) { const ahead = onLine(g.edge, clamp(g.s + g.dir * .9, 0, g.edge.length)), mid = onLine(g.edge, clamp(g.s + g.dir * 3.2, 0, g.edge.length)); if (!this.clear(ahead) || !this.clear(mid)) { g.waiting = true; return; } }
    // Wait for a friend who has fallen behind, and do not walk into the people ahead.
    const slow = g.members.some(p => { const t = this.slot(g, p); return Math.hypot(t.x - p.x, t.z - p.z) > 1.1; }) ? .35 : 1; let pace = road ? 1.55 : g.speed * slow;
    for (const o of this.near(g)) { if (o.dir !== g.dir || o.edge !== g.edge || o.chat) continue; const d = (o.s - g.s) * g.dir; if (d > 0 && d < 1.7 && o.speed < pace) pace = Math.max(.3, o.speed * .95); }
    g.s += g.dir * pace * dt;
    if (g.s < 0 || g.s > g.edge.length) {
      const over = g.s < 0 ? -g.s : g.s - g.edge.length, node = g.dir > 0 ? g.edge.b : g.edge.a, options = this.at.get(node).filter(e => e !== g.edge && e.a !== e.b), e = options.length ? this.choose(options) : null;
      if (e) { g.edge = e; g.dir = e.a === node ? 1 : -1; } else g.dir *= -1; g.s = clamp(g.dir > 0 ? over : g.edge.length - over, 0, g.edge.length);
    }
  }
  /** Busier ways draw more people. */
  choose(list) { let r = this.random() * list.reduce((t, e) => t + e.pull / e.length, 0); for (const e of list) if ((r -= e.pull / e.length) < 0) return e; return list.at(-1); }
  near(g) { return this.grid.get(g.cell) || []; }
  /** Step to the side of the path and talk for a while. */
  gather(groups, seconds) {
    const g = groups[0], q = onLine(g.edge, g.s), side = g.edge.raised ? g.edge.width / 2 - .62 : g.edge.width / 2 + .35, ux = q.ux * g.dir, uz = q.uz * g.dir; let c = null;
    for (const k of [1, -1]) { const p = { x: q.x + uz * side * k, z: q.z - ux * side * k }; if (g.edge.raised || !this.blocked(p) && !this.onRoad(p)) { c = p; break; } } if (!c) return false;
    const count = groups.reduce((s, o) => s + o.members.length, 0); let first = 0; for (const o of groups) { o.chat = { x: c.x, z: c.z, turn: Math.atan2(uz, -ux), count, first, spread: .42 + count * .06, until: this.time + seconds }; first += o.members.length; } return true;
  }
  update(dt) {
    dt = Math.min(.1, dt); this.time += dt; this.grid = new Map(); const cell = 6;
    for (const g of this.groups) if (!g.still) { const p = g.members[0]; g.cell = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); if (!this.grid.has(g.cell)) this.grid.set(g.cell, []); this.grid.get(g.cell).push(g); }
    for (const g of this.groups) {
      if (g.still) continue;
      if (g.chat) { if (this.time > g.chat.until) { g.chat = null; g.next = 25 + this.random() * 80; g.cool = 25 + this.random() * 40; } continue; }
      g.next -= dt; g.cool -= dt; this.advance(g, dt); if (g.crossing || g.waiting || g.s < 2 || g.s > g.edge.length - 2) continue;
      if (g.next < 0) { g.next = 30 + this.random() * 80; this.gather([g], g.members.length > 1 ? 14 + this.random() * 30 : 6 + this.random() * 14); continue; }
      // Friends coming the other way sometimes stop to greet each other.
      if (g.cool < 0) for (const o of this.near(g)) if (o !== g && !o.chat && o.edge === g.edge && o.dir !== g.dir && o.cool < 0 && !o.crossing && Math.abs(o.s - g.s) < 2 && g.members.length + o.members.length < 5) { if (this.random() < .6) this.gather([g, o], 10 + this.random() * 26); else g.cool = o.cool = 12; break; }
    }
    for (const p of this.people) {
      const g = p.group, t = this.slot(g, p), dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), stand = t.stand || g.waiting, want = d < .04 ? 0 : Math.min(stand ? 1.25 : 2.1, d / (stand ? .55 : .32));
      p.v += clamp(want - p.v, -4 * dt, 3 * dt); if (d > .001) { const k = Math.min(1, p.v * dt / d); p.x += dx * k; p.z += dz * k; }
      const level = g.edge?.raised ? onLine(g.edge, g.s).y - RAISED : this.level(p.x, p.z); p.y = p.y === undefined || Math.abs(level - p.y) > 1 ? level : p.y + (level - p.y) * Math.min(1, dt * 9);
      const moving = p.v > .22; p.angle = turnTo(p.angle, moving && d > .12 ? Math.atan2(dx, dz) : t.angle, dt * (moving ? 5 : 2.6));
      p.walk += (clamp(p.v / 1.15, 0, 1) - p.walk) * Math.min(1, dt * 7); p.phase = (p.phase + p.v * p.size * dt * 4.45) % 6.28318;
      const people = t.stand ? g.chat?.count || g.members.length : 0; p.mode = people > 1 ? 1 : people === 1 ? 2 : 0;
    }
  }
}

// ------------------------------------------------------------------- drawing
const shirts = [0xe9e6dc, 0xd9dde2, 0x2b3547, 0x6b3230, 0x46584a, 0xa88f5c, 0x7e90a6, 0x2a2c30, 0x96604a, 0x5b4a60, 0xf0efe9, 0x5a7676, 0x97a1a8], dresses = [0x94533f, 0x3d4f6b, 0xb3935a, 0x57384f, 0x466a5f, 0xd8d2c4, 0x7d3d4b, 0x30323c], trousers = [0x20252f, 0x2c3647, 0x17181b, 0x4d4539, 0x37393d, 0x5d5a50, 0x36455c];
export function createPeople(paths, { y = RAISED, camera = null, ...options } = {}) {
  const model = new PeopleModel(paths, options), group = new THREE.Group(), material = peopleMaterial(), random = seededRandom(733), sets = [], o = new THREE.Object3D(), tint = new THREE.Color(), lean = { x: 0, z: 0 }; group.name = 'people';
  const pick = l => tint.set(l[Math.floor(random() * l.length)]).toArray(), NEAR = 45, FAR = 760;
  for (const p of model.people) p.look = [...pick(p.kind === 'woman' ? dresses : shirts), ...pick(trousers), random(), random()];
  for (const kind of ['man', 'woman', 'student']) {
    const list = model.people.filter(p => p.kind === kind), n = list.length; if (!n) continue;
    // Detailed figures close by, simple ones farther off.
    const make = far => { const g = figureGeometry(kind, far), mesh = new THREE.InstancedMesh(g, material, n), at = {}; for (const [name, size] of [['iShirt', 3], ['iLegs', 3], ['iLook', 2], ['iMove', 4]]) { at[name] = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); at[name].setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, at[name]); } mesh.name = 'people ' + kind + (far ? ' far' : ''); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); return { mesh, at }; };
    sets.push({ list, close: make(false), far: camera ? make(true) : null });
  }
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    vertexShader: 'varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; void main(){ gl_FragColor=vec4(.02,.025,.035,.55*smoothstep(1.,.25,length(p))); }' }), Math.max(1, model.people.length));
  shade.frustumCulled = false; shade.renderOrder = -1; shade.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(shade);
  function sync() {
    let shades = 0; material.userData.time.value = model.time;
    for (const { list, close, far } of sets) {
      let a = 0, b = 0;
      for (const p of list) {
        const h = y + (p.y || 0), d = camera ? Math.hypot(p.x - camera.position.x, h - camera.position.y, p.z - camera.position.z) : 0; if (d > FAR) continue;
        const use = far && d > NEAR ? far : close, i = use === close ? a++ : b++, l = p.look;
        o.position.set(p.x, h, p.z); o.rotation.set(0, p.angle, 0); o.scale.setScalar(p.size); o.updateMatrix(); use.mesh.setMatrixAt(i, o.matrix);
        use.at.iMove.setXYZW(i, p.phase, p.walk, p.mode, p.seed); use.at.iShirt.setXYZ(i, l[0], l[1], l[2]); use.at.iLegs.setXYZ(i, l[3], l[4], l[5]); use.at.iLook.setXY(i, l[6], l[7]);
        if (d < 320) { o.position.set(p.x + lean.x / 2, h + .012, p.z + lean.z / 2); o.rotation.y = Math.atan2(lean.x, lean.z); o.scale.set(.62 * p.size, 1, (.62 + Math.hypot(lean.x, lean.z)) * p.size); o.updateMatrix(); shade.setMatrixAt(shades++, o.matrix); }
      }
      for (const [use, count] of [[close, a], [far, b]]) if (use) { use.mesh.count = count; use.mesh.visible = count > 0; if (count) { use.mesh.instanceMatrix.needsUpdate = true; for (const k in use.at) use.at[k].needsUpdate = true; } }
    }
    shade.count = shades; shade.instanceMatrix.needsUpdate = true;
  }
  model.update(0); sync();
  return { group, model, update(dt) { model.update(dt); sync(); }, setSun(d) { const k = Math.min(2.6, 1.6 / Math.max(.3, d.y)); lean.x = -d.x * k; lean.z = -d.z * k; sync(); }, dispose() { group.traverse(n => { n.geometry?.dispose(); n.material?.dispose(); }); } };
}
