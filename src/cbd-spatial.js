// Source-linked geometry for the CBD tab. Outlines and streets come from the pinned
// OpenStreetMap snapshot; data/cbd-plan.json holds the audited changes to it
// (scripts/audit-cbd-outlines.py): resolved overlaps, heights and fitted road widths.
import snapshot from '../data/cbd-osm-snapshot.json' with {type:'json'};
import plan from '../data/cbd-plan.json' with {type:'json'};
import registry from '../data/cbd-landmarks.json' with {type:'json'};
import {createProjection,polygonAreaXZ} from './geo.js';
import {spatialSnapshot as campusSnapshot,contextBuildings as campusContext,resolveLandmark as campusLandmark,ringPoints as campusRing,polygonCentroid,roadWidth} from './campus-spatial.js';
import {landmarks as campusLandmarks,campusOrigin} from './campus-data.js';
import {architectureHeight} from './campus-massing.js';
import {customBridgeWays} from './campus-entrances.js';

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
// The campus extract reaches further north and west; its streets, lawns, car parks and
// trees carry the city on where the CBD extract stops.
const known=new Set(snapshot.elements.map(e=>e.type+e.id)),beyond=campusSnapshot.elements.filter(e=>!known.has(e.type+e.id)&&!e.tags?.building&&!e.tags?.['building:part']&&(e.type==='node'?Number.isFinite(e.lat)&&(e.tags?.natural==='tree'||e.tags?.highway==='crossing'):e.geometry?.length>1&&['highway','leisure','landuse','natural','amenity'].some(k=>e.tags?.[k])));
export const ways=new Map([...snapshot.elements,...beyond].filter(e=>e.type==='way').map(e=>[e.id,e]));
export const nodes=[...snapshot.elements,...beyond].filter(e=>e.type==='node').map(e=>({...e,...project([e.lon,e.lat])}));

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

/** Campus coordinates sit on the same UTM grid, so the campus moves in by one shift. */
export const campusOffset=project([campusOrigin.lon,campusOrigin.lat]);
export const fromCampus=p=>({x:p.x+campusOffset.x,z:p.z+campusOffset.z});
/** North of University Way and west of Uhuru Highway beyond it. */
export const inPrecinct=p=>p.z<-772-(p.x+890)*.36156;
export const campusInclude=e=>inPrecinct(fromCampus(polygonCentroid(campusRing(e))));
/** Outlines and heights of the campus models, in CBD coordinates. */
export function campusSolids(){
  const out=campusLandmarks.filter(l=>l.height).map(l=>{const r=campusLandmark(l);return {id:l.id,e:r.source,name:l.name,points:r.points.map(fromCampus),holes:[],base:0,height:l.height,landmark:true};});
  for(const e of campusContext(campusSnapshot.elements,campusLandmarks).filter(campusInclude)){
    const roof=['roof','carport'].includes(e.tags?.building),{height,description}=e.id===79689255?{height:12.5,description:'12.5 m · visually proportioned chapel apex'}:architectureHeight(e);
    out.push({id:'osm-'+e.id,e,name:e.tags?.name,points:campusRing(e).map(fromCampus),holes:(e.holes||[]).map(h=>h.map(fromCampus)),base:roof?height-.3:e.minHeight||0,height,roof,description});
  }
  return out;
}

/** Every building volume the CBD draws, landmarks apart: outline, holes, base and top. */
export function contextBuildings(){
  const own=new Set(landmarks.flatMap(l=>l.ways)),out=[];// the campus models stand north of University Way
  for(const [key,p] of Object.entries(plan.ways)){
    const id=Number(key),e=ways.get(id);if(p.drop||own.has(id))continue;
    const points=ringOf(p.ring||e.geometry);if(points.length<3||inPrecinct(centroid(points)))continue;
    out.push({id,e,points,holes:(p.holes||e.holes||[]).map(ringOf),height:p.h,by:p.by,base:p.base||0,note:p.note,parent:p.parent,roof:['roof','carport'].includes(e.tags.building)||e.tags['building:part']==='roof',name:e.tags.name});
  }
  return out;
}
/** A landmark with each of its mapped outlines and the building parts its model replaces. */
export function resolveLandmark(lm){
  const rings=lm.ways.map(id=>ringOf(plan.ways[id]?.ring||ways.get(id).geometry)),parts=Object.fromEntries(lm.parts.map(id=>[id,ringOf(ways.get(id).geometry)]));
  return {source:ways.get(lm.ways[0]),rings,parts,holes:(ways.get(lm.ways[0]).holes||[]).map(ringOf),center:centroid(rings[0])};
}

