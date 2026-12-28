// Stage set, drapes, side wall and visitors' tent of Mamlaka Hill Chapel Ruaka.
// Every item here was checked against photographs published by the church;
// docs/MAMLAKA_HILL_RUAKA.md lists the evidence. No photograph is used as a texture.
import * as THREE from 'three';
import { enhance, seededRandom } from './realism.js';
import { rects, toWorld, hallLayout } from './mhc-data.js';
import { V, metreBox, faces, glazing, instanced, turned } from './mhc-kit.js';
import { rod, words, plant, chairGeometry, chairMaterials } from './mhc-entrance.js';

const FL = hallLayout.floor;
export const STAGE = { depth: 8, width: 17, back: .6, top: FL + .93, truss: 5.05 };
/** Pixel-strip positions along the hall, shared with the animated lights. */
export const STRIPS = [-6.35, -5.75, -3.65, 3.65, 5.75, 6.35];

function truss(kit, q, a, b, size = .34) {
  const d = b.clone().sub(a), len = d.length(), side = V(-d.z, 0, d.x).normalize().multiplyScalar(size / 2), up = V(0, size / 2, 0), n = Math.max(2, Math.round(len / .55)), at = (t, s, u) => a.clone().addScaledVector(d, t).addScaledVector(side, s).addScaledVector(up, u);
  for (const s of [-1, 1]) for (const u of [-1, 1]) kit.add('steel', rod(at(0, s, u), at(1, s, u), .024, 5), q);
  for (let i = 0; i < n; i++) { const o = i % 2 ? 1 : -1; for (const s of [-1, 1]) kit.add('steel', rod(at(i / n, s, -o), at((i + 1) / n, s, o), .011, 3), q); kit.add('steel', rod(at(i / n, -o, -1), at((i + 1) / n, o, -1), .011, 3), q); }
}
function flowers(kit, r, x, y, z, size, seed) {
  const random = seededRandom(seed); kit.add('white', new THREE.CylinderGeometry(.16 * size, .11 * size, .26 * size, 12), r, x, y + .13 * size, z);
  for (let i = 0; i < 26; i++) { const a = random() * 6.28, reach = (.16 + random() * .2) * size, y1 = (.42 + random() * .26) * size, g = new THREE.ConeGeometry(.035 * size, .3 * size, 4).scale(1, 1, .3); g.rotateZ(-.5 - random() * .5); g.rotateY(a); kit.add('leaf', g, r, x + Math.cos(a) * reach * .6, y + y1 * .72, z - Math.sin(a) * reach * .6); }
  for (let i = 0; i < 60; i++) { const a = random() * 6.28, e = .1 + random() * 1.4, d = (.2 + random() * .13) * size, g = new THREE.IcosahedronGeometry((.017 + random() * .021) * size, 1).scale(1, .7, 1); kit.add(i % 6 === 5 ? 'yellow' : 'white', g, r, x + Math.cos(a) * Math.cos(e) * d, y + .34 * size + Math.sin(e) * d, z + Math.sin(a) * Math.cos(e) * d); }
}

