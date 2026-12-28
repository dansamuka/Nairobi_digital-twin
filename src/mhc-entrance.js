// Grand staircase, portico, corridor and seating of Mamlaka Hill Chapel Ruaka.
// Finishes follow photographs supplied by the site owner, used as reference only.
import * as THREE from 'three';
import { enhance, seededRandom } from './realism.js';
import { rects, toLocal, toWorld, hallLayout } from './mhc-data.js';
import { V, metreBox, faces, glazing, instanced, coloured, turned, at } from './mhc-kit.js';
import { riserAt, levelAt } from './mhc-terrain.js';

const { floor: FL, stairs, corridor: hallway } = hallLayout;
const UP = V(0, 1, 0);
export function rod(a, b, radius, sides = 6) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(radius, radius, d.length(), sides, 1, true);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** Arching strap leaves in a pot. */
export function plant(kit, r, x, z, y, { pot = 'yellow', size = 1, seed = 1 } = {}) {
  const random = seededRandom(seed), h = .52 * size; kit.add(pot, new THREE.CylinderGeometry(.25 * size, .18 * size, h, 18), r, x, y + h / 2, z); kit.add('soil', new THREE.CylinderGeometry(.22 * size, .22 * size, .02, 14), r, x, y + h + .003, z);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4 + random() * .5, reach = (.25 + random() * .5) * size, top = (.45 + random() * .7) * size, w = .045 * size, c = Math.cos(a), s = Math.sin(a), pt = (t, k) => V(x + c * reach * t * t - s * k * w * (1 - t * .85), y + h + top * (t * 1.55 - t * t * .75), z + s * reach * t * t + c * k * w * (1 - t * .85)), list = [];
    for (let k = 0; k < 4; k++) list.push([pt(k / 4, -1), pt(k / 4, 1), pt((k + 1) / 4, 1), pt((k + 1) / 4, -1)]); kit.add('leaf', faces(list), r);
  }
}

export function grandStaircase(kit) {
  const p = rects.portico, { risers, rise, tread, width: W } = stairs, half = W / 2, strip = 1.12;
  for (let k = 1; k <= risers; k++) {
    const y = levelAt(k), z1 = riserAt(k), z0 = k < risers ? riserAt(k + 1) - .02 : -.05, depth = z1 - z0, zm = (z0 + z1) / 2;
    kit.box('granite', p, 0, y - .25, zm, W, .5, depth); kit.box('riser', p, 0, y - rise / 2 - .018, z1 + .004, W, rise - .036, .008); kit.box('nosing', p, 0, y - .015, z1 - .012, W + .002, .034, .062);
    // Black granite runner up the centre.
    if (k < risers) kit.box('polish', p, 0, y + .002, zm + .02, strip, .012, depth + .02); kit.box('polish', p, 0, y - rise / 2, z1 + .022, strip, rise + .008, .012);
    // Round lights set into alternate risers.
    if (k % 2) for (const x of [-4.1, -1.75, 1.75, 4.1]) { const g = new THREE.CylinderGeometry(.052, .052, .012, 16); g.rotateX(Math.PI / 2); kit.add('polish', g, p, x, y - rise / 2 - .012, z1 + .012); }
  }
  kit.box('concrete', p, 0, levelAt(0) - .33, riserAt(1) + .85, W + .5, .6, 1.8); // apron at the road
  // The rake of the stairs, level across the landing, shared by walls and rails.
  const run = rise ? risers / 2 * tread : 0, a = stairs.top, lines = [[a - 1.1, FL], [a, FL], [a + run, levelAt(risers / 2)], [riserAt(risers / 2), levelAt(risers / 2)], [riserAt(risers / 2) + run, levelAt(0)]];
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape(), add = .13; lines.forEach(([z, y], i) => shape[i ? 'lineTo' : 'moveTo'](z, y + add)); shape.lineTo(lines.at(-1)[0], levelAt(0) - 1.2); shape.lineTo(lines[0][0], -1.6);
    const g = new THREE.ExtrudeGeometry(shape, { depth: .26, bevelEnabled: false }).rotateY(-Math.PI / 2); kit.add('concrete', g, p, s * (half + .13) + .13);
    const x = s * (half + .13), points = lines.map(([z, y]) => V(x, y + add, z)), lift = (v, h) => V(v.x, v.y + h, v.z);
    for (let i = 1; i < points.length; i++) {
      for (const [h, r] of [[.92, .026], [.70, .011], [.50, .011], [.30, .011]]) kit.add('steel', rod(lift(points[i - 1], h), lift(points[i], h), r, h > .9 ? 9 : 5), p);
      const n = Math.max(1, Math.round(points[i].distanceTo(points[i - 1]) / 1.25)); for (let j = i === 1 ? 0 : 1; j <= n; j++) { const q = points[i - 1].clone().lerp(points[i], j / n); kit.add('steel', rod(q, lift(q, .92), .02, 7), p); }
    }
    // Planters where the stairs meet the porch, yellow and white as photographed.
    plant(kit, p, s * (half - .38), a - .55, FL, { pot: 'yellow', size: 1.05, seed: 11 + s }); plant(kit, p, s * (half - .95), a - .85, FL, { pot: 'yellow', size: .85, seed: 21 + s }); plant(kit, p, s * (half - .32), a - 1.25, FL, { pot: 'white', size: 1.5, seed: 31 + s });
  }
}

