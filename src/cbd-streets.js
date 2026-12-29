// Streets, footways, parks, railway and the Expressway of the CBD, drawn from mapped
// centre lines. Kerbs, footway widths, lane paint, lamps and shopfronts are typical
// dimensions chosen for appearance, not measurements.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoadIndex,roadDetailSteps,finish,roundRoute,strip,kerbStrip,cornerSurface,mapUV,offsetLine} from './junctions.js';
import {ribbon,atDistance,length,offsetRoute,resample,distanceToRoute} from './ribbon.js';
import {enhance,seededRandom} from './realism.js';
import {polygon} from './view-geometry.js';
import {bounds,centroid,inside,isRing,ringOf,wayPoints,ways,nodes,isBelow} from './cbd-spatial.js';

/** Fast "is this point inside a building" test. */
export function createObstacles(rings,cell=24){
  const map=new Map();
  for(const r of rings){const [x0,x1,z0,z1]=bounds(r);for(let i=Math.floor(x0/cell);i<=Math.floor(x1/cell);i++)for(let j=Math.floor(z0/cell);j<=Math.floor(z1/cell);j++){const k=i+','+j;if(!map.has(k))map.set(k,[]);map.get(k).push(r);}}
  const near=p=>map.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))||[];
  return {hit:p=>near(p).some(r=>inside(p,r)),near};
}
const SMALL=new Set(['service','track']),QUIET=new Set(['trunk','trunk_link','secondary_link','tertiary_link']);
/** Which mapped streets carry kerbs, footways, paint and through traffic. */
export const isStreet=r=>!SMALL.has(r.e.tags.highway)&&r.width>=4.6;
export const carriesTraffic=r=>!SMALL.has(r.e.tags.highway)&&r.width>=(r.oneway?3.1:5)&&!r.cut;

/**
 * Streets as the traffic model wants them. Uhuru Highway is jammed from
 * University Way to Haile Selassie Avenue, and so is the last stretch of every street that runs into
 * a roundabout; the pattern is illustrative.
 */
