import * as THREE from 'three';
import {
  P, cabinet, chair, desk, dogleg, person, plant, room, shot, table, toilets, tube, vary, wall,
} from './campus-interior-kit.js';

/**
 * Civil Engineering Block. Local x runs along Harry Thuku Road, z from the rear (0) to the road (28.94).
 * Wing lines, floor bands and window rows repeat the exterior model in campus-precinct.js.
 */
const U = 32.14, D = 28.94, A = 12.86, B = 23.62, COURT = 11, GALLERY = 24.9;
const floors = [0, 3.25, 6.65];

/** Lecture theatre: pale tip-up seats behind curved timber benches under a sagging boarded ceiling. */
function theatre(m, y) {
  const x = 6.4, half = 6, rows = 13, front = 21.6, pitch = .97, step = floors[1] / rows;
  // Rows bow away from the speaker at the ends.
  const curve = (dx, z) => P(x + dx, z + .9 * (dx / half) ** 2);
  m.rect('concrete', .4, 22.2, 12.46, 28.6, y, .2);
  m.rect('timber', 1.6, 24.6, 11.2, 28.5, y + .3, .3);
  for (let row = 0; row < rows; row++) {
    const z = front - row * pitch, top = y + (row + 1) * step, edge = Array.from({length: 15}, (_, i) => curve((i / 14 - .5) * half * 2, z + .5));
    m.slab('screed', [...edge, ...edge.map(p => P(p.x, p.z - pitch)).reverse()], top, step + .06);
    const seats = Math.floor((row + 1) * 200 / rows) - Math.floor(row * 200 / rows);
    for (const [from, to, share] of [[-5.8, -.2, .5], [1.05, 5.8, .5]]) {
      const n = share && from < 0 ? Math.ceil(seats * .54) : seats - Math.ceil(seats * .54), w = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const dx = from + (i + .5) * w, p = curve(dx, z), turn = Math.PI - Math.atan(1.8 * dx / half ** 2);
        m.soft('pad', p.x, top + .43, p.z - .02, w - .06, .07, .4, turn);
        m.soft('pad', p.x + Math.sin(turn) * .2, top + .73, p.z + Math.cos(turn) * .2, w - .05, .46, .06, turn);
        m.box('steel', p.x, top + .2, p.z - .1, .05, .4, .22, turn);
        if (vary(dx * 4.7 + row * 3.1) < .16) person(m, p.x, p.z, {y: top, seated: true, facing: turn});
      }
      // Continuous writing bench and its curved front panel.
      const line = Array.from({length: 9}, (_, i) => curve(from + (to - from) * i / 8, z + .43));
      for (let i = 0; i < 8; i++) {
        m.edge('desktop', line[i], line[i + 1], top + .74, .035, .32);
        m.edge('desktop', P(line[i].x, line[i].z + .13), P(line[i + 1].x, line[i + 1].z + .13), top + .45, .54, .03);
      }
    }
  }
  // Speaker's wall, demonstration bench and lectern.
  m.box('white', 6.4, y + 1.75, 28.5, 5.4, 1.3, .06); m.box('walnut', 6.4, y + .75, 26, 3.6, .9, .7); m.box('blackTop', 6.4, y + 1.22, 26, 3.7, .04, .8);
  m.box('walnut', 9.6, y + .85, 25.6, .6, 1.1, .5); person(m, 9.6, 26.3, {y: y + .3, facing: 0});
  // Vertical boarding on the court side with upright tubes, as photographed.
  m.box('batten', 12.5, y + 1.24, 17.6, .1, 2.48, 21.6); m.box('batten', 12.5, y + 4.4, 17.6, .1, 3.84, 21.6, 0, true);
  for (const z of [11.5, 15, 18.5, 22]) { m.box('white', 12.42, y + 4.4, z, .08, 1.5, .14, 0, true); m.box('bright', 12.36, y + 4.4, z, .05, 1.42, .06, 0, true); }
  // Outer walls of the double-height hall: solid below, high windows above.
  if (y < 0) { for (const [cx, cz, w, d] of [[.28, 18.6, .24, 20], [6.4, 28.72, 12.3, .24], [12.62, 18.6, .16, 20]]) m.box('cream', cx, y / 2 - .15, cz, w, -y - .3, d); m.box('cream', 6.4, y / 2 - .15, 8.62, 12.2, -y - .3, .12); }
  const high = y + 3.05, tall = 6.75 - 3.05;
  if (!y) {
    m.box('cream', 6.4, high + tall / 2, 28.78, 12.6, tall, .24, 0, true); m.box('cream', 6.4, high + tall / 2, 8.4, 12.2, tall, .12, 0, true);
    m.box('cream', .28, high + .35, 17.2, .24, .7, 23.2, 0, true); m.box('cream', .28, high + 2.95, 17.2, .24, 1.5, 23.2, 0, true);
    for (let i = 0; i < 8; i++) { const z = 8.05 + i * 3.1; m.box('cream', .28, high + 1.45, z, .24, 1.5, 1.2, 0, true); m.box('glass', .28, high + 1.45, z + 1.55, .03, 1.5, 1.9, 0, true); m.box('greySteel', .28, high + 1.45, z + 1.55, .06, 1.5, .05, 0, true); }
  }
  // Tan curtains hang between the high windows.
  for (let i = 0; i < 6; i++) { const z = 9.6 + i * 3.1; if (y) continue; m.box('curtain', .42, y + 4.7, z - .72, .06, 1.7, .34, 0, true); m.box('curtain', .42, y + 4.7, z + .72, .06, 1.7, .34, 0, true); }
  // The ceiling falls and rises in overlapping timber shells with white fascias.
  for (let k = 0; k < 3; k++) {
    const z0 = 28.5 - k * 7.4, profile = Array.from({length: 11}, (_, i) => { const t = i / 10; return [z0 - t * 7.6, y + 6.15 + k * .16 - Math.sin(t * Math.PI) * .75]; });
    m.sheet('plankCeiling', profile, .35, 12.45, true);
    m.box('soffit', 6.4, profile[0][1] + .16, z0, 12.1, .34, .1, 0, true);
    for (const t of [3, 6, 9]) for (const px of [3, 6.4, 9.8]) tube(m, px, profile[t][0], profile[t][1], 1.3);
  }
}

