// Draws a district around the CBD: façade shells, pitched house roofs, landmark models,
// streets, ground, planting, traffic and people. Work is split into short steps.
import * as THREE from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {enhance,facadeMaterial,wallColor,buildingSeed,seededRandom} from './realism.js';
import {polygon} from './view-geometry.js';
import {ribbon} from './ribbon.js';
import {bounds,inside} from './cbd-spatial.js';
import {addDistrictLandmark} from './district-landmarks.js';
import {createObstacles,streetPlanSteps,addStreets,addElevated,addLamps,addFrontages,trafficRoads,place} from './cbd-streets.js';
import {createTraffic} from './campus-traffic.js';
import {createPeople} from './people.js';

const pause=()=>new Promise(r=>setTimeout(r,12));
/** Work through a job a few milliseconds at a time, so the view stays usable. */
async function inSteps(job,budget=22){for(;;){const until=performance.now()+budget;do{const s=job.next();if(s.done)return s.value;}while(performance.now()<until);await pause();}}
const signed=r=>r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a.x*b.z-b.x*a.z;},0)/2;
const HOMES=new Set(['house','detached','residential','semidetached_house','terrace','bungalow','villa','school','church',undefined]);
/** Growing typed arrays for one merged mesh. */
function sheet(){const p=[],n=[],c=[],b=[];return {p,n,c,b,tri(A,B,C,N,col,info){for(const v of [A,B,C]){p.push(v[0],v[1],v[2]);n.push(N[0],N[1],N[2]);c.push(col.r,col.g,col.b);if(info)b.push(info[0],info[1],info[2]||0);}},
  mesh(material,name){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));if(b.length)g.setAttribute('aBld',new THREE.Float32BufferAttribute(b,3));g.computeBoundingSphere();const m=new THREE.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;return m;}};}