export function words(w, h, paint) {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; paint(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const signText = () => words(2048, 650, g => {
  const face = '"Century Gothic", "Avenir Next", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif'; g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, 2048, 650); g.fillStyle = '#23312f';
  g.font = `600 158px ${face}`; g.fillText('MAMLAKA HILL CHAPEL', 1024, 218, 1700); g.font = `600 92px ${face}`; g.fillText('Empowered to Transform', 1024, 354, 1420); g.fillRect(292, 418, 1464, 9);
  if ('letterSpacing' in g) g.letterSpacing = '16px'; g.font = `600 98px ${face}`; g.fillText('RUAKA', 1024, 506);
});
const verseText = () => words(2048, 330, g => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, 2048, 330); g.fillStyle = '#2a2c2e'; g.font = 'italic 500 122px "Segoe Script", "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive'; g.fillText('Enter His Gates with Thanksgiving', 1024, 98, 1860); g.fillText('And His Courts with Praise', 1024, 238, 1560); });
function board(group, r, x, y, z, w, h, map, name, ry = 0) {
  const face = enhance(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, map }), 'plain'), side = enhance(new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: .55 }), 'plain');
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .08), [side, side, side, side, face, side]), q = toWorld(r, x, z); m.position.set(q.x, y, q.z); m.rotation.y = r.angle + ry; m.castShadow = m.receiveShadow = true; m.name = name; group.add(m);
}