/** Outer walls with the exterior's own window rhythm. */
function shell(m, storey) {
  const centre = [1.6, 1.45, 1.7][storey], sill = centre - .72, bays = (length, count, w = 1.5, h = 1.45, s = sill) => Array.from({length: count}, (_, i) => ({at: length * (i + .5) / count, type: 'window', w, h, sill: s}));
  const e = .16, opts = {thick: .24, color: 'cream', top: m.ceiling, skirting: false};
  wall(m, P(e, e), P(e, D - e), {...opts, openings: bays(D - 2 * e, 9)});
  wall(m, P(U - e, e), P(U - e, D - e), {...opts, openings: bays(D - 2 * e, 9)});
  wall(m, P(e, e), P(U - e, e), {...opts, openings: bays(U - 2 * e, 10)});
  wall(m, P(e, D - e), P(A, D - e), {...opts, openings: storey === 1 ? [3.7, 11.4].map(at => ({at, type: 'window', w: 1.5, h: 1.5, sill: .6})) : [1.2, 6.3, 11.4].map(at => ({at, type: 'window', w: 1.4, h: 1.1, sill: storey ? 1.1 : .85}))});
  wall(m, P(B, D - e), P(U - e, D - e), {...opts, openings: bays(U - B - e, 3, .95, 1.65, [1.55, 1.4, 1.7][storey] - .82)});
}

/** Open galleries, blue lattice rails and the court with its tank stem. */
function court(m, storey) {
  const W = B - A;
  m.round('concrete', 18.89, 1.6 + (storey ? 0 : .0), 14.2, .72, 3.2); m.round('concrete', 18.89, 5.4, 14.2, .72, 4.4, true);
  for (const x of [A + W * .17, A + W * .83]) m.box('ivory', x, m.ceiling / 2, 28.3, .42, m.ceiling, .42);
  if (storey) {
    for (const [z, solid] of [[27.72, true], [GALLERY, false], [COURT + 1.7, false]]) {
      m.box('trimBlue', (A + B) / 2, 1.06, z, W, .09, .11); m.box('trimBlue', (A + B) / 2, .18, z, W, .07, .09);
      const n = 12, w = W / n;
      for (let i = 0; i <= n; i++) m.box('trimBlue', A + w * i, .6, z, .06, .9, .07);
      if (solid) for (let i = 0; i < n; i++) for (const s of [-1, 1]) m.beam('trimBlue', [A + w * i, .6 - s * .38, z], [A + w * (i + 1), .6 + s * .38, z], .05, .04);
      else for (let i = 0; i < n * 5; i++) m.box('trimBlue', A + w * (i + .5) / 5, .6, z, .02, .8, .02);
    }
    return;
  }
  // Pierced block screens beside the entrance.
  for (const [x0, x1] of [[A + .4, A + W * .33], [A + W * .62, B - .4]]) {
    const n = Math.round((x1 - x0) / .4);
    for (let i = 0; i <= n; i++) m.box('ivory', x0 + (x1 - x0) * i / n, 1.05, 27.64, .1, 2.1, .2);
    for (let r = 0; r <= 5; r++) m.box('ivory', (x0 + x1) / 2, .1 + r * .39, 27.64, x1 - x0, .1, .2);
  }
  m.sign('CIVIL ENGINEERING', A + W / 2, 2.62, 27.8, 3.6, .3, {ground: '#2d5b9b', both: true});
  for (const [x, z] of [[14.6, 20.4], [21.9, 20.4], [14.6, 13.4]]) { m.box('ivory', x, .22, z, 1.6, .44, 1.6); plant(m, x, z, 1.5); }
  for (const x of [16.6, 20.6]) { m.box('desktop', x, .44, 22.4, 1.7, .06, .4); for (const s of [-.7, .7]) m.box('concrete', x + s, .21, 22.4, .12, .42, .36); }
  m.sign('NOTICES', 18.2, 1.6, COURT + .2, 2.2, 1, {ink: '#5a4630', ground: '#c7ab7d'});
}

/** The storeys above and below, seen across the open court. */
function courtStoreys(m, storey) {
  const W = B - A, cx = (A + B) / 2;
  floors.forEach((height, k) => {
    if (k === storey) return;
    const y = height - floors[storey], over = k > storey, h = (floors[k + 1] ?? 10.2) - height, box = (...args) => m.box(...args, 0, over);
    if (k) for (const [z, d] of [[COURT + .9, 1.8], [26.4, 2.9]]) {
      box('ivory', cx, y - .13, z, W, .26, d);
      const rail = z < 20 ? COURT + 1.7 : GALLERY;
      box('trimBlue', cx, y + 1.06, rail, W, .09, .11); box('trimBlue', cx, y + .18, rail, W, .07, .09);
      for (let i = 0; i <= 48; i++) box('trimBlue', A + W * i / 48, y + .6, rail, i % 4 ? .02 : .06, .86, .05);
    } else m.rect('concrete', A, COURT, B, 28.6, y, .1);
    // Side walls run past both galleries and overlap the storey below.
    const base = over ? y - .34 : y, tall = h + y - base, mid = base + tall / 2;
    for (const x of [A - .02, B + .02]) box('plaster', x, mid, (COURT + 28.6) / 2, .1, tall, 28.6 - COURT); box('plaster', cx, mid, COURT - .02, W, tall, .1);
    if (k !== 1) for (const z of [15.2, 18.6, 22]) { box('white', B - .05, y + 1.6, z, .06, 1.2, 1.9); box('navy', B - .08, y + 1.6, z, .04, 1.08, 1.78); }
    for (const x of [14.7, 20.3]) box(x > 16 ? 'teal' : 'dark', x, y + 1.05, COURT + .05, x > 16 ? .95 : 2.4, 2.1, .05);
  });
  const roof = 10.6 - floors[storey];
  m.round('ivory', 18.89, roof + 3.8, 14.2, 2.75, 1.7, true); m.round('ivory', 18.89, roof + 5, 14.2, .82, 1.6, true); m.round('concrete', 18.89, roof + 1, 14.2, .72, 4, true);
}