const tiles=[0xa8553d,0x96503c,0xb0664a,0x7d4a3c,0x8c8f90,0x6f7f7a,0xa34a35,0x9a5b45].map(c=>new THREE.Color(c));
function mapColour(raw){return raw&&(/^#[\da-f]{6}$/i.test(raw)||Object.hasOwn(THREE.Color.NAMES,raw.toLowerCase()))?soften(new THREE.Color(raw)):null;}
/** Tagged colours are bare names such as "blue"; painted walls are never that pure. */
function soften(c){const h={};c.getHSL(h);return c.setHSL(h.h>.6&&h.h<.72?.585:h.h,Math.min(h.s,.34),THREE.MathUtils.clamp(h.l,.2,.74));}

/** Walls and flat roofs of every ordinary building, hipped roofs on small houses. */
function shells(group,context,surfaces){
  const walls=sheet(),tiled=sheet();let houses=0;
  for(const b of context){
    if(b.roof)continue;const seed=buildingSeed(b.id),col=mapColour(b.colour)||wallColor(seed),glassy=b.height>40&&seed>.6,up=b.up||0,info=[glassy?.93:Math.min(seed,b.height>24?.99:.85),b.height,up],y0=up+(b.base?b.base:-.1),y1=up+b.height,r=b.points,area=signed(r),s=area>=0?1:-1;
    for(const [ring,k] of [[r,s],...b.holes.map(h=>[h,-(signed(h)>=0?1:-1)])])ring.forEach((a,i)=>{const q=ring[(i+1)%ring.length],l=Math.hypot(q.x-a.x,q.z-a.z);if(l<.02)return;const N=[k*(q.z-a.z)/l,0,-k*(q.x-a.x)/l],A=[a.x,y0,a.z],B=[q.x,y0,q.z],C=[q.x,y1,q.z],D=[a.x,y1,a.z];if(k>0){walls.tri(A,D,C,N,col,info);walls.tri(A,C,B,N,col,info);}else{walls.tri(A,C,D,N,col,info);walls.tri(A,B,C,N,col,info);}});
    const hipped=r.length===4&&!b.holes.length&&b.height<10.5&&b.base===0&&HOMES.has(b.kind)&&Math.abs(area)>55&&Math.abs(area)<620&&seed>.12;
    if(hipped){houses++;
      let [a,c,d,e]=s>0?r:[...r].reverse();if(Math.hypot(c.x-a.x,c.z-a.z)<Math.hypot(d.x-c.x,d.z-c.z))[a,c,d,e]=[c,d,e,a];
      const m={x:(a.x+c.x+d.x+e.x)/4,z:(a.z+c.z+d.z+e.z)/4},out=p=>{const l=Math.hypot(p.x-m.x,p.z-m.z);return [m.x+(p.x-m.x)*(1+.45/l),y1,m.z+(p.z-m.z)*(1+.45/l)];},L=Math.hypot(c.x-a.x,c.z-a.z),D=Math.hypot(d.x-c.x,d.z-c.z),h=Math.min(3.2,D*.24),k=Math.min(.49,D/2/L),mid=(p,q,t)=>[p[0]+(q[0]-p[0])*t,y1+h,p[2]+(q[2]-p[2])*t],[A,C,E,F]=[a,c,d,e].map(out),U=mid(A,F,.5),V=mid(C,E,.5),R=mid(U,V,k),S=mid(U,V,1-k),t=tiles[Math.floor(seed*7919%1*tiles.length)];
      const face=(P,Q,W,X)=>{const u=[Q[0]-P[0],Q[1]-P[1],Q[2]-P[2]],v=[W[0]-P[0],W[1]-P[1],W[2]-P[2]];let N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...N)||1,f=N[1]<0;N=N.map(x=>x/(f?-l:l));f?tiled.tri(P,W,Q,N,t):tiled.tri(P,Q,W,N,t);if(X)f?tiled.tri(P,X,W,N,t):tiled.tri(P,W,X,N,t);};
      face(A,C,S,R);face(E,F,R,S);face(C,E,S);face(F,A,R);continue;}
    const flat=r.map(p=>new THREE.Vector2(p.x,p.z)),holes=b.holes.map(h=>h.map(p=>new THREE.Vector2(p.x,p.z))),all=[...r,...b.holes.flat()];
    for(const ids of THREE.ShapeUtils.triangulateShape(flat,holes)){let [i,j,k]=ids.map(q=>all[q]);if((j.x-i.x)*(k.z-i.z)-(j.z-i.z)*(k.x-i.x)>0)[j,k]=[k,j];walls.tri([i.x,y1,i.z],[j.x,y1,j.z],[k.x,y1,k.z],[0,1,0],col,info);}
  }
  group.add(walls.mesh(facadeMaterial(),'Mapped buildings'));
  if(houses)group.add(tiled.mesh(enhance(new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.92,side:THREE.DoubleSide}),'weather'),'Illustrative pitched roofs'));
  const open=context.filter(b=>b.roof);for(const b of open){const m=new THREE.Mesh(polygon(b.points,.25),surfaces.base('roofMetal',{color:0xa9604c}));m.position.y=b.height+(b.up||0);m.castShadow=true;group.add(m);}
  return houses;
}
/** A ball with shared corners, so that light rolls round it instead of showing facets. */
function soft(r,detail){const g=new THREE.IcosahedronGeometry(r,detail);g.deleteAttribute('uv');g.deleteAttribute('normal');const m=mergeVertices(g);m.computeVertexNormals();return m;}
/** Light trees for wide planting: a trunk and two crowns of one shared shape. */
function plantTrees(group,points,seed,{forest=false}={}){
  if(!points.length)return;const random=seededRandom(seed),shape=soft(1,forest?0:1),pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=1+.16*Math.sin(x*7.1+y*3.3)*Math.cos(z*6.3+x*2.1);pos.setXYZ(i,x*k,y*k,z*k);}shape.computeVertexNormals();
  const small=soft(1,0),trunks=[],crowns=[],side=[],c=new THREE.Color();
  for(const p of points){const s=(forest?1.15:.75)+random()*(forest?.9:.75),h=(5+random()*4)*s,r=(2.3+random()*1.7)*s,tone=c.setHSL(.24+random()*.07,.26+random()*.16,.15+random()*.09).getHex();
    trunks.push({x:p.x,y:h*.35,z:p.z,s:[.14*s,h*.7,.14*s],c:0x5a4a3a});crowns.push({x:p.x,y:h,z:p.z,s:[r,r*.72,r],angle:random()*6,c:tone});if(!forest&&random()<.7)side.push({x:p.x+(random()-.5)*r*1.3,y:h-.4*r+random()*r*.5,z:p.z+(random()-.5)*r*1.3,s:[r*.72,r*.56,r*.72],angle:random()*6,c:tone});}
  place(group,new THREE.CylinderGeometry(1,1.3,1,forest?3:5),enhance(new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),'plain'),trunks,'Illustrative tree trunks',false);const leaf=enhance(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95}),'weather',{amount:.8});
  place(group,shape,leaf,crowns,'Illustrative trees');if(side.length)place(group,small,leaf,side,'Illustrative trees, side crowns');else small.dispose();
}
/** Spaced trees through the mapped woods and forests. */
function* forest(woods,clear){
  const random=seededRandom(2024),out=[],STEP=13.5;
  for(const w of woods){const [x0,x1,z0,z1]=bounds(w.points);for(let x=x0;x<x1;x+=STEP){yield;for(let z=z0;z<z1;z+=STEP){const p={x:x+random()*STEP,z:z+random()*STEP};if(random()<.93&&inside(p,w.points)&&clear(p))out.push(p);}}}
  return out;
}
function ground(group,d,surfaces){
  const flat=(list,material,y,order)=>list.forEach((q,i)=>{const m=new THREE.Mesh(polygon(q.points,0),material);m.position.y=y+Math.min(.008,i*.0002);m.renderOrder=order;m.receiveShadow=true;group.add(m);});
  const layer=m=>{m.depthWrite=false;return m;},size=q=>Math.abs(signed(q.points)),greens=[...d.greens].sort((a,b)=>size(b)-size(a));
  // The leafy northern suburbs stand on gardens rather than bare earth.
  flat(greens.filter(g=>g.kind==='suburb'),layer(surfaces.base('grass',{color:0xc9bb94})),.006,-27);
  flat(greens.filter(g=>g.kind==='wood'||g.kind==='scrub'),layer(surfaces.base('grass',{color:0x9aa878})),.016,-26);flat(greens.filter(g=>!['wood','scrub','suburb'].includes(g.kind)),layer(surfaces.base('grass')),.022,-25);
  // The Northern Bypass has red-soil shoulders in place of kerbs.
  {const soil=d.roads.filter(r=>r.bare);if(soil.length){const m=new THREE.Mesh(mergeGeometries(soil.map(r=>{const g=ribbon(r.route,r.width+5,0,0);return g.index?g.toNonIndexed():g;})),layer(enhance(new THREE.MeshStandardMaterial({color:0x9a6a48,roughness:1}),'weather',{amount:1})));m.position.y=.03;m.renderOrder=-24;m.receiveShadow=true;group.add(m);}}
  const lot=layer(surfaces.base('asphalt'));lot.color.setRGB(1.9,1.8,1.7);flat(d.lots,lot,.04,-20);
  flat(d.waters,layer(enhance(new THREE.MeshStandardMaterial({color:d.places.length?0x4d6552:0x3d8398,roughness:.08,metalness:.25,envMapIntensity:1.3}),'plain')),.05,-18);
}