export function trafficRoads(roads){
  const out=[],speeds={trunk:11,secondary:8.5},reach=100,list=roads.filter(carriesTraffic),rings=new RoadIndex(list.filter(r=>r.ring)),meets=p=>rings.covered(p,-1,.6);
  for(const r of list){
    const base={...r,speed:speeds[r.e.tags.highway]||6.5};
    if(r.ring){out.push({...base,ring:true,speed:Math.max(base.speed,8)});continue;}
    if(r.name==='Uhuru Highway'){
      let run=[];const within=p=>p.z>-960&&p.z<620,flush=(jammed)=>{if(run.length>1)out.push({...base,route:run,...(jammed?{queue:{gap:10.5,speed:4.6}}:{feeds:true})});};
      for(const p of resample(r.route,2)){if(run.length>1&&within(p)!==within(run.at(-1))){run.push(p);flush(within(run.at(-2)));run=[p];}else run.push(p);}
      flush(within(run.at(-1)));continue;
    }
    if(r.width<5||r.e.tags.highway==='residential'&&!r.name){out.push(base);continue;}
    const L=length(r.route),end=meets(r.route.at(-1)),start=!r.oneway&&meets(r.route[0]);
    if(!end&&!start){out.push(base);continue;}
    const jam=toward=>({gap:9,speed:2.8,toward});
    if(L<reach*1.5){out.push({...base,queue:{...jam(end&&start?undefined:end?'end':'start')}});continue;}
    const line=resample(r.route,2),cut=Math.max(4,Math.round(reach/2)),pieces=[];let a=0,b=line.length-1;
    if(start){pieces.push({...base,route:line.slice(0,cut+1),queue:jam('start')});a=cut;}
    if(end){pieces.push({...base,route:line.slice(b-cut),queue:jam('end')});b-=cut;}
    out.push(...pieces,...(b>a?[{...base,route:line.slice(a,b+1)}]:[]));
  }
  return out;
}
/** Expressway lanes and ramps for traffic. Mapped corners are eased, so that fast vehicles hold their speed. */
export function expressRoads(raised){
  return raised.filter(r=>r.express).map(r=>{
    const line=resample(r.route,4),half=k=>Math.min(6,k,line.length-1-k),route=line.map((_,k)=>{const h=half(k),part=line.slice(k-h,k+h+1);return {x:part.reduce((n,p)=>n+p.x,0)/part.length,z:part.reduce((n,p)=>n+p.z,0)/part.length};}),main=r.e.tags.highway==='motorway';
    return {route,width:r.width-1.4,lanes:Number(r.e.tags.lanes)||1,oneway:true,name:'Nairobi Expressway',speed:main?28:14};
  });
}
/** Service lanes that touch a mapped car park, driven slowly by visitors. */
export function serviceDrives(roads,lots){
  const boxes=lots.map(bounds);
  return roads.filter(r=>r.e.tags.highway==='service'&&!r.cut&&r.width>=3&&(b=>boxes.some(a=>a[0]<b[1]+5&&a[1]>b[0]-5&&a[2]<b[3]+5&&a[3]>b[2]-5))(bounds(r.route))).map(r=>({route:r.route,width:r.width,name:'',lanes:r.oneway?1:2,oneway:r.oneway,service:true,speed:4.2}));
}
export const streetPlan=(...a)=>finish(streetPlanSteps(...a));
export function* streetPlanSteps({roads,paths},obstacles){
  // Service lanes and alleys meet a street across a lowered kerb, without corner radii.
  const lanes=roads.filter(r=>!isStreet(r)).map(r=>({...r,route:roundRoute(r.route,3)})),minor=new RoadIndex(lanes),entry=p=>minor.covered(p,-1,-.1);
  const detail=yield* roadDetailSteps(roads.filter(isStreet).map(r=>({route:r.route,width:r.width,name:r.name,oneway:r.oneway,lanes:r.lanes,painted:isStreet(r)&&r.width>=6,kerb:isStreet(r)&&!r.bare,pavement:isStreet(r)&&!r.bare&&!QUIET.has(r.e.tags.highway)})),{obstructed:p=>obstacles.hit(p)});
  // Footways run beside streets until a road crosses or a building stands in the way.
  const footways=[],W=2.2;
  for(const [i,r] of detail.roads.entries()){
    yield;if(!r.pavement)continue;const line=resample(r.route,1.6);
    for(const side of [-1,1]){
      let run=[];const flush=()=>{if(run.length>4)footways.push({route:run,width:W,road:i,side});run=[];};
      const mid=offsetLine(line,side*(r.width/2+.18+W/2)),edge=offsetLine(line,side*(r.width/2+.18+W));
      mid.forEach((p,k)=>{if(detail.index.covered(p,-1,-W/2+.1)||entry(p)||obstacles.hit(p)||obstacles.hit(edge[k]))flush();else run.push(p);});flush();
    }
  }
  const kerbs=[];for(const {line} of detail.kerbs){let run=[];for(const p of line){if(entry(p)){if(run.length>1)kerbs.push(run);run=[];}else run.push(p);}if(run.length>1)kerbs.push(run);}
  return {detail,footways,paths,lanes,kerbs,covered:p=>detail.index.covered(p,-1,0)||minor.covered(p,-1,0)};
}

