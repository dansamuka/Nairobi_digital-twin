import assert from 'node:assert/strict';
import * as THREE from 'three';
import {architecture,contextArchitecture,addArchitecture,addFrontages} from '../src/campus-architecture.js';
import {landmarks} from '../src/campus-data.js';
import {policeWall,policeWallNorth,lanesideParking} from '../src/campus-precinct.js';
import {footbridgeLayout,DECK} from '../src/campus-footbridge.js';
import {distanceToRoute,insidePolygon} from '../src/campus-life.js';
import {spatialSnapshot,projectPoint,roadWidth,ringPoints,sourceHeight} from '../src/campus-spatial.js';
import {createCampusMaterials} from '../src/campus-visuals.js';

const surfaces=createCampusMaterials(),find=id=>spatialSnapshot.elements.find(e=>e.id===id);
const jobs=[...landmarks.filter(l=>architecture[l.id]).map(l=>({id:l.id,model:l.id,height:l.height,points:ringPoints(find(l.ways[0]))})),
  ...Object.entries(contextArchitecture).map(([way,model])=>{const e=find(Number(way));assert(e,'Missing outline '+way);return {id:'osm-'+way,model,height:sourceHeight(e).height,points:ringPoints(e)};})];
assert.equal(jobs.length,7+Object.keys(contextArchitecture).length-1);
for(const job of jobs){
  // Passing the landmark's own `kind` must never change which model is built.
  const group=addArchitecture(new THREE.Group(),job.points,{...job,kind:'tower'},surfaces);assert(group,'No model for '+job.id);
  assert(architecture[job.model].summary&&architecture[job.model].confidence);
  let details=0,draws=0;
  group.traverse(o=>{assert.equal(o.userData.id,job.id);if(!o.isMesh)return;draws++;assert(o.geometry.attributes.position.array.every(Number.isFinite),job.id);if(o.isInstancedMesh){details+=o.count;assert(o.instanceMatrix.array.every(Number.isFinite));}});
  assert(details>(job.model==='stone'?0:/shed|labs/.test(job.model)?8:30),job.id+' lacks detail');assert(draws<30,job.id+' uses too many draw calls');
  const box=new THREE.Box3().setFromObject(group),xs=job.points.map(p=>p.x),zs=job.points.map(p=>p.z),margin=5.5; // canopies and roof overhangs oversail the walls
  assert(box.min.x>Math.min(...xs)-margin&&box.max.x<Math.max(...xs)+margin&&box.min.z>Math.min(...zs)-margin&&box.max.z<Math.max(...zs)+margin,job.id+' leaves its mapped outline');
  assert(box.max.y>job.height&&box.max.y<job.height+7,job.id+' height');assert(box.min.y>-.1);
}
const make=id=>{const j=jobs.find(j=>j.id===id);return addArchitecture(new THREE.Group(),j.points,j,surfaces);},part=(g,name)=>g.children.find(c=>c.name===name);
// Education faces the Great Court: its projecting fins must be on the east side.
const fins=part(make('education'),'white'),m=new THREE.Matrix4(),p=new THREE.Vector3();let louvres=0;
const e=jobs.find(j=>j.id==='education').points,inside=q=>{let y=false;for(let i=0,j=e.length-1;i<e.length;j=i++){const a=e[i],b=e[j];if((a.z>q.z)!==(b.z>q.z)&&q.x<(b.x-a.x)*(q.z-a.z)/(b.z-a.z)+a.x)y=!y;}return y;};
const inst=make('education').children.filter(c=>c.isInstancedMesh&&c.name==='white')[0];
for(let i=0;i<inst.count;i++){inst.getMatrixAt(i,m);p.setFromMatrixPosition(m);if(!inside(p))louvres++;}
assert(fins&&louvres>200,'Louvres must stand outside the wall');
assert(part(make('admin'),'pebble')&&part(make('gandhi'),'terracotta')&&part(make('gandhi'),'ochre')&&part(make('library'),'roofWhite')&&part(make('towers'),'blueGlass'));
for(const [way,parts] of [[244282966,['white','brickGrey','roofBlue','roofRust']],[248965456,['blueTrim','roofTan','brownRed']],[125224209,['tan','blueTrim','roofCream','column:white']],[239939615,['cream','screen','maroonRoof']]])for(const name of parts)assert(part(make('osm-'+way),name),way+' lacks '+name);
// The Civil Block shows its gables and galleries to Harry Thuku Road.
const route=id=>find(id).geometry.map(([a,b])=>projectPoint(a,b)),road=route(73235524),civil=make('osm-125224209'),rail=civil.children.find(c=>c.isInstancedMesh&&c.name==='blueTrim');let toRoad=0;
const cp=jobs.find(j=>j.id==='osm-125224209').points,mid={x:cp.reduce((s,q)=>s+q.x,0)/4,z:cp.reduce((s,q)=>s+q.z,0)/4};
for(let i=0;i<rail.count;i++){rail.getMatrixAt(i,m);p.setFromMatrixPosition(m);if(distanceToRoute(p,road)<distanceToRoute(mid,road)-8)toRoad++;}
assert(toRoad>rail.count*.4,'Civil Block faces away from the road');
// Walls, gates and lane-side cars keep clear of carriageways and buildings.
const roads=spatialSnapshot.elements.filter(e=>e.type==='way'&&['trunk','unclassified'].includes(e.tags?.highway)).map(e=>({route:e.geometry.map(([a,b])=>projectPoint(a,b)),width:roadWidth(e)}));
for(const wall of [policeWall,policeWallNorth])for(let i=1;i<wall.length;i++)for(let t=0;t<=1;t+=.1){const q={x:wall[i-1].x+(wall[i].x-wall[i-1].x)*t,z:wall[i-1].z+(wall[i].z-wall[i-1].z)*t};
  for(const r of roads)assert(distanceToRoute(q,r.route)>r.width/2+.4,`Police wall on a road at ${q.x.toFixed(1)},${q.z.toFixed(1)}`);for(const j of jobs)assert(!insidePolygon(q,j.points),'Police wall inside '+j.id);}