export function portico(kit, group) {
  const p = rects.portico, F = p.D / 2, W2 = p.L / 2, H = 6.9, open = 3.75, pier = 1.38, back = -.05, inner = W2 - pier;
  for (const s of [-1, 1]) kit.box('stone', p, s * (W2 - pier / 2), open / 2, (F + back) / 2, pier, open, F - back);
  kit.box('stone', p, 0, (open + H) / 2, .1, p.L, H - open, p.D - .2); kit.box('white', p, 0, H + .05, .1, p.L + .14, .1, p.D - .06);
  // Sign panel, flush with the parapet, over a narrow band of stone.
  board(group, p, 0, H - 1.3, F + .04, 8.05, 2.56, signText(), 'entrance sign');
  kit.box('plaster', p, 0, open - .03, (F + back) / 2, inner * 2, .06, F - back); for (const x of [-2.7, -.9, .9, 2.7]) kit.add('lamp', new THREE.CylinderGeometry(.09, .09, .02, 16), p, x, open - .068, 1.4);
  // Eight laser-cut gates, the outer ones closed and the centre ones folded open.
  const leaf = .97, fold = 1.3; for (const s of [-1, 1]) { let x = s * (inner - .04), z = F - .32; for (let i = 0; i < 4; i++) { const turn = i % 2 ? -1 : 1, bend = i < 2 ? .10 : fold, dx = -s * leaf * Math.cos(bend), dz = -turn * leaf * Math.sin(bend); const g = new THREE.PlaneGeometry(leaf - .03, open - .16); if (i % 2) g.scale(-1, 1, 1); kit.add('gate', g, p, x + dx / 2, FL + (open - .16) / 2 - .06, z + dz / 2, Math.atan2(-dz, dx)); for (const q of [[x, z], [x + dx, z + dz]]) kit.box('white', p, q[0], (FL + open) / 2, q[1], .045, open - FL - .04, .045); x += dx; z += dz; } }
  kit.box('white', p, 0, open - .1, F - .32, inner * 2, .1, .12);
  // Glazed doors at the back of the porch, the centre pair standing open, with
  // the verse from Psalm 100 on the white wall above them.
  const door = 2.5; for (const s of [-1, 1]) { glazing(kit, p, s < 0 ? -inner : 1, s < 0 ? -1 : inner, back, FL, door, 1.0, 2.1); const g = turned(p, s, back - .5, 1); kit.box('glass', g, 0, 1.32, 0, .92, 2.2, .02); for (const x of [-.46, .46]) kit.box('frame', g, x, 1.32, 0, .06, 2.24, .05); for (const y of [.24, 2.42]) kit.box('frame', g, 0, y, 0, .92, .07, .05); }
  kit.box('plaster', p, 0, (door + open) / 2, back - .03, inner * 2, open - door, .16); kit.box('frame', p, 0, door, back, inner * 2, .08, .12);
  board(group, p, 0, (door + open) / 2 + .02, back + .06, 6.6, 1.06, verseText(), 'entrance verse');
}

