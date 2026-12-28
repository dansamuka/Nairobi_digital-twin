import * as THREE from 'three';
import { campusInteriors } from './campus-interior-data.js';
import { isRing, ringPoints, spatialSnapshot } from './campus-spatial.js';
import {
  FloorMesh, P, cabinet, chair, computer, desk, distance, dogleg, lerp, next, perimeter, person, plant, room, shot, table, toilets, troffer, vary, wall,
} from './campus-interior-kit.js';
import { buildCivil, buildCivilLabs } from './campus-interior-civil.js';

const cross = (a, b) => a.x * b.z - a.z * b.x;
const sub = (a, b) => P(a.x - b.x, a.z - b.z);
const outlineArea = points => points.reduce((sum, point, i) => sum + cross(point, next(points, i)), 0);

function mappedRing(id) {
  const way = spatialSnapshot.elements.find(element => element.id === id && isRing(element));
  if (!way) throw new Error(`Missing mapped interior envelope ${id}`);
  // Published floor plans were fitted to the original mapped outline.
  return ringPoints({...way, geometry: way.mappedGeometry || way.geometry});
}

export function interiorEnvelope(id, kind) {
  const {ways} = campusInteriors[id];
  const envelope = id === 'library' ? 'library' : id === 'civil' ? (kind === 'laboratory' ? 'labs' : 'civil')
    : ['parking', 'lobby', 'lecture', 'dining', 'auditorium'].includes(kind) ? 'podium' : 'tower';
  const world = mappedRing(ways[envelope]);
  const axis = envelope === 'podium' ? mappedRing(ways.axis) : world;
  // Origin and x-axis corners. The Civil Block and laboratories put their road side at the greatest z.
  const [a, b] = {library: [14, 13], podium: [2, 9], tower: [4, 7], civil: [0, 3], labs: [3, 2]}[envelope];
  const origin = axis[a], direction = sub(axis[b], origin), length = distance(origin, axis[b]);
  const u = direction.x / length, v = direction.z / length;
  const ring = world.map(point => {
    const {x, z} = sub(point, origin);
    return P(x * u + z * v, z * u - x * v);
  });
  return {ring, envelope};
}

function insetLine(ring, index, inset) {
  const a = ring[index], b = next(ring, index), d = sub(b, a), offset = inset * Math.sign(outlineArea(ring)) / distance(a, b);
  return {p: P(a.x - d.z * offset, a.z + d.x * offset), d};
}

function intersection(a, b) {
  const t = cross(sub(b.p, a.p), b.d) / cross(a.d, b.d);
  return P(a.p.x + a.d.x * t, a.p.z + a.d.z * t);
}

export function libraryAtrium(ring) {
  // Use the same three wing edges and wall offsets as the campus exterior.
  const west = insetLine(ring, 3, 17.5), east = insetLine(ring, 8, 15.5), north = insetLine(ring, 13, 14.5);
  return [intersection(west, north), intersection(north, east), intersection(east, west)];
}

/** Double-sided library stack: oak end panels, white steel shelves, blue call-number plates. */
function stack(m, x, z, length, {archive = false, range = ''} = {}) {
  const end = archive ? 'greySteel' : 'oakEnd', bays = Math.round(length / 1.2), books = ['bookBrown', 'bookNavy', 'bookRed', 'bookGreen', 'bookBlack', 'bookBlue', 'bookCream', 'bookWine'];
  for (let bay = 0; bay <= bays; bay++) {
    const px = x + (bay / bays - .5) * length, outer = bay === 0 || bay === bays;
    m.box(outer ? end : 'white', px, outer ? 1.06 : 1.02, z, outer ? .045 : .02, outer ? 2.12 : 2.04, outer ? .58 : .5);
  }
  for (const side of [-1, 1]) {
    m.box('blue', x + side * (length / 2 + .035), 1.98, z, .02, .13, .5);
    if (range) m.sign(range, x + side * (length / 2 + .048), 1.98, z, .46, .11, {facing: side * Math.PI / 2, ground: '#2f6f9d'});
  }
  for (let tier = 0; tier < 6; tier++) {
    const y = .12 + tier * .385;
    m.box('white', x, y, z, length, .022, .52);
    if (tier === 5) continue;
    for (const side of [-1, 1]) {
      let run = -length / 2 + .06;
      for (let n = 0; run < length / 2 - .12; n++) {
        const seed = n * 1.7 + tier * 13.1 + side * 5 + x * 3.3 + z * 1.9, w = archive ? .22 + vary(seed) * .12 : .08 + vary(seed) * .17;
        if (run + w > length / 2 - .05) break;
        if (vary(seed + 4) > .1) {
          const h = archive ? .27 : .2 + vary(seed + 1) * .09;
          m.box(archive ? 'paper' : books[Math.floor(vary(seed + 2) * 8)], x + run + w / 2, y + .012 + h / 2, z + side * .145, w - .008, h, .19 + vary(seed + 3) * .03);
        }
        run += w;
      }
    }
  }
}

function curvedLanding(x, z, r) {
  return [P(x - r, z - 1), P(x + r, z - 1), ...Array.from({length: 17}, (_, i) => {
    const angle = i * Math.PI / 16;
    return P(x + Math.cos(angle) * r, z + Math.sin(angle) * r);
  })];
}

/** Two flights to a rounded half landing. steel gives the Level 5 dining stair its stainless rail. */
function stair(m, x, z, y, rise, overhead, steel = false) {
  const radius = 2.5, steps = 12, run = .35, half = rise / 2, rail = steel ? 'chrome' : 'walnut', post = steel ? 'chrome' : 'redFrame';
  const landing = curvedLanding(x, z, radius);
  m.slab('walnut', landing, y + half - .12, .19, [], overhead);
  m.slab(steel ? 'walnut' : 'concrete', landing, y + half, .13, [], overhead);
  for (let i = 2; i < landing.length; i++) {
    const a = landing[i], b = next(landing, i);
    if (steel) {
      for (const h of [.35, .65]) m.edge('chrome', a, b, y + half + h, .025, .025, overhead);
      m.round('chrome', a.x, y + half + .47, a.z, .04, .95, overhead);
    } else m.edge('ivory', a, b, y + half + .39, .8, .15, overhead);
    m.edge(rail, a, b, y + half + (steel ? .95 : .81), steel ? .05 : .1, steel ? .05 : .18, overhead);
  }
  for (let side = 0; side < 2; side++) {
    const px = x + (side ? 1.27 : -1.27), edge = px + (side ? 1.08 : -1.08);
    const lowZ = z - (side ? 0 : steps - 1) * run, highZ = z - (side ? steps - 1 : 0) * run;
    const low = y + side * half + half / steps, high = y + (side + 1) * half;
    m.beam('concrete', [px, low - .18, lowZ], [px, high - .18, highZ], .24, 1.8, overhead);
    m.beam(rail, [edge, low + .87, lowZ], [edge, high + .87, highZ], .06, .08, overhead);
    if (!steel) m.beam('ivory', [edge, low + .4, lowZ], [edge, high + .4, highZ], .62, .07, overhead);
    for (let i = 0; i < steps; i++) {
      const floor = y + (side * steps + i + 1) * half / steps, end = z - (side ? i : steps - i - 1) * run;
      m.box(steel ? 'tile' : 'concrete', px, floor - .12, end - .11, 2.33, .24, .56, 0, overhead);
      m.box(rail, px, floor + .005, end + .16, 2.31, .024, .048, 0, overhead);
      if (i % 3 === 0) m.box(post, edge, floor + .45, end, .045, .91, .045, 0, overhead);
    }
  }
  m.round('ivory', x, y + half * .5, z + .9, .64, half, overhead);
}