/** q: frame on the entrance axis, +X to the stage wall, +Z along the hall to the east. */
export function stageSet(kit, group, q, r, screenMap) {
  const D = r.D, half = STAGE.width / 2, wall = D / 2 - STAGE.back, front = wall - STAGE.depth, mid = (wall + front) / 2, top = STAGE.top;
  // Red-carpeted platform, black skirt with a pale trim, and the church's strapline.
  kit.box('black', q, mid, (FL + top) / 2 - .015, 0, STAGE.depth, top - FL - .03, STAGE.width); kit.box('carpet', q, mid, top - .012, 0, STAGE.depth, .03, STAGE.width); kit.box('nosing', q, front - .01, top - .03, 0, .03, .05, STAGE.width);
  const map = words(2048, 150, g => { g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 2048, 150); g.fillStyle = '#f2f2f0'; g.font = 'italic 500 104px "Segoe Script", "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive'; g.fillText('Empowered to Transform', 1024, 78, 1500); });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(10, .73), enhance(new THREE.MeshStandardMaterial({ color: map ? 0xffffff : 0x0c0d10, map, roughness: .8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: map ? .25 : 0 }), 'plain')), p = toWorld(q, front - .02, 0); m.position.set(p.x, FL + .45, p.z); m.rotation.y = q.angle - Math.PI / 2; m.name = 'stage front lettering'; group.add(m); }
  // Backdrop: black drapes, a large central screen with a smaller one at each end,
  // a lit cross to the left of centre and coloured washes.
  kit.box('black', q, D / 2 - .5, 2.75, 0, .1, 3.9, 20);
  const lit = new THREE.MeshBasicMaterial({ color: 0xffffff, map: screenMap }); if (!screenMap) lit.color.set(0x1c56b8);
  for (const [z, y, w, h] of [[0, 2.98, 6.4, 3.15], [-8.35, 3.35, 2.9, 1.63], [8.35, 3.35, 2.9, 1.63]]) { kit.box('black', q, D / 2 - .58, y, z, .1, h + .1, w + .1); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit), p = toWorld(q, D / 2 - .64, z); m.position.set(p.x, y, p.z); m.rotation.y = q.angle - Math.PI / 2; m.name = 'stage screen'; group.add(m); }
  kit.box('cross', q, D / 2 - .60, 3.12, -4.75, .10, 1.9, .24); kit.box('cross', q, D / 2 - .60, 3.42, -4.75, .10, .24, 1.25);
  for (const z of STRIPS) kit.box('dark', q, D / 2 - .60, 2.9, z, .03, 3.4, .07);
  // Rectangular box truss hung over the stage front and first rows, with the main
  // speakers at its outer corners and rows of lights.
  const y = STAGE.truss, back = wall - 1.1, fore = front - 3.2, w = 8.7, roof = x => 4.7 + 3.5 * (1 - Math.abs(x) / (D / 2));
  truss(kit, q, V(back, y - .25, -w), V(back, y - .25, w)); truss(kit, q, V(fore, y, -w), V(fore, y, w)); for (const s of [-1, 1]) truss(kit, q, V(fore, y, s * w), V(back, y - .25, s * w));
  for (const x of [fore, front]) for (const z of [-w, -w / 3, w / 3, w]) if (x === fore || Math.abs(z) === w) kit.add('dark', rod(V(x, y + .15, z), V(x, roof(x) - .1, z), .012, 4), q);
  for (const s of [-1, 1]) { const g = metreBox(.62, .72, .95); g.rotateZ(.16); kit.add('black', g, q, fore - .1, y - .62, s * (w - .9)); kit.box('grille', q, fore - .43, y - .66, s * (w - .9), .03, .6, .86); }
  for (let z = -7.5; z <= 7.6; z += 1.5) { kit.box('black', q, back, y - .62, z, .26, .34, .26); if (Math.abs(z) > 1) kit.add('black', new THREE.CylinderGeometry(.13, .10, .24, 12), q, fore, y - .32, z * .92); }
  // Floor monitors, low speakers across the stage front and subs on the floor.
  for (const z of [-6.2, -2.4, 2.4, 6.2]) { const g = metreBox(.7, .42, 1.05); g.rotateZ(.5); kit.add('black', g, q, front + .62, top + .2, z); } for (const z of [-4.3, 0, 4.3]) kit.box('grille', q, front + .34, top + .15, z, .34, .30, 1.2);
  for (const z of [-7.3, -5.7, 5.7, 7.3]) { kit.box('black', q, front - .5, FL + .36, z, .8, .72, 1.4); kit.box('grille', q, front - .91, FL + .36, z, .02, .6, 1.3); }
  // Clear lectern on curved chrome sides, flowers and a side table.
  const lx = front + 1.25, lz = 3.4; { const g = metreBox(.5, .02, .72); g.rotateZ(.22); kit.add('glass', g, q, lx, top + 1.12, lz); kit.box('glass', q, lx + .1, top + .56, lz, .02, 1.05, .5); for (const s of [-1, 1]) for (const o of [0, .14]) for (let i = 0; i < 6; i++) { const c = t => V(lx + .16 + o - .30 * Math.sin(t * 2.2), top + t * 1.08, lz + s * .33); kit.add('steel', rod(c(i / 6), c((i + 1) / 6), .016, 5), q); } kit.box('steel', q, lx + .12, top + .02, lz, .5, .03, .8); }
  flowers(kit, q, front + .35, top, 1.5, 1.35, 5); flowers(kit, q, front - .35, FL + .5, -3.7, 1.25, 8); flowers(kit, q, front - .35, FL + .5, 4.0, 1.25, 9); for (const z of [-3.7, 4.0]) kit.box('wood', q, front - .35, FL + .25, z, .4, .5, .4);
  kit.box('wood', q, lx + .1, top + .5, lz + 1, .42, .05, .42); for (const a of [-.17, .17]) for (const b of [-.17, .17]) kit.box('wood', q, lx + .1 + a, top + .24, lz + 1 + b, .04, .48, .04); kit.box('carpet', q, lx + .1, top + .57, lz + 1, .13, .09, .24);
  instruments(kit, q, wall, top);
}

