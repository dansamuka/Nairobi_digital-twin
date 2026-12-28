import assert from 'node:assert/strict';
import { landmarks, campusOrigin, campusBbox, corridors, presets } from '../src/campus-data.js';
import { spatialSnapshot, resolveLandmark, contextBuildings, roadWidth, clippedRoutes, projectPoint, isRing } from '../src/campus-spatial.js';
import {entranceProfiles} from '../src/campus-entrances.js';
import { polygonAreaXZ } from '../src/geo.js';

const ids=new Set(),ways=new Set(),sourceIds=new Set(),resolved=new Map();
const [south,west,north,east]=campusBbox;
assert(campusOrigin.lat>south&&campusOrigin.lat<north&&campusOrigin.lon>west&&campusOrigin.lon<east);
assert.deepEqual(spatialSnapshot.metadata.bbox,campusBbox);
assert(spatialSnapshot.metadata.sourceUrl.startsWith('https://api.openstreetmap.org/'));
assert.equal(spatialSnapshot.metadata.license,'ODbL-1.0');
assert.match(spatialSnapshot.metadata.extracted,/^\d{4}-\d{2}-\d{2}$/);
for(const e of spatialSnapshot.elements){
  assert(!sourceIds.has(e.type+'/'+e.id));sourceIds.add(e.type+'/'+e.id);
  assert(Number.isInteger(e.id)&&e.id>0&&Number.isInteger(e.version)&&e.version>0);
  if(e.type==='way')assert(e.geometry.length>=2&&e.geometry.every(p=>p.length===2&&p.every(Number.isFinite)));
  else assert(Number.isFinite(e.lon)&&Number.isFinite(e.lat));
}
for(const l of landmarks){
  assert(!ids.has(l.id));ids.add(l.id);
  assert(l.lat>south&&l.lat<north&&l.lon>west&&l.lon<east,l.id);
  assert(l.size.every(v=>Number.isFinite(v)&&v>0));assert(Number.isFinite(l.height)&&l.height>=0);
  assert(l.fn&&l.era&&l.notes&&l.source.startsWith('https://')&&l.locationSource.startsWith('https://'));
  const r=resolveLandmark(l);assert(r,'Missing mapped source: '+l.id);resolved.set(l.id,r);
  const configured=projectPoint(l.lon,l.lat);
  assert(Math.hypot(configured.x-r.center.x,configured.z-r.center.z)<.25,'Position not at mapped centroid: '+l.id);
  if(r.points){
    assert(isRing(r.source));assert(polygonAreaXZ(r.points)>100);
    for(const way of l.ways){assert(Number.isInteger(way)&&!ways.has(way));ways.add(way);}
  }else{assert.equal(l.id,'fountain');assert.equal(r.source.id,4435945968);assert.equal(r.source.tags.amenity,'fountain');}
  if(l.approx)assert(r.confidence.startsWith('inferred'),'Candidate incorrectly presented as confirmed');
}
assert.deepEqual([...ids].sort(),['admin','chancellor','court','education','fountain','gandhi','hyslop','library','science-theatre','taifa','towers']);
const tower=resolved.get('towers'),court=resolved.get('court'),chancellor=resolved.get('chancellor');
assert.equal(tower.source.id,1408251906);assert.equal(tower.source.tags['building:levels'],'22');
assert.equal(chancellor.source.id,1302874731);assert(chancellor.center.x<court.center.x-350&&chancellor.center.z<court.center.z-150);
assert(resolved.get('education').center.x<court.center.x&&resolved.get('gandhi').center.x>court.center.x);
assert(resolved.get('admin').center.z<court.center.z&&resolved.get('library').center.x<court.center.x);
assert(resolved.get('fountain').center.z>court.center.z);
assert.equal(resolved.get('hyslop').source.id,79594296);
assert.equal(resolved.get('science-theatre').source.id,79594593);
assert.equal(resolved.get('hyslop').confidence,'mapped');
assert.equal(resolved.get('science-theatre').confidence,'mapped');
assert(resolved.get('science-theatre').center.x>resolved.get('hyslop').center.x);
assert(resolved.get('hyslop').center.z>court.center.z);
assert.equal(resolved.get('taifa').confidence,'inferred-identity');
assert.equal(resolved.get('admin').confidence,'inferred-identity');
const parts=spatialSnapshot.relations.find(r=>r.id===19280751);
assert(parts.members.some(m=>m.ref===1408251906&&m.role==='part')&&parts.members.some(m=>m.ref===1408833838&&m.role==='part')&&parts.members.some(m=>m.ref===1408251907&&m.role==='outline'));
const context=contextBuildings(spatialSnapshot.elements,landmarks);
assert(!context.some(e=>[79594296,79594593].includes(e.id)),'Detailed science landmarks duplicated as context');
assert(context.length>=70,'Mapped building context missing');
assert(context.some(e=>e.id===1408833838)&&!context.some(e=>e.id===1408251907),'Tower podium/parent double rendering');
assert(context.every(e=>!ways.has(e.id)&&(!e.tags['building:part']||e.id===1408833838||e.relationId)));
for(const p of presets){assert(p.target==='center'||ids.has(p.target)||Object.hasOwn(entranceProfiles,p.target));assert(p.offset.length===3&&p.offset.every(Number.isFinite));if(p.targetOffset)assert(p.targetOffset.length===2&&p.targetOffset.every(Number.isFinite));}
for(const road of corridors){
  const found=spatialSnapshot.elements.filter(e=>e.tags?.highway&&e.tags.name===road);
  assert(found.length>0,road+' has no mapped centerline');
  assert(found.some(e=>clippedRoutes(e.geometry).length>0));
  for(const e of found)assert(roadWidth(e)>0);
}
const dual=spatialSnapshot.elements.filter(e=>e.tags.name==='University Way'&&e.tags.oneway==='yes'&&e.tags.lanes==='4');
assert(dual.length>=2&&dual.every(e=>roadWidth(e)===12.8),'Separate carriageway widths');
const clipped=clippedRoutes([[west-.1,(south+north)/2],[east+.1,(south+north)/2]]);
assert.equal(clipped.length,1);assert.equal(clipped[0].length,2);
assert(Math.abs(clipped[0][0].x-projectPoint(west,(south+north)/2).x)<.01);
assert(Math.abs(clipped[0][1].x-projectPoint(east,(south+north)/2).x)<.01);
console.log(`OK: ${ids.size} landmark positions, ${ways.size} source outlines, ${context.length} context footprints, ${corridors.length} mapped corridors, shared-source and orientation checks`);
