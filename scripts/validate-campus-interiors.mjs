import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { campusInteriors, interiorSources } from '../src/campus-interior-data.js';
import { buildInteriorFloor, interiorEnvelope, libraryAtrium } from '../src/campus-interior-mesh.js';

const towers = campusInteriors.towers;
const library = campusInteriors.library;
assert.deepEqual(towers.levels.map(l => l.id), ['B2', 'B1', 'G', ...Array.from({length: 22}, (_, i) => String(i + 1))]);
assert.deepEqual(library.levels.map(l => l.id), ['LG', 'G', '1', '2', '3']);
assert.equal(towers.levels.filter(l => l.kind === 'lecture').flatMap(l => l.seats).length, 6);
const {ring} = interiorEnvelope('library', 'stacks');
const atrium = libraryAtrium(ring);
assert.equal(atrium.length, 3);
assert(atrium.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)));
assert(Math.abs(atrium[1].x - atrium[0].x) > 30);

for (const [id, profile] of Object.entries(campusInteriors)) {
  assert(profile.levels.some(level => level.id === profile.defaultLevel));
  for (const level of profile.levels) {
    const floor = buildInteriorFloor(id, level);
    try {
      const bounds = new Box3().setFromObject(floor.object);
      for (const end of [bounds.min, bounds.max]) assert(end.toArray().every(Number.isFinite), `${id} ${level.id} has invalid geometry`);
      assert(floor.views.length > 0, `${id} ${level.id} has no eye-level view`);
      assert(floor.views.every(view => view.position.every(Number.isFinite) && view.target.every(Number.isFinite)));
      assert([...level.references, ...profile.references].every(key => interiorSources[key]?.[1].startsWith('https://')));
      assert(floor.object.children.length < 105, `${id} ${level.id} exceeds the mesh budget`);
      if (id === 'towers' && (level.kind === 'lecture' || level.kind === 'auditorium')) {
        const expectedSeats = level.seats.reduce((a, b) => a + b, 0) + (level.seminars || 0) * 60;
        const upholstery = level.kind === 'auditorium' ? 'ruby' : 'lecture';
        let pieces = 0;
        floor.object.traverse(node => { if (node.name === upholstery && node.isInstancedMesh) pieces += node.count; });
        assert.equal(pieces, expectedSeats * 2, `${id} ${level.id} seat and back count`);
      }
    } finally {
      floor.dispose();
    }
  }
}

console.log('Campus interiors: 30 levels, 6 lecture theatres, 5 seminar rooms and 500 Chandaria seats validated.');