function libraryRail(m, hole, y, overhead) {
  hole.forEach((a, i) => {
    const b = next(hole, i);
    // Break the north balustrade where the two flights meet the gallery.
    const sections = i === 0 ? [[a, P(36.35, a.z)], [P(41.65, a.z), b]] : [[a, b]];
    for (const [left, right] of sections) {
      m.edge('ivory', left, right, y + .47, .94, .19, overhead);
      m.edge('walnut', left, right, y + 1, .11, .23, overhead);
    }
  });
}

function atriumRoof(m, hole, y) {
  const [a, b, c] = hole;
  for (let i = 0; i < 5; i++) {
    const left = lerp(a, c, i / 5), right = lerp(b, c, i / 5), leftHigh = lerp(a, c, (i + 1) / 5), rightHigh = lerp(b, c, (i + 1) / 5);
    const roof = new THREE.BufferGeometry();
    roof.setAttribute('position', new THREE.Float32BufferAttribute([
      left.x, y, left.z, right.x, y, right.z, rightHigh.x, y + 1.27, rightHigh.z,
      left.x, y, left.z, rightHigh.x, y + 1.27, rightHigh.z, leftHigh.x, y + 1.27, leftHigh.z,
    ], 3));
    roof.computeVertexNormals();
    m.mesh(i % 2 ? 'ivory' : 'glass', roof, true);
    m.edge('walnut', left, right, y - .32, .25, .18, true);
    const mid = lerp(left, right, .5);
    m.round('oak', mid.x, y + .24, mid.z, .14, 1.1, true);
    if (distance(leftHigh, rightHigh) > .3) m.edge('redFrame', leftHigh, rightHigh, y + 1.28, .13, .13, true);
  }
}

/** Hanging section sign: red letters on a white board, as photographed. */
const hanging = (m, text, x, z, facing = 0) => {
  const y = 3.02, c = Math.cos(facing), s = Math.sin(facing);
  m.box('white', x, y, z, 1.9, .3, .02, facing);
  m.sign(text, x + s * .016, y, z + c * .016, 1.86, .28, {facing, ink: '#a5262c', ground: '#f6f3ea'});
  m.sign(text, x - s * .016, y, z - c * .016, 1.86, .28, {facing: facing + Math.PI, ink: '#a5262c', ground: '#f6f3ea'});
  for (const side of [-.8, .8]) m.box('steel', x + side * c, 3.42, z - side * s, .012, .52, .012, 0, true);
};

function buildLibrary(m, level) {
  const hole = libraryAtrium(m.ring), basement = level.id === 'LG', ground = level.id === 'G';
  const upper = !basement && !ground, story = Number(level.id) || 0, rise = 4.05;
  m.ceiling = basement ? 3.22 : 3.71;
  m.slab(basement ? 'screed' : ground ? 'greyTile' : 'polished', m.ring, 0, .34, upper ? [hole] : []);
  perimeter(m, {height: m.ceiling, rail: upper ? 1.1 : .14, frame: 'redFrame', glazing: !basement, doors: ground ? [8] : []});

  if (!basement) {
    // In eye-level views, all galleries are visible around the same open void.
    for (let index = 0; index <= 3; index++) {
      const y = (index - story) * rise;
      if (index !== story && index > 0) {
        m.slab('plankCeiling', m.ring, y - .03, .31, [hole], true);
        m.slab('polished', m.ring, y, .03, [hole], true);
        libraryRail(m, hole, y, true);
      }
      if (index === 0 && upper) m.slab('greyTile', m.ring, y, .3, [], true);
      if (index === story && upper) libraryRail(m, hole, 0, false);
      if (index < 3) stair(m, 39, 18.4, y, rise, index !== story);
    }
    m.slab('plankCeiling', m.ring, (4 - story) * rise, .34, [hole], true);
    atriumRoof(m, hole, (4 - story) * rise);
  } else {
    m.slab('soffit', m.ring, 3.5, .28, [], true);
    stair(m, 39, 18.4, 0, rise, false);
  }

  const clear = basement ? [] : hole;
  for (let x = 3; x <= 65; x += 6.9) for (let z = 3.6; z <= 55; z += 6.8) if (m.fits(x, z, .7, clear)) m.round('ivory', x, 1.86, z, .63, 3.72);
  for (let x = 6.45; x <= 66; x += 3.45) for (let z = 3.5; z <= 56; z += 3.4) if (m.fits(x, z, .9, clear)) troffer(m, x, z, m.ceiling, 1.2, .6, !basement);

  // Rooms and circulation that the collections must leave clear: x0, z0, x1, z1.
  const reserved = [[35, 9.5, 43, 24]];
  const wc = !basement && [4.2, 13.2, 5.2, 4.4];
  if (wc) {
    room(m, ...wc, {door: 'e', label: 'WC', caption: 'Washrooms'});
    toilets(m, ...wc, 4);
    reserved.push([1.4, 10.8, 8.2, 15.7]);
  }
  if (ground) reserved.push([3.6, 0, 17.8, 13.6], [18, 0, 49, 14.4], [54.8, 20, 72, 40]);
  if (level.id === '1' || level.id === '3') reserved.push([51.6, -3, 66, 14.2]);

  const reading = (x, z) => !basement && (z < 8.6 || x > 60 || x < 9 || (upper && z >= 40 && z <= 47));
  const subjects = level.sections || [];
  let hung = 0;
  for (let k = -1; k < 9; k++) {
    const x = 6.45 + k * 6.9;
    for (let z = 2.5; z < 57;) {
      const seats = reading(x, z), half = seats ? 1.15 : .75;
      const free = [-2.35, 0, 2.35].every(dx => [-half, half].every(dz => m.fits(x + dx, z + dz, .12, clear))) && !reserved.some(([x0, z0, x1, z1]) => x + 2.4 > x0 && x - 2.4 < x1 && z + half > z0 && z - half < z1);
      if (!free) { z += .45; continue; }
      if (seats) table(m, x, z, 4.4, 1.25, {seats: 4, dividers: true, people: .16, color: 'oak'});
      else {
        stack(m, x, z, 4.7, {archive: basement, range: `${level.id} ${String.fromCharCode(66 + k)}${Math.round(z)}`});
        if (subjects.length && !hung-- && m.fits(x + 3.4, z, .5, clear)) { hanging(m, subjects.shift(), x + 3.4, z + .9, 0); hung = 9; }
      }
      z += seats ? 2.75 : 1.72;
    }
  }

  if (ground) {
    // Catalogue counter occupies the naturally lit atrium. Clear an entrance
    // route from the red-framed wall to the main stair and circulation desks.
    m.box('walnut', 49, .52, 23, 6.2, 1.04, .8); m.box('oak', 49, 1.07, 23, 6.5, .06, 1.05); m.box('oak', 49, .2, 23.42, 6.2, .06, .02);
    m.sign('CIRCULATION', 49, .62, 23.42, 2.6, .34, {ink: '#f4efe2', ground: '#4b2c20'});
    for (let i = 0; i < 4; i++) { const x = 46.7 + i * 1.5; computer(m, x, 22.86, Math.PI, 1.1); chair(m, x, 21.9, {facing: Math.PI, style: 'office', color: 'black'}); if (i % 2) person(m, x, 21.9, {facing: Math.PI, seated: true}); }
    for (const [x, z, facing] of [[47.4, 24.4, 0], [48.6, 24.5, .2], [57.5, 28.6, 1.4], [53.4, 33.6, 2.6], [61, 31.4, -1.5]]) person(m, x, z, {facing});
    cabinet(m, 49, 20.6, 5.2, {color: 'oak', height: 1.2});
    // Public catalogue terminals and the newspaper stand.
    for (const x of [21.4, 26.4, 31.4]) table(m, x, 7.4, 4, 1.4, {seats: 4, computers: true, people: .3, color: 'oak'});
    m.caption('Catalogue terminals', 26.4, 9.9, 5);
    for (let i = 0; i < 5; i++) { m.box('oak', 45.6 + i * .9, .62, 6.2, .82, 1.24, .4); for (let r = 0; r < 3; r++) m.box(['paper', 'shirtA', 'shirtB'][(i + r) % 3], 45.6 + i * .9, .52 + r * .3, 6.42, .62, .24, .02); }
    m.caption('Newspapers', 47.4, 7.7, 3.6);
    room(m, 10.7, 7.1, 13.6, 12.2, {door: 'e', at: 2, glass: true, label: 'Research', caption: 'Graduate Research Library'});
    for (const x of [6.8, 11.6]) for (const z of [4, 7, 10]) table(m, x, z, 3.6, 1.3, {seats: 3, dividers: true, people: .2, color: 'oak'});
    stack(m, 15.2, 2.4, 3.4, {range: 'REF'});
    // Entrance: concrete portal, white glazed doors, control gates and guard.
    const e = 70.1;
    for (const z of [26.4, 34.6]) m.box('concrete', e, 1.6, z, 1.5, 3.2, .4);
    m.box('concrete', e, 2.95, 30.5, 1.5, .6, 8.6, 0, true);
    m.sign('JOMO KENYATTA MEMORIAL LIBRARY', e + .77, 2.95, 30.5, 7.4, .42, {facing: Math.PI / 2, ink: '#3a3732', ground: '#a7a297'});
    for (const z of [27.4, 28.8, 32.2, 33.6]) { m.box('white', e, 1.2, z - .68, .09, 2.4, .08); m.box('white', e, 1.2, z + .68, .09, 2.4, .08); for (const y of [.1, 1, 2.35]) m.box('white', e, y, z, .07, .12, 1.3); m.box('glass', e, 1.2, z, .03, 2.3, 1.28); }
    for (const z of [27.6, 29.4, 31.2, 33]) { m.soft('chrome', 63.6, .52, z, 1.25, 1.02, .24); m.box('black', 63.6, 1.05, z, 1, .02, .16); m.beam('chrome', [63.6, .86, z + .12], [63.6, .82, z + .62], .04, .04); }
    table(m, 65.6, 36, .8, 1.4, {seats: 0}); person(m, 66.3, 36, {facing: Math.PI / 2});
    m.caption('Entrance', 66.2, 38.2, 3.4); m.caption('Circulation', 49, 21, 4); m.caption('Atrium', 47, 31, 3);
    for (const [x, z] of [[55.8, 24], [55.8, 37.6], [34, 15.2]]) plant(m, x, z, 1.15);
    return [shot('Glazed entrance', [67.6, 1.66, 31.6], [46, 2.3, 24.5]),
      shot('Atrium staircase', [47.4, 1.66, 36.5], [38.7, 4.6, 17.9]),
      shot('Circulation desk', [52.8, 1.66, 29.4], [48, 1.2, 21.6]),
      shot('Graduate Research Library', [16.4, 1.66, 11.8], [6, 1, 4])];
  }

  if (level.id === '1' || level.id === '3') {
    const names = level.id === '1' ? ['Library staff', 'KENET'] : ['UoN Press', 'KENET'];
    names.forEach((name, i) => {
      const x = 55.2 + i * 6.2;
      room(m, x, 9.4, 6, 6.6, {glass: true, label: name, caption: name});
      desk(m, x - 1.2, 8.3, {occupied: !i}); cabinet(m, x + 1.6, 6.5, 2.2);
    });
  }
  if (basement) {
    m.caption('Archives and journal back issues', 30, 9.5, 8);
    return [shot('Archive aisle', [16.6, 1.66, 13.3], [26, 1.3, 13.3]), shot('Stair from the ground floor', [45.5, 1.66, 25], [39, 1.5, 17])];
  }
  return [shot('Stacks', [16.2, 1.66, 16.2], [16.6, 1.6, 5]),
    shot('Reading carrels', [23.6, 1.66, 9.3], [14.4, .8, 3.4]),
    shot('Atrium gallery', [56.6, 1.7, 32], [41, .9, 17])];
}

