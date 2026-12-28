import assert from 'node:assert/strict';
import {PeopleModel,figureGeometry} from '../src/people.js';
import {spatialSnapshot,pointInPolygon,contextBuildings,ringPoints} from '../src/campus-spatial.js';
import {publicRealmPlan} from '../src/campus-public-realm.js';
import {landmarks} from '../src/campus-data.js';
import {distanceToRoute} from '../src/campus-life.js';

const plan=publicRealmPlan(spatialSnapshot.elements),ground=plan.routes.filter(r=>r.level==='ground'),paths=ground.filter(r=>r.path&&r.e.tags.highway!=='steps'),drive=ground.filter(r=>!r.path&&r.width>=5);
const walls=contextBuildings(spatialSnapshot.elements,landmarks).filter(e=>!['roof','carport'].includes(e.tags.building)).map(ringPoints),blocked=p=>walls.some(o=>pointInPolygon(p,o)),onRoad=p=>drive.some(r=>distanceToRoute(p,r.route)<r.width/2);
const m=new PeopleModel(paths.map(r=>({route:r.route,width:r.width})),{limit:860,focus:{x:0,z:0,r:230,weight:5},gatherings:[{x:0,z:0,n:4}],blocked,onRoad});
const t0=performance.now();assert(m.people.length===860);const start=m.people.map(p=>({x:p.x,z:p.z})),travel=m.people.map(()=>0);let talk=0,samples=0,close=0,jump=0,spin=0,facing=0,pairs=0;
for(let i=0;i<30*120;i++){
  const was=m.people.map(p=>[p.x,p.z,p.angle]);m.update(1/30);
  m.people.forEach((p,k)=>{const d=Math.hypot(p.x-was[k][0],p.z-was[k][1]);travel[k]+=d;if(d>.09)jump++;if(Math.abs(Math.sin(p.angle-was[k][2]))>.2)spin++;});
  if(i%30)continue;
  for(const p of m.people){samples++;if(p.mode===1&&p.walk<.1)talk++;}
  for(const g of m.groups){if(!(g.chat||g.still))continue;const standing=g.members.filter(p=>p.walk<.05);if(standing.length<2)continue;const x=standing.reduce((s,p)=>s+p.x,0)/standing.length,z=standing.reduce((s,p)=>s+p.z,0)/standing.length;for(const p of standing){pairs++;if((x-p.x)*Math.sin(p.angle)+(z-p.z)*Math.cos(p.angle)>0)facing++;}}
  for(let a=0;a<m.people.length;a++)for(let b=a+1;b<m.people.length;b++)if(Math.hypot(m.people[a].x-m.people[b].x,m.people[a].z-m.people[b].z)<.28)close++;
}
const walkers=m.people.filter(p=>!p.group.still),moved=walkers.filter(p=>travel[p.id]>30).length,mean=walkers.reduce((s,p)=>s+travel[p.id],0)/walkers.length/120;
const cost=performance.now()-t0;console.log({msPerFrame:+(cost/3600).toFixed(2),people:m.people.length,moved,mean:+mean.toFixed(2),talking:+(talk/samples).toFixed(2),overlap:+(close/samples).toFixed(4),facing:+(facing/pairs).toFixed(2),jump,spin});
assert(moved>walkers.length*.9,'People stand still');assert(mean>.6&&mean<1.5);assert(talk/samples>.08&&talk/samples<.6);assert(facing/pairs>.95,'People talk with their backs turned');assert(close/samples<.03,'People walk through each other');assert.equal(jump,0);assert.equal(spin,0);
// Nobody steps out in front of a car.
{const q=new PeopleModel([{route:[{x:0,z:-20},{x:0,z:20}],width:2}],{limit:1,onRoad:p=>Math.abs(p.z)<4,traffic:()=>[{x:-12,z:0,angle:Math.PI/2,v:9}]});const g=q.groups[0];for(let i=0;i<30*90;i++){q.update(1/30);assert(Math.abs(q.people[0].z)>3.4,'Walked into traffic');}assert(g);}
for(const k of ['man','woman','student']){const g=figureGeometry(k);g.computeBoundingBox();const b=g.boundingBox;assert(Math.abs(b.min.y)<.02&&b.max.y>1.7&&b.max.y<1.8,k+' height '+b.max.y);assert(g.attributes.aPart.count===g.attributes.position.count);assert(g.attributes.position.count/3<2600,k+' '+g.attributes.position.count/3);const f=figureGeometry(k,true);f.computeBoundingBox();assert(f.attributes.position.count/3<560&&Math.abs(f.boundingBox.max.y-b.max.y)<.06,k+' distant figure '+f.attributes.position.count/3);}
console.log('OK: people walk the footways, stop to talk facing each other, keep apart and wait for traffic');