const batch=(group,geos,material,name,{shadow=false}={})=>{
  const ok=geos.filter(g=>g?.attributes.position.count);if(!ok.length){material.dispose();return null;}
  const mesh=new THREE.Mesh(mergeGeometries(ok.map(g=>g.index?g.toNonIndexed():g)),material);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=shadow;group.add(mesh);ok.forEach(g=>g.dispose());return mesh;
};
export function place(group,geometry,material,items,name,shadow=true){
  if(!items.length){geometry.dispose();return null;}
  const mesh=new THREE.InstancedMesh(geometry,material,items.length),o=new THREE.Object3D(),c=new THREE.Color();
  items.forEach((it,i)=>{o.position.set(it.x,it.y,it.z);o.rotation.set(0,it.angle||0,0);o.scale.set(...(it.s||[1,1,1]));o.updateMatrix();mesh.setMatrixAt(i,o.matrix);if(it.c!==undefined)mesh.setColorAt(i,c.set(it.c));});
  mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
const plain=(color,extra={})=>enhance(new THREE.MeshStandardMaterial({color,roughness:.85,...extra}),'plain');

const CITY_SQUARE=[[-124,-88],[-58,-122],[-38,-116],[-22,-78],[-2,-40],[-4,-24],[-24,-6],[-62,8],[-82,14]];
export function addGround(group,surfaces){
  const flat=(pts,material,y,order)=>{const m=new THREE.Mesh(polygon(pts,0),material);m.position.y=y;m.renderOrder=order;m.material.depthWrite=false;m.receiveShadow=true;group.add(m);};
  const parks=[],lots=[],waters=[];
  for(const e of ways.values()){
    const t=e.tags;if(!isRing(e)||t.building||t['building:part']||isBelow(e))continue;const pts=ringOf(e.geometry);
    if(['park','garden','pitch','playground','sports_centre'].includes(t.leisure)||['grass','forest'].includes(t.landuse)||t.natural==='wood')parks.push({e,pts,name:t.name});
    else if(t.amenity==='parking'&&t.parking!=='underground'&&t.parking!=='multi-storey')lots.push({e,pts});
    else if(t.natural==='water'||t.leisure==='swimming_pool')waters.push({e,pts,pool:!!t.leisure});
  }
  const size=p=>{const [a,b,c,d]=bounds(p);return (b-a)*(d-c);};parks.sort((a,b)=>size(b.pts)-size(a.pts));
  parks.forEach((p,i)=>flat(p.pts,surfaces.base('grass'),.02,-26+Math.min(5,i*.1)));
  // City Square: paving read from photographs, laid under the mapped ponds and lanes.
  {const m=surfaces.base('pavers',{color:0xd8c3aa});flat(CITY_SQUARE.map(([x,z])=>({x,z})),m,.03,-21);}
  for(const p of lots){const m=surfaces.base('asphalt');m.color.setRGB(1.9,1.8,1.7);flat(p.pts,m,.04,-20);}
  for(const p of waters){flat(p.pts,enhance(new THREE.MeshStandardMaterial({color:p.pool?0x3fa3bd:0x35545a,roughness:.06,metalness:.25,envMapIntensity:1.3}),'plain'),.05,-18);}
  return {parks,lots,waters};
}

/** Drop points that lie within a few centimetres of a straight run; the drawn line stays put. */
function thin(line,tolerance=.045){
  if(line.length<3)return line;const keep=new Uint8Array(line.length);keep[0]=keep[line.length-1]=1;const stack=[[0,line.length-1]];
  while(stack.length){const [i,j]=stack.pop(),a=line[i],b=line[j],dx=b.x-a.x,dz=b.z-a.z,L=dx*dx+dz*dz;let far=tolerance,at=-1;
    for(let k=i+1;k<j;k++){const p=line[k],t=L?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/L)):0,d=Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);if(d>far){far=d;at=k;}}
    if(at>=0){keep[at]=1;stack.push([i,at],[at,j]);}}
  return line.filter((_,i)=>keep[i]);
}
export function addStreets(group,plan,surfaces,crossings=nodes.filter(n=>n.tags.highway==='crossing')){
  const {detail,footways,paths,lanes}=plan,asphalt=[],alley=[],paint=[],marks=[],kerbs=[],walk=[],zebra=[];
  detail.roads.forEach(r=>asphalt.push(mapUV(ribbon(r.route,r.width,.16,0))));asphalt.push(cornerSurface(detail.corners,.16));
  for(const {line} of detail.edges)paint.push(strip(thin(line),.11,.178));for(const line of plan.kerbs)kerbs.push(kerbStrip(thin(line),.04,.27));lanes.forEach(r=>alley.push(mapUV(ribbon(r.route,r.width,.13,0))));
  for(const d of detail.dashes)marks.push({x:d.x,y:.174,z:d.z,s:[.12,.012,d.length],angle:d.angle});for(const d of detail.stops)marks.push({x:d.x,y:.174,z:d.z,s:[d.length,.012,.34],angle:d.angle});
  for(const n of crossings){ // zebra stripes at mapped crossings
    let best=null,near=3;for(const r of detail.roads)for(let i=1;i<r.route.length;i++){const d=distanceToRoute(n,[r.route[i-1],r.route[i]]);if(d<near){near=d;best={r,a:r.route[i-1],b:r.route[i]};}}
    if(!best)continue;const a=Math.atan2(best.b.x-best.a.x,best.b.z-best.a.z);for(let o=-best.r.width/2+.7;o<best.r.width/2-.4;o+=1.05)zebra.push({x:n.x+Math.cos(a)*o,y:.176,z:n.z-Math.sin(a)*o,s:[.5,.012,3],angle:a});
  }
  for(const f of footways)walk.push(ribbon(thin(f.route),f.width,.24,.1));walk.push(cornerSurface(detail.pavement,.238));
  for(const p of paths)walk.push(ribbon(roundRoute(p.route,1.5),p.width,.21,.06));
  const road=batch(group,asphalt,surfaces.base('asphalt'),'Mapped carriageways');
  const worn=surfaces.base('asphalt');worn.color.setRGB(1.5,1.42,1.32);batch(group,alley,worn,'Mapped service lanes');
  batch(group,walk,surfaces.base('pavers'),'Mapped paths and illustrative street footways');batch(group,kerbs,surfaces.base('ivory',{color:0xb9b4a8}),'Illustrative kerbs');
  batch(group,paint,plain(0xd2ccb6,{roughness:.92}),'Illustrative edge lines');place(group,new THREE.BoxGeometry(),plain(0xe6dfca),[...marks,...zebra],'Lane lines, give-way lines and mapped crossings',false);
  // The meshes now hold these shapes; the loose triangles behind them are far larger.
  detail.corners=[];detail.pavement=[];detail.edges=[];detail.kerbs=[];plan.kerbs=[];
  return {road};
}