/** Band positions in the stage frame; players are placed from the same list. */
export const BAND = { drums: [11.9, 5.0], keys: [11.5, -5.6], guitar: [10.9, -3.0], bass: [10.9, 2.9] };
function instruments(kit, q, wall, top) {
  // Drum kit, drummer towards the back wall.
  const [dx, dz] = BAND.drums, drum = (x, y, z, r, h, tip = 0) => { const g = new THREE.CylinderGeometry(r, r, h, 20); g.rotateZ(tip); kit.add('drum', g, q, dx + x, top + y, dz + z); for (const s of [-1, 1]) { const e = new THREE.CylinderGeometry(r * 1.01, r * 1.01, .02, 20); e.translate(0, s * h / 2, 0); e.rotateZ(tip); kit.add(s > 0 ? 'white' : 'steel', e, q, dx + x, top + y, dz + z); } };
  drum(-.55, .30, 0, .28, .42, Math.PI / 2); drum(-.42, .72, -.2, .14, .2, .3); drum(-.42, .72, .2, .15, .2, .3); drum(.05, .42, .52, .2, .36); drum(-.02, .56, -.42, .175, .14);
  for (const [x, y, z, r] of [[-.45, 1.12, -.62, .23], [-.4, 1.18, .66, .26], [.12, .86, -.72, .18]]) { const g = new THREE.CylinderGeometry(.02, r, .025, 22); g.rotateZ(.18); kit.add('brass', g, q, dx + x, top + y, dz + z); kit.add('steel', rod(V(dx + x, top, dz + z), V(dx + x, top + y, dz + z), .013, 5), q); }
  kit.add('black', new THREE.CylinderGeometry(.17, .17, .08, 14), q, dx + .42, top + .48, dz); kit.add('steel', rod(V(dx + .42, top, dz), V(dx + .42, top + .46, dz), .025, 6), q); kit.box('dark', q, dx - .05, top + .012, dz, 1.9, .02, 2.1);
  // Keyboard on an X stand, amplifiers and a flight case.
  const [kx, kz] = BAND.keys; kit.box('black', q, kx - .42, top + .92, kz, .34, .11, 1.32); kit.box('white', q, kx - .36, top + .98, kz, .16, .015, 1.22); for (const s of [-1, 1]) kit.add('dark', rod(V(kx - .42, top + .02, kz - s * .42), V(kx - .42, top + .88, kz + s * .42), .02, 5), q);
  for (const z of [-7.2, -1.9, 2.2, 7.0]) { kit.box('black', q, wall - .5, top + .34, z, .4, .66, .62); kit.box('grille', q, wall - .71, top + .3, z, .02, .46, .54); } kit.box('steel', q, wall - .45, top + .2, -.2, .5, .38, 1.1);
  for (const [x, z] of [[BAND.guitar[0] - .55, BAND.guitar[1]], [BAND.keys[0] - .75, BAND.keys[1] + .35]]) { kit.add('dark', rod(V(x, top, z), V(x, top + 1.42, z), .012, 5), q); kit.add('dark', new THREE.CylinderGeometry(.13, .14, .02, 14), q, x, top + .012, z); kit.add('black', new THREE.CylinderGeometry(.028, .02, .17, 8).rotateZ(1.2), q, x + .06, top + 1.45, z); }
}