export function corridor(kit, group, axis) {
  const r = rects.auditorium, strip = rects.frontStrip, p = rects.portico, z0 = r.D / 2, z1 = toLocal(r, strip).z + strip.D / 2, c = toLocal(strip, p).x, h = 4.0, front = strip.D / 2, L = r.L, { door, ceiling } = hallway, wall = .22;
  // Outer side: glazed bays between stone piers either side of the portico.
  for (const [a, b] of [[-strip.L / 2, c - p.L / 2], [c + p.L / 2, strip.L / 2]]) {
    const w = b - a, m = (a + b) / 2, n = Math.max(1, Math.round(w / 4.2)); kit.box('white', strip, m, h - .02, front + .12, w, .42, .07); kit.box('stone', strip, m, .5, front - .1, w, .8, .22);
    for (let i = 0; i <= n; i++) kit.box('stone', strip, a + .25 + i * (w - .5) / n, h / 2, front - .1, .5, h, .34);
    for (let i = 0; i < n; i++) { const s = (w - .5) / n; glazing(kit, strip, a + .5 + i * s, a + i * s + s, front - .1, .9, h - .1, 1.2, 1.7); }
  }
  kit.box('brownroof', r, 0, h, (z0 + z1) / 2, L + .5, .14, z1 - z0 + .2);
  // Continuous floor and ceiling, end to end.
  const zm = (z0 + z1) / 2, d = z1 - z0; kit.box('floor', r, 0, FL - .05, zm, L, .1, d); kit.box('plaster', r, 0, ceiling + .03, zm, L, .06, d); for (let x = -L / 2 + 1.5; x < L / 2; x += 2.4) kit.add('lamp', new THREE.CylinderGeometry(.1, .1, .02, 16), r, x, ceiling - .008, zm);
  // Solid wall to the sanctuary with a second entrance on the same line.
  const a0 = axis - door / 2, a1 = axis + door / 2, top = 2.75; for (const [a, b] of [[-L / 2, a0], [a1, L / 2]]) { kit.box('plaster', r, (a + b) / 2, (FL + 4.12) / 2, z0, b - a, 4.12 - FL, wall); kit.box('wood', r, (a + b) / 2, FL + .07, z0, b - a, .14, wall + .03); }
  kit.box('plaster', r, axis, (top + 4.12) / 2, z0, door, 4.12 - top, wall); glazing(kit, r, -L / 2, L / 2, z0, 4.12, 4.7, 2.5, 9);
  for (const s of [-1, 1]) {
    kit.box('wood', r, axis + s * (door / 2 + .05), (FL + top) / 2, z0, .14, top - FL, wall + .08); kit.box('wood', r, axis + s * .98, (FL + top) / 2, z0, .1, top - FL, .16); kit.box('glass', r, axis + s * 1.44, (FL + top) / 2, z0, .86, top - FL, .02);
    // Panelled glass leaves, held open into the sanctuary.
    const g = turned(r, axis + s * .95, z0 - .52, 1); kit.box('glass', g, 0, 1.45, 0, .66, 2.1, .02); for (const x of [-.4, .4]) kit.box('wood', g, x, (FL + top) / 2, 0, .13, top - FL - .06, .05); for (const y of [.36, 2.6]) kit.box('wood', g, 0, y, 0, .8, y < 1 ? .28 : .2, .05); kit.add('steel', rod(V(-.28 * s, 1.0, .06), V(-.28 * s, 1.6, .06), .014, 7), g);
  }
  kit.box('wood', r, axis, top + .04, z0, door + .24, .14, wall + .08); kit.box('carpet', r, axis, FL + .008, zm, 1.9, .016, d);
  // Glass doors close the corridor at each end.
  for (const s of [-1, 1]) { const e = turned(r, s * (L / 2 - .05), zm, 1); glazing(kit, e, -d / 2, d / 2, 0, FL, ceiling, .98, 2.15); }
  for (const x of [-21, -14.5, -8, 6.5, 13, 19.5]) { plant(kit, r, x, z0 + .5, FL, { pot: 'white', size: 1.15, seed: Math.round(x * 7) + 400 }); kit.box('wood', r, x + 1.7, FL + .43, z0 + .42, 1.7, .06, .42); for (const k of [-.7, .7]) kit.box('dark', r, x + 1.7 + k, FL + .2, z0 + .42, .05, .4, .36); }
}