function performanceHall(m, {x, z, seats, width, depth, chandaria = false, code}) {
  const count = seats === 500 ? 17 : 13, front = z - depth / 2, back = z + depth / 2;
  const bend = chandaria ? 2.2 : .28, pitch = (depth - 5.4) / count;
  const curve = (dx, rowZ) => P(x + dx, rowZ - bend * (dx / (width / 2)) ** 2);
  const finish = chandaria ? 'carpet' : 'concrete';
  const seatColor = chandaria ? 'ruby' : 'lecture';
  const stage = [P(x - width * .4, front), P(x + width * .4, front), ...Array.from({length: 25}, (_, i) => {
    const angle = i * Math.PI / 24;
    return P(x + Math.cos(angle) * width * .4, front + 2.6 + Math.sin(angle) * (chandaria ? 1.45 : .2));
  })];
  m.slab('timber', stage, chandaria ? .62 : .2, chandaria ? .62 : .2);
  if (chandaria) {
    m.box('carpet', x, .033, front + 4.49, width - .32, .07, 2.9);
    for (const [z0, y0, h, over] of [[back + .13, 1.24, 2.48, false], [back + .13, 4.6, 4.2, true]]) m.box('batten', x, y0, z0, width, h, .25, 0, over);
    for (const s of [-1, 1]) {
      m.box('batten', x + s * width / 2, 4.6, z, .22, 4.2, depth, 0, true);
      // Side curtains and wing openings beside the stage.
      m.box('maroon', x + s * width * .44, 2.4, front + .5, 1.4, 4.6, .2, 0, true);
    }
  }
  const deck = chandaria ? .62 : .2;
  m.box(chandaria ? 'batten' : 'plaster', x, 1.24, front - .12, width, 2.48, .27);
  m.box(chandaria ? 'batten' : 'plaster', x, (2.48 + m.ceiling) / 2, front - .12, width, m.ceiling - 2.48, .27, 0, true);
  const screen = Math.min(chandaria ? 8 : 5.2, width * .48);
  m.box('black', x, 2.95, front + .035, screen + .14, 2.34, .06, 0, true); m.box('white', x, 2.95, front + .075, screen, 2.2, .03, 0, true);
  if (!chandaria) {
    // Rear wall stands on the top row, with a door at each aisle.
    const top = (count - 1) * .115;
    m.box('plaster', x, 1.24, back + .12, width, 2.48, .2); m.box('plaster', x, 3.42, back + .12, width, 1.86, .2, 0, true);
    for (const s of [-1, 1]) { m.box('walnut', x + s * width * .19, top + 1.05, back - .01, 1.7, 2.1, .06, 0, true); m.box('steel', x + s * width * .19, top + 1.05, back - .05, .02, 2.1, .02, 0, true); }
  }
  m.box('walnut', x - width * .27, deck + .56, front + 1.7, .62, 1.12, .46); m.box('walnut', x - width * .27, deck + 1.14, front + 1.66, .74, .05, .56);
  person(m, x - width * .27, front + 1.1, {y: deck, facing: Math.PI});
  if (!chandaria) { m.box('paleWood', x + 1.4, deck + .74, front + 1.5, 2.2, .05, .8); for (const s of [-1, 1]) m.box('paleWood', x + 1.4 + s * 1.05, deck + .37, front + 1.5, .04, .74, .7); }
  for (const s of [-1, 1]) {
    m.box(chandaria ? 'batten' : 'plaster', x + s * width / 2, 1.24, z, .20, 2.48, depth);
    if (!chandaria) m.box('plaster', x + s * width / 2, 3.42, z, .2, 1.86, depth, 0, true);
    m.box('black', x + s * width * .36, 3.6, front + .3, .32, .8, .3, s * .3, true);
    if (!chandaria) for (let n = 0; n < 5; n++) m.box('ceilingTile', x + s * (width / 2 - .13), 2.0, front + (n + .5) * depth / 5, .05, 1.1, depth / 5 - .6);
    m.box('green', x + s * width * .42, 2.62, back - .02, .6, .22, .06);
  }
  for (let index = 0; index < count; index++) {
    const rowZ = front + 5.1 + index * pitch, rise = index * (chandaria ? .195 : .115);
    const frontEdge = Array.from({length: 13}, (_, i) => curve((i / 12 - .5) * (width - .3), rowZ - pitch * .42));
    m.slab(finish, [...frontEdge, ...frontEdge.map(p => P(p.x, p.z + pitch)).reverse()], rise, index ? .24 : .075);
    if (index) for (let i = 0; i < 12; i++) m.edge(chandaria ? 'black' : 'white', frontEdge[i], frontEdge[i + 1], rise - .012, .03, .03);
    const rowCount = Math.floor((index + 1) * seats / count) - Math.floor(index * seats / count);
    for (let bank = 0; bank < 3; bank++) {
      const number = Math.floor((bank + 1) * rowCount / 3) - Math.floor(bank * rowCount / 3);
      const bankWidth = (width - 3.6) / 3, center = x + (bank - 1) * (bankWidth + 1.22);
      for (let seat = 0; seat < number; seat++) {
        const step = Math.min(.66, bankWidth / number), px = center + (seat + .5 - number / 2) * step, p = curve(px - x, rowZ - .08);
        const facing = chandaria ? Math.atan(-8 * bend * (px - x) / width ** 2) : 0;
        chair(m, p.x, p.z, {y: rise, color: seatColor, facing, style: 'theatre'});
        if (vary(px * 5.3 + rowZ * 2.9) < .07) person(m, p.x, p.z, {y: rise, facing, seated: true});
        if (!chandaria) m.box('paleWood', p.x, rise + .74, p.z - .5, step + .005, .03, .3);
      }
      if (!chandaria) { const a = curve(center - bankWidth / 2 - x, rowZ - .72), b = curve(center + bankWidth / 2 - x, rowZ - .72); m.edge('paleWood', a, b, rise + .46, .54, .025); }
    }
    if (chandaria) for (const s of [-1, 1]) {
      const p = curve(s * ((width - 3.6) / 6 + .61), rowZ - pitch * .38);
      m.box('screenGlow', p.x, rise + .03, p.z, .10, .026, .09);
    }
  }

  if (chandaria) {
    for (let strip = 0; strip < 6; strip++) {
      // Overlapping curved ceiling clouds with recessed downlights.
      const band = front + 1.6 + strip * (depth - 3) / 6, y = 6.62 - strip * .1;
      const edge = Array.from({length: 25}, (_, i) => curve((i / 24 - .5) * (width - .75), band));
      m.slab('soffit', [...edge, ...edge.map(p => P(p.x, p.z + (depth - 3) / 6 + .35)).reverse()], y, .1, [], true);
      for (let i = 0; i < 24; i++) m.edge('greySteel', edge[i], edge[i + 1], y - .14, .16, .04, true);
      for (let i = 1; i < 24; i += 2) m.round('amber', edge[i].x, y - .11, edge[i].z + 1.4, .16, .03, true);
    }
    m.box('black', x, 5.7, front + 8, .55, .3, .5, 0, true);
  } else for (let row = front + 1.6; row < back; row += 2.4) for (const s of [-1.5, -.5, .5, 1.5]) troffer(m, x + s * width * .23, row, m.ceiling, .6, .6, false);

  m.caption(chandaria ? 'Chandaria Centre for Performing Arts\n500 seats' : `${code ? `${code}\n` : ''}Lecture theatre · ${seats} seats`, x, z + 3, chandaria ? 10 : 7);
  return shot(chandaria ? 'Chandaria hall from the stage' : `${seats}-seat lecture theatre`, chandaria ? [x - width * .16, 2.2, front + 2.4] : [x - width * .2, 1.85, front + 2.9], [x + width * .1, chandaria ? 2.5 : 1.7, back - 4]);
}