/** Chemistry-style bench: black top, white drawers, sink, swan-neck taps and glassware. */
function wetBench(m, x, z, length, seed = 0) {
  m.box('blackTop', x, .92, z, length, .05, 1.35);
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) m.box('white', x + (i / 4 - .5) * (length - .16), .45, z + s * .56, .1, .9, .1);
  for (const s of [-1, 1]) for (const px of [-length * .36, length * .12]) { m.box('white', x + px, .48, z + s * .4, .95, .78, .44); for (let i = 0; i < 4; i++) { m.box('black', x + px, .18 + i * .19, z + s * .623, .9, .006, .004); m.box('chrome', x + px, .28 + i * .19, z + s * .635, .22, .02, .03); } }
  for (const px of [-length * .1, length * .34]) {
    m.box('desktop', x + px, .945, z, .62, .012, .42); m.box('black', x + px, .95, z, .5, .008, .32);
    for (const s of [-.12, .12]) m.run('chrome', [[x + px + s, .94, z + .26], [x + px + s, 1.24, z + .26], [x + px + s, 1.24, z + .1], [x + px + s, 1.14, z + .1]], .022);
  }
  for (let i = 0; i < 9; i++) {
    const px = x + (vary(seed + i) - .5) * (length - .5), pz = z + (vary(seed + i + 20) - .5) * .95, kind = i % 4;
    if (kind === 0) { m.part('glass', [px, 1.0, pz], [.13, .12, .13], 0, false, 'cone'); m.round('glass', px, 1.1, pz, .035, .12); }
    else if (kind === 1) m.round('gold', px, 1.0, pz, .1, .13);
    else if (kind === 2) { m.box('steel', px, .955, pz, .16, .02, .12); m.round('steel', px, 1.25, pz, .014, .6); m.round('glass', px + .06, 1.28, pz, .02, .5); }
    else { m.ball('glass', px, 1.05, pz, .28, .22, .28); m.round('white', px, 1.18, pz, .06, .04); }
  }
}

function healthLab(m) {
  const x = 27.9;
  m.rect('parquet', 23.86, 6, 31.9, 28.7, .012, .012);
  for (const z of [10.2, 13.6, 17, 20.4, 23.8]) {
    wetBench(m, x + .5, z, 5.6, z);
    for (let i = 0; i < 4; i++) if (vary(z + i) > .35) chair(m, x - 1.6 + i * 1.35, z + 1.05, {style: 'stool'});
  }
  for (const [px, z, f] of [[26.6, 11.5, 0], [29.2, 18.3, 0], [27.4, 21.9, 0], [25, 26.2, 1.6]]) person(m, px, z, {facing: f});
  // Fume cupboards at the rear wall.
  for (let i = 0; i < 4; i++) { const px = 25.3 + i * 1.7; m.box('white', px, .45, 6.6, 1.62, .9, .85); m.box('blackTop', px, .92, 6.6, 1.64, .04, .9); m.box('white', px, 2.06, 6.4, 1.62, .82, .5); m.box('glass', px, 1.4, 6.98, 1.5, .8, .02); for (const s of [-1, 1]) m.box('white', px + s * .79, 1.5, 6.6, .05, 1.1, .85); }
  m.box('mint', 27.9, 1.24, 6.09, 7.9, 2.48, .03); m.box('mint', 27.9, 2.72, 6.09, 7.9, .46, .03, 0, true);
  cabinet(m, 31.5, 26.4, 2.6, {facing: -Math.PI / 2, color: 'desktop'}); m.soft('equipCream', 25, .8, 27.6, .9, 1.6, .8); m.sign('INCUBATOR', 25, 1.3, 27.19, .5, .12, {facing: Math.PI, ground: '#6b6552'});
  for (let z = 8.4; z < 28; z += 3.4) { m.box('soffit', 27.9, m.ceiling - .14, z - 1.7, 8, .28, .28, 0, true); for (const px of [26, 29.8]) tube(m, px, z, m.ceiling); }
}

/** Long framed drawing tables, as in the photograph of Room 231A. */
function lectureRoom(m, x0, z0, x1, z1, name, door) {
  const w = x1 - x0, x = (x0 + x1) / 2, west = x0 < 5, board = z0;
  m.rect('blueFloor', x0, z0, x1, z1, .012, .012);
  const columns = w > 10 ? 3 : 2, length = (w - 1 - (columns - 1) * .75) / columns;
  for (let z = board + 3; z < z1 - .8; z += 1.28) for (let c = 0; c < columns; c++) {
    const px = x0 + .5 + length / 2 + c * (length + .75);
    m.box('desktop', px, .76, z, length, .04, .52);
    for (const s of [-1, 1]) { m.box('greySteel', px + s * (length / 2 - .2), .38, z - .16, .04, .76, .04); m.beam('greySteel', [px + s * (length / 2 - .2), .06, z - .2], [px + s * (length / 2 - .2), .42, z + .56], .035, .035); m.box('greySteel', px + s * (length / 2 - .2), .05, z + .16, .04, .05, .9); }
    m.box('greySteel', px, .68, z, length - .3, .04, .04); m.box('desktop', px, .45, z + .58, length, .035, .27);
    for (let i = 0; i < 4; i++) if (vary(px * 3 + z * 2.3 + i) < .22) person(m, px + (i - 1.5) * length / 4, z + .58, {seated: true});
  }
  for (const s of [-1, 1]) { m.box('steel', x + s * 1.25, 1.62, board + .1, 2.44, 1.3, .03); m.box('white', x + s * 1.25, 1.62, board + .12, 2.36, 1.22, .03); }
  table(m, x + 2.6, board + 1.5, 1.5, .7, {seats: 0}); person(m, x - 1.4, board + 1, {facing: Math.PI});
  // Timber panelling and cupboards on the inner wall.
  const side = west ? x1 - .1 : x0 + .1;
  if (west) { const from = door === 'far' ? board + .2 : board + 2, to = door === 'far' ? z1 - 3.4 : z1 - .2; m.box('batten', side, 1.24, (from + to) / 2, .05, 2.48, to - from); for (let z = from + .6; z < to - .4; z += 1.2) m.box('chrome', side - .05, 1.1, z, .03, .16, .02); }
  for (let z = board + 1.6; z < z1; z += 2.6) for (const f of [.25, .75]) tube(m, x0 + w * f, z, m.ceiling, 1.5);
  m.caption(name, x, (z0 + z1) / 2, 5);
}