const beside=lanesideParking(route(125687152),()=>.5);assert(beside.length>8&&beside.every(c=>jobs.every(j=>!insidePolygon(c,j.points))));
const fronts=addFrontages(new THREE.Group(),{police:route(1162006420),engineering:route(125687152),exit:route(918555361),road},surfaces);fronts.traverse(o=>{if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite));});assert(part(fronts,'policeYellow')&&part(fronts,'hedge'));
const canopy=part(fronts,'maroonRoof').geometry.attributes.position;for(let i=0;i<canopy.count;i++)assert(distanceToRoute({x:canopy.getX(i),z:canopy.getZ(i)},road)>3.6,'Gate canopy over Harry Thuku Road');
// The footbridge is level over University Way and ramps to the ground at both ends.
{const b=footbridgeLayout(route(582460174)),h=b.height;assert(h(0)<.3&&h(b.line.length)<.3&&h(b.k(0))===DECK&&h(b.k(39))===DECK);
  for(const s of [b.level0,b.line.length-b.level1])assert(DECK/s<.11,'Ramp too steep');
  // Piers and stairs keep clear of every carriageway.
  for(const s of Object.values(b.piers)){const f=b.line.frame(s);for(const r of roads)assert(distanceToRoute(f,r.route)>r.width/2+.3,'Footbridge pier in a carriageway');}
  for(const s of b.stairs)for(const p of s.slice(1))for(const r of roads)assert(distanceToRoute(p,r.route)>r.width/2+1.3,'Footbridge stair in a carriageway');
  for(let s=0;s<=b.line.length;s+=2){const f=b.line.frame(s);if(h(s)<6)for(const r of roads)assert(distanceToRoute(f,r.route)>r.width/2+1.6,`Ramp in a carriageway at ${f.x.toFixed(1)},${f.z.toFixed(1)}`);}}
console.log('OK: '+jobs.length+' photo-referenced building models within their mapped outlines');