/** Bank of lift doors on a wall facing +z. */
function lifts(m, centres, z, level) {
  centres.forEach((x, i) => {
    m.box('greySteel', x, 1.18, z, 1.34, 2.36, .1);
    for (const s of [-1, 1]) m.box('chrome', x + s * .27, 1.06, z + .055, .53, 2.1, .02);
    m.box('black', x, 1.06, z + .068, .01, 2.1, .006);
    m.sign(level, x, 2.26, z + .056, .34, .16, {ink: '#ffb35a', ground: '#101417'});
    if (i % 2) { m.box('chrome', x - .86, 1.12, z + .02, .12, .32, .03); m.ball('amber', x - .86, 1.16, z + .04, .04); }
  });
}

function podiumCore(m, level) {
  room(m, 32.6, 37.1, 15.2, 7.1, {door: 'n', at: -5.8, label: 'WC'});
  lifts(m, [27, 30.6, 34.2, 37.8], 40.74, level.id);
  toilets(m, 30.4, 35.4, 9.6, 3.6, 7); wall(m, P(25.1, 37.3), P(40.1, 37.3));
  for (const x of [27, 30.6, 34.2, 37.8]) { m.box('steel', x, 1.2, 39.1, 1.9, 2.3, 1.9); }
  room(m, 21.6, 37.3, 3.3, 7.4, {door: 's', label: 'Stair', leaf: 'redFrame'});
  dogleg(m, 21.6, 37.4, 3, 3.9);
  m.caption('Lifts and washrooms', 32.6, 37.1, 6);
}

function stageDining(m) {
  const stage = [P(13, 3), P(38, 3), P(38, 5.4), P(33, 7.4), P(25.5, 8.1), P(18, 7.4), P(13, 5.4)];
  m.slab('timber', stage, .62, .62);
  m.box('batten', 25.5, 1.24, 2.9, 25, 2.48, .26); m.box('batten', 25.5, 3.1, 2.9, 25, 1.3, .26, 0, true);
  m.box('white', 25.5, 2.64, 3.05, 7.8, 2.2, .06);
  m.box('carpet', 25.5, .068, 10.05, 28, .14, 4.3);
  wall(m, P(9.4, 12.6), P(43, 12.6), {color: 'batten', out: -1, openings: [{at: 3, w: 1.8, double: true}, {at: 30.6, w: 1.8, double: true}]});
  stair(m, 48, 12, 0, 3.95, false, true);
  for (const [x, z] of [[6.6, 14.6], [12, 16.2], [18, 16.2], [24, 16.2], [30, 16.2], [36, 16.2], [13.4, 21.4], [18.6, 21.5], [24, 21.5], [29.4, 21.5], [34.8, 21.5], [40.4, 21.5], [19.6, 26.5], [25, 26.5], [30.4, 26.5], [35.8, 26.5]]) {
    if (!m.fits(x, z, 1.75)) continue;
    const cloth = Math.round(x) % 3 ? 'black' : 'ruby';
    m.round(cloth, x, .38, z, 1.72, .74); m.round(cloth, x, .755, z, 1.8, .02);
    m.round('ruby', x, .775, z, .5, .02); m.round('white', x, .87, z, .14, .18); for (let i = 0; i < 5; i++) m.ball(i % 2 ? 'ruby' : 'shirtA', x + Math.cos(i * 1.26) * .07, 1, z + Math.sin(i * 1.26) * .07, .1);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      chair(m, x + Math.sin(a) * 1.16, z + Math.cos(a) * 1.16, {facing: a, style: 'covered'});
      m.round('white', x + Math.sin(a) * .62, .775, z + Math.cos(a) * .62, .26, .02);
    }
  }
  // Red-skirted buffet with chafing dishes.
  m.box('ruby', 42.6, .42, 27.6, 7, .84, .9); m.box('white', 42.6, .86, 27.6, 7.1, .04, 1);
  for (let i = 0; i < 6; i++) { const x = 40 + i * 1.04; m.soft('chrome', x, 1.06, 27.6, .6, .26, .4); m.box('gold', x, 1.21, 27.6, .16, .03, .04); }
  for (const x of [41, 44]) person(m, x, 28.6, {});
  const support = [['VIP holding', 25.5], ['Press room', 31.4], ['Secretariat', 37.3]];
  for (const [name, x] of support) {
    room(m, x, 45, 5.6, 4.6, {door: 'n', label: name, caption: name});
    if (name === 'VIP holding') { m.soft('maroon', x, .3, 46.6, 2.4, .46, .85); m.soft('maroon', x, .62, 46.95, 2.4, .5, .22); m.soft('maroon', x - 1.9, .3, 45, .85, .46, .9); m.box('walnut', x, .38, 45.2, 1.2, .06, .6); } else table(m, x, 45.4, 3, 1.1, {seats: 3, computers: name === 'Press room'});
  }
  m.caption('Dining hall', 26, 23.9, 6); m.caption('Auditorium stage · lower level', 25.5, 5, 8);
  return [shot('Dining hall', [44, 1.66, 24.4], [22, .6, 18.4]),
    shot('Dining stair', [40.6, 1.66, 19], [48, 1.9, 12]),
    shot('Stage, lower level', [37.6, 1.66, 11.2], [24.5, 1.7, 4.6])];
}

