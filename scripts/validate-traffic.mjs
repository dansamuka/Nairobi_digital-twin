import assert from 'node:assert/strict';
import {spatialSnapshot} from '../src/campus-spatial.js';
import {publicRealmPlan} from '../src/campus-public-realm.js';
import {corridors} from '../src/campus-data.js';
import {TrafficModel} from '../src/traffic-model.js';
import {drivenRoads} from '../src/mhc-data.js';
import {distanceToRoute} from '../src/campus-life.js';

// The same ground-level carriageways that the viewer uses; the Expressway is elevated.
const roads=publicRealmPlan(spatialSnapshot.elements).routes.filter(r=>r.level==='ground'&&!r.path&&corridors.includes(r.e.tags.name)&&r.width>=5).map(r=>({route:r.route,width:r.width,lanes:Number(r.e.tags.lanes)||0,name:r.e.tags.name,oneway:r.e.tags.oneway==='yes'||r.e.tags.junction==='roundabout'}));
const wide={car:1.7,matatu:1.8,boda:.6};
/** Do two vehicle outlines overlap? */
function touch(a,b){
  for(const [p,q] of [[a,b],[b,a]])for(const [ux,uz,half] of [[Math.sin(p.angle),Math.cos(p.angle),p.v.length/2],[Math.cos(p.angle),-Math.sin(p.angle),wide[p.v.kind]/2]]){
    const reach=Math.abs(Math.sin(q.angle)*ux+Math.cos(q.angle)*uz)*q.v.length/2+Math.abs(Math.cos(q.angle)*ux-Math.sin(q.angle)*uz)*wide[q.v.kind]/2;
    if(Math.abs((q.x-p.x)*ux+(q.z-p.z)*uz)>half+reach-.12)return false;
  }
  return true;
}
function drive(place,roads,limit,minimum){
  const m=new TrafficModel(roads,{limit});m.removed=0;assert(m.vehicles.length>minimum,'Too few vehicles');
  const travel=m.vehicles.map(()=>0),where={};let clash=0,samples=0,off=0,slowest=0,jumps=0,spin=0,last=null;
  for(let i=0;i<20*60*5;i++){
    m.update(.05);
    const now=m.vehicles.map((v,k)=>{travel[k]+=v.active?v.v*.05:0;slowest=Math.max(slowest,v.wait);return v.active?{born:v.born,v,...m.pose(v)}:null;});
    if(last)now.forEach((p,k)=>{const q=last[k];if(!p||!q||p.born<q.born)return;if(Math.hypot(p.x-q.x,p.z-q.z)>1.2)jumps++;if(Math.abs(Math.sin(p.angle-q.angle))>.2)spin++;});last=now;
    if(i%20)continue;const live=now.filter(Boolean);
    live.forEach((a,x)=>{samples++;if(!roads.some(r=>distanceToRoute(a,r.route)<r.width/2+1.4))off++;for(let y=x+1;y<live.length;y++)if(touch(a,live[y])){clash++;const k=Math.round(a.x/20)*20+','+Math.round(a.z/20)*20;where[k]=(where[k]||0)+1;}});
  }
  const moving=travel.filter(t=>t>100).length,mean=travel.reduce((a,b)=>a+b)/travel.length/300;
  console.log(place,{edges:m.edges.length,turns:m.links.length,entries:m.entries.length,vehicles:m.vehicles.length,active:m.vehicles.filter(v=>v.active).length,moving,overlaps:+(clash/samples*100).toFixed(2)+'%',off,slowest:+slowest.toFixed(1),jumps,spin,removed:m.removed,mean:+mean.toFixed(1)});
  if(process.env.WHERE)console.log(Object.entries(where).sort((a,b)=>b[1]-a[1]).slice(0,8));
  assert(moving>m.vehicles.length*.93,'Vehicles are stuck');assert(clash/samples<.004,'Vehicles overlap');assert(off/samples<.01,'Vehicles leave the road');assert.equal(jumps,0,'Vehicles jump');assert.equal(spin,0,'Vehicles spin on the spot');assert(m.removed<=6,'Vehicles are stranded');
  // Kenya drives on the left: on a two-way road the offset is to the left of travel.
  for(const e of m.edges)if(e.twin)for(let l=0;l<e.lanes;l++)assert(e.offset(l)<0,'Wrong side of the road');
  return m.vehicles.length;
}
const campus=drive('UoN',roads,95,60),ruaka=drive('Ruaka',drivenRoads(),60,25);
console.log(`OK: ${campus} campus and ${ruaka} Ruaka vehicles drove for five simulated minutes on the left, on the road, and gave way without touching`);