export function buildCivil(m, level) {
  const storey = {G: 0, 1: 1, 2: 2}[level.id];
  m.ceiling = [2.95, 3.1, 3.35][storey];
  const void1 = [P(.4, 8.7), P(12.46, 8.7), P(12.46, 28.6), P(.4, 28.6)], open = [P(A + .1, COURT + 1.8), P(B - .1, COURT + 1.8), P(B - .1, GALLERY - .1), P(A + .1, GALLERY - .1)];
  m.slab(storey === 2 ? 'polished' : 'screed', m.ring, 0, .3, storey ? [...(storey === 1 ? [void1] : []), open] : []);
  shell(m, storey);
  // Ceilings: beams over the wings, open sky over the court.
  const lid = storey === 0 ? 'soffit' : storey === 1 ? 'soffit' : 'ceilingTile', y = m.ceiling + .2;
  if (storey === 2) m.rect(lid, .1, .1, A, D - .1, y, .2, true); else m.rect(lid, .1, .1, A, 8.6, y, .2, true);
  m.rect(lid, A, .1, B, storey === 0 ? COURT + 1.8 : COURT + 1.9, y, .2, true); m.rect(lid, B, .1, U - .1, D - .1, y, .2, true); m.rect(lid, A, GALLERY - .1, B, 28.6, y, .2, true);
  court(m, storey);
  courtStoreys(m, storey);

  // Rear block: stair, washrooms and one large room.
  wall(m, P(A, .2), P(A, COURT), {out: 1, openings: [{at: 7.4, w: 1.6, label: storey === 2 ? 'CB 231B' : 'CELT', double: true, leaf: 'teal'}]});
  wall(m, P(B, COURT), P(B, .2), {out: 1, openings: storey ? [{at: 1.2, w: 1.2, type: 'gap', h: 2.3}] : []});
  wall(m, P(A, COURT), P(B, COURT), {out: -1, openings: [{at: 1.8, w: 2.4, type: 'gap', h: 2.4}, {at: 7.4, label: ['Computers', 'Seminar', 'Postgrad'][storey], leaf: 'teal'}]});
  wall(m, P(16.5, .2), P(16.5, COURT), {openings: [{at: 2.6, label: 'WC', leaf: 'teal'}], out: 1});
  wall(m, P(16.5, 4.6), P(B, 4.6));
  toilets(m, 20.4, 2.6, 5.8, 3.8, 4);
  dogleg(m, 14.75, 6.6, 3.1, 3.3, {rail: 'trimBlue', up: storey < 2});
  m.caption('Stair', 14.7, 6, 2.6); m.caption('Washrooms', 20, 2.4, 4);
  for (const px of [18.4, 21.6]) for (const z of [6.2, 9]) tube(m, px, z, m.ceiling);
  if (storey === 0) { for (const z of [6.4, 8.7]) table(m, 20, z, 5, 1.3, {seats: 4, computers: true, people: .3}); m.caption('Computer workstations', 20, 9.9, 5.6); }
  else if (storey === 1) { m.soft('paleWood', 20, .73, 7.8, 5, .07, 1.4); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) chair(m, 17.9 + i * .84, 7.8 + s * 1.1, {facing: s > 0 ? 0 : Math.PI}); m.box('white', 20, 1.6, 4.7, 2.6, 1.2, .04); m.caption('Seminar room', 20, 9.9, 5); }
  else { for (const z of [6.2, 8.8]) table(m, 20, z, 5.2, 1.3, {seats: 4, dividers: true, people: .3}); m.caption('Postgraduate study', 20, 9.9, 5.2); }

  if (storey < 2) {
    theatre(m, -floors[storey]);
    if (!storey) {
      wall(m, P(.3, 5.4), P(A, 5.4), {out: -1, openings: [{at: 10.8, label: 'Store', leaf: 'teal'}]});
      for (const x of [2.2, 5.4, 8.6]) cabinet(m, x, .75, 2.8);
      m.caption('Store below the seating', 6, 3, 6); m.caption('Civil Engineering Lecture Theatre (CELT)\n200 seats', 6.4, 16, 9.5);
      wall(m, P(A, GALLERY), P(A, 28.6), {out: 1, openings: [{at: 1.9, w: 1.6, label: 'CELT', double: true, leaf: 'teal'}]}); wall(m, P(A, COURT), P(A, GALLERY), {top: m.ceiling});
    } else {
      m.box('steel', 6.4, 1.02, 8.55, 12, .05, .05); for (let x = .8; x < 12.4; x += 1.2) m.box('steel', x, .5, 8.55, .04, 1, .04);
      for (const x of [2.6, 6, 9.4]) m.soft('navy', x, .28, 1.2, 2.2, .5, .7);
      m.caption('CELT rear entrance', 6.4, 4.4, 5.6); m.caption('CELT · upper rows', 6.4, 16, 6);
      wall(m, P(A, COURT), P(A, 28.6), {top: m.ceiling});
    }
  } else {
    wall(m, P(.3, 14.5), P(A, 14.5)); wall(m, P(A, COURT), P(A, 28.6), {out: 1, openings: [{at: 15.4, w: 1.1, label: 'CB 231A', leaf: 'teal'}]});
    lectureRoom(m, .3, 14.6, A - .06, 28.6, 'Lecture Room 231A', 'far'); lectureRoom(m, .3, .3, A - .06, 14.4, 'Lecture Room 231B', 'far');
  }

  const views = [];
  if (storey === 0) {
    wall(m, P(B, 28.6), P(B, COURT), {out: 1, openings: [{at: 2.2, w: 1.6, label: 'PHE Lab', double: true, leaf: 'teal'}, ...[6.8, 10.4, 14].map(at => ({at, type: 'window', w: 1.8, h: 1.1, sill: 1.1}))]});
    wall(m, P(B, 6), P(U - .3, 6), {openings: [{at: 7.4, label: 'Prep', leaf: 'teal'}], out: -1});
    healthLab(m); for (let i = 0; i < 3; i++) cabinet(m, 25.4 + i * 2.2, .75, 2); table(m, 27.6, 3.4, 4, 1, {seats: 0}); m.caption('Preparation store', 27.8, 2.4, 5); m.caption('Public Health Engineering Laboratory', 27.9, 15.3, 7.6);
    m.caption('Inner court', 18.2, 18, 4.4); m.caption('Entrance', 18.2, 26.4, 4);
    for (const [x, z, f] of [[17.4, 25.8, .3], [19, 26.2, 2.6], [15.8, 17.2, 1], [14.6, 22.4, 0]]) person(m, x, z, {facing: f});
    views.push(shot('CELT from the front', [2.5, 1.95, 25.6], [8.6, 3.1, 11]), shot('CELT from the rear', [10.9, 4.95, 7.5], [5, 1.4, 26]),
      shot('Public Health Engineering Laboratory', [24.7, 1.66, 25.4], [29.4, 1.05, 12]), shot('Inner court', [22.4, 1.66, 24], [15.4, 2.3, 12.4]));
  } else if (storey === 1) {
    wall(m, P(B, 28.6), P(B, COURT), {out: 1, openings: [{at: 2.4, w: 1.4, type: 'gap', h: 2.3}, ...[7, 10.4, 13.8].map(at => ({at, type: 'window', w: 1.8, h: 1.2, sill: 1}))]});
    const rooms = [['Chairman', 'Chairman’s office', 22.8, 28.6], ['Secretary', 'Department secretary', 18.6, 22.8], ['110', 'Room 110 · Postgraduate coordinator', 14.4, 18.6], ['Staff', 'Staff offices', 10.2, 14.4], ['Staff', 'Staff offices', 5.6, 10.2], ['Technologist', 'Technologists', .3, 5.6]];
    wall(m, P(25.3, 28.6), P(25.3, .3), {out: 1, openings: rooms.map(([label, , z0, z1]) => ({at: 28.6 - (z0 + z1) / 2, label, leaf: 'desktop'}))});
    rooms.forEach(([, name, z0, z1], i) => {
      const z = (z0 + z1) / 2, x = 28.7;
      if (i) wall(m, P(25.3, z1), P(U - .3, z1));
      if (i === 0) { m.rect('maroon', 25.4, z0 + .1, 31.8, z1 - .1, .012, .012); desk(m, 29.6, z - .2, {executive: true, occupied: true, facing: Math.PI / 2}); m.soft('paleWood', 27.2, .73, z + 1.5, 2.4, .06, 1); for (const s of [-1, 1]) for (const dx of [-.6, .6]) chair(m, 27.2 + dx, z + 1.5 + s * .8, {facing: s > 0 ? 0 : Math.PI, color: 'black'}); }
      else for (const dx of i === 1 ? [.4] : [-.9, 1.9]) desk(m, x + dx, z - .1, {occupied: vary(z + dx) > .35});
      cabinet(m, x + 1, z0 + .35, 2.8); m.caption(name, x, z, 5.6);
      for (const px of [27, 30.2]) tube(m, px, z, m.ceiling);
    });
    for (let z = 2; z < 28; z += 3.6) tube(m, 24.5, z, m.ceiling, 1.2, Math.PI / 2);
    for (const [x, z, f] of [[24.4, 20, 0], [20.8, 27.2, .4], [21.6, 25.4, 2.4]]) person(m, x, z, {facing: f});
    m.caption('Gallery', 18.2, 26.3, 3.4); m.caption('Open to court', 18.2, 18, 4.4);
    views.push(shot('Front gallery', [13.8, 1.66, 26.3], [23.4, 1.1, 26.6]), shot('Chairman’s office', [26, 1.66, 28], [29.8, .9, 24.6]), shot('CELT from the rear entrance', [10.9, 1.7, 7.4], [5, -1.7, 26]), shot('Office corridor', [24.4, 1.66, 27.8], [24.6, 1.4, 6]));
  } else {
    wall(m, P(B, 28.6), P(B, COURT), {out: 1, openings: [{at: 2.3, w: 1.1, label: 'CB 232A', leaf: 'teal'}, ...[7, 10.4, 13.8].map(at => ({at, type: 'window', w: 1.8, h: .9, sill: 1.6}))]});
    wall(m, P(B, 14.5), P(U - .3, 14.5));
    lectureRoom(m, B + .06, 14.6, U - .3, 28.6, 'Lecture Room 232A'); lectureRoom(m, B + .06, .3, U - .3, 14.4, 'Lecture Room 232B');
    for (const [x, z, f] of [[16.4, 27, .3], [14.4, 25.6, 2.4]]) person(m, x, z, {facing: f});
    m.caption('Gallery', 18.2, 26.3, 3.4); m.caption('Open to court', 18.2, 18, 4.4);
    views.push(shot('Lecture Room 231A', [1.2, 1.66, 27.8], [8.6, .9, 16]), shot('Lecture Room 232B', [24.4, 1.66, 13.7], [29, .9, 2]), shot('Gallery over the court', [22.9, 1.66, 25.6], [15, -.6, 14]));
  }
  return views;
}