/** Saloon outline, side on: length and height, front at the positive end. */
const saloon = [[-2.15, .32], [2.12, .32], [2.2, .55], [2.1, .78], [1.15, .92], [.45, 1.38], [-.95, 1.42], [-1.6, .98], [-2.12, .94], [-2.2, .6]];
const glazing = [[1.0, .95], [.42, 1.33], [-.92, 1.36], [-1.45, .98]];
function car(m, x, z, paint, reverse = false) {
  const s = reverse ? -1 : 1;
  const solid = (key, outline, width, inset = 0) => {
    const shape = new THREE.Shape(outline.map(([along, up]) => new THREE.Vector2(along, up)));
    m.mesh(key, new THREE.ExtrudeGeometry(shape, {depth: width, bevelEnabled: true, bevelSize: .05, bevelThickness: .08, bevelSegments: 2}).translate(0, 0, -width / 2 + inset).rotateY(s * Math.PI / 2).translate(x, 0, z));
  };
  solid(paint, saloon, 1.5); solid('black', glazing, 1.54);
  for (const dx of [-.74, .74]) for (const dz of [-1.34, 1.36]) { m.barrel('black', x + dx, .32, z + dz, .64, .2); m.barrel('steel', x + dx * 1.13, .32, z + dz, .38, .06); }
  for (const dx of [-.56, .56]) { m.box('pad', x + dx, .68, z - s * 2.2, .34, .12, .08); m.box('ruby', x + dx, .8, z + s * 2.2, .32, .12, .06); }
}

function parking(m, level) {
  [8, 7].forEach((count, row) => {
    const z = 6.7 + row * 14.2;
    for (let i = 0; i <= count; i++) m.box('white', 2.5 + i * 2.7, .008, z, .09, .012, 4.95);
    for (let i = 0; i < count; i++) {
      const x = 3.85 + i * 2.7;
      m.box('gold', x, .06, z + (row ? 2.1 : -2.1), 1.6, .1, .16);
      m.sign(`${level.id} ${row * 8 + i + 1}`, x, 1.5, row ? z + 2.6 : z - 2.6, .7, .24, {facing: row ? Math.PI : 0});
      if (vary(i * 3.1 + row * 7 + (level.id === 'B1' ? 2 : 0)) > .3) car(m, x, z, ['carWhite', 'carSilver', 'carDark', 'carWhite', 'carRed'][Math.floor(vary(i + row * 5) * 5)], Boolean(row));
    }
  });
  // Ramp to the floor above.
  m.beam('rawConcrete', [47, -.1, 19.6], [47, 2.35, 4.4], .22, 5.6);
  for (const x of [44, 50]) m.beam('ivory', [x, .4, 19.6], [x, 2.85, 4.4], .8, .14);
  for (const [z, d] of [[13.8, 1]]) for (const x of [8, 16, 24]) { m.box('white', x, .008, z, 2.4, .012, .14); m.box('white', x + d * 1.05, .008, z + .22, .7, .012, .12, .8); m.box('white', x + d * 1.05, .008, z - .22, .7, .012, .12, -.8); }
  for (const x of [28.4, 36.2]) {
    room(m, x, 15.2, 6.6, 6.8, {label: 'Plant', leaf: 'greySteel', caption: level.id === 'B2' ? 'Pump and water plant' : 'Electrical plant'});
    if (level.id === 'B2') { for (const dx of [-1.5, 1.5]) { m.round('steel', x + dx, 1.2, 14, 1.9, 2.3); m.run('equipBlue', [[x + dx, .3, 15], [x + dx, .3, 16.6], [x, .3, 16.6]], .14); } m.barrel('equipBlue', x, .45, 16.9, .42, .8); } else for (let i = 0; i < 5; i++) cabinet(m, x - 2.4 + i * 1.2, 12.4, 1.1, {height: 2.1, depth: .7});
  }
  m.caption('Ramp', 47, 21, 3);
  return [shot('Parking aisle', [2.6, 1.66, 13.8], [30, 1.1, 13.8]), shot('Vehicle ramp', [40.6, 1.66, 24.4], [47, 1.2, 9])];
}