// ---------------------------------------------------------------- seating
/** Rounded pad: an outline in the plane, thickness t, softened edges. */
function pad(outline, t, soft, rings = 1) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: t - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: rings, curveSegments: 1 }); return g.translate(0, 0, soft - t / 2); }
export function chairGeometry() {
  // Stacking banquet chair, facing local -X: deep seat cushion, padded back with
  // rounded shoulders, and a gold tube frame.
  const seat = pad([[-.19, -.21], [.17, -.20], [.20, -.17], [.20, .17], [.17, .20], [-.19, .21], [-.225, .17], [-.225, -.17]], .085, .026, 2).rotateX(-Math.PI / 2).translate(-.01, .465, 0);
  // The back is a crown shape, flat on top with sloping shoulders, and the gold
  // tube follows its whole edge, as in the photographs of the sanctuary.
  const lean = -.16, crown = [[-.185, 0], [.185, 0], [.215, .33], [.12, .455], [-.12, .455], [-.215, .33]];
  const back = pad(crown, .055, .018).rotateY(Math.PI / 2).rotateZ(lean).translate(.205, .515, 0);
  const cloth = coloured([[seat, 0xffffff], [back, 0xe8e8e8]]);
  const tube = [], add = (a, b, r = .0125, n = 5) => tube.push([rod(V(...a), V(...b), r, n), 0xd9a441]), edge = ([z, y]) => [.205 - Math.sin(lean) * y + .004, .515 + Math.cos(lean) * y, -z];
  for (let i = 1; i < crown.length; i++) add(edge(crown[i]), edge(crown[(i + 1) % crown.length]), .016, 5);
  for (const s of [-1, 1]) {
    add([-.235, 0, s * .205], [-.19, .43, s * .185]); add([.275, 0, s * .205], [.19, .43, s * .19]); add([.19, .43, s * .19], [.21, .53, s * .187], .014);
    add([-.19, .425, s * .188], [.19, .425, s * .192], .011, 4); add([-.215, .16, s * .197], [.245, .16, s * .198], .008, 4);
  }
  add([.243, .16, -.198], [.243, .16, .198], .008, 4); add([-.19, .42, -.185], [-.19, .42, .185], .011, 4);
  return { cloth, frame: coloured(tube) };
}
/** Seat positions in the entrance-axis frame q: +X to the stage, +Z along the hall. */
export function seatPlan(q, r, stageFront) {
  const seats = [], axis = toLocal(r, q).x, west = -r.L / 2 + hallLayout.partition + 1.3 - axis, east = r.L / 2 - 1.3 - axis, back = -r.D / 2 + 3.1, pitch = .54;
  const place = (x, z, fx, fz, turn) => { const wx = q.ex * fx - q.ez * fz, wz = q.ez * fx + q.ex * fz; seats.push({ ...toWorld(q, x, z), y: FL, angle: Math.atan2(wz, -wx), turn, front: turn === 0 && x > stageFront - 4 }); };
  // Centre: straight on, with an aisle on the line of both entrances.
  for (let x = stageFront - 2.5; x > back; x -= .95) for (const s of [-1, 1]) for (let i = 0; i < 15; i++) place(x, s * (1.15 + i * pitch), 1, 0, 0);
  for (const s of [-1, 1]) {
    const edge = s < 0 ? -west : east, inner = 9.75, flank = edge - (s < 0 ? 3.0 : 3.9), aisle = 1.05, k = Math.SQRT1_2;
    // Far edges: rows along the end walls, turned 90 degrees to face the stage.
    for (let row = 0; row * .95 < edge - flank + .01; row++) for (let x = -1.6; x < 10.2; x += pitch) if (Math.abs(x - 4.4) > .55) place(x, s * (edge - row * .95), 0, -s, 90);
    // Between them: angled 45 degrees. The block wraps behind the far-edge rows.
    const fits = (x, z) => x > back + .1 && z > inner + .25 && z < edge && x < stageFront - .9 && !(x > -1.6 - aisle - .3 && z > flank - aisle - .3);
    for (let row = -40; row < 40; row++) for (let i = -60; i < 60; i++) { if (i % 14 === 0) continue; const u = row * .98, v = i * pitch, x = u * k + v * k, z = 16 - u * k + v * k; if (fits(x, z)) place(x, s * z, k, -s * k, 45); }
  }
  return seats;
}
export const chairMaterials = () => ({
  fabric: enhance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, emissive: 0x2c0608, emissiveIntensity: .5 }), 'plain'),
  gold: enhance(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .7, emissive: 0x3a2606, emissiveIntensity: .5 }), 'plain')
});
export function seating(group, q, r, stageFront) {
  const { cloth, frame } = chairGeometry(), seats = seatPlan(q, r, stageFront);
  const { fabric, gold } = chairMaterials(), red = new THREE.Color(0xb3131f), navy = new THREE.Color(0x1a1f33);
  const pads = instanced(group, cloth, fabric, seats, 'auditorium chairs'); pads.userData.turns = seats.map(s => s.turn); seats.forEach((s, i) => pads.setColorAt(i, s.front ? navy : red)); // the first rows are dark in the photographs
  instanced(group, frame, gold, seats, 'auditorium chair frames');
}
