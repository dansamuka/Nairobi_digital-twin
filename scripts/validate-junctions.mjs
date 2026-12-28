import assert from 'node:assert/strict';
import {roadDetails,roundRoute,cornerSurface,RoadIndex} from '../src/junctions.js';
import {spatialSnapshot} from '../src/campus-spatial.js';
import {publicRealmPlan} from '../src/campus-public-realm.js';
import {osmSnapshot,wayPoints,roadSpec} from '../src/mhc-data.js';

const line=(...p)=>p.map(([x,z])=>({x,z}));
// A plain T-junction: the far kerb runs straight through and both corners are curved.
{const d=roadDetails([{route:line([-60,0],[0,0],[60,0]),width:8,painted:true,kerb:true,lanes:2,name:'Main'},{route:line([0,0],[0,50]),width:6,painted:true,kerb:true,lanes:2,name:'Side'}]);
 const area=d.corners.reduce((s,[a,b,c])=>s+Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x))/2,0);assert(area>5,'Corners are square');
 const far=d.kerbs.flatMap(k=>k.line).filter(p=>p.z<0);assert(far.length>50&&far.every(p=>Math.abs(p.z+4.09)<.3),'The far kerb bulges');
 assert(!d.edges.flatMap(e=>e.line).some(p=>Math.abs(p.x)<2&&p.z>-3&&p.z<20&&Math.abs(p.x)<2),'Edge line crosses the side road');assert.equal(d.stops.length,1);
 const y=cornerSurface(d.corners,1).attributes.normal;for(let i=0;i<y.count;i++)assert(y.getY(i)>.99,'Corner faces down');}
assert(roundRoute(line([0,0],[20,0],[20,20])).length>4);
// No edge line or lane line may cross another carriageway in either mapped area.
const uon=publicRealmPlan(spatialSnapshot.elements).routes.filter(r=>r.level==='ground'&&!r.path).map(({e,route,width})=>({route,width,painted:width>=5&&!!(e.tags.lanes||e.tags.junction),kerb:width>=5,lanes:Number(e.tags.lanes)||2,oneway:e.tags.oneway==='yes'||e.tags.junction==='roundabout',name:e.tags.name||''}));
const ruaka=osmSnapshot.elements.filter(e=>e.type==='way'&&e.tags?.highway&&e.tags.tunnel!=='yes'&&e.geometry.length>1&&!roadSpec(e).path).map(e=>{const s=roadSpec(e);return {route:wayPoints(e),width:s.width,painted:s.lanes&&s.width>=7,kerb:s.lanes,lanes:2,oneway:s.oneway,name:e.tags.name||''};});
for(const [name,roads] of [['UoN',uon],['Ruaka',ruaka]]){
  const d=roadDetails(roads),index=new RoadIndex(d.roads);let total=0,bad=0;
  for(const {line} of [...d.edges,...d.kerbs])for(const p of line){total++;assert(Number.isFinite(p.x+p.z));if(index.covered(p,-1,.9))bad++;}
  console.log(name,{roads:roads.length,corners:d.corners.length,lines:d.edges.length,kerbs:d.kerbs.length,strayPoints:bad+'/'+total});assert(bad/total<.004,'Paint or kerbs run across a road');
}
console.log('OK: rounded corners, straight far kerbs and no paint across junctions');
