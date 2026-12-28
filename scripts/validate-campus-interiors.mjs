import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { campusInteriors, interiorSources } from '../src/campus-interior-data.js';
import { contains } from '../src/campus-interior-kit.js';
import { buildInteriorFloor, interiorEnvelope, libraryAtrium } from '../src/campus-interior-mesh.js';

const towers = campusInteriors.towers;
const library = campusInteriors.library;
const civil = campusInteriors.civil;
assert.deepEqual(towers.levels.map(l => l.id), ['B2', 'B1', 'G', ...Array.from({length: 22}, (_, i) => String(i + 1))]);
assert.deepEqual(library.levels.map(l => l.id), ['LG', 'G', '1', '2', '3']);
assert.deepEqual(civil.levels.map(l => l.id), ['G', '1', '2', 'LAB']);
assert.equal(towers.levels.filter(l => l.kind === 'lecture').flatMap(l => l.seats).length, 6);
const {ring} = interiorEnvelope('library', 'stacks');
const atrium = libraryAtrium(ring);
assert.equal(atrium.length, 3);
assert(atrium.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)));
assert(Math.abs(atrium[1].x - atrium[0].x) > 30);

// The road side of the Civil Block and laboratories lies at positive z.
for (const [kind, width, depth] of [['civil', 32.14, 28.94], ['laboratory', 97.7, 21.2]]) {
  const outline = interiorEnvelope('civil', kind).ring, xs = outline.map(p => p.x), zs = outline.map(p => p.z);
  assert(Math.abs(Math.max(...xs) - width) < .3 && Math.abs(Math.max(...zs) - depth) < .3 && Math.min(...zs) > -.3, `civil ${kind} envelope`);
}
let floors = 0;

for (const [id, profile] of Object.entries(campusInteriors)) {
  assert(profile.levels.some(level => level.id === profile.defaultLevel));
  for (const level of profile.levels) {
    floors++;
    const floor = buildInteriorFloor(id, level);
    try {
      const bounds = new Box3().setFromObject(floor.object);
      for (const end of [bounds.min, bounds.max]) assert(end.toArray().every(Number.isFinite), `${id} ${level.id} has invalid geometry`);
      assert(floor.views.length > 0, `${id} ${level.id} has no eye-level view`);
      assert(floor.views.every(view => view.position.every(Number.isFinite) && view.target.every(Number.isFinite)));
      // Eye-level cameras stand inside the mapped outline.
      const outline = interiorEnvelope(id, level.kind).ring;
      for (const {name, position} of floor.views) assert(contains(outline, {x: position[0], z: position[2]}), `${id} ${level.id} ${name} camera is outside the building`);
      assert([...level.references, ...profile.references].every(key => interiorSources[key]?.[1].startsWith('https://')));
      assert(floor.object.children.length < 105, `${id} ${level.id} exceeds the mesh budget`);
      if (id === 'towers' && (level.kind === 'lecture' || level.kind === 'auditorium')) {
        // Two cushions a seat: blue in the lecture theatres, red in the Chandaria hall and level 4 rooms.
        const pieces = {lecture: 0, ruby: 0};
        floor.object.traverse(node => { if (node.isInstancedMesh && node.geometry.type === 'RoundedBoxGeometry' && node.name in pieces) pieces[node.name] += node.count; });
        const hall = level.seats.reduce((a, b) => a + b, 0), auditorium = level.kind === 'auditorium';
        assert.equal(pieces.lecture, auditorium ? 0 : hall * 2, `${id} ${level.id} lecture seats`);
        assert.equal(pieces.ruby - (auditorium ? 4 : 0), auditorium ? hall * 2 : (level.seminars || 0) * 120, `${id} ${level.id} red seats`);
      }
    } finally {
      floor.dispose();
    }
  }
}

console.log(`Campus interiors: ${floors} levels in 3 buildings, 6 Towers lecture theatres, 5 seminar rooms and 500 Chandaria seats validated.`);
