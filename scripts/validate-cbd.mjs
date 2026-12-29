// Checks for the CBD tab: provenance, landmark outlines, heights, streets, traffic,
// people, interiors, viewpoints and lighting.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cbdSnapshot,cbdPlan,ways,nodes,landmarks,contextBuildings,resolveLandmark,streets,bounds,inside,centroid,heightLabel,isRing,project,unproject} from '../src/cbd-spatial.js';
import {profiles} from '../src/cbd-landmarks.js';
import {createObstacles,streetPlan,carriesTraffic,serviceDrives} from '../src/cbd-streets.js';
import {parkingPlacements} from '../src/campus-life.js';
import {TrafficModel} from '../src/traffic-model.js';
import {PeopleModel} from '../src/people.js';
import {contains} from '../src/campus-interior-kit.js';
import {cbdInteriors,cbdInteriorSources,amphitheatreSeats} from '../src/cbd-interior-data.js';
import {buildKiccFloor,kiccEnvelope} from '../src/cbd-interior-kicc.js';
import {solarPosition} from '../src/solar.js';
import {distanceToRoute} from '../src/ribbon.js';

const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url))),manifest=read('data/source_manifest.json'),cameras=read('data/camera_presets.json');
// Provenance.
const meta=cbdSnapshot.metadata;assert(meta.license==='ODbL-1.0'&&/OpenStreetMap/.test(meta.attribution)&&meta.sources.length===3&&/^\d{4}-\d\d-\d\d$/.test(meta.extracted));
const ids=cbdSnapshot.elements.map(e=>e.type+e.id);assert.equal(new Set(ids).size,ids.length,'Duplicate elements');
// Landmarks sit on closed mapped outlines and their recorded points agree with the map.
assert.equal(new Set(landmarks.map(l=>l.id)).size,landmarks.length);const records=new Map(manifest.landmarks.map(l=>[l.id,l]));
for(const l of landmarks){
  assert(profiles[l.id]?.summary&&profiles[l.id].confidence,l.id+' has no profile');assert(['osm','levels','photo','illustrative'].includes(l.basis));
  for(const id of l.ways)assert(isRing(ways.get(id)),`${l.id}: way ${id} is not a closed outline`);
  for(const id of l.parts){const g=ways.get(id).geometry;assert(g.length>3&&g[0].every((v,i)=>v===g.at(-1)[i]),`${l.id}: part ${id} is not closed`);}
  const e=ways.get(l.ways[0]);if(l.basis==='osm')assert.equal(Math.max(...[...l.ways,...l.parts].map(p=>parseFloat(ways.get(p).tags.height)||0)),l.height,l.id+' height differs from its tag');
  if(l.basis==='levels')assert(Math.abs(e.tags['building:levels']*3.3-l.height)<3,l.id+' height does not follow its storeys');
  const m=records.get(l.id),c=resolveLandmark(l).center;if(m)assert(Math.hypot(m.local_x_m-c.x,m.local_z_m-c.z)<70,l.id+' lies far from its recorded point');
}
const upper=manifest.landmarks.filter(m=>!landmarks.some(l=>l.id===m.id)).map(m=>m.id).sort();assert.deepEqual(upper,['britam_tower','cic_pension_towers','kenya_re_towers','uap_tower']);
// Every context volume has a height, a basis and room above its base.
const context=contextBuildings();assert(context.length>2300);for(const b of context){assert(b.height>b.base&&b.height<160,`${b.id} height`);assert(heightLabel(b.by,b.height,b.e).length>4);}
assert(context.filter(b=>b.by==='estimate').every(b=>!b.e.tags.height&&!b.e.tags['building:levels']||b.note),'A mapped height was replaced by an estimate without a note');
assert.equal(cbdPlan.summary.overlappingPairsAfter,0);
// Streets: widths, names and corners.
const mapped=streets(),names=new Set(mapped.roads.map(r=>r.name));for(const n of ['Kenyatta Avenue','Moi Avenue','Uhuru Highway','Haile Selassie Avenue','City Hall Way','Harambee Avenue','Tom Mboya Street','Parliament Road','University Way','Koinange Street'])assert(names.has(n),n+' is missing');
assert(mapped.raised.filter(r=>r.e.tags.name==='Nairobi Expressway').length===3);for(const r of mapped.roads)assert(r.width>=2.4&&r.width<=26&&r.route.length>1);
const rings=[...context.filter(b=>!b.roof&&b.base<4).map(b=>b.points),...landmarks.flatMap(l=>resolveLandmark(l).rings)],obstacles=createObstacles(rings),plan=streetPlan(mapped,obstacles);
assert(plan.footways.length>500&&plan.footways.every(f=>f.route.every(p=>!obstacles.hit(p))),'A footway enters a building');
let astray=0;for(const f of plan.footways)for(const p of f.route)if(plan.detail.index.covered(p,-1,-.6))astray++;assert.equal(astray,0,'A footway lies on a carriageway');
// Traffic keeps to the streets for two simulated minutes.
const lots=[...ways.values()].filter(e=>e.tags.amenity==='parking'&&!['underground','multi-storey'].includes(e.tags.parking)&&isRing(e)).map(e=>e.geometry.map(project).slice(0,-1)),near=(r,pad=6)=>{const b=bounds(r);return lots.some(l=>{const a=bounds(l);return a[0]<b[1]+pad&&a[1]>b[0]-pad&&a[2]<b[3]+pad&&a[3]>b[2]-pad;});};
const spots=parkingPlacements(lots,rings.filter(r=>near(r)),[...mapped.roads,...mapped.paths].filter(r=>near(r.route))),drives=serviceDrives(mapped.roads,lots),began=performance.now();
const driven=[...mapped.roads.filter(carriesTraffic),...drives],model=new TrafficModel(driven,{limit:190,placements:spots,visitors:45});console.log(`${spots.length} parked positions, ${drives.length} drives, ${model.bays?.length} working bays, network ${Math.round(performance.now()-began)} ms`);assert(model.bays.length>8,'No car-park bay can be reached');let off=0,seen=0;assert(model.vehicles.length>120);
for(let t=0;t<120*20;t++){model.update(.05);if(t%200===0)for(const v of model.vehicles.filter(v=>v.active&&!v.trip)){const p=model.pose(v);seen++;if(!driven.some(r=>distanceToRoute(p,r.route)<r.width/2+3.2))off++;assert(!obstacles.near(p).some(r=>inside(p,r)&&r.every((a,i)=>{const b=r[(i+1)%r.length];return distanceToRoute(p,[a,b])>1.4;})),'A vehicle drove into a building');}}
assert(off/seen<.01,`${off} of ${seen} vehicle positions off the road`);const moving=model.vehicles.filter(v=>v.active&&v.v>.3).length;assert(moving>model.vehicles.length*.35,'Traffic has seized up');
const crowd=new PeopleModel([...plan.footways,...mapped.paths],{limit:200,blocked:obstacles.hit,onRoad:plan.covered});for(let t=0;t<600;t++)crowd.update(.05);assert(crowd.people.length>180&&crowd.people.filter(p=>obstacles.hit(p)).length<6);
// KICC interior: published numbers, cameras inside the mapped outline.
const kicc=cbdInteriors.kicc;assert(kicc.levels.some(l=>l.id===kicc.defaultLevel));
for(const l of kicc.levels){
  const floor=buildKiccFloor('kicc',l),ring=kiccEnvelope(l);assert(floor.views.length>=2&&floor.views.every(v=>contains(ring,{x:v.position[0],z:v.position[2]})),l.id+' camera outside');
  assert([...l.references,...kicc.references].every(k=>cbdInteriorSources[k][1].startsWith('https://')));if(l.id==='amphitheatre')assert.equal(floor.counts.seats,amphitheatreSeats);if(l.id==='ballroom')assert(Math.abs(floor.counts.area-2444)<1);if(['lobby','office'].includes(l.id))assert.equal(floor.counts.lifts,5);
  assert(floor.object.children.length<110);floor.dispose();
}
assert.equal(amphitheatreSeats,771);
// Viewpoints stand outside every building; day and night fall where they should.
const volumes=[...context.map(b=>({points:b.points,y0:b.base,y1:b.height})),...landmarks.flatMap(l=>resolveLandmark(l).rings.map(points=>({points,y0:0,y1:l.height})))];
for(const c of cameras.presets){const p=project(c.anchor_wgs84);assert(!volumes.some(v=>c.eye_height_m>v.y0&&c.eye_height_m<v.y1+1&&inside(p,v.points)),c.name+' stands inside a building');assert(c.target_ids.every(id=>records.has(id)||landmarks.some(l=>l.id===id)));}
assert(solarPosition(12.4).elevationDeg>75&&solarPosition(0).elevationDeg<-60&&Math.abs(solarPosition(6.4).elevationDeg)<4&&Math.sin(solarPosition(8).azimuth)>0);
const back=unproject(100,-50),again=project([back.lon,back.lat]);assert(Math.hypot(again.x-100,again.z+50)<.01);
console.log(`OK: ${landmarks.length} landmarks on ${landmarks.flatMap(l=>l.ways).length} mapped outlines, ${context.length} surrounding volumes, ${mapped.roads.length} street sections, ${plan.footways.length} footways, ${model.vehicles.length} vehicles (${moving} moving), ${nodes.length} mapped nodes, 5 KICC spaces with ${amphitheatreSeats} amphitheatre seats`);
