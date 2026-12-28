// Source-linked spatial helpers. All horizontal geometry comes from the
// reviewed OpenStreetMap extract; geometry processing is pure and deterministic.
import mappedSnapshot from '../data/campus-osm-snapshot.json' with {type:'json'};
import corrections from '../data/campus-outline-corrections.json' with {type:'json'};
import {createProjection,polygonAreaXZ} from './geo.js';
import {campusOrigin,campusBbox} from './campus-data.js';

// The extract stays as downloaded. Outlines that imagery shows to be displaced are
// replaced here; the original vertices remain available as mappedGeometry.
const snapshot={...mappedSnapshot,elements:mappedSnapshot.elements.map(e=>{const c=e.type==='way'&&corrections.ways[e.id];return c?{...e,geometry:c.geometry,mappedGeometry:e.geometry,correction:c.note}:e;})};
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
  if(['roof','carport'].includes(tag.building))return {height:3.4,description:'Illustrative canopy elevation'};
  if(Number.isFinite(levels)&&levels>0)return {height:levels*3.2,description:'Estimated from '+levels+' mapped storeys'};
  return {height:tag.building==='garage'||tag.building==='shed'?3.2:tag.building==='dormitory'?12:8,description:'Illustrative height'};
}
export const mainRoadNames=['University Way','Uhuru Highway','Harry Thuku Road','State House Road','Slip Road University Way'];
export function roadWidth(e){
  const t=e.tags||{},w=Number.parseFloat(t.width),lanes=Number.parseFloat(t.lanes);
  if(Number.isFinite(w)&&w>0&&w<40)return w;
  if(['footway','path','steps','pedestrian'].includes(t.highway))return t.highway==='pedestrian'?3:1.8;
  if(Number.isFinite(lanes)&&lanes>0&&lanes<=8)return lanes*3.2;
  if(t.junction==='roundabout')return 6.4;
  return ({motorway:6.4,trunk:10,tertiary:6.5,unclassified:6,service:4,motorway_link:4.2})[t.highway]||4;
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
export function contextBuildings(elements,landmarks,relations=snapshot.relations){
  const used=new Set(landmarks.flatMap(l=>l.ways));
  const excluded=new Set(landmarks.flatMap(l=>l.suppressWays||[]));
  const ways=new Map(elements.filter(isRing).map(e=>[e.id,e]));
  const result=new Map([...ways].filter(([id,e])=>!used.has(id)&&!excluded.has(id)&&(e.tags?.building||id===1408833838)&&(!e.tags?.['building:part']||id===1408833838)));
  // Multipolygon buildings preserve courtyards, not filled bounding boxes.
  for(const r of relations.filter(r=>r.tags?.type==='multipolygon'&&r.tags.building)){
    const outers=r.members.filter(m=>m.role==='outer').map(m=>ways.get(m.ref)).filter(Boolean);
    const inners=r.members.filter(m=>m.role==='inner').map(m=>ways.get(m.ref)).filter(Boolean);
    if(!outers.length)continue;
    for(const outer of outers){
      if(used.has(outer.id)||excluded.has(outer.id))continue;
      result.set(outer.id,{...outer,tags:{...r.tags,...outer.tags},holes:inners.filter(h=>pointInPolygon(polygonCentroid(ringPoints(h)),ringPoints(outer))).map(ringPoints),relationId:r.id});
    }
    for(const inner of inners)result.delete(inner.id);
  }
  // Explicitly mapped parent/part relationships support high-rise podiums.
  // Use a lower base only if the source has it; otherwise keep the outline
  // and avoid guessing an unreported tower section.
  for(const r of relations.filter(r=>r.tags?.type==='building'&&r.id!==19280751)){
    const outer=ways.get(r.members.find(m=>m.role==='outline')?.ref);
    if(!outer||!result.has(outer.id))continue;
    const parts=r.members.filter(m=>m.role==='part').map(m=>ways.get(m.ref)).filter(Boolean);
    if(!parts.length)continue;
    const base=sourceHeight(outer).height,area=polygonAreaXZ(ringPoints(outer));
    const groundParts=parts.filter(p=>!Number(p.tags.min_height));
    const coverage=parts.reduce((n,p)=>n+polygonAreaXZ(ringPoints(p)),0)/area;
    const fullBase=groundParts.find(p=>Math.abs(polygonAreaXZ(ringPoints(p))/area-1)<.015&&groundParts.some(q=>q!==p&&sourceHeight(q).height>sourceHeight(p).height+3));
    const withRelation=(p,extra={})=>({...p,tags:{name:outer.tags.name||r.tags.name,...p.tags},relationId:r.id,parentId:outer.id,...extra});
    if(fullBase){
      // Explicit full-outline podium part: Nginyo and Hazina Towers.
      result.delete(outer.id);result.set(fullBase.id,withRelation(fullBase));
      for(const p of parts.filter(p=>p!==fullBase))result.set(p.id,withRelation(p,{minHeight:Number(p.tags.min_height)||sourceHeight(fullBase).height}));
    }else if(coverage>=.92&&coverage<=1.08){
      result.delete(outer.id);
      for(const p of parts)result.set(p.id,withRelation(p));
    }else if(groundParts.some(p=>sourceHeight(p).height>base+3)){
      // A mapped upper part on a lower parent; when the parent height is
      // unreported its existing visual height remains labelled illustrative.
      for(const p of groundParts.filter(p=>sourceHeight(p).height>base+3))result.set(p.id,withRelation(p,{minHeight:base}));
    }
  }
  return [...result.values()];
}
export function pointInPolygon(p,points){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;
  }
  return inside;
}