/** Elevated Nairobi Expressway with its ramps, and mapped footbridges. */
export function addElevated(group,raised,ground,obstacles,surfaces){
  const deck=[],top=[],rails=[],piers=[],paint=[],walks=[],profile=[],main=raised.filter(r=>r.e.tags.highway==='motorway'),clear=(p,m)=>!ground.some(r=>distanceToRoute(p,r.route)<r.width/2+m)&&!obstacles.hit(p);
  for(const r of raised){
    const L=length(r.route);if(L<3)continue;const link=r.e.tags.highway==='motorway_link',touches=(p,list)=>list.some(q=>q!==r&&distanceToRoute(p,q.route)<.8),H=9.2,level=p=>touches(p,main)?H:touches(p,ground)?.2:touches(p,raised.filter(q=>q.e.tags.highway==='motorway_link'))?5.2:link?.2:H;
    let a=H,b=H;if(link){a=level(r.route[0]);b=level(r.route.at(-1));if(Math.abs(a-b)<.1&&a<1){a=b=Math.min(4,L/16);}}
    if(!r.express)a=b=6.1;const line=resample(r.route,r.express?9:4),y=i=>{const t=i/(line.length-1),e=t*t*(3-2*t);return a+(b-a)*e;};
    if(r.express)line.forEach((p,i)=>profile.push({x:p.x,z:p.z,y:y(i)}));(r.express?top:walks).push(ribbon(line,r.width,y,.06));deck.push(ribbon(line,r.width+.5,i=>y(i)-.07,r.express?1.25:.4));
    for(const s of [-1,1]){rails.push(ribbon(offsetRoute(line,s*(r.width/2+.1)),r.express?.3:.1,i=>y(i)+(r.express?.85:1.1),r.express?.85:.08));if(r.express)paint.push(ribbon(offsetRoute(line,s*(r.width/2-.7)),.12,i=>y(i)+.015,0));}
    if(r.express&&r.e.tags.lanes!=='1')for(let d=2;d<L-4;d+=10){const p=atDistance(line,d);if(p){const i=Math.min(line.length-1,Math.round(d/L*(line.length-1)));paint.push(ribbon([p,atDistance(line,d+3.4)||p],.12,y(i)+.02,0));}}
    for(let d=r.express?14:3;d<L-3;d+=r.express?32:Math.max(12,L-7)){const p=atDistance(line,d);if(!p)continue;const i=Math.round(d/L*(line.length-1)),h=y(i)-(r.express?1.35:.45);if(h<1.4)continue;const q=[0,-2.4,2.4,-4,4].map(o=>({x:p.x+p.uz*o,z:p.z-p.ux*o})).find(q=>clear(q,1.1));if(!q)continue;
      piers.push({x:q.x,y:h/2,z:q.z,s:r.express?[2.1,h,1.7]:[.5,h,.5],angle:p.angle});if(r.express)piers.push({x:p.x,y:h-.5,z:p.z,s:[r.width-.6,1,1.9],angle:p.angle});}
  }
  const concrete=()=>surfaces.base('cladding',{color:0xc9c6bd,side:THREE.DoubleSide});
  batch(group,deck,concrete(),'Expressway and footbridge decks',{shadow:true});batch(group,top,surfaces.base('asphalt'),'Expressway carriageway');batch(group,walks,surfaces.base('pavers'),'Mapped footbridges');batch(group,rails,concrete(),'Illustrative parapets',{shadow:true});batch(group,paint,plain(0xe0d9c4),'Illustrative Expressway paint');place(group,new THREE.BoxGeometry(),concrete(),piers,'Illustrative piers');
  // Carriageway height under a point, for the vehicles on deck and ramps.
  const cells=new Map(),key=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12);for(const p of profile){const k=key(p.x,p.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
  return {level(p,miss=9.2){let near=[];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)near.push(...cells.get(key(p.x+i*12,p.z+j*12))||[]);if(!near.length)return miss;
    let k=0,y=0;for(const q of near){const w=1/(.4+(q.x-p.x)**2+(q.z-p.z)**2)**2;k+=w;y+=w*q.y;}return y/k+.012;}};
}

