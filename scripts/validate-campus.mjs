import assert from 'node:assert/strict';
import { landmarks, campusOrigin, campusBbox, corridors, presets } from '../src/campus-data.js';
const ids=new Set(),ways=new Set();
const [south,west,north,east]=campusBbox;
assert(campusOrigin.lat>south&&campusOrigin.lat<north&&campusOrigin.lon>west&&campusOrigin.lon<east);
for(const l of landmarks){
  assert(!ids.has(l.id));ids.add(l.id);
  assert(l.lat>south&&l.lat<north&&l.lon>west&&l.lon<east,l.id);
  assert(l.size.every(v=>Number.isFinite(v)&&v>0));
  assert(Number.isFinite(l.height)&&l.height>=0);
  assert(l.fn&&l.era&&l.notes&&l.source.startsWith('https://')&&l.locationSource.startsWith('https://'));
  assert(l.ways.length||l.approx,'Unverified point must be marked approximate');
  for(const way of l.ways){assert(Number.isInteger(way)&&!ways.has(way));ways.add(way);}
}
assert.deepEqual([...ids].sort(),['admin','chancellor','court','education','fountain','gandhi','library','taifa','towers']);
for(const p of presets){assert(p.target==='center'||ids.has(p.target));assert(p.offset.length===3&&p.offset.every(Number.isFinite));}
for(const road of corridors){assert(road.width>0&&road.points.length>=2);assert(road.points.every(p=>p.length===2&&p.every(Number.isFinite)));}
console.log(`OK: ${ids.size} campus landmarks, ${ways.size} source way references, ${presets.length} cameras, ${corridors.length} corridors`);