const beyondIds=new Set(beyond.map(e=>e.id)),roundabout=e=>e.tags.junction==='roundabout'||/round ?about/i.test(e.tags.name||'');
const pathTypes=new Set(['footway','path','steps','pedestrian','cycleway']);
export const isPath=e=>pathTypes.has(e.tags.highway);
export const isBelow=e=>Number(e.tags.layer)<0||e.tags.tunnel==='yes';
export const isRaised=e=>!isBelow(e)&&(e.tags.highway?.startsWith('motorway')||(e.tags.bridge&&e.tags.bridge!=='no')||Number(e.tags.layer)>0);
const laneCount=(e,width,oneway)=>{const n=Number(e.tags.lanes);return n>0?n:oneway?Math.max(1,Math.round(width/3.2)):width>=9?Math.max(2,Math.round(width/3.2/2)*2):width>=5?2:1;};
// The outline audit stops at the CBD extract. North of it a lane is narrowed until it passes
// between the campus buildings, and left out where a building stands across it.
function fitCampus(route,width,solids){
  const box=bounds(route),near=solids.filter(s=>s.box[0]<box[1]+width&&s.box[1]>box[0]-width&&s.box[2]<box[3]+width&&s.box[3]>box[2]-width);if(!near.length)return {width,routes:[route],cut:false};
  const hit=p=>near.some(s=>inside(p,s.points)&&!s.holes.some(h=>inside(p,h))),line=[];
  route.forEach((b,i)=>{const a=route[i-1];if(a){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.5);for(let k=1;k<n;k++)line.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n});}line.push(b);});
  const clear=w=>line.filter((p,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1,x=(b.z-a.z)/l*w/2,z=-(b.x-a.x)/l*w/2;return !hit(p)&&(hit({x:p.x+x,z:p.z+z})||hit({x:p.x-x,z:p.z-z}));}).length;
  while(width>2.4&&clear(width))width=Math.max(2.4,width-.4);
  if(!line.some(hit))return {width,routes:[route],cut:false};
  const routes=[];let run=[];for(const p of line){if(hit(p)){if(run.length>2)routes.push(run);run=[];}else run.push(p);}if(run.length>2)routes.push(run);return {width,routes,cut:true};
}
/** Mapped streets and paths at ground level, with their audited width. */
export function streets(){
  const roads=[],paths=[],below=[],raised=[],areas=[],solids=campusSolids().filter(b=>!b.roof&&b.base<4).map(b=>({...b,box:bounds(b.points)}));
  for(const e of ways.values()){
    const t=e.tags;if(!t.highway||customBridgeWays.has(e.id)||['construction','proposed','corridor','elevator','platform'].includes(t.highway)||e.geometry.length<2)continue;
    if(t.area==='yes'&&isRing(e)){if(!isBelow(e))areas.push(e);continue;}
    if(isBelow(e)){below.push({e,route:wayPoints(e),width:2});continue;}
    if(isRaised(e)){raised.push({e,route:wayPoints(e),width:t.highway.startsWith('motorway')?(Number(t.lanes)||2)*3.5+1.4:2.6,express:t.highway.startsWith('motorway')});continue;}
    const p=plan.roads[e.id]||(plan.roads[e.id]===undefined&&beyondIds.has(e.id)?{width:roadWidth(e)}:null);if(!p)continue;
    const ring=roundabout(e),oneway=t.oneway==='yes'||ring||!!p.oneway,flip=t.oneway==='-1';
    for(const g of p.pieces||[e.geometry]){
      const route=g.map(project);if(flip)route.reverse();if(route.length<2)continue;
      const f=fitCampus(route,p.width,solids);
      for(const line of f.routes)(isPath(e)?paths:roads).push({e,route:line,ring,width:f.width,oneway:oneway||flip,lanes:laneCount(e,f.width,oneway),name:t.name||'',cut:!!p.pieces||f.cut});
    }
  }
  // Traffic circulates clockwise in Kenya, whatever way an untagged piece was drawn.
  const islands=[];for(const r of roads.filter(r=>r.ring)){const near=islands.find(i=>i.some(q=>q.route.some(p=>r.route.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<1.5))));if(near)near.push(r);else islands.push([r]);}
  for(const i of islands){const pts=i.flatMap(r=>r.route),[a,b,c,d]=bounds(pts),x=(a+b)/2,z=(c+d)/2;for(const r of i){if(r.e.tags.oneway==='yes'||r.e.tags.junction==='roundabout')continue;const s=r.route.slice(1).reduce((n,p,k)=>{const q=r.route[k];return n+(q.x-x)*(p.z-z)-(p.x-x)*(q.z-z);},0);if(s<0)r.route.reverse();}}
  return {roads,paths,below,raised,areas};
}
export const bounds=points=>[Math.min(...points.map(p=>p.x)),Math.max(...points.map(p=>p.x)),Math.min(...points.map(p=>p.z)),Math.max(...points.map(p=>p.z))];
/** Outlines close enough to touch a landmark's projections. */
export function neighbourRings(lm,context,reach=5){
  const boxes=resolveLandmark(lm).rings.map(bounds),others=[...context.filter(b=>!b.roof).map(b=>b.points),...landmarks.filter(l=>l.id!==lm.id).flatMap(l=>resolveLandmark(l).rings)];
  return others.filter(r=>{const b=bounds(r);return boxes.some(a=>b[0]<a[1]+reach&&b[1]>a[0]-reach&&b[2]<a[3]+reach&&b[3]>a[2]-reach);});
}