/** Patterned swags under every rafter, black lining over the stage, pendants and wind braces. */
export function drapery(kit, q, r) {
  const axis = -((q.x - r.x) * r.ex + (q.z - r.z) * r.ez), h = x => 4.7 + 3.5 * (1 - Math.abs(x) / (r.D / 2));
  kit.add('blackcloth', faces([[V(.4, h(.4) - .10, 10.6), V(r.D / 2 - .2, h(r.D / 2 - .2) - .10, 10.6), V(r.D / 2 - .2, h(r.D / 2 - .2) - .10, -10.6), V(.4, h(.4) - .10, -10.6)]]), q);
  for (let i = 1; i < 10; i++) {
    const z = -r.L / 2 + i * r.L / 10 + axis; for (const s of [-1, 1]) { const list = [], n = 9, at = (t, e) => { const x = s * (.25 + t * (r.D / 2 - .7)); return V(x, h(x) - .30 - .30 * Math.sin(t * Math.PI) + (e ? .05 : 0), z + (e || 0) * .46); };
      for (let k = 0; k < n; k++) for (const e of [-1, 1]) list.push([at(k / n, 0), at((k + 1) / n, 0), at((k + 1) / n, e), at(k / n, e)]); kit.add('swag', faces(list), q); }
  }
  for (let i = 0; i < 10; i++) for (const x of [-7.2, 4.5]) { const z = -r.L / 2 + (i + .5) * r.L / 10 + axis; if (Math.abs(z) < 10.8 && x > 0) continue; kit.add('dark', rod(V(x, h(x) - .1, z), V(x, h(x) - 1.15, z), .008, 4), q); kit.add('lamp', new THREE.CylinderGeometry(.05, .2, .10, 16), q, x, h(x) - 1.2, z); }
  for (const s of [-1, 1]) for (const [a, b] of [[-14.1, -9.6], [9.6, 14.1]]) kit.add('steel', rod(V(a, s > 0 ? .4 : 4.5, r.L / 2 - .3 + axis), V(b, s > 0 ? 4.5 : .4, r.L / 2 - .3 + axis), .03, 6), q);
}

/** White panelled wall at the west end: folding panels beside the stage, exits, curtained windows. */
export function sideWall(kit, group, r) {
  const f = turned(r, -r.L / 2 + hallLayout.partition, 0, 1), D = r.D - .5, half = D / 2, eave = 4.7, sill = .75, head = 2.75;
  kit.add('panel', faces([[V(half, head, -.03), V(-half, head, -.03), V(-half, eave - .1, -.03), V(0, eave + 3.3, -.03), V(half, eave - .1, -.03)], [V(-half, head, .03), V(half, head, .03), V(half, eave - .1, .03), V(0, eave + 3.3, .03), V(-half, eave - .1, .03)]]), f);
  for (let x = -half; x <= half + .01; x += D / 9) kit.box('frame', f, x, (FL + eave) / 2, 0, .12, eave - FL, .14); kit.box('frame', f, 0, head, 0, D, .1, .14); kit.box('frame', f, 0, 3.7, 0, D, .05, .1);
  // From the stage outwards: a door, corrugated folding panels, then windows and exits.
  const exit = (x, w) => { const n = w > 1.2 ? 2 : 1; for (let i = 0; i < n; i++) { const c = x + (i - (n - 1) / 2) * w / n; kit.box('white', f, c, (FL + 2.35) / 2, 0, w / n - .05, 2.35 - FL, .08); kit.box('greypanel', f, c, 1.75, 0, w / n - .32, .85, .1); kit.box('greypanel', f, c, .75, 0, w / n - .32, .65, .1); } kit.box('exit', f, x, 2.55, 0, .62, .2, .16); };
  exit(-half + .75, 1); for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) kit.box('white', f, -half + 1.55 + i * 1.62 + k * .22, (FL + head) / 2, k % 2 ? .03 : -.03, .23, head - FL, .06);
  const windows = [[-half + 6.4, -4.4], [-3.1, 1.1], [3.4, half]]; exit(-3.75, 1.05); exit(2.25, 1.9);
  for (const [a, b] of windows) { kit.box('white', f, (a + b) / 2, (FL + sill) / 2, 0, b - a, sill - FL, .1); glazing(kit, f, a, b, 0, sill, head, 1.6, 9); for (let x = a + .1; x < b - .1; x += .16) kit.box('sheer', f, x, (sill + head) / 2, x % .32 < .16 ? .13 : .10, .17, head - sill - .06, .012); }
}