function pumpSet(m, x, z, turn = 1) {
  m.box('equipRed', x, .2, z, 3.5, .4, 1.4);
  for (const s of [-.5, .5]) m.box('equipBlue', x + s * turn - .5 * turn, .48, z, .3, .16, .8);
  m.barrel('equipBlue', x - .5 * turn, .92, z, .78, 1.25); m.barrel('greySteel', x - .5 * turn, .92, z, .82, .5); m.barrel('steel', x + .35 * turn, .92, z, .14, .6);
  for (let i = -4; i <= 4; i++) m.barrel('equipBlue', x - .5 * turn + i * .1, .92, z, .82, .02);
  m.barrel('equipBlue', x + .95 * turn, .92, z, .86, .34); m.box('equipBlue', x + .95 * turn, .55, z, .3, .4, .5);
  m.run('equipBlue', [[x + 1.1 * turn, .92, z], [x + 1.75 * turn, .92, z], [x + 1.75 * turn, .92, z + 2.2]], .22);
  m.run('equipBlue', [[x + .95 * turn, 1.3, z], [x + .95 * turn, 2.3, z], [x + .95 * turn, 2.3, z + 2.2]], .2);
  m.part('equipRed', [x + .95 * turn, 1.85, z], [.34, .05, .34], 0, false, 'round'); for (const y of [1.6, 2.05]) m.round('steel', x + .95 * turn, y, z, .32, .05);
}

