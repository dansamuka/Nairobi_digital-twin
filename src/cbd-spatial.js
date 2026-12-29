// Source-linked geometry for the CBD tab. Outlines and streets come from the pinned
// OpenStreetMap snapshot; data/cbd-plan.json holds the audited changes to it
// (scripts/audit-cbd-outlines.py): resolved overlaps, heights and fitted road widths.
import snapshot from '../data/cbd-osm-snapshot.json' with {type:'json'};
import plan from '../data/cbd-plan.json' with {type:'json'};
import registry from '../data/cbd-landmarks.json' with {type:'json'};
import {createProjection,polygonAreaXZ} from './geo.js';

export const cbdOrigin={lat:-1.2886111111,lon:36.8230555556}; // KICC
export const cbdSnapshot=snapshot,cbdPlan=plan,landmarks=registry.landmarks;
const projection=createProjection(cbdOrigin);
export const project=([lon,lat])=>projection.project(lon,lat);
export const unproject=(x,z)=>projection.unproject(x,z);
export const wayPoints=e=>e.geometry.map(project);
const open=points=>{const a=points[0],b=points.at(-1);return points.length>1&&Math.hypot(a.x-b.x,a.z-b.z)<.01?points.slice(0,-1):points;};
/** Closed outline without its repeated last point, near-duplicate vertices removed. */
export const ringOf=geometry=>open(geometry.map(project)).filter((p,i,all)=>{const q=all[(i+all.length-1)%all.length];return Math.hypot(p.x-q.x,p.z-q.z)>.05;});
export const isRing=e=>e.geometry?.length>=4&&e.geometry[0].every((v,i)=>v===e.geometry.at(-1)[i])&&polygonAreaXZ(wayPoints(e))>2;
export const sourceUrl=e=>'https://www.openstreetmap.org/'+(e.id>0?e.type+'/'+e.id:'#map=18/'+e.geometry[0][1]+'/'+e.geometry[0][0]);
export const ways=new Map(snapshot.elements.filter(e=>e.type==='way').map(e=>[e.id,e]));
export const nodes=snapshot.elements.filter(e=>e.type==='node').map(e=>({...e,...project([e.lon,e.lat])}));

export function centroid(points){
  let k=0,x=0,z=0;points.forEach((a,i)=>{const b=points[(i+1)%points.length],c=a.x*b.z-b.x*a.z;k+=c;x+=(a.x+b.x)*c;z+=(a.z+b.z)*c;});
  return Math.abs(k)>1e-8?{x:x/(3*k),z:z/(3*k)}:{x:points[0].x,z:points[0].z};
}
export function inside(p,ring){
  let s=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)s=!s;}return s;
}
const basis={osm:h=>`${h} m · OSM reported`,levels:(h,e)=>`About ${Math.round(h)} m · from ${e.tags['building:levels']} mapped storeys`,photo:h=>`About ${Math.round(h)} m · proportioned from photographs`,
  estimate:h=>`About ${Math.round(h)} m · estimated from plot size and neighbouring mapped heights`,canopy:h=>`${h} m · illustrative canopy`,illustrative:h=>`${h} m · illustrative`};
export const heightLabel=(by,h,e)=>basis[by](h,e);

/** Every building volume the CBD draws, landmarks apart: outline, holes, base and top. */
export function contextBuildings(){
  const own=new Set(landmarks.flatMap(l=>l.ways)),out=[];
  for(const [key,p] of Object.entries(plan.ways)){
    const id=Number(key),e=ways.get(id);if(p.drop||own.has(id))continue;
    const points=ringOf(p.ring||e.geometry);if(points.length<3)continue;
    out.push({id,e,points,holes:(p.holes||e.holes||[]).map(ringOf),height:p.h,by:p.by,base:p.base||0,note:p.note,parent:p.parent,roof:['roof','carport'].includes(e.tags.building)||e.tags['building:part']==='roof',name:e.tags.name});
  }
  return out;
}
/** A landmark with each of its mapped outlines and the building parts its model replaces. */
export function resolveLandmark(lm){
  const rings=lm.ways.map(id=>ringOf(plan.ways[id]?.ring||ways.get(id).geometry)),parts=Object.fromEntries(lm.parts.map(id=>[id,ringOf(ways.get(id).geometry)]));
  return {source:ways.get(lm.ways[0]),rings,parts,holes:(ways.get(lm.ways[0]).holes||[]).map(ringOf),center:centroid(rings[0])};
}

const pathTypes=new Set(['footway','path','steps','pedestrian','cycleway']);
export const isPath=e=>pathTypes.has(e.tags.highway);
export const isBelow=e=>Number(e.tags.layer)<0||e.tags.tunnel==='yes';
export const isRaised=e=>!isBelow(e)&&(e.tags.highway?.startsWith('motorway')||(e.tags.bridge&&e.tags.bridge!=='no')||Number(e.tags.layer)>0);
const laneCount=(e,width,oneway)=>{const n=Number(e.tags.lanes);return n>0?n:oneway?Math.max(1,Math.round(width/3.2)):width>=9?Math.max(2,Math.round(width/3.2/2)*2):width>=5?2:1;};
/** Mapped streets and paths at ground level, with their audited width. */
export function streets(){
  const roads=[],paths=[],below=[],raised=[],areas=[];
  for(const e of ways.values()){
    const t=e.tags;if(!t.highway||['construction','proposed','corridor','elevator','platform'].includes(t.highway)||e.geometry.length<2)continue;
    if(t.area==='yes'&&isRing(e)){if(!isBelow(e))areas.push(e);continue;}
    if(isBelow(e)){below.push({e,route:wayPoints(e),width:2});continue;}
    if(isRaised(e)){raised.push({e,route:wayPoints(e),width:t.highway.startsWith('motorway')?(Number(t.lanes)||2)*3.5+1.4:2.6,express:t.highway.startsWith('motorway')});continue;}
    const p=plan.roads[e.id];if(!p)continue;
    const oneway=t.oneway==='yes'||t.junction==='roundabout'||!!p.oneway,flip=t.oneway==='-1';
    for(const g of p.pieces||[e.geometry]){
      const route=g.map(project);if(flip)route.reverse();if(route.length<2)continue;
      (isPath(e)?paths:roads).push({e,route,width:p.width,oneway:oneway||flip,lanes:laneCount(e,p.width,oneway),name:t.name||'',cut:!!p.pieces});
    }
  }
  return {roads,paths,below,raised,areas};
}
export const bounds=points=>[Math.min(...points.map(p=>p.x)),Math.max(...points.map(p=>p.x)),Math.min(...points.map(p=>p.z)),Math.max(...points.map(p=>p.z))];
/** Outlines close enough to touch a landmark's projections. */
export function neighbourRings(lm,context,reach=5){
  const boxes=resolveLandmark(lm).rings.map(bounds),others=[...context.filter(b=>!b.roof).map(b=>b.points),...landmarks.filter(l=>l.id!==lm.id).flatMap(l=>resolveLandmark(l).rings)];
  return others.filter(r=>{const b=bounds(r);return boxes.some(a=>b[0]<a[1]+reach&&b[1]>a[0]-reach&&b[2]<a[3]+reach&&b[3]>a[2]-reach);});
}