function buildPodium(m, level) {
  const indoors = level.kind !== 'parking', hall = level.kind === 'auditorium', lecture = level.kind === 'lecture';
  m.ceiling = hall ? 6.8 : lecture ? 4.33 : 3.78;
  m.slab(indoors ? 'tile' : 'rawConcrete', m.ring, 0, .40);
  perimeter(m, {height: m.ceiling, rail: indoors ? .4 : .68, glazing: indoors, frame: 'brown2', doors: level.kind === 'lobby' ? [12, 18, 23] : []});
  podiumCore(m, level);
  if (!hall) m.slab(indoors ? 'ceilingTile' : 'rawConcrete', m.ring, m.ceiling + .22, .22, [], true);
  for (const [x, z] of [[5, 3.2], [13, 3.2], [25, 3.2], [37, 3.2], [48, 3.2], [45, 29.6], [34, 31.6], [22, 30.3], [11, 23.9]]) {
    if (!hall && !lecture && level.kind !== 'dining') m.round('ivory', x, 1.89, z, .70, 3.78);
  }
  if (level.kind === 'dining') for (const [x, z] of [[45, 23.2], [22, 30.3], [34, 31.6], [9.4, 19.6]]) { m.round('ivory', x, 1.89, z, .8, 3.78); m.round('ruby', x, 1.5, z, .84, .5); m.round('white', x, 1.95, z, .84, .16); m.round('black', x, 2.2, z, .84, .3); }
  if (!hall && !lecture) for (let x = 2; x < 56; x += 3.6) for (let z = 2.2; z < 34; z += 3.6) if (m.fits(x, z, .8)) troffer(m, x, z, m.ceiling, indoors ? .6 : 1.5, indoors ? .6 : .2, false);
  if (level.kind === 'parking') return parking(m, level);
  if (level.kind === 'dining') return stageDining(m);
  if (hall) {
    const view = performanceHall(m, {x: 28, z: 17, seats: 500, width: 33.4, depth: 26, chandaria: true});
    for (const [name, x] of [['Control room', 25.5], ['Green room', 37.3]]) { room(m, x, 45, 5.6, 4.6, {door: 'n', label: name, caption: name}); table(m, x, 45.4, 3, 1, {seats: 2, computers: name[0] === 'C'}); }
    // Foyers either side of the hall.
    for (const [x, z] of [[5.6, 8], [5.6, 14], [49, 9], [49, 16]]) { m.soft('ruby', x, .26, z, .9, .44, 2.2); plant(m, x, z + 1.9); }
    m.caption('Foyer', 5.8, 11, 3.2); m.caption('Foyer', 49, 12.6, 3.2);
    return [view, shot('From the rear seats', [40.6, 4.75, 27.3], [26.3, 1.4, 5.4]), shot('Centre aisle', [22.9, 1.75, 9.5], [27, 3.1, 26])];
  }
  if (level.kind === 'lobby') {
    m.box('walnut', 24.8, .54, 14.8, 6.9, 1.08, .9); m.box('white', 24.8, 1.1, 14.8, 7.1, .06, 1.1); m.box('gold', 24.8, .1, 14.34, 6.9, .05, .02);
    m.sign('RECEPTION', 24.8, .62, 14.34, 2.6, .36, {facing: Math.PI, ink: '#f4efe2', ground: '#4b2c20'});
    for (const x of [22.9, 25.2, 27]) { computer(m, x, 14.9, 0, 1.13); chair(m, x, 15.9, {style: 'office', color: 'black'}); if (x > 23) person(m, x, 15.9, {seated: true}); }
    m.box('batten', 24.8, 1.24, 17.2, 8.4, 2.48, .16); m.box('batten', 24.8, 3.1, 17.2, 8.4, 1.3, .16, 0, true);
    m.sign('UNIVERSITY OF NAIROBI TOWERS', 24.8, 2.06, 17.11, 6.4, .44, {facing: Math.PI, ink: '#f4efe2', ground: '#4b2c20'});
    m.sign('5  Dining   6  Chandaria Centre   7–8  Confucius Institute\n13  Academic Registrar   16  DVC Academic Affairs\n17  Corporate Affairs   18  Vice-Chancellor', 17.2, 1.7, 17.4, 3.6, .9, {facing: Math.PI, ground: '#1f3247'});
    room(m, 39.8, 15.2, 13.7, 15.7, {door: 'w', at: 4, wide: 1.8, double: true, glass: true, label: 'Bank', caption: 'Banking hall'});
    // Teller line, queue rails and customer desks.
    m.box('walnut', 40.2, .54, 10.9, 12.4, 1.08, .7); m.box('white', 40.2, 1.1, 10.9, 12.6, .05, .85); m.box('glass', 40.2, 1.62, 11.1, 12.4, 1, .03);
    for (let i = 0; i < 5; i++) { const x = 35.2 + i * 2.5; computer(m, x, 10.8, Math.PI, 1.12); chair(m, x, 9.8, {facing: Math.PI, style: 'office', color: 'black'}); if (i % 2 === 0) person(m, x, 9.8, {facing: Math.PI, seated: true}); m.box('steel', x + 1.25, 1.6, 10.9, .03, 1.05, .7); m.sign(String(i + 1), x, 2.2, 11.14, .34, .22, {ground: '#1f5b45'}); }
    for (let i = 0; i < 5; i++) for (const z of [13.2, 14.6]) { m.round('chrome', 36 + i * 2, .5, z, .05, 1); if (i) m.box('navy', 35 + i * 2, .9, z, 2, .05, .01); }
    for (const [x, z] of [[38, 13.9], [40.6, 13.9], [43, 13.9], [38.2, 12]]) person(m, x, z, {facing: x > 41 ? Math.PI / 2 : 0});
    for (const x of [40, 44]) desk(m, x, 19.4, {occupied: x > 41});
    for (const z of [10.6, 13.8, 17]) { for (const x of [6.6, 7.4, 8.2, 9]) chair(m, x, z, {color: 'black'}); }
    for (const [x, z] of [[4.6, 10], [15, 6.6], [32.4, 7.4], [17.4, 20.6]]) plant(m, x, z, 1.3);
    for (const [x, z, facing] of [[17, 10, .6], [22, 12.6, Math.PI], [28.4, 8.6, 2.2], [14.6, 24, 1.2], [31, 25, -.8]]) person(m, x, z, {facing});
    m.caption('Lobby', 18, 10.6, 4); m.caption('Reception', 24.8, 13, 4);
    return [shot('Reception lobby', [20.6, 1.66, 5], [25.8, 1.4, 16]),
      shot('Banking hall', [34.6, 1.66, 21.4], [41, 1.1, 10.6]),
      shot('Lift lobby', [22.6, 1.66, 43.6], [35, 1.4, 41])];
  }

  const theatreViews = level.seats.map((seats, i) => performanceHall(m, {
    x: level.seats.length > 1 ? 12.1 + i * 25.3 : 14.2,
    z: 13.5, seats, width: seats === 500 ? 23 : 21.5, depth: 22.2,
  }));
  if (level.seminars) {
    // Published photographs show red tip-up seats, pale tile and high slot windows in these rooms.
    [[32.4, 5.8, 's'], [44.6, 5.8, 's'], [32.4, 17.4, 'n'], [44.6, 17.4, 'n'], [38.6, 27.3, 'n']].forEach(([x, z, door], i) => {
      const w = 11.4, d = i === 4 ? 8 : 9.2, back = door === 's' ? -1 : 1, name = i ? 'Seminar room' : 'MLT 401';
      const slot = Array.from({length: 4}, (_, n) => ({at: 1.8 + n * 2.6, type: 'window', w: 1.6, h: .4, sill: 1.95}));
      room(m, x, z, w, d, {door, at: 4.6, label: name, caption: `${name}\n60 seats`, inner: door === 's' ? {n: slot} : {s: slot}});
      for (let row = 0; row < 5; row++) for (let seat = 0; seat < 12; seat++) {
        const px = x - 3.95 + seat * .62 + (seat > 5 ? .95 : 0), pz = z - back * (d / 2 - 2.9) + back * row * 1.0;
        chair(m, px, pz, {color: 'ruby', style: 'theatre', facing: back > 0 ? 0 : Math.PI});
        if (vary(px + pz * 3) < .1) person(m, px, pz, {seated: true, facing: back > 0 ? 0 : Math.PI});
      }
      const wallZ = z - back * (d / 2 - .1);
      m.box('white', x - 1, 1.75, wallZ, 3.2, 1.3, .05); m.box('paleWood', x + 2.4, .4, wallZ + back * 1, 1.5, .76, .6);
      for (const dx of [-3.6, 0, 3.6]) for (const dz of [-2.4, 1.2]) troffer(m, x + dx, z + dz, m.ceiling, .6, .6, false);
    });
    theatreViews.push(shot('Meeting room MLT 401', [36.6, 1.66, 9.2], [29, .7, 3.4]));
  } else if (level.id === '2') {
    for (const x of [30.4, 37.6, 44.8]) { room(m, x, 9.5, 6.4, 7.6, {label: 'Office', caption: 'Office'}); desk(m, x, 8.8, {occupied: x < 33}); cabinet(m, x, 6, 3.4); troffer(m, x, 9.5, m.ceiling, .6, .6, false); }
    room(m, 39, 23, 16, 5, {door: 'n', label: 'Store', caption: 'Storage'});
    for (let i = 0; i < 5; i++) stack(m, 33.6 + i * 2.8, 24.4, 2.4, {archive: true});
    theatreViews.push(shot('Office corridor', [28, 1.66, 17.6], [46, 1.2, 14.4]));
  } else for (let x = 27; x < 48; x += 3.6) troffer(m, x, 28, m.ceiling, .6, .6, false);
  return theatreViews;
}