// Cars drive into the campus car parks, stand for a while, reverse out and leave.
{
  const {parkingPlacements,insidePolygon}=await import('../src/campus-life.js'),{inTheWay}=await import('../src/parking.js'),{isRing,ringPoints,contextBuildings}=await import('../src/campus-spatial.js'),{landmarks}=await import('../src/campus-data.js');
  const ground=publicRealmPlan(spatialSnapshot.elements).routes.filter(r=>r.level==='ground'),drives=ground.filter(r=>!r.path&&!(corridors.includes(r.e.tags.name)&&r.width>=5)).map(r=>({route:r.route,width:r.width,lanes:2,oneway:r.e.tags.oneway==='yes',service:true,speed:4.2})),walls=contextBuildings(spatialSnapshot.elements,landmarks).filter(e=>!['roof','carport'].includes(e.tags.building)).map(ringPoints);
  const lots=spatialSnapshot.elements.filter(e=>isRing(e)&&e.tags?.amenity==='parking').map(ringPoints),spots=parkingPlacements(lots,walls,ground);
  const t0=performance.now(),m=new TrafficModel([...roads,...drives],{limit:60,placements:spots,visitors:40}),built=performance.now()-t0,still=spots.filter(p=>!inTheWay(m.bays,p)).map(p=>({...p,v:{kind:'car',length:4.3}}));m.removed=0;
  const visitors=m.vehicles.filter(v=>v.visitor),seen=visitors.map(()=>new Set()),last=[],count={in:0,parked:0,out:0};let clash=0,hits=0,samples=0,jumps=0,spin=0,wall=0;const where={};
  for(let i=0;i<20*60*8;i++){
    m.update(.05);const now=m.vehicles.map((v,k)=>v.active?{v,born:v.born,...m.pose(v)}:null);
    now.forEach((p,k)=>{const q=last[k];if(p&&q&&p.born>q.born){if(Math.hypot(p.x-q.x,p.z-q.z)>1.2)jumps++;if(Math.abs(Math.sin(p.angle-q.angle))>.2)spin++;}last[k]=p;});
    visitors.forEach((v,k)=>{const s=v.active?v.trip?.stage:'gone';if(!seen[k].has(s)){seen[k].add(s);}if(v.was!==s){if(s==='parked')count.parked++;if(s==='in')count.in++;if(s==='gone'&&v.was==='out')count.out++;v.was=s;}});
    if(i%10)continue;const live=now.filter(Boolean);
    live.forEach((a,x)=>{samples++;for(let y=x+1;y<live.length;y++)if(touch(a,live[y])){clash++;const k=(a.v.trip?.stage||'-')+'/'+(live[y].v.trip?.stage||'-')+' '+Math.round(a.x)+','+Math.round(a.z);where[k]=(where[k]||0)+1;}
      if(a.v.visitor){if(a.v.trip.stage!=='parked')for(const p of still)if(Math.abs(p.x-a.x)<6&&Math.abs(p.z-a.z)<6&&touch(a,p)){hits++;const k='static '+a.v.trip.stage+' '+Math.round(a.x)+','+Math.round(a.z);where[k]=(where[k]||0)+1;}if(walls.some(o=>insidePolygon(a,o))){wall++;const k='wall '+Math.round(a.x)+','+Math.round(a.z);where[k]=(where[k]||0)+1;}}});
  }
  console.log('Parking',{built:Math.round(built)+' ms',bays:m.bays.length,...count,overlaps:clash,hitsParked:hits,inWall:wall,samples,jumps,spin,removed:m.removed});if(process.env.WHERE)console.log(Object.entries(where).sort((a,b)=>b[1]-a[1]).slice(0,14));
  assert(m.bays.length>40);assert(count.parked>25&&count.out>25&&count.in>25,'Car parks are not used');assert.equal(jumps,0);assert.equal(spin,0);assert(clash/samples<.004&&hits/samples<.002,'Cars touch while parking');assert(wall/samples<.002,'Cars drive through buildings');assert(m.removed<=6);
  console.log('OK: '+count.in+' cars came in, '+count.parked+' parked and '+count.out+' left in eight simulated minutes');
}