function hydraulics(m) {
  // Glass-sided flume along the lattice windows.
  m.box('equipBlue', 14, .98, 2.7, 22, .08, .9); for (const s of [-1, 1]) { m.box('glass', 14, 1.36, 2.7 + s * .43, 22, .66, .03); m.box('white', 14, 1.72, 2.7 + s * .43, 22, .07, .07); }
  m.box('water', 14, 1.2, 2.7, 21.9, .34, .82);
  for (let x = 3.4; x < 25; x += 1.35) for (const s of [-1, 1]) { m.box('white', x, .48, 2.7 + s * .42, .07, .96, .07); m.box('white', x, 1.36, 2.7 + s * .47, .05, .7, .05); if (x < 23.6) m.beam('white', [x, .12, 2.7 + s * .42], [x + 1.35, .88, 2.7 + s * .42], .045, .045); }
  m.soft('equipBlue', 2.1, 1.1, 2.7, 1.6, 2.2, 1.5); m.soft('equipBlue', 25.8, .8, 2.7, 1.5, 1.6, 1.4); m.run('equipBlue', [[2.1, .4, 3.4], [2.1, .4, 5.6], [2.1, 4.7, 5.6], [2.1, 4.7, 19.4]], .34);
  for (const [x, z] of [[6.6, 13], [13, 13], [19.4, 13]]) pumpSet(m, x, z);
  m.run('equipBlue', [[3, .5, 15.4], [28, .5, 15.4]], .3); m.run('equipBlue', [[2.1, 4.7, 19.4], [27.4, 4.7, 19.4], [27.4, 3.9, 19.4], [27.4, 3.9, 11.2]], .34);
  for (const x of [5.5, 11, 16.5, 22]) { m.pipe('steel', [x, 4.8, 19.4], [x, 6.7, 19.4], .04); m.round('steel', x, .5, 15.4, .44, .06); }
  // Constant-head tank on posts, reached by a steel stair.
  m.box('equipBlue', 26.8, 4.4, 9.4, 3.2, 1.9, 3.2); for (const dx of [-1.4, 1.4]) for (const dz of [-1.4, 1.4]) m.box('equipBlue', 26.8 + dx, 1.72, 9.4 + dz, .18, 3.44, .18);
  for (const s of [-.45, .45]) { m.beam('equipBlue', [20.6, .1, 9.4 + s], [25, 3.3, 9.4 + s], .16, .06); m.beam('equipBlue', [20.6, 1.1, 9.4 + s], [25, 4.3, 9.4 + s], .05, .05); for (let i = 0; i < 5; i++) m.box('equipBlue', 20.8 + i * 1, .75 + i * .73, 9.4 + s, .04, 1, .04); }
  for (let i = 0; i < 14; i++) m.box('steel', 20.8 + i * .31, .22 + i * .226, 9.4, .26, .03, .9);
  // Benches, manometer board, weighing tanks and turbine rig.
  for (const [x, z] of [[8, 7.6], [13.4, 7.6]]) table(m, x, z, 3, 1.2, {seats: 3, chairs: 'black', people: .3});
  m.box('white', 17.6, 1.5, 6.4, 1.8, 1.7, .06); for (let i = 0; i < 9; i++) m.round('equipRed', 16.9 + i * .175, 1.45, 6.45, .016, .5 + vary(i) * .8); for (const s of [-.8, .8]) m.box('steel', 17.6 + s, .8, 6.4, .05, 1.6, .05);
  m.round('steel', 18.6, .55, 18.2, 1.3, 1.1); m.round('equipBlue', 21.4, .7, 18.2, 1.5, 1.4); m.round('water', 21.4, 1.38, 18.2, 1.4, .05);
  m.box('equipRed', 8, .15, 18.4, 3.6, .3, 1.4); m.part('equipBlue', [7.2, 1.1, 18.4], [1.5, 1.5, .5], 0, false, 'drum'); m.barrel('equipBlue', 9, .9, 18.4, .6, .9); m.part('steel', [7.2, 1.1, 18.72], [.3, .3, .2], 0, false, 'drum');
  m.round('equipRed', 11.4, .45, 5.3, .22, .7);
  for (const [x, z, f] of [[10, 4.3, 0], [15.6, 4.3, .3], [16.4, 11, 2.6]]) person(m, x, z, {facing: f});
  for (const x of [6, 12, 18, 24]) m.box('white', x, 3.6, 5.4, .42, 7.2, .42);
  m.caption('Hydraulics Laboratory', 14, 10.4, 8);
}

function structures(m, x0) {
  const x = d => x0 + d;
  // Side bays carry a working platform behind a concrete parapet.
  m.rect('rawConcrete', x0, 13.8, 97.4, 21, 3.4, .35); m.box('rawConcrete', x(13.2), 3.75, 13.8, 26, .7, .22); m.box('greySteel', x(13.2), 4.5, 13.8, 26, .05, .05);
  for (let i = 0; i < 14; i++) m.box('greySteel', x(.8 + i * 1.95), 4.3, 13.8, .04, .45, .04);
  for (let i = 0; i < 6; i++) m.box('ivory', x(1 + i * 4.95), 3.6, 13.8, .6, 7.2, .6);
  // Travelling crane.
  for (const z of [.75, 13.2]) m.box('greySteel', x(13.2), 5.9, z, 26, .42, .22);
  m.box('equipCream', x(12), 6.3, 7, .6, .6, 12.8); m.box('greySteel', x(12), 5.95, 8, .9, .5, .9); m.box('steel', x(12), 4.7, 8, .025, 2, .025); m.ball('gold', x(12), 3.65, 8, .26, .34, .2);
  // Universal testing machine with twin screw columns.
  m.box('equipTeal', x(3.4), .5, 3.4, 1.9, 1, 1.4); for (const s of [-.6, .6]) { m.round('steel', x(3.4) + s, 2.7, 3.4, .24, 4.4); for (let i = 0; i < 26; i++) m.round('greySteel', x(3.4) + s, 1.1 + i * .15, 3.4, .27, .04); } for (const y of [1.9, 3.7]) m.soft('equipTeal', x(3.4), y, 3.4, 1.9, .5, .8); m.round('steel', x(3.4), 2.8, 3.4, .05, 1.4); m.box('equipTeal', x(5.6), .9, 3.2, .9, 1.8, .6); m.part('white', [x(5.6), 1.35, 3.53], [.6, .6, .05], 0, false, 'drum');
  // Red reaction frames over a long test beam.
  for (const dx of [9.4, 15.6]) { for (const z of [1.5, 4.3]) { m.box('equipRed', x(dx), 1.7, z, .28, 3.4, .28); m.box('equipRed', x(dx), .06, z, .7, .12, .7); } m.box('equipRed', x(dx), 3.3, 2.9, .3, .45, 3.1); m.round('steel', x(dx), 2.4, 2.9, .22, 1.3); }
  m.box('concrete', x(12.5), 1.3, 2.9, 9, .5, .32); for (const dx of [8.6, 16.4]) m.box('greySteel', x(dx), .52, 2.9, .5, 1.04, .7);
  // Compression machine, dial cabinet and cube racks.
  for (const s of [-.3, .3]) m.round('steel', x(8) + s, 1.1, 10.8, .12, 1.8); m.soft('equipCream', x(8), .3, 10.8, 1, .6, .8); m.soft('equipCream', x(8), 2, 10.8, 1, .4, .8); m.box('paper', x(8), .75, 10.8, .15, .15, .15);
  m.soft('equipCream', x(9.4), .95, 10.8, .8, 1.9, .7); for (const y of [1.25, 1.62]) m.part('white', [x(9.4), y, 10.43], [.32, .32, .05], 0, false, 'drum');
  for (let i = 0; i < 40; i++) m.box('concrete', x(12) + (i % 8) * .19, .08 + Math.floor(i / 16) * .16, 11.6 + (Math.floor(i / 8) % 2) * .2, .15, .15, .15);
  // Stock on the floor: beams, pipes, bars and drum mixers.
  for (let i = 0; i < 9; i++) m.box('concrete', x(20.6), .1 + Math.floor(i / 3) * .2, 2 + (i % 3) * .3, 4.6, .16, .2);
  for (let i = 0; i < 7; i++) m.barrel('steel', x(21), .14 + (i > 3 ? .2 : 0), 4.2 + (i % 4) * .24, .2, 6);
  for (const dx of [16.6, 19.2]) { m.part('gold', [x(dx), .95, 11.4], [1.1, .7, 1.1], 0, false, 'cone'); m.part('gold', [x(dx), 1.45, 11.4], [.95, .35, .95], 0, false, 'round'); m.box('greySteel', x(dx), .35, 11.4, 1.3, .1, .9); for (const s of [-.6, .6]) m.barrel('black', x(dx) + s, .3, 11.9, .6, .14); }
  // Under the platform: benches, curing tank and aggregate bays.
  for (const dx of [3.4, 8.3]) table(m, x(dx), 18, 3.8, 1.2, {seats: 0, color: 'desktop'}); m.box('rawConcrete', x(13.6), .45, 18.2, 3.8, .9, 2.2); m.box('water', x(13.6), .92, 18.2, 3.5, .04, 1.9);
  for (const dx of [18, 20.6, 23.2]) { m.box('rawConcrete', x(dx) - 1.25, .7, 18.6, .16, 1.4, 3.2); m.part(dx === 18 ? 'concrete' : dx < 21 ? 'gold' : 'greySteel', [x(dx), .4, 19.2], [2.2, .9, 2.2], 0, false, 'ball'); }
  for (const [dx, z, f] of [[6.8, 11.8, 0], [11.4, 5.4, 0], [15, 9.4, 2], [5, 16.6, 1]]) person(m, x(dx), z, {facing: f});
  // Tall end doors with a wicket.
  for (const s of [-1, 1]) { m.box('equipCream', 97.42, 2.6, 10.6 + s * 1.12, .1, 5.2, 2.18); for (const y of [.9, 1.8, 2.7, 3.6, 4.5]) m.box('greySteel', 97.35, y, 10.6 + s * 1.12, .04, .05, 2.18); for (const d of [-.55, .55]) m.box('greySteel', 97.35, 2.6, 10.6 + s * 1.12 + d, .04, 5.2, .05); }
  m.box('brown2', 97.33, 1, 10, .04, 2, .85);
  m.caption('Concrete and Structures Laboratory', x(13), 8, 9.6); m.caption('Platform over', x(20), 16, 4);
}