/**
 * Build one district into its own groups. `register` receives every pickable volume, `entry`
 * every named place and `label` its caption.
 */
export async function buildDistrict(d,{layers,surfaces,register,entry,label,name}){
  const groups={};for(const k of ['landscape','buildings','roads','express','foliage']){groups[k]=new THREE.Group();groups[k].name=name+' · '+k;layers[k].add(groups[k]);}
  const site=d.id==='ruaka'?await import('./mhc-in-city.js'):null,park=site?await import('./eye-of-kenya.js'):null;if(site)site.adoptSite(d);if(site)for(const b of d.context)b.up=Math.min(...b.points.map(p=>site.siteHeight(p)));
  ground(groups.landscape,d,surfaces);const houses=shells(groups.buildings,d.context,surfaces);
  // Buildings beside the chapel stand on its rising ground.
  for(const b of d.context)register('osm-'+(b.parent||b.id),b.points,(b.up||0)+(b.roof?b.height-.3:b.base),(b.up||0)+b.height+(b.roof?.3:0),b);
  await pause();
  const all=d.buildings.map(b=>({b,box:bounds(b.points)}));
  for(const lm of d.landmarks){
    const top=Math.max(...lm.volumes.map(v=>v.height)),box=bounds(lm.volumes.flatMap(v=>v.points)),near=all.filter(o=>!lm.volumes.includes(o.b)&&!o.b.roof&&o.b.height>top*.55&&o.box[0]<box[1]+5&&o.box[1]>box[0]-5&&o.box[2]<box[3]+5&&o.box[3]>box[2]-5).map(o=>o.b.points);
    addDistrictLandmark(groups.buildings,lm,lm.volumes,near,surfaces);for(const v of lm.volumes)register(lm.id,v.points,v.base,v.height);for(const v of lm.solids||[])register(lm.id,v.points,v.y0,v.y1);
    const c={x:(box[0]+box[1])/2,z:(box[2]+box[3])/2},h=lm.height||Math.max(...lm.volumes.map(v=>v.height));entry(lm,c,h,lm.id,Math.max(box[1]-box[0],box[3]-box[2]));label(lm.short,c.x,h+7,c.z,lm.id,h>90?Infinity:1300);await pause();
  }
  const seen=new Set();for(const b of [...d.context].sort((a,c)=>c.height-a.height)){if(!b.name||seen.has(b.name))continue;seen.add(b.name);const id='osm-'+(b.parent||b.id),box=bounds(b.points),c={x:(box[0]+box[1])/2,z:(box[2]+box[3])/2};entry(b,c,b.height,id,Math.max(box[1]-box[0],box[3]-box[2]));label(b.name,c.x,b.height+3,c.z,id,b.height>45?900:330);}
  await pause();
  const obstacles=createObstacles([...d.buildings.filter(b=>!b.roof&&b.base<4).map(b=>b.points),...(site?.siteSolids||[]),...(park?[park.wheelBase]:[])]),plan=await inSteps(streetPlanSteps(d,obstacles));await pause();
  const road=addStreets(groups.roads,plan,surfaces,d.crossings.map(p=>({...p,tags:{}}))).road;await pause();
  const deck=d.raised.length?addElevated(groups.express,d.raised,d.roads,obstacles,surfaces):null,lamps=addLamps(groups.roads,plan,obstacles);await pause();
  addFrontages(groups.buildings,d.context.filter(b=>(b.height>8||b.name)&&!(b.up>.05)),plan);await pause();
  const bare=[...(park?.parkGround||[]),...d.landmarks.flatMap(l=>l.clear||[])];
  plantTrees(groups.foliage,[...d.trees,...d.planted].filter(p=>!obstacles.hit(p)&&!plan.covered(p)&&!bare.some(r=>inside(p,r))),911);await pause();
  const woods=d.greens.filter(g=>g.kind==='wood');if(d.places.length&&woods.length){const pools=d.waters.map(w=>w.points);plantTrees(groups.foliage,await inSteps(forest(woods,p=>!obstacles.hit(p)&&!plan.covered(p)&&!pools.some(w=>inside(p,w))&&!site?.siteClear(p)&&!bare.some(r=>inside(p,r)))),77,{forest:true});await pause();}
  if(park){park.addRidePark({groups,surfaces,register,entry,label});await pause();}
  if(site)await site.addMhc({groups,surfaces,register,entry,label,pause,blocked:p=>obstacles.hit(p)||plan.covered(p)||park.parkGround.some(r=>inside(p,r))});
  const names=new Map();for(const r of d.roads){if(!r.name)continue;const L=r.route.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-r.route[i].x,p.z-r.route[i].z),0),o=names.get(r.name);if(!o||o.L<L)names.set(r.name,{L,mid:r.route[Math.floor(r.route.length/2)],big:/trunk|primary|secondary|tertiary/.test(r.e.tags.highway)});}
  return {site,park,groups,plan,obstacles,deck,lamps,road,houses,names};
}
/** Vehicles and people for one district, at a share of the full activity. */
export function districtLife(d,built,share,{camera,coarse}){
  if(!share)return [];const k=coarse?.6:1,roads=trafficRoads(d.roads),list=[createTraffic(roads,{limit:Math.round(210*share*k),queue:Math.round((d.places.length?90:260)*share*k),...(built.site?{level:p=>.166+built.site.siteHeight(p)}:{})})];
  const c={x:d.landmarks[0].volumes[0].points[0].x,z:d.landmarks[0].volumes[0].points[0].z};
  list.push(createPeople([...built.plan.footways,...d.paths.filter(p=>p.e.tags.highway!=='steps')],{limit:Math.round(420*share*k),camera,focus:{...c,r:320,weight:3},gatherings:[],blocked:built.obstacles.hit,onRoad:built.plan.covered,...(built.site?{level:(x,z)=>built.site.siteHeight({x,z})}:{})}));if(built.site)list.push(built.site.chapelPeople(Math.round(138*share*k),camera));return list;
}
