// Source-linked spatial helpers. All horizontal geometry comes from the
// reviewed OpenStreetMap extract; geometry processing is pure and deterministic.
import snapshot from '../data/campus-osm-snapshot.json' with {type:'json'};
import {createProjection,polygonAreaXZ} from './geo.js';
import {campusOrigin,campusBbox} from './campus-data.js';

export const spatialSnapshot=snapshot;
export const projection=createProjection(campusOrigin);
export const projectPoint=(lon,lat)=>projection.project(lon,lat);
export const wayPoints=e=>(e?.geometry||[]).map(([lon,lat])=>projectPoint(lon,lat));
export const isRing=e=>e?.type==='way'&&e.geometry?.length>=4&&e.geometry.every(p=>p.length===2&&p.every(Number.isFinite))&&e.geometry[0].every((v,i)=>v===e.geometry.at(-1)[i])&&polygonAreaXZ(wayPoints(e))>2;
export const ringPoints=e=>wayPoints(e).slice(0,-1);

export function polygonCentroid(points){
  let twiceArea=0,x=0,z=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length],k=a.x*b.z-b.x*a.z;
    twiceArea+=k;x+=(a.x+b.x)*k;z+=(a.z+b.z)*k;
  }
  if(Math.abs(twiceArea)>1e-8)return {x:x/(3*twiceArea),z:z/(3*twiceArea)};
  return {x:points.reduce((s,p)=>s+p.x,0)/points.length,z:points.reduce((s,p)=>s+p.z,0)/points.length};
}
export function resolveLandmark(lm,elements=snapshot.elements){
  const e=lm.ways.map(id=>elements.find(x=>x.type==='way'&&x.id===id)).find(isRing);
  if(e){const points=ringPoints(e);return {source:e,points,center:polygonCentroid(points),confidence:lm.positionConfidence||'mapped'};}
  if(lm.nodeId){
    const n=elements.find(x=>x.type==='node'&&x.id===lm.nodeId&&x.tags?.amenity==='fountain'&&Number.isFinite(x.lat)&&Number.isFinite(x.lon));
    if(n)return {source:n,points:null,center:projectPoint(n.lon,n.lat),confidence:'inferred-point'};
  }
  // Do not silently invent a replacement building outline for a missing way.
  return null;
}
export function sourceUrl(e){return 'https://www.openstreetmap.org/'+e.type+'/'+e.id;}
export function sourceHeight(e){
  const tag=e.tags||{},h=Number.parseFloat(tag.height),levels=Number.parseFloat(tag['building:levels']);
  if(Number.isFinite(h)&&h>0)return {height:h,description:h+' m · OSM reported'};
  if(tag.building==='roof')return {height:3.4,description:'Illustrative canopy elevation'};
  if(Number.isFinite(levels)&&levels>0)return {height:Math.min(85,levels*3.2),description:'Estimated from '+levels+' mapped storeys'};
  return {height:8,description:'Illustrative height'};
}
export const mainRoadNames=['University Way','Uhuru Highway','Harry Thuku Road','State House Road','Slip Road University Way'];
export function roadWidth(e){
  const t=e.tags||{},w=Number.parseFloat(t.width),lanes=Number.parseFloat(t.lanes);
  if(Number.isFinite(w)&&w>0&&w<40)return w;
  if(['footway','path','steps','pedestrian'].includes(t.highway))return t.highway==='pedestrian'?3:1.8;
  if(Number.isFinite(lanes)&&lanes>0&&lanes<=8)return lanes*3.2;
  return ({trunk:10,tertiary:6.5,unclassified:6,service:4,motorway_link:4.2})[t.highway]||4;
}
// Liang–Barsky clip in geographic coordinates. Original vertices remain in
// the snapshot; only the displayed road segment is clipped to the view bounds.
export function clippedRoutes(geometry,bbox=campusBbox){
  const [south,west,north,east]=bbox,routes=[];let run=null;
  for(let i=1;i<geometry.length;i++){
    const [x,y]=geometry[i-1],[xx,yy]=geometry[i],dx=xx-x,dy=yy-y;
    let lo=0,hi=1,valid=true;
    for(const [p,q] of [[-dx,x-west],[dx,east-x],[-dy,y-south],[dy,north-y]]){
      if(Math.abs(p)<1e-14){if(q<0){valid=false;break;}}
      else {const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi){valid=false;break;}}
    }
    if(!valid||hi-lo<1e-10){run=null;continue;}
    const a=[x+dx*lo,y+dy*lo],b=[x+dx*hi,y+dy*hi];
    if(!run||Math.hypot(run.at(-1)[0]-a[0],run.at(-1)[1]-a[1])>1e-8){run=[a];routes.push(run);}
    run.push(b);
    if(hi<1-1e-10)run=null;
  }
  return routes.map(r=>r.map(([lon,lat])=>projectPoint(lon,lat)));
}
// The OSM relation partitions the Towers outline into high-rise and podium.
// All other building:part outlines overlap their modeled parent and must not
// be independently extruded on top of it.
export function contextBuildings(elements,landmarks){
  const used=new Set(landmarks.flatMap(l=>l.ways));
  const excluded=new Set(landmarks.flatMap(l=>l.suppressWays||[]));
  return elements.filter(e=>e.type==='way'&&isRing(e)&&!used.has(e.id)&&!excluded.has(e.id)&&(e.tags?.building||e.id===1408833838)&&(!e.tags?.['building:part']||e.id===1408833838));
}