export function addRailway(group,surfaces){
  const bed=[],steel=[],sleepers=[];let count=0;
  for(const e of ways.values()){
    if(e.tags.railway!=='rail'||e.geometry.length<2)continue;const route=resample(wayPoints(e),4);count++;bed.push(ribbon(route,3,.09,0));
    for(const s of [-.5,.5])steel.push(ribbon(offsetRoute(route,s),.075,.3,.14));const L=length(route);for(let d=.4;d<L;d+=1.4){const p=atDistance(route,d);if(p)sleepers.push({x:p.x,y:.13,z:p.z,s:[2,.14,.26],angle:p.angle});}
  }
  batch(group,bed,enhance(new THREE.MeshStandardMaterial({color:0x7a6f63,roughness:1}),'weather'),'Mapped railway tracks');batch(group,steel,plain(0x6f6c68,{metalness:.6,roughness:.4}),'Rails');place(group,new THREE.BoxGeometry(),plain(0x5b4d40),sleepers,'Sleepers',false);return count;
}

/** Street lamps at even spacing along the kerb. */
export function addLamps(group,plan,obstacles){
  const posts=[],arms=[],heads=[],seen=[];
  for(const f of plan.footways){const L=length(f.route);for(let d=7;d<L-4;d+=34){const p=atDistance(f.route,d);if(!p||f.side<0&&Math.round(d/34)%2)continue;const n={x:p.uz*-f.side,z:-p.ux*-f.side},q={x:p.x+n.x*.75,z:p.z+n.z*.75};
    if(seen.some(s=>Math.abs(s.x-q.x)<17&&Math.hypot(s.x-q.x,s.z-q.z)<17)||obstacles.hit(q)||plan.detail.index.covered(q,-1,-.1))continue;seen.push(q);const a=Math.atan2(n.x,n.z);posts.push({x:q.x,y:4.6,z:q.z,s:[.09,8.8,.09]});arms.push({x:q.x+n.x*.9,y:8.95,z:q.z+n.z*.9,s:[.07,.07,1.9],angle:a});heads.push({x:q.x+n.x*1.9,y:8.9,z:q.z+n.z*1.9,s:[.24,.1,.62],angle:a});}}
  const steel=plain(0x83888a,{roughness:.5,metalness:.4}),glow=plain(0xe9e6da,{emissive:0xffd9a0,emissiveIntensity:0});
  place(group,new THREE.CylinderGeometry(1,1.4,1,8),steel,posts,'Illustrative lamp posts');place(group,new THREE.BoxGeometry(),steel,arms,'Lamp arms');place(group,new THREE.BoxGeometry(),glow,heads,'Lamp heads',false);return {glow,count:posts.length};
}