function bench(m, x, z, w, d) { m.box('white', x, .86, z, w, .06, d); for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box('steel', x + sx * (w / 2 - .06), .42, z + sz * (d / 2 - .06), .05, .84, .05); }

function highways(m, x0) {
  const x = d => x0 + d;
  // Bench arrangement, ovens, balance and CBR press follow the photograph.
  bench(m, x(6.4), 1.1, 10.6, .95); bench(m, x(4.6), 3.6, 1, 4); bench(m, x(9.6), 3.4, 1, 3.6);
  m.soft('equipCream', x(3), 1.4, 1, .95, 1.02, .8); m.box('chrome', x(3.3), 1.4, 1.43, .05, .3, .05); m.soft('equipTeal', x(5.6), 1.32, 1, .75, .88, .7); m.box('chrome', x(5.8), 1.32, 1.38, .05, .24, .04);
  m.sign('OVEN', x(3), 2.2, .4, .5, .16, {ink: '#444', ground: '#eae5d6'}); m.sign('WEIGHING BALANCE', x(9), 2.2, .4, .9, .16, {ink: '#444', ground: '#eae5d6'});
  m.soft('greySteel', x(9), 1.02, 1.05, .7, .28, .5); m.part('greySteel', [x(9), 1.42, .95], [.42, .5, .12], 0, false, 'drum'); m.box('steel', x(8.6), 1.2, 1.1, .34, .03, .34);
  m.soft('white', x(4.6), 1, 3.3, .6, .24, .7); for (const s of [-.2, .2]) m.round('trimBlue', x(4.6) + s, 1.6, 3.3, .05, 1.1); m.box('trimBlue', x(4.6), 2.05, 3.3, .56, .12, .2); m.round('steel', x(4.6), 1.55, 3.3, .16, .5);
  m.box('greySteel', x(7.1), .7, 6.2, .8, .06, .6); for (const sx of [-.35, .35]) for (const sz of [-.25, .25]) m.box('greySteel', x(7.1) + sx, .35, 6.2 + sz, .05, .7, .05); for (const s of [-.2, .2]) { m.round('steel', x(7.1) + s, 1.4, 6.2, .04, 1.4); m.round('greySteel', x(7.1) + s, .84, 6.2, .3, .24); } m.box('greySteel', x(7.1), 2.1, 6.2, .6, .22, .3);
  for (let i = 0; i < 10; i++) m.soft(['white', 'white', 'gold', 'green'][i % 4], x(7) + i * .32, .2, 1.1, .24, .38, .3);
  m.barrel('greySteel', x(10.6), .95, 8.4, 1.4, 1); m.box('greySteel', x(10.6), .3, 8.4, 1.5, .6, .5);
  m.box('black', x(.18), 1.6, 6, .05, 1.2, 3); m.box('desktop', x(.16), 1.6, 6, .04, 1.3, 3.1); chair(m, x(3.4), 5.8, {style: 'stool'}); chair(m, x(6), 4.4, {style: 'stool'});
  for (let i = 0; i < 3; i++) { m.box('desktop', x(3 + i * 3.2), .8, 13.4, 2.4, .06, 1.1); for (const s of [-1, 1]) m.box('desktop', x(3 + i * 3.2) + s * 1.1, .4, 13.4, .08, .8, 1); for (let n = 0; n < 5; n++) m.round('black', x(2.2 + i * 3.2 + n * .38), .9, 13.4 + (n % 2) * .3, .12, .16); }
  for (let i = 0; i < 6; i++) { m.round('steel', x(2.4 + i * .5), .93, 13.6, .3, .07); m.round('steel', x(2.4), .96 + i * .07, 12.98, .3, .05); }
  cabinet(m, x(6.4), 20.4, 8, {facing: Math.PI}); person(m, x(6), 7.6, {facing: .4}); person(m, x(4), 14.7, {});
  m.caption('Highways Laboratory', x(6.4), 9.8, 7);
}

