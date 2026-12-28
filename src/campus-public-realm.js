// Offline public realm. XY is source-derived; cross-sections, heights, finishes
// and street furniture dimensions are explicit visual interpretations.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clippedRoutes,isRing,ringPoints,roadWidth,projectPoint,pointInPolygon} from './campus-spatial.js';
import {enhance} from './realism.js';
import {roadDetails,roundRoute,strip,kerbStrip,cornerSurface,mapUV} from './junctions.js';

const pathTypes=new Set(['footway','path','steps','pedestrian','cycleway']);
export const isPedestrian=e=>pathTypes.has(e.tags.highway);
export const isBelowGrade=e=>Number(e.tags.layer)<0||e.tags.tunnel==='yes';
export const isElevated=e=>!isBelowGrade(e)&&((e.tags.bridge&&e.tags.bridge!=='no')||Number(e.tags.layer)>0);
export const isExpressway=e=>['motorway','motorway_link'].includes(e.tags.highway);
export function routeLevel(e){
  if(isBelowGrade(e))return 'below';
  return isElevated(e)?'elevated':'ground';
}
export function publicRealmPlan(elements,skip=new Set()){
  const routes=[],areas=[],hedges=[],benches=[],crossings=[],roofs=[],barriers=[];
  for(const e of elements){
    const t=e.tags||{};
    if(e.type==='node'){
      if(t.amenity==='bench')benches.push(e);
      if(t.highway==='crossing')crossings.push(e);
      continue;
    }
    if(t.barrier==='hedge')hedges.push(e);
    if(['kerb','wall','fence'].includes(t.barrier))barriers.push(e);
    if(['roof','carport'].includes(t.building))roofs.push(e);
    if(!t.highway||skip.has(e.id))continue;
    if(t.area==='yes'&&isRing(e)){areas.push(e);continue;}
    const level=routeLevel(e),path=isPedestrian(e),width=roadWidth(e);
    for(const route of clippedRoutes(e.geometry))routes.push({e,route,level,path,width});
  }
  return {routes,areas,hedges,benches,crossings,roofs,barriers};
}
export function distanceToRoute(p,route){
  let min=Infinity;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],dx=b.x-a.x,dz=b.z-a.z,t=THREE.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    min=Math.min(min,Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t));
  }
  return min;
}
function atDistance(route,t){
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=Math.hypot(b.x-a.x,b.z-a.z);
    if(d<.01)continue;
    if(t<=d){const ux=(b.x-a.x)/d,uz=(b.z-a.z)/d;return {x:a.x+t*ux,z:a.z+t*uz,ux,uz,angle:Math.atan2(ux,uz)};}
    t-=d;
  }
  return null;
}
const length=route=>route.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-route[i].x,p.z-route[i].z),0);
function offsetRoute(route,offset){
  const closed=route.length>3&&Math.hypot(route[0].x-route.at(-1).x,route[0].z-route.at(-1).z)<.01;
  return route.map((p,i)=>{
    const a=route[closed&&i===0?route.length-2:Math.max(0,i-1)],b=route[closed&&i===route.length-1?1:Math.min(route.length-1,i+1)],d=Math.hypot(b.x-a.x,b.z-a.z)||1;
    return {x:p.x+(b.z-a.z)/d*offset,z:p.z-(b.x-a.x)/d*offset,y:p.y};
  });
}
function resample(route,step){
  const n=Math.max(2,Math.ceil(length(route)/step)),total=length(route);
  return Array.from({length:n+1},(_,i)=>atDistance(route,Math.min(total-.001,total*i/n))).filter(Boolean).map(({x,z})=>({x,z}));
}
// Continuous mitered deck surface. Join vertices exactly at each OSM bend,
// rather than a row of overlapping boxes/cylinders; bevel sharp mitres.
function ribbon(route,width,height=.15,thickness=.12){
  const positions=[],uv=[],left=offsetRoute(route,width/2),right=offsetRoute(route,-width/2);
  let len=0;
  function tri(a,b,c,ua,ub,uc){positions.push(...a,...b,...c);uv.push(...ua,...ub,...uc);}
  for(let i=1;i<route.length;i++){
    const d=Math.hypot(route[i].x-route[i-1].x,route[i].z-route[i-1].z);if(d<.01)continue;
    const y=j=>typeof height==='function'?height(j):height;
    const p=(q,j,dy=0)=>[q[j].x,y(j)+dy,q[j].z];
    const a=p(left,i-1),b=p(right,i-1),c=p(right,i),d1=p(left,i);
    // Cross product for top triangles points upward in XZ.
    tri(a,b,c,[0,len],[width,len],[width,len+d]);
    tri(a,c,d1,[0,len],[width,len+d],[0,len+d]);
    if(thickness>0){
      const aa=p(left,i-1,-thickness),bb=p(right,i-1,-thickness),cc=p(right,i,-thickness),dd=p(left,i,-thickness);
      tri(aa,cc,bb,[0,len],[width,len+d],[width,len]);tri(aa,dd,cc,[0,len],[0,len+d],[width,len+d]);
      for(const [q,r] of [[left,right],[right,left]]){
        const s=p(q,i-1),t=p(q,i),ss=p(q,i-1,-thickness),tt=p(q,i,-thickness);
        tri(s,ss,tt,[len,0],[len,thickness],[len+d,thickness]);tri(s,tt,t,[len,0],[len+d,thickness],[len+d,0]);
      }
    }
    len+=d;
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return g;
}
function poly(points,h=0){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(p.x,-p.z)));
  return (h?new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false}):new THREE.ShapeGeometry(shape)).rotateX(-Math.PI/2);
}
function batch(group,geos,mat,name,shadow=false){
  const valid=geos.filter(g=>g?.attributes.position.count);
  if(!valid.length){mat.dispose();return;}
  const merged=mergeGeometries(valid.map(g=>g.index?g.toNonIndexed():g));
  const mesh=new THREE.Mesh(merged,mat);mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh);valid.forEach(g=>g.dispose());
}
function instances(group,geometry,material,items,name,shadow=true){
  if(!items.length){geometry.dispose();material.dispose();return;}
  const mesh=new THREE.InstancedMesh(geometry,material,items.length),o=new THREE.Object3D();
  items.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.rotation.set(0,p.angle||0,0);o.scale.set(...p.s);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(p.color)mesh.setColorAt(i,new THREE.Color(p.color));});
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
}
const box=(group,items,color,name,shadow=true)=>instances(group,new THREE.BoxGeometry(),enhance(new THREE.MeshStandardMaterial({color,roughness:.85}),'plain'),items,name,shadow);
function item(p,y,s,angle=0,color){return {x:p.x,y,z:p.z,s,angle,color};}
function supports(roofs,solid,paths,post){
  for(const e of roofs){
    if(!isRing(e))continue;
    const pts=ringPoints(e),h=3.4;
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],d=Math.hypot(b.x-a.x,b.z-a.z);
      if(d<2)continue;
      for(let t=1;t<d;t+=5.5){
        const p={x:a.x+(b.x-a.x)*t/d,z:a.z+(b.z-a.z)*t/d};
        if(solid.some(o=>pointInPolygon(p,o))||paths.some(q=>distanceToRoute(p,q.route)<q.width/2+.16))continue;
        post.push(item(p,h/2,[.19,h,.19]));
      }
    }
  }
}
// Join the *four* source ways into the post-expressway roundabout ring.
export function roundaboutRing(elements){
  const g=elements.filter(e=>e.tags?.name==='University Way Round About'&&e.tags.junction==='roundabout').map(e=>e.geometry.slice());
  if(!g.length)return [];
  const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  let ring=g.shift();
  while(g.length){
    const i=g.findIndex(x=>equal(x[0],ring.at(-1))||equal(x.at(-1),ring.at(-1)));
    if(i<0)return [];
    const next=g.splice(i,1)[0];if(!equal(next[0],ring.at(-1)))next.reverse();ring.push(...next.slice(1));
  }
  return equal(ring[0],ring.at(-1))?ring.slice(0,-1).map(([lon,lat])=>projectPoint(lon,lat)):[];
}
export function addPublicRealm({roads,foliage,landscape},plan,surfaces,obstacles,elements){
  const asphalt=[],paved=[],dirt=[],deck=[],kerb=[],railing=[],paint=[],posts=[],pier=[],benchStone=[],benchWood=[],benchSteel=[],hedge=[],hulls=[],curbs=[],stoneKerbs=[],fences=[],walls=[],fencePosts=[];
  const groundRoads=plan.routes.filter(r=>r.level==='ground'&&!r.path),surfacePaths=plan.routes.filter(r=>r.level==='ground'&&r.path);
  const coverPolys=plan.roofs.filter(isRing).map(ringPoints),names=new Map();
  const ring=roundaboutRing(elements);
  // Ground roads are drawn together, so corners, kerbs and paint agree at junctions.
  const detail=roadDetails(groundRoads.map(({e,route,width})=>{const t=e.tags,painted=width>=5&&!!(t.lanes||t.junction==='roundabout');return {route,width,painted,kerb:width>=5&&!!t.name,lanes:Number(t.lanes)||(painted?2:1),oneway:t.oneway==='yes'||t.junction==='roundabout',name:t.name||''};}),{obstructed:p=>obstacles.some(o=>pointInPolygon(p,o))});
  for(const {route,width} of detail.roads)asphalt.push(mapUV(ribbon(route,width,.16,.06)));
  asphalt.push(cornerSurface(detail.corners,.16));
  for(const {line} of detail.edges)kerb.push(strip(line,.11,.181));
  for(const {line} of detail.kerbs)stoneKerbs.push(kerbStrip(line,.04,.25));
  for(const d of detail.dashes)paint.push(item(d,.176,[.12,.012,d.length],d.angle));
  for(const d of detail.stops)paint.push(item(d,.176,[d.length,.012,.34],d.angle));
  // Zebra stripes at the crossings on the map.
  for(const n of plan.crossings){
    const q=projectPoint(n.lon,n.lat);let best=null,near=2.5;
    for(const r of detail.roads)for(let i=1;i<r.route.length;i++){const d=distanceToRoute(q,[r.route[i-1],r.route[i]]);if(d<near){near=d;best={r,a:r.route[i-1],b:r.route[i]};}}
    if(!best)continue;const angle=Math.atan2(best.b.x-best.a.x,best.b.z-best.a.z);
    for(let o=-best.r.width/2+.7;o<best.r.width/2-.4;o+=1.05)paint.push(item({x:q.x+Math.cos(angle)*o,z:q.z-Math.sin(angle)*o},.178,[.5,.012,3],angle));
  }
  for(const r of plan.routes){
    const {e,route:mapped,level,path,width}=r,t=e.tags,route=level==='elevated'||!path?mapped:roundRoute(mapped,1.5);
    if(level==='below')continue; // tunnel paths are never drawn or populated above ground
    const elevated=level==='elevated',express=isExpressway(e),ramp=t.highway==='motorway_link';
    // Layer is an ordering tag, not a metre measurement. Main viaduct deck
    // stays continuous at changes of layer; ramp profile is an estimate.
    let start=express?(ramp?5.3:8.8):3.8,end=start;
    if(ramp){
      const ground=plan.routes.filter(q=>q.level==='ground'&&q.e.tags.highway==='motorway_link'),main=plan.routes.filter(q=>q.level==='elevated'&&q.e.tags.highway==='motorway');
      const connected=(p,network)=>network.some(q=>distanceToRoute(p,q.route)<.6);
      const levelAt=p=>connected(p,ground)?.18:connected(p,main)?8.8:5.3;
      start=levelAt(route[0]);end=levelAt(route.at(-1));
    }
    const total=length(route),dist=[0];for(let i=1;i<route.length;i++)dist.push(dist[i-1]+Math.hypot(route[i].x-route[i-1].x,route[i].z-route[i-1].z));
    const elev=i=>elevated?start+(end-start)*dist[i]/(total||1):path?.215:.16;
    const target=path?(t.surface==='ground'||t.surface==='dirt'?dirt:paved):asphalt;
    if(path||elevated)target.push(ribbon(route,width,elev,elevated?.1:.06));
    if(elevated){
      deck.push(ribbon(route,width+.45,i=>elev(i)-.1,express?1.10:.35));
      for(const side of [-1,1]){
        railing.push(ribbon(offsetRoute(route,side*(width/2+.10)),express?.29:.12,i=>elev(i)+(express?.80:.95),express?.78:.08));
      }
      // Piers only along elevated alignments and away from ground lanes.
      for(let d=9;d<total-8;d+=express?27:13){
        const p=atDistance(route,d);if(!p)continue;
        const h=start+(end-start)*d/(total||1)-(express?1.2:.45);
        if(h<1)continue;
        const support=[0,-2.2,2.2,-3.8,3.8].filter(offset=>Math.abs(offset)<=width/2+.65).map(offset=>({x:p.x+p.uz*offset,z:p.z-p.ux*offset})).find(q=>!groundRoads.some(r=>distanceToRoute(q,r.route)<r.width/2+.95)&&!obstacles.some(o=>pointInPolygon(q,o)));
        if(support)pier.push(item(support,h/2,[express?1.65:.45,h,express?1.65:.45],p.angle));
      }
    }
    if(elevated&&!path&&width>=5&&(t.lanes||t.junction==='roundabout')){
      const lanes=Number(t.lanes)||2;
      if(lanes>1&&lanes<9){
        for(let j=1;j<lanes;j++){
          const offset=width*(j/lanes-.5);
          for(let d=3;d<total-2;d+=9){
            const p=atDistance(route,d);if(!p)continue;
            const q={x:p.x+p.uz*offset,z:p.z-p.ux*offset};
            paint.push(item(q,elevated?start+(end-start)*d/(total||1)+.026:.181,[.12,.021,Math.min(3.3,total-d)],p.angle));
          }
        }
      }
      for(const side of [-1,1]){
        const edge=offsetRoute(route,side*(width/2-.23));// edges are a continuous stripe
        kerb.push(ribbon(edge,.11,i=>elev(i)+.019,0));
      }
    }
    if(!elevated&&!path){
      for(const side of [-1,1]){
        const sideName=side===1?'left':'right',tag=t['sidewalk:'+sideName];
        if(tag==='yes'||(!tag&&['both',sideName,'yes'].includes(t.sidewalk))){
          // Pavements run alongside and stop where a road crosses them.
          let run=[];const flush=()=>{if(run.length>1)paved.push(ribbon(run,1.75,.24,.12));run=[];},own=roundRoute(route);
          for(const p of offsetRoute(resample(own,1.2),side*(width/2+1.06)))if(detail.index.covered(p,-1,-.7))flush();else run.push(p);flush();
        }
      }
    }
    if(path&&!elevated&&t.covered==='yes'){
      for(let i=1;i<route.length;i++){
        const a=route[i-1],b=route[i],mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
        if(obstacles.some(o=>pointInPolygon(mid,o))||coverPolys.some(o=>pointInPolygon(mid,o)))continue;
        deck.push(ribbon([a,b],width+.60,3.25,.17));
        const seg=[a,b];
        for(let d=1.1;d<length(seg)-.5;d+=5){
          const p=atDistance(seg,d);
          for(const side of [-1,1])posts.push(item({x:p.x+side*p.uz*(width/2+.24),z:p.z-side*p.ux*(width/2+.24)},1.55,[.14,3.1,.14]));
        }
      }
    }
    if(t.name){const old=names.get(t.name);if(!old||old.len<total)names.set(t.name,{len:total,mid:route[Math.floor(route.length/2)],height:elevated?start+2:2});}
  }
  for(const e of plan.areas)if(!isBelowGrade(e)){
    const g=poly(ringPoints(e));g.translate(0,.205,0);paved.push(g);
  }
  // Median island inferred from the mapped roundabout ring, not a circular
  // replacement junction. Its edge/planting width is not surveyed.
  if(ring.length){
    const loop=roundRoute([...ring,ring[0]]).slice(0,-1),center={x:ring.reduce((s,p)=>s+p.x,0)/ring.length,z:ring.reduce((s,p)=>s+p.z,0)/ring.length};
    const inner=loop.map(p=>{const d=Math.hypot(p.x-center.x,p.z-center.z)||1;return {x:p.x+(center.x-p.x)*3.38/d,z:p.z+(center.z-p.z)*3.38/d};});
    const g=poly(inner,.15);g.translate(0,.025,0);hulls.push(g);
  }
  for(const e of plan.hedges){
    if(e.tags.area==='yes'&&isRing(e)){const g=poly(ringPoints(e),.55);g.translate(0,.12,0);hedge.push(g);}
    else for(const r of clippedRoutes(e.geometry))hedge.push(ribbon(r,.78,.9,.78));
  }
  // Each seat is positioned at its mapped node. Orient the model to the
  // nearest ground footpath; furniture materials and dimensions are uncertain
  // unless specifically tagged (e.g. the mapped wooden four-seat bench).
  for(const e of plan.benches){
    const p=projectPoint(e.lon,e.lat);let best=Infinity,angle=0;
    for(const r of surfacePaths)for(let i=1;i<r.route.length;i++){
      const a=r.route[i-1],b=r.route[i],d=distanceToRoute(p,[a,b]);
      if(d<best){best=d;angle=Math.atan2(b.x-a.x,b.z-a.z);}
    }
    const wood=e.tags.material==='wood',seat=wood?benchWood:benchStone,l=Number(e.tags.seats)>3?2.0:1.65;
    seat.push(item(p,.61,[.48,.12,l],angle));
    for(const side of [-1,1]){const q={x:p.x+Math.sin(angle)*side*l*.34,z:p.z+Math.cos(angle)*side*l*.34};(wood?benchSteel:benchStone).push(item(q,.32,[.34,.48,.19],angle));}
    if(e.tags.backrest==='yes')seat.push(item({x:p.x+.18*Math.cos(angle),z:p.z-.18*Math.sin(angle)},.96,[.10,.41,l],angle));
  }
  // Kerb and fence alignments come directly from mapped barrier ways.
  // Their vertical profile and construction are not survey measurements.
  for(const e of plan.barriers)for(const r of clippedRoutes(e.geometry)){
    if(e.tags.barrier==='kerb')curbs.push(ribbon(r,.16,.29,.16));
    else if(e.tags.barrier==='wall')walls.push(ribbon(r,.30,1.45,1.35));
    else{
      for(const y of [.48,1.0,1.55])fences.push(ribbon(r,.055,y,.05));
      for(let d=0;d<length(r);d+=2.8){const p=atDistance(r,d);if(p)fencePosts.push(item(p,.89,[.085,1.7,.085],p.angle));}
    }
  }
  supports(plan.roofs,obstacles,surfacePaths,posts);
  batch(roads,asphalt,surfaces.base('asphalt'),'Mapped carriageways');
  batch(roads,paved,surfaces.base('pavers'),'Mapped walkways and plazas');
  batch(roads,dirt,surfaces.base('surround'),'Mapped unsurfaced paths');
  batch(roads,deck,surfaces.base('ivory',{side:THREE.DoubleSide}),'Expressway concrete decks and covered paths',true);
  batch(roads,railing,surfaces.base('ivory'),'Estimated elevated road edge barriers',true);
  batch(roads,kerb,new THREE.MeshStandardMaterial({color:0xd6d0b6,roughness:.9}),'Estimated road edge paint');
  box(roads,paint,0xeee2c7,'Lane separators inferred from tagged lane counts',false);
  box(roads,pier,0xc6c0b4,'Illustrative viaduct piers');
  box(roads,posts,0xb6b2a6,'Illustrative covered-walkway posts');
  batch(roads,stoneKerbs,surfaces.base('ivory',{color:0xb9b4a8}),'Illustrative road kerbs');
  batch(roads,curbs,surfaces.base('ivory'),'Mapped kerb alignments');
  batch(landscape,walls,surfaces.base('stone'),'Mapped wall alignments',true);
  batch(landscape,fences,new THREE.MeshStandardMaterial({color:0x525a52,roughness:.8}),'Mapped fence alignments',true);
  box(landscape,fencePosts,0x525a52,'Estimated fence posts');
  batch(landscape,hulls,surfaces.base('grass'),'Inferred University Way roundabout island');
  batch(foliage,hedge,surfaces.base('grass',{color:0x8ca25b}),'Mapped hedges',true);
  box(landscape,benchStone,0xb3a798,'Mapped bench locations · concrete approximation');
  box(landscape,benchWood,0x765236,'Mapped wooden bench');
  box(landscape,benchSteel,0x494a42,'Bench supports');
  return {names,groundRoads,surfacePaths,detail};
}

export function addBelowGradeOverlay(group,plan){
  const mat=new THREE.LineDashedMaterial({color:0xe9bb61,dashSize:2.7,gapSize:1.8,transparent:true,opacity:.85,depthTest:false});
  for(const r of plan.routes.filter(r=>r.level==='below')){
    const geo=new THREE.BufferGeometry().setFromPoints(r.route.map(p=>new THREE.Vector3(p.x,.36,p.z)));
    const line=new THREE.Line(geo,mat);line.computeLineDistances();line.renderOrder=20;line.name='Mapped underground route (schematic overlay)';group.add(line);
  }
}