const boards=[0xb8342f,0x1f5a8c,0x2f7d4f,0xe0a526,0xf0ede4,0x3a3d42,0x7b3f8a,0xd9702c,0x20877f,0xefe9d6];
/** Blank shopfronts on walls that face a street, and tanks and plant on flat roofs. */
export function addFrontages(group,context,plan){
  const random=seededRandom(3301),glass=[],signs=[],awnings=[],tanks=[],plant=[],rims=[];
  for(const b of context){
    if(b.roof)continue;const {points:r,height:h,base}=b;let area=0;r.forEach((a,i)=>{const c=r[(i+1)%r.length];area+=a.x*c.z-c.x*a.z;});const s=area>=0?1:-1;area=Math.abs(area)/2;
    r.forEach((a,i)=>{
      const c=r[(i+1)%r.length],L=Math.hypot(c.x-a.x,c.z-a.z);if(L<.8)return;const ux=(c.x-a.x)/L,uz=(c.z-a.z)/L,nx=s*uz,nz=-s*ux,angle=-Math.atan2(uz,ux);
      if(area>70&&h>5)rims.push({x:(a.x+c.x)/2-nx*.12,y:h+.55,z:(a.z+c.z)/2-nz*.12,s:[L,.9,.24],angle,c:0xcfc8ba});
      if(base>0||h<5.5||L<4)return;const m={x:(a.x+c.x)/2+nx*2.2,z:(a.z+c.z)/2+nz*2.2},f=plan.detail.index.field(m)[0];if(!f||f.d>5.5||!plan.detail.roads[f.road].kerb)return;
      const n=Math.max(1,Math.round(L/5.5)),w=L/n;for(let j=0;j<n;j++){const t=(j+.5)*w,p={x:a.x+ux*t,z:a.z+uz*t},k=random();glass.push({x:p.x+nx*.03,y:1.75,z:p.z+nz*.03,s:[w*.88,2.7,.1],angle,c:k<.2?0x6f7376:0x1a2328});if(k>.12)signs.push({x:p.x+nx*.09,y:3.55,z:p.z+nz*.09,s:[w*.92,.72,.2],angle,c:boards[Math.floor(random()*boards.length)]});if(k>.8)awnings.push({x:p.x+nx*.5,y:3.1,z:p.z+nz*.5,s:[w*.9,.08,1],angle,c:boards[Math.floor(random()*boards.length)]});}
    });
    if(area<120||h<8||base>0&&area<200)continue;const c=centroid(r);if(!inside(c,r))continue;
    const n=Math.min(5,1+Math.floor(area/420));for(let j=0;j<n;j++){const q={x:c.x+(random()-.5)*Math.sqrt(area)*.5,z:c.z+(random()-.5)*Math.sqrt(area)*.5};if([[-2,-2],[2,-2],[2,2],[-2,2]].some(([x,z])=>!inside({x:q.x+x,z:q.z+z},r)))continue;if(random()<.62)tanks.push({x:q.x,y:h+1.25,z:q.z,s:[.95,2.1,.95],c:random()<.7?0x26282a:0x3b6f9c});else plant.push({x:q.x,y:h+1.4,z:q.z,s:[2.6+random()*1.2,2.6,2.6+random()*1.2],angle:random()*.4,c:0xbdb6a8});}
  }
  place(group,new THREE.BoxGeometry(),enhance(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.12,metalness:.3}),'pane'),glass,'Illustrative shopfront glazing',false);place(group,new THREE.BoxGeometry(),plain(0xffffff),signs,'Blank shop signs');place(group,new THREE.BoxGeometry(),plain(0xffffff),awnings,'Awnings');
  place(group,new THREE.BoxGeometry(),enhance(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95}),'weather',{amount:.6}),[...rims,...plant],'Illustrative parapets and roof rooms');place(group,new THREE.CylinderGeometry(1,1,1,14),plain(0xffffff),tanks,'Illustrative water tanks');
}
/** Planting positions inside mapped parks and woods, clear of paths, water and buildings. */
export function parkTrees(ground,routes,obstacles,limit=620){
  const random=seededRandom(8117),out=[],index=createLines(routes);
  for(const {e,pts} of ground.parks){
    const wood=e.tags.natural==='wood';if(e.tags.leisure==='pitch'||e.tags.landuse==='grass'||e.tags.leisure==='sports_centre'||e.tags.leisure==='playground')continue;const step=wood?9.5:e.tags.leisure==='garden'?13:19,[x0,x1,z0,z1]=bounds(pts);
    for(let x=x0+step/2;x<x1;x+=step)for(let z=z0+step/2;z<z1;z+=step){const p={x:x+(random()-.5)*step*.9,z:z+(random()-.5)*step*.9};if(!inside(p,pts)||ground.waters.some(w=>inside(p,w.pts))||obstacles.hit(p)||index(p)<3||nodes.some(n=>n.tags.natural==='tree'&&Math.hypot(n.x-p.x,n.z-p.z)<7)||out.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<6))continue;out.push({...p,s:.9+random()*.6});}
  }
  return out.length>limit?out.filter((_,i)=>i%Math.ceil(out.length/limit)===0):out;
}
function createLines(routes,cell=30){const map=new Map();for(const r of routes)for(let i=1;i<r.route.length;i++){const a=r.route[i-1],b=r.route[i],m=r.width/2+6;for(let x=Math.floor((Math.min(a.x,b.x)-m)/cell);x<=Math.floor((Math.max(a.x,b.x)+m)/cell);x++)for(let z=Math.floor((Math.min(a.z,b.z)-m)/cell);z<=Math.floor((Math.max(a.z,b.z)+m)/cell);z++){const k=x+','+z;if(!map.has(k))map.set(k,[]);map.get(k).push([[a,b],r.width/2]);}}return p=>(map.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))||[]).reduce((d,[s,w])=>Math.min(d,distanceToRoute(p,s)-w),99);}