function geotechnical(m, x0) {
  const x = d => x0 + d;
  for (const z of [4, 9.2]) for (const dx of [3.6, 9.8]) {
    bench(m, x(dx), z, 4.6, 1.2);
    for (let i = 0; i < 3; i++) {
      // Triaxial cell on a loading frame.
      const px = x(dx) - 1.5 + i * 1.5; m.soft('equipBlue', px, 1, z, .5, .24, .6); for (const s of [-.17, .17]) m.round('steel', px + s, 1.55, z, .035, .95); m.box('equipBlue', px, 2.02, z, .5, .1, .2); m.round('glass', px, 1.38, z, .22, .42); m.round('desktop', px, 1.36, z, .1, .3); m.part('white', [px, 1.8, z + .06], [.15, .15, .05], 0, false, 'drum');
    }
    chair(m, x(dx), z + 1.2, {style: 'stool'});
  }
  bench(m, x(6.8), 15, 9, 1.1); for (let i = 0; i < 4; i++) { const px = x(3.2 + i * 2.2); m.soft('greySteel', px, .98, 15, .5, .16, .4); m.box('greySteel', px, 1.3, 14.86, .3, .5, .1); m.round('steel', px, 1.12, 15.05, .16, .14); }
  for (const dx of [2, 3.4]) { m.box('greySteel', x(dx), .3, 18.6, .6, .6, .6); for (let i = 0; i < 7; i++) m.round('chrome', x(dx), .65 + i * .07, 18.6, .4, .06); }
  m.soft('equipCream', x(6), .9, 20, 1.2, 1.8, .9); m.soft('equipCream', x(7.6), .9, 20, 1.2, 1.8, .9); m.sign('OVEN 105 °C', x(6), 1.5, 19.52, .6, .16, {facing: Math.PI, ground: '#6b6552'});
  for (let i = 0; i < 8; i++) m.soft('paper', x(10 + (i % 4) * .7), .2 + Math.floor(i / 4) * .34, 19.8, .62, .32, .5);
  person(m, x(5), 5.6, {}); person(m, x(9), 16.2, {});
  m.caption('Geotechnical Laboratory', x(6.8), 12, 7.6);
}

export function buildCivilLabs(m) {
  const L = 97.6, W = 21.2, walls = [30, 43, 56.6, 71];
  m.ceiling = 7.1;
  m.slab('screed', m.ring, 0, .3);
  // Low lattice windows and a high clerestory, matching the mapped building's exterior bays.
  for (const z of [.12, W - .12]) {
    const n = 21, w = L / n;
    m.box('cream', L / 2, .62, z, L, 1.24, .24); m.box('cream', L / 2, 3.9, z, L, 2.2, .24, 0, true); m.box('cream', L / 2, 6.95, z, L, .5, .24, 0, true);
    for (let i = 0; i <= n; i++) { m.box('ivory', i * w, 1.25, z, .5, 2.5, .34); m.box('ivory', i * w, 4.8, z, .5, 4.6, .34, 0, true); }
    for (let i = 0; i < n; i++) {
      const x = (i + .5) * w; m.box('glass', x, 2, z, w, 1.5, .02); m.box('glass', x, 5.85, z, w, 1.7, .02, 0, true);
      for (let j = 1; j < 9; j++) m.box('ivory', i * w + w * j / 9, 2, z, .05, 1.5, .1); for (let j = 0; j < 5; j++) m.box('ivory', x, 1.3 + j * .36, z, w, .05, .1);
      for (let j = 1; j < 4; j++) m.box('greySteel', i * w + w * j / 4, 5.85, z, .06, 1.7, .07, 0, true);
    }
  }
  wall(m, P(.12, .2), P(.12, W - .2), {thick: .24, color: 'cream', openings: [{at: 10.4, w: 3.6, h: 2.45, type: 'gap'}]});
  m.box('cream', 97.46, 1.25, 4.3, .24, 2.5, 8.2); m.box('cream', 97.46, 1.25, 16.9, .24, 2.5, 8.2); m.box('cream', 97.46, 4.8, 4.3, .24, 4.6, 8.2, 0, true); m.box('cream', 97.46, 4.8, 16.9, .24, 4.6, 8.2, 0, true); m.box('cream', 97.46, 6.2, 10.6, .24, 1.8, 4.6, 0, true);
  const names = ['Hydraulics', 'Highways', 'Geotechnics', 'Workshop', 'Concrete'];
  walls.forEach((x, i) => wall(m, P(x, .2), P(x, W - .2), {thick: .22, out: 1, openings: [{at: 17, w: 1.7, double: true, label: names[i + 1], leaf: 'teal'}]}));
  for (const x of [.12, 97.46]) m.mesh('cream', new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x, 7.05, .1, x, 7.05, W - .1, x, 10.1, W / 2], 3)), true);
  // Roof: ridged sheeting on steel trusses.
  m.sheet('soffit', [[.1, 7.2], [W / 2, 10.2], [W - .1, 7.2]], 0, L, true);
  for (let x = 2.3; x < L; x += 4.65) { m.beam('greySteel', [x, 7.1, .2], [x, 7.1, W - .2], .16, .1, true); for (const s of [0, 1]) m.beam('greySteel', [x, 7.1, s ? W - .2 : .2], [x, 10.05, W / 2], .16, .1, true); m.box('greySteel', x, 8.55, W / 2, .1, 2.9, .1, 0, true); for (const z of [5, 10.6, 16.2]) tube(m, x + 2.3, z, 7, 1.8); }
  hydraulics(m); highways(m, 30); geotechnical(m, 43.1); structures(m, 71.2);
  const w = 56.7;
  for (const z of [4, 8.4, 12.8]) { bench(m, w + 5, z, 6, 1.2); for (let i = 0; i < 3; i++) { m.soft('greySteel', w + 3 + i * 2, 1.02, z, .4, .26, .3); m.box('desktop', w + 3.7 + i * 2, .93, z + .2, .5, .05, .2); } }
  m.box('equipTeal', w + 11, .55, 6, 1, 1.1, 2.4); m.barrel('steel', w + 11, 1.25, 6, .3, .8, Math.PI / 2); m.box('equipTeal', w + 11, .9, 11.4, .5, 1.8, .6); m.round('steel', w + 11, 1.4, 11.4, .1, .8);
  cabinet(m, w + 7, .75, 11); desk(m, w + 3, 18.6, {occupied: true}); person(m, w + 6, 10, {}); m.caption('Workshop and technologists', w + 7.2, 10.6, 8);
  return [shot('Hydraulics hall', [24.6, 3.3, 17.3], [8, .7, 6]), shot('Flume and pumps', [2.6, 1.7, 9.6], [16, .9, 5.6]),
    shot('Highways laboratory', [40.6, 2.3, 7.6], [34.6, .9, 1.6]), shot('Geotechnical laboratory', [55.2, 1.8, 11.2], [46, 1, 4]),
    shot('Concrete and structures hall', [73.4, 4.6, 9.8], [90, 1, 7.8])];
}