function upperCore(m, level) {
  room(m, 7.3, 10.45, 9.8, 5.95, {door: 'n', at: 3.6, label: 'WC'});
  wall(m, P(2.4, 10.7), P(12.2, 10.7));
  toilets(m, 6, 9.05, 6.6, 2.7, 5);
  lifts(m, [4.05, 6.2, 8.35, 10.5], 13.46, level.id);
  for (const x of [4.05, 6.2, 8.35, 10.5]) m.box('steel', x, 1.2, 12.1, 1.7, 2.3, 1.7);
  for (const x of [-8.3, 22.2]) {
    room(m, x, 10.4, 4.1, 6.4, {door: x < 0 ? 'e' : 'w', at: 2.4, label: 'Stair', leaf: 'redFrame'});
    dogleg(m, x, 10.7, 3.4, 3.4);
  }
  m.caption('Lifts · WC', 7.3, 10.4, 4.6); m.caption('Stair', -8.3, 10.4, 2.8); m.caption('Stair', 22.2, 10.4, 2.8);
}

// Room bays around the core: x0, z0, x1, z1, corridor side, walls to draw.
const towerBays = {
  A: [-10.7, -.2, -4.5, 5.9, 's', 'esw'], B: [-.2, .4, 7.1, 5.9, 's', 'esw'], C: [7.1, .4, 13.6, 5.9, 's', 'esw'], D: [14.6, 1.6, 20, 5.9, 's', 'esw'], E: [20, 1.6, 25.8, 5.9, 's', 'esw'],
  F: [-12, 15.5, -5.2, 19.9, 'n', 'new'], G: [-2.6, 15.5, 4.4, 19.5, 'n', 'new'], H: [4.4, 15.5, 11, 22, 'n', 'new'], I: [11, 15.5, 17, 23.4, 'n', 'new'],
};
const programmes = {
  teaching: {A: ['class', 'Classroom'], B: ['class', 'Classroom'], C: ['class', 'Classroom'], D: ['office', 'Office'], E: ['office', 'Office'], F: ['office', 'Office'], G: ['office', 'Office'], H: ['class', 'Classroom'], I: ['class', 'Classroom']},
  institute: {A: ['class', 'Classroom'], B: ['reception', 'Confucius Institute'], C: ['class', 'Classroom'], D: ['office', 'Office'], E: ['office', 'Office'], F: ['class', 'Classroom'], G: ['lounge', 'Reading corner'], H: ['class', 'Classroom'], I: ['open', 'Staff room']},
  executive: {A: ['executive', 'Executive office'], B: ['reception', 'Reception'], C: ['board', 'Meeting room'], D: ['office', 'Office'], E: ['executive', 'Executive office'], F: ['office', 'Office'], G: ['lounge', 'Waiting area'], H: ['open', 'Open-plan office'], I: ['open', 'Open-plan office']},
};

function furnish(m, type, [x0, z0, x1, z1, door]) {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, inward = door === 's' ? -1 : 1;
  if (type === 'class') {
    const cols = Math.floor((w - 1) / 1.25), rows = Math.floor((d - 2.2) / 1.05);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const px = x + (c - (cols - 1) / 2) * 1.25, pz = z0 + 2.2 + r * 1.05;
      if (door === 'n' && r === 0 && c === cols - 1) continue;
      m.box('paleWood', px, .73, pz, .62, .03, .46); for (const s of [-1, 1]) { m.box('steel', px + s * .28, .36, pz, .025, .72, .4); }
      chair(m, px, pz + .46); if (vary(px * 2 + pz * 5) < .3) person(m, px, pz + .46, {seated: true});
    }
    // The board hangs on the west wall end for north-corridor rooms, or on a stand by the glazing.
    m.box('white', x - .3, 1.5, z0 + .2, Math.min(2.8, w - 2.4), 1.15, .04); m.box('steel', x - .3, .92, z0 + .23, Math.min(2.8, w - 2.4), .03, .08);
    for (const s of [-1, 1]) m.box('steel', x - .3 + s * 1.1, .75, z0 + .18, .04, 1.5, .04);
  } else if (type === 'board') {
    m.soft('paleWood', x, .73, z, w - 2.2, .07, 1.35); for (const s of [-1, 1]) m.box('paleWood', x + s * (w / 2 - 2), .36, z, .5, .7, .7);
    const n = Math.floor((w - 2.6) / .8);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const px = x + (i - (n - 1) / 2) * .8; chair(m, px, z + s * 1.08, {style: 'office', color: 'black', facing: s > 0 ? 0 : Math.PI}); if (vary(px + s) > .7) person(m, px, z + s * 1.08, {seated: true, facing: s > 0 ? 0 : Math.PI}); }
    m.box('black', x0 + .1, 1.55, z, .05, .8, 1.4); m.box('screenGlow', x0 + .13, 1.55, z, .01, .74, 1.34); m.box('white', x1 - .1, 1.5, z, .04, 1.1, 1.8);
  } else if (type === 'reception') {
    m.box('walnut', x, .52, z, 2.8, 1.04, .6); m.box('white', x, 1.06, z, 3, .05, .75);
    computer(m, x - .5, z, door === 's' ? Math.PI : 0, 1.08); chair(m, x - .5, z + inward * .8, {style: 'office', color: 'black', facing: door === 's' ? Math.PI : 0}); person(m, x - .5, z + inward * .8, {seated: true, facing: door === 's' ? Math.PI : 0});
    cabinet(m, x, z + inward * (d / 2 - .5), 2.6, {height: 1.1, facing: door === 's' ? 0 : Math.PI}); for (const s of [-1, 1]) plant(m, x + s * (w / 2 - .6), z + inward * (d / 2 - .7));
    for (const s of [0, 1, 2]) chair(m, x0 + .6, z - inward * .4 + s * inward * .7, {facing: -Math.PI / 2, color: 'black'});
  } else if (type === 'lounge') {
    m.soft('navy', x, .28, z + .9, 2.3, .42, .85); m.soft('navy', x, .6, z + 1.24, 2.3, .52, .2); for (const s of [-1, 1]) { m.soft('navy', x + s * 2.1, .28, z - .1, .85, .42, .85, 0); m.soft('navy', x + s * 2.45, .6, z - .1, .2, .5, .85); }
    m.box('walnut', x, .38, z - .1, 1.2, .05, .6); m.box('paper', x, .42, z - .1, .3, .02, .22); plant(m, x1 - .5, z1 - .6);
  } else if (type === 'open') {
    for (const px of [x0 + 1.5, x1 - 1.6]) for (let pz = z0 + 2.4; pz < z1 - 1.2; pz += 2.2) { desk(m, px, pz, {occupied: vary(px * pz) > .45}); m.box('blue', px, .95, pz - .42, 1.6, .5, .04); }
  } else {
    const executive = type === 'executive';
    desk(m, x - .3, z + (door === 's' ? -.6 : .9), {executive, occupied: true, facing: door === 's' ? Math.PI : 0});
    cabinet(m, x1 - .35, z, Math.min(2.4, d - 2), {facing: -Math.PI / 2, color: executive ? 'walnut' : 'greySteel'});
    if (executive) { m.box('maroon', x, .012, z, w - 1.2, .02, d - 1.4); plant(m, x0 + .6, z + inward * (d / 2 - .7)); }
  }
  for (let px = x0 + 1.4; px < x1 - .6; px += 2.4) for (let pz = z0 + 1.4; pz < z1 - .6; pz += 2.4) troffer(m, px, pz, m.ceiling, .6, .6, false);
}