/** Cream marquee where first-time visitors are welcomed; its exact place on the lawn is indicative. */
export function visitorsTent(kit, group) {
  const p = rects.portico, r = { ...p, ...toWorld(p, -15.5, -46.5) }, L = 9, D = 6, eave = 2.35, peak = 3.9, posts = [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]];
  kit.add('tent', faces([[V(-L / 2, eave, D / 2), V(L / 2, eave, D / 2), V(L / 4, peak, 0), V(-L / 4, peak, 0)], [V(L / 2, eave, -D / 2), V(-L / 2, eave, -D / 2), V(-L / 4, peak, 0), V(L / 4, peak, 0)], [V(L / 2, eave, D / 2), V(L / 2, eave, -D / 2), V(L / 4, peak, 0)], [V(-L / 2, eave, -D / 2), V(-L / 2, eave, D / 2), V(-L / 4, peak, 0)]]), r);
  for (const [a, b] of posts) kit.box('dark', r, a * L / 2, eave / 2, b * D / 2, .06, eave, .06); for (const b of [-1, 1]) kit.box('tent', r, 0, eave - .13, b * D / 2, L + .1, .28, .02); for (const a of [-1, 1]) kit.box('tent', r, a * L / 2, eave - .13, 0, .02, .28, D + .1);
  // Three walls with paned windows; the side towards the garden stays open.
  const side = (f, w) => { const n = Math.round(w / 3); for (let i = 0; i < n; i++) { const x = (i + .5) * w / n - w / 2, s = w / n; for (const e of [-1, 1]) kit.box('tent', f, x + e * (s / 2 - .32), 1.1, 0, .64, 2.2, .02); kit.box('tent', f, x, .32, 0, s - 1.28, .64, .02); kit.box('tent', f, x, 2.05, 0, s - 1.28, .3, .02); kit.box('glass', f, x, 1.27, 0, s - 1.28, 1.26, .01); for (let k = 1; k < 4; k++) kit.box('white', f, x - (s - 1.28) / 2 + k * (s - 1.28) / 4, 1.27, 0, .035, 1.26, .02); for (const y of [.95, 1.27, 1.6]) kit.box('white', f, x, y, 0, s - 1.28, .035, .02); } };
  side(turned(r, 0, -D / 2, 0), L); side(turned(r, -L / 2, 0, 1), D); side(turned(r, L / 2, 0, 1), D);
  kit.box('redcloth', r, 3, .42, 2.1, 1.8, .74, .7); kit.box('greenroof', r, 3.4, .93, 2.0, .5, .26, .36); kit.add('steel', new THREE.CylinderGeometry(.13, .13, .36, 14), r, 2.7, .97, 1.95);
  const map = words(512, 340, g => { g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 512, 340); g.fillStyle = '#2c5b3a'; g.font = 'italic 500 70px "Segoe Script", "Brush Script MT", cursive'; g.fillText('Karibu', 256, 110); g.fillStyle = '#333'; g.font = '700 74px Arial, sans-serif'; g.fillText('VISITORS', 256, 215); }), card = new THREE.Mesh(new THREE.PlaneGeometry(.5, .34), enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, map, side: THREE.DoubleSide }), 'plain')), c = toWorld(r, 2.45, 2.42); card.position.set(c.x, .97, c.z); card.rotation.set(-.35, r.angle, 0, 'YXZ'); card.name = 'visitors card'; group.add(card);
  const { cloth, frame } = chairGeometry(), m = chairMaterials(), items = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) if (j !== 3) items.push({ ...toWorld(r, -2.9 + j * .72 - (j > 3 ? .1 : 0), -1.9 + i * .95), y: .1, angle: r.angle - Math.PI / 2 });
  const blue = instanced(group, cloth, m.fabric, items, 'visitor chairs'), navy = new THREE.Color(0x17346e); items.forEach((_, i) => blue.setColorAt(i, navy)); instanced(group, frame, m.gold, items, 'visitor chair frames');
}
