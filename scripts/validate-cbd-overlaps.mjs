// Overlap audit for the CBD tab. Outlines are compared with one another, and every
// landmark model is sampled face by face against its neighbours and the carriageways.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {contextBuildings,campusSolids,landmarks,resolveLandmark,neighbourRings,bounds,inside,streets,cbdPlan} from '../src/cbd-spatial.js';
import {addLandmark} from '../src/cbd-landmarks.js';
import {createCampusMaterials} from '../src/campus-visuals.js';
import {createObstacles,isStreet} from '../src/cbd-streets.js';

const context=contextBuildings(),surfaces=createCampusMaterials(),DEEP=.12,cell=30;
const solids=[...context.filter(b=>!b.roof).map(b=>({name:(b.name||'Building')+' '+b.id,points:b.points,holes:b.holes,y0:b.base,y1:b.height})),...landmarks.flatMap(l=>resolveLandmark(l).rings.map((points,i)=>({name:l.name,points,holes:resolveLandmark(l).holes,y0:0,y1:l.height,own:l.id}))),...campusSolids().filter(b=>!b.roof).map(b=>({name:(b.name||'Campus building')+' '+b.id,points:b.points,holes:b.holes,y0:b.base,y1:b.height,campus:true}))];
solids.forEach(s=>{s.box=bounds(s.points);});
const grid=new Map();solids.forEach(s=>{const [a,b,c,d]=s.box;for(let i=Math.floor(a/cell);i<=Math.floor(b/cell);i++)for(let j=Math.floor(c/cell);j<=Math.floor(d/cell);j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s);}});
const at=p=>grid.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))||[];
const rim=(p,r)=>r.reduce((n,a,i)=>{const b=r[(i+1)%r.length],x=b.x-a.x,z=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)));return Math.min(n,Math.hypot(p.x-a.x-x*t,p.z-a.z-z*t));},1e9);
const deep=(p,s)=>inside(p,s.points)&&!s.holes.some(h=>inside(p,h)||rim(p,h)<DEEP)&&rim(p,s.points)>DEEP;
// 1. Outline against outline, sampled every half metre around each perimeter.
const clashes=new Map();let samples=0;
for(const s of solids)s.points.forEach((a,i)=>{const b=s.points[(i+1)%s.points.length],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*2));for(let k=0;k<n;k++){const p={x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n};samples++;for(const o of at(p))if(o!==s&&!(o.campus&&s.campus)&&!(o.own&&o.own===s.own)&&s.y0<o.y1-.01&&o.y0<s.y1-.01&&deep(p,o))clashes.set([s.name,o.name].sort().join(' | '),p);}});
assert.equal(clashes.size,0,'Overlapping outlines\n'+[...clashes].slice(0,12).map(([k,p])=>`${k} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).join('\n'));
// 2. Landmark faces against neighbours and street surfaces.
const mapped=streets(),lanes=mapped.roads.filter(isStreet),v=new THREE.Vector3(),m=new THREE.Matrix4(),q=new THREE.Matrix4(),hits=new Map();let faces=0,points=0;
const roadCells=new Map();lanes.forEach(r=>{for(let i=1;i<r.route.length;i++){const a=r.route[i-1],b=r.route[i],w=r.width/2;for(let x=Math.floor((Math.min(a.x,b.x)-w)/cell);x<=Math.floor((Math.max(a.x,b.x)+w)/cell);x++)for(let z=Math.floor((Math.min(a.z,b.z)-w)/cell);z<=Math.floor((Math.max(a.z,b.z)+w)/cell);z++){const k=x+','+z;if(!roadCells.has(k))roadCells.set(k,[]);roadCells.get(k).push([a,b,w,r.name]);}}});
for(const lm of landmarks){
  const group=new THREE.Group();addLandmark(group,lm,resolveLandmark(lm),neighbourRings(lm,context),surfaces);group.updateMatrixWorld(true);
  const own=bounds(resolveLandmark(lm).rings.flat()),box=new THREE.Box3().setFromObject(group);
  // The model keeps to its outline apart from eaves, canopies and saucers.
  const over=Math.max(own[0]-box.min.x,box.max.x-own[1],own[2]-box.min.z,box.max.z-own[3]);assert(over<4.2,`${lm.name} extends ${over.toFixed(1)} m beyond its mapped outlines`);
  group.traverse(o=>{
    if(!o.isMesh)return;const p=o.geometry.attributes.position,idx=o.geometry.index,n=idx?idx.count:p.count;
    for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
      m.copy(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(k,q);m.multiply(q);}const w=[];for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);w.push([v.x,v.y,v.z]);}
      for(let i=0;i<n;i+=3){
        const [a,b,c]=[0,1,2].map(j=>w[idx?idx.getX(i+j):i+j]);faces++;const size=Math.max(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2]),Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2])),N=Math.min(12,Math.max(1,Math.ceil(size/3)));
        for(let r=0;r<=N;r++)for(let s=0;s<=N-r;s++){const e=r/N,f=s/N,g=1-e-f,x=a[0]*g+b[0]*e+c[0]*f,y=a[1]*g+b[1]*e+c[1]*f,z=a[2]*g+b[2]*e+c[2]*f,t={x,z};points++;
          for(const s2 of at(t)){if(s2.own===lm.id||y<s2.y0+.3||y>s2.y1+.05)continue;if(deep(t,s2))hits.set(lm.name+' | '+s2.name+' · '+o.name,[x,y,z]);}
          if(y<4.2&&y>.4)for(const [u,d,half,name] of roadCells.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[]){const dx=d.x-u.x,dz=d.z-u.z,k2=((x-u.x)*dx+(z-u.z)*dz)/(dx*dx+dz*dz||1);if(k2<0||k2>1)continue;if(Math.hypot(x-u.x-dx*k2,z-u.z-dz*k2)<half-.1)hits.set(lm.name+' | carriageway '+name+' · '+o.name,[x,y,z]);}}
      }
    }
  });
}
assert.equal(hits.size,0,'Landmark models cross their surroundings\n'+[...hits].slice(0,24).map(([k,p])=>`${k} at ${p.map(n=>n.toFixed(1)).join(', ')}`).join('\n'));
// 3. No street or path runs through a building, and carriageways keep clear of walls.
const obstacles=createObstacles(solids.filter(s=>s.y0<4).map(s=>s.points));let inWall=0,total=0;
for(const r of [...mapped.roads,...mapped.paths])for(let i=1;i<r.route.length;i++){const a=r.route[i-1],b=r.route[i],L=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(L);for(let k=0;k<=n;k++)for(const side of [-1,0,1]){const o=side*(r.width/2-.3),p={x:a.x+(b.x-a.x)*k/n+(b.z-a.z)/(L||1)*o,z:a.z+(b.z-a.z)*k/n-(b.x-a.x)/(L||1)*o};total++;if(obstacles.near(p).some(s=>inside(p,s)&&rim(p,s)>.35))inWall++;}}
assert(inWall/total<.0005,`${inWall} of ${total} carriageway samples lie inside a building`);
assert(solids.length>2300&&cbdPlan.summary.overlappingPairsAfter===0);
console.log(`OK: no overlaps between ${solids.length} CBD volumes (${samples} perimeter samples), ${landmarks.length} landmark models (${faces} faces) clear of neighbours and carriageways, streets clear of buildings (${inWall}/${total})`);
