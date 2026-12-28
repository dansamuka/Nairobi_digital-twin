import assert from 'node:assert/strict';
import {spatialSnapshot} from '../src/campus-spatial.js';
import {publicRealmPlan} from '../src/campus-public-realm.js';
import {corridors} from '../src/campus-data.js';
import {TrafficModel} from '../src/campus-traffic.js';
import {drivenRoads} from '../src/mhc-data.js';
import {distanceToRoute} from '../src/campus-life.js';

// The same ground-level carriageways that the viewer uses; the Expressway is elevated.
const roads=publicRealmPlan(spatialSnapshot.elements).routes.filter(r=>r.level==='ground'&&!r.path&&corridors.includes(r.e.tags.name)&&r.width>=5).map(r=>({route:r.route,width:r.width,name:r.e.tags.name,oneway:r.e.tags.oneway==='yes'||r.e.tags.junction==='roundabout'}));
function drive(place,roads,limit,minimum){
const m=new TrafficModel(roads,{limit});
assert(m.vehicles.length> minimum,'Too few vehicles');
const start=m.vehicles.map(v=>({...m.pose(v)})),travel=m.vehicles.map(()=>0);
let clash=0,samples=0,off=0,slowest=0,jumps=0,last=null;
for(let i=0;i<20*60*5;i++){
  m.update(.05);
  m.vehicles.forEach((v,k)=>{travel[k]+=v.active?v.v*.05:0;slowest=Math.max(slowest,v.wait);});
  const now=m.vehicles.map(v=>v.active?{e:v.born,...m.pose(v)}:null);
  if(last)now.forEach((p,k)=>{if(p&&last[k]&&p.e>last[k].e&&Math.hypot(p.x-last[k].x,p.z-last[k].z)>1.6)jumps++;});last=now;
  if(i%20)continue;
  const poses=m.vehicles.filter(v=>v.active).map(v=>({v,...m.pose(v)}));
  poses.forEach((a,x)=>{samples++;if(!roads.some(r=>distanceToRoute(a,r.route)<r.width/2+.6))off++;
    for(let y=x+1;y<poses.length;y++){const b=poses[y];if(Math.hypot(a.x-b.x,a.z-b.z)<1.7)clash++;}});
}
const moving=travel.filter(t=>t>100).length;
console.log(place,{edges:m.edges.length,junctions:m.junctions.size,entries:m.entries.length,vehicles:m.vehicles.length,active:m.vehicles.filter(v=>v.active).length,moving,clash,samples,off,slowest:+slowest.toFixed(1),jumps,mean:+(travel.reduce((a,b)=>a+b)/travel.length/300).toFixed(1)});
assert(moving>m.vehicles.length*.95,'Vehicles are stuck');assert(clash/samples<.004,'Vehicles overlap: '+clash);assert(off/samples<.01,'Vehicles leave the road: '+off);assert.equal(jumps,0,'Vehicles jump');assert(slowest<150,'Someone waits too long: '+slowest);
// Kenya drives on the left: on a two-way road the offset is to the left of travel.
for(const e of m.edges)if(e.twin)for(let l=0;l<e.lanes;l++)assert(e.offset(l)<0,'Wrong side of the road');
return m.vehicles.length;}
const campus=drive('UoN',roads,110,60),ruaka=drive('Ruaka',drivenRoads(),70,25);
console.log(`OK: ${campus} campus and ${ruaka} Ruaka vehicles kept moving for five simulated minutes, on the left and on the road`);