function buildShaft(m, level) {
  const roof = ['solar', 'helipad'].includes(level.kind), carpeted = level.kind === 'executive';
  m.ceiling = 2.95;
  m.slab(roof || level.kind === 'plant' ? 'rawConcrete' : 'greyTile', m.ring, 0, .30);
  if (roof) {
    m.ring.forEach((a, i) => { m.edge('ivory', a, next(m.ring, i), .49, .98, .21); m.edge('steel', a, next(m.ring, i), 1.12, .05, .05); });
    if (level.kind === 'solar') {
      for (const z of [4.4, 8, 14.2, 17.4]) for (const x of [-7.4, -4.2, -1, 2.2, 5.4, 8.6, 11.8, 15]) {
        if (!m.fits(x, z, 1.6)) continue;
        // Panels tilt a few degrees to the north on an aluminium frame.
        m.beam('navy', [x, .92, z - .8], [x, .62, z + .8], .05, 2.9); for (const dx of [-1.45, 0, 1.45]) m.beam('steel', [x + dx, .95, z - .8], [x + dx, .65, z + .8], .05, .03);
        for (const dx of [-1.2, 1.2]) { m.box('steel', x + dx, .45, z - .7, .05, .9, .05); m.box('steel', x + dx, .3, z + .7, .05, .6, .05); }
      }
      for (const [x, z] of [[20.5, 5], [23.4, 5], [20.5, 13.4], [23.6, 13.4]]) { m.round('steel', x, .5, z, 1.1, 1); m.part('chrome', [x, 1.25, z], [1.5, .55, 1.5], 0, false, 'ball'); }
      room(m, 7.3, 11, 7, 3.2, {label: 'Lift motor', caption: 'Lift motor room', leaf: 'greySteel'});
      m.caption('Solar array', -4, 11, 4.4); m.caption('Ventilators', 22, 9.2, 3.8);
    } else {
      const octagon = r => Array.from({length: 8}, (_, i) => P(7.3 + r * Math.cos((i + .5) * Math.PI / 4), 11.4 + r * Math.sin((i + .5) * Math.PI / 4)));
      const pad = octagon(9.4), net = octagon(10.7), line = octagon(7.6);
      m.slab('timber', octagon(4.2), 1.2, 1.2); m.slab('concrete', pad, 1.6, .4);
      pad.forEach((a, i) => {
        const b = next(pad, i); m.edge('white', line[i], next(line, i), 1.606, .012, .28); m.edge('steel', net[i], next(net, i), 1.85, .07, .07);
        for (let t = 0; t <= 6; t++) { const p = lerp(a, b, t / 6), q = lerp(net[i], next(net, i), t / 6); m.beam('steel', [p.x, 1.5, p.z], [q.x, 1.85, q.z], .03, .03); }
        m.ball('amber', a.x, 1.68, a.z, .16);
      });
      for (const dx of [-1.25, 1.25]) m.box('white', 7.3 + dx, 1.606, 11.4, .42, .012, 4);
      m.box('white', 7.3, 1.606, 11.4, 2.2, .012, .42);
      room(m, 22.6, 12.6, 5.2, 5, {door: 'w', label: 'Aviation', caption: 'Aviation room'}); desk(m, 22.8, 12.6); m.round('steel', 24.6, 2.2, 7.6, .07, 4.4); m.part('ruby', [24.95, 4.1, 7.6], [.7, .28, .28], 0, false, 'wheel');
      m.caption('Helipad', 7.3, 11.4, 4);
      return [shot('Helipad deck', [16.6, 3.3, 18.4], [5, 1.5, 9.4])];
    }
    return [shot('Roof deck', [18.6, 1.7, 15.9], [2, .9, 5.6])];
  }

  perimeter(m, {height: m.ceiling, rail: .68, frame: 'steel', glazing: level.kind !== 'plant'});
  m.slab(level.kind === 'plant' ? 'rawConcrete' : 'ceilingTile', m.ring, 3.16, .21, [], true);
  upperCore(m, level);
  for (const [x, z] of [[-4.5, 5.9], [-.2, 5.9], [7.1, 5.9], [14.1, 5.9], [20, 5.9], [-5.2, 15.5], [-2.6, 15.5], [4.4, 15.5], [11, 15.5], [17, 15.5]]) m.round('ivory', x, 1.47, z, .5, 2.95);
  for (let x = -9; x < 26; x += 2.4) for (const z of [6.7, 14.5]) if (m.fits(x, z, .4)) troffer(m, x, z, m.ceiling, .6, .6, false);

  if (level.kind === 'plant') {
    for (const x of [-7.4, 2.4, 10, 19.6]) {
      m.round('steel', x, 1.04, 3.2, 2.7, 2.08); for (const y of [.5, 1.1, 1.7]) m.round('greySteel', x, y, 3.2, 2.74, .05);
      m.run('equipBlue', [[x, .3, 4.5], [x, .3, 6.2], [x + 2.6, .3, 6.2]], .16);
    }
    for (const x of [-8.6, -.4, 6.8, 13.4]) {
      m.box('greySteel', x, .95, 18, 3.4, 1.8, 2.1); m.box('steel', x, 1.9, 18, 3.5, .06, 2.2); for (const dx of [-.8, .8]) { m.part('black', [x + dx, 1.0, 16.93], [1.2, 1.2, .06], 0, false, 'drum'); m.part('steel', [x + dx, 1.0, 16.9], [.3, .3, .08], 0, false, 'drum'); }
      m.box('steel', x, 2.45, 16.6, 2.2, .5, .7);
    }
    m.box('steel', 2.4, 2.45, 16.2, 23, .5, .7);
    m.caption('Water storage', 6, 1.2, 5); m.caption('Air handling', 3, 20.2, 5);
    return [shot('Air-handling units', [-5.4, 1.66, 14.6], [9, 1.2, 18]), shot('Water tanks', [14.6, 1.66, 6.6], [1, 1, 3])];
  }

  const plan = {...programmes[level.kind], ...level.rooms};
  for (const [bay, [type, name]] of Object.entries(plan)) {
    const box = towerBays[bay], [x0, z0, x1, z1, door, sides] = box;
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    room(m, x, z, w, d, {door, at: w / 2 - 1.1, label: name.length > 16 ? undefined : name, caption: name, sides, glass: !['office', 'open'].includes(type)});
    if (carpeted) m.box(type === 'board' || type === 'executive' ? 'maroon' : 'greyCarpet', x, .006, z, w - .14, .012, d - .14);
    furnish(m, type, box);
  }
  for (const [x, z, facing] of [[13.6, 14.9, 1.6], [-3.4, 9.8, .2], [16.4, 9, 2.8]]) person(m, x, z, {facing});
  const executive = level.kind === 'executive';
  return [shot('Lift lobby', [-4.4, 1.66, 14.5], [12, 1.3, 14.1]),
    shot(plan.C[1], [8, 1.66, 5.2], [11.6, .9, 1.2]),
    shot(executive ? plan.E[1] : plan.A[1], executive ? [20.7, 1.66, 5.2] : [-9.9, 1.66, 5.2], executive ? [23.8, .9, 2.4] : [-6.4, .8, .8])];
}

export function buildInteriorFloor(id, level, eye = false) {
  const {ring, envelope} = interiorEnvelope(id, level.kind);
  const model = new FloorMesh(ring, eye);
  const views = {library: buildLibrary, podium: buildPodium, tower: buildShaft, civil: buildCivil, labs: buildCivilLabs}[envelope](model, level);
  const object = model.finish();
  const envelopeBounds = new THREE.Box2().setFromPoints(ring.map(p => new THREE.Vector2(p.x, p.z)));
  const center = envelopeBounds.getCenter(new THREE.Vector2()), size = envelopeBounds.getSize(new THREE.Vector2());
  object.position.set(-center.x, 0, -center.y);
  return {
    object, views, center, size, width: size.length(),
    setEye(value) { model.enclosure.visible = value; model.captions.visible = !value; },
    dispose() { model.dispose(); },
  };
}
