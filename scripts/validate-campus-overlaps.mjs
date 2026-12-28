// Overlap audit for the UoN Campus tab. Builds every building as the page does
// and fails if the solid geometry of any two buildings intersects.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {landmarks} from '../src/campus-data.js';
import {spatialSnapshot,resolveLandmark,contextBuildings,ringPoints,wayPoints,pointInPolygon} from '../src/campus-spatial.js';
import {architectureHeight,neighbourRings} from '../src/campus-massing.js';
import {addArchitecture,addFrontages,contextArchitecture} from '../src/campus-architecture.js';
import {addScienceBuilding,scienceProfiles} from '../src/campus-science.js';
import {entranceProfiles,resolveEntrance,addEntrance} from '../src/campus-entrances.js';
import {contextStyle,polygonGeometry,addContextRoof,addChapel,addAnniversary} from '../src/campus-context.js';
import {createCampusMaterials} from '../src/campus-visuals.js';

const surfaces=createCampusMaterials(),buildings=[],SLACK=.02,DEEP=.10;
for(const lm of landmarks.filter(l=>l.height)){
  const {points,source}=resolveLandmark(lm),group=new THREE.Group();
  if(scienceProfiles[lm.id])addScienceBuilding(group,points,lm,surfaces);
  else addArchitecture(group,points,{...lm,neighbours:neighbourRings(source.id,points)},surfaces);
  buildings.push({name:lm.name,points,group,min:0,holes:[]});
}
for(const e of contextBuildings(spatialSnapshot.elements,landmarks)){
  const points=ringPoints(e),group=new THREE.Group(),kind=contextArchitecture[e.id],roof=['roof','carport'].includes(e.tags?.building),height=e.id===79689255?12.5:architectureHeight(e).height,style=contextStyle(e,height);
  if(kind)addArchitecture(group,points,{id:'osm-'+e.id,model:kind,height,neighbours:neighbourRings(e.id,points)},surfaces);
  else if(e.id===79689255)addChapel(group,points,height);
  else if(e.id===1558267697)addAnniversary(group,points,height,surfaces);
  else{
    const mesh=new THREE.Mesh(polygonGeometry(points,roof?.28:Math.max(.4,style.eaves-style.min),e.holes));mesh.position.y=roof?height:style.min+.20;group.add(mesh);
    if(!roof)addContextRoof(group,e,points,height,surfaces);
  }
  buildings.push({name:(e.tags?.name||'Building')+' '+e.id,points,group,min:roof?height:style.min,holes:e.holes||[]});
}
const modelled=buildings.length;
// Gates, boundary walls and the footbridge have no outline of their own.
{
  const extra=(name,group)=>buildings.push({name,points:[],group,min:0,holes:[]}),route=id=>wayPoints(spatialSnapshot.elements.find(e=>e.type==='way'&&e.id===id)),walls=new THREE.Group();
  addFrontages(walls,{police:route(1162006420),engineering:route(125687152),exit:route(918555361),road:route(73235524)},surfaces);extra('Boundary walls and gates',walls);
  for(const p of Object.values(entranceProfiles)){const g=new THREE.Group();addEntrance(g,resolveEntrance(p.id,spatialSnapshot.elements),surfaces);extra(p.name,g);}
}
// World-space triangles, instances expanded.
for(const b of buildings){
  const tris=b.tris=[],v=new THREE.Vector3(),m=new THREE.Matrix4(),q=new THREE.Matrix4();b.group.updateMatrixWorld(true);
  b.group.traverse(o=>{
    if(!o.isMesh)return;const p=o.geometry.attributes.position,idx=o.geometry.index,n=idx?idx.count:p.count;
    for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
      m.copy(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(k,q);m.multiply(q);}
      const w=[];for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);w.push([v.x,v.y,v.z]);}
      for(let i=0;i<n;i+=3){const t=[0,1,2].map(j=>w[idx?idx.getX(i+j):i+j]);tris.push({t,part:o.name||'mass',lo:[0,1,2].map(a=>Math.min(t[0][a],t[1][a],t[2][a])),hi:[0,1,2].map(a=>Math.max(t[0][a],t[1][a],t[2][a]))});}
    }
  });
  b.lo=[0,1,2].map(a=>tris.reduce((n,t)=>Math.min(n,t.lo[a]),1e9));b.hi=[0,1,2].map(a=>tris.reduce((n,t)=>Math.max(n,t.hi[a]),-1e9));
}
const meets=(a,b)=>[0,1,2].every(i=>a.lo[i]<b.hi[i]-SLACK&&a.hi[i]>b.lo[i]+SLACK);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/** An edge of one triangle passes through the other by more than the slack. */
function pierces(s,t){
  const [a,b,c]=t,u=sub(b,a),w=sub(c,a),n=cross(u,w),l=Math.hypot(...n);if(l<1e-6)return null;
  const d=s.map(p=>dot(sub(p,a),n)/l);
  for(let i=0;i<3;i++){
    const j=(i+1)%3;if(!(d[i]>SLACK&&d[j]<-SLACK||d[i]<-SLACK&&d[j]>SLACK))continue;
    const k=d[i]/(d[i]-d[j]),p=s[i].map((x,q)=>x+(s[j][q]-x)*k),e=sub(p,a),uu=dot(u,u),uw=dot(u,w),ww=dot(w,w),eu=dot(e,u),ew=dot(e,w),D=uu*ww-uw*uw,x=(ww*eu-uw*ew)/D,y=(uu*ew-uw*eu)/D;
    // Stay clear of the triangle rim, where neighbours merely touch.
    const rim=SLACK*Math.sqrt(Math.max(uu,ww))/Math.sqrt(D);if(x>rim&&y>rim&&x+y<1-rim)return p;
  }
  return null;
}
const toEdge=(q,ring)=>ring.reduce((n,a,i)=>{const b=ring[(i+1)%ring.length],x=b.x-a.x,z=b.z-a.z,t=Math.max(0,Math.min(1,((q.x-a.x)*x+(q.z-a.z)*z)/(x*x+z*z||1)));return Math.min(n,Math.hypot(q.x-a.x-x*t,q.z-a.z-z*t));},1e9);
let compared=0;const clashes=[];
for(let i=0;i<buildings.length;i++)for(let j=i+1;j<buildings.length;j++){
  const a=buildings[i],b=buildings[j];if(!meets(a,b))continue;compared++;
  const A=a.tris.filter(t=>meets(t,b)),B=b.tris.filter(t=>meets(t,a)),grid=new Map(),cells=t=>{const r=[];for(let x=Math.floor(Math.max(t.lo[0],a.lo[0],b.lo[0])/2);x<=Math.floor(Math.min(t.hi[0],a.hi[0],b.hi[0])/2);x++)for(let z=Math.floor(Math.max(t.lo[2],a.lo[2],b.lo[2])/2);z<=Math.floor(Math.min(t.hi[2],a.hi[2],b.hi[2])/2);z++)r.push(x+','+z);return r;};
  for(const t of B)for(const k of cells(t)){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t);}
  const parts=new Map();
  for(const s of A){const seen=new Set();for(const k of cells(s))for(const t of grid.get(k)||[]){if(seen.has(t)||!meets(s,t))continue;seen.add(t);const p=pierces(s.t,t.t)||pierces(t.t,s.t);if(p){const key=s.part+' × '+t.part;if(!parts.has(key))parts.set(key,{n:0,p});parts.get(key).n++;}}}
  // Parts swallowed whole by the other building never cross its surface.
  for(const [x,y,list] of [[a,b,A],[b,a,B]])for(const s of list){
    const c=[0,1,2].map(k=>(s.t[0][k]+s.t[1][k]+s.t[2][k])/3),q={x:c[0],z:c[2]};
    if(c[1]<y.min+.3||!pointInPolygon(q,y.points)||y.holes.some(h=>pointInPolygon(q,h))||toEdge(q,y.points)<DEEP)continue;
    const roof=y.tris.some(t=>{if(t.lo[0]>c[0]||t.hi[0]<c[0]||t.lo[2]>c[2]||t.hi[2]<c[2]||t.hi[1]<c[1]+.05)return false;const [p,r,w]=t.t,D=(r[0]-p[0])*(w[2]-p[2])-(w[0]-p[0])*(r[2]-p[2]);if(Math.abs(D)<1e-6)return false;const k=((c[0]-p[0])*(w[2]-p[2])-(w[0]-p[0])*(c[2]-p[2]))/D,l=((r[0]-p[0])*(c[2]-p[2])-(c[0]-p[0])*(r[2]-p[2]))/D;return k>=0&&l>=0&&k+l<=1&&p[1]+(r[1]-p[1])*k+(w[1]-p[1])*l>c[1]+.05;});
    if(roof){const key=s.part+' of '+x.name+' inside';if(!parts.has(key))parts.set(key,{n:0,p:c});parts.get(key).n++;}
  }
  if(parts.size)clashes.push(a.name+' | '+b.name+'\n'+[...parts].map(([k,{n,p}])=>`    ${k}: ${n} at x ${p[0].toFixed(1)}, y ${p[1].toFixed(1)}, z ${p[2].toFixed(1)}`).join('\n'));
}
assert(buildings.length>450&&compared>20,'Audit did not cover the campus');
assert.equal(clashes.length,0,clashes.length+' overlapping building pairs\n'+clashes.join('\n'));
console.log(`OK: no overlaps between ${modelled} campus buildings and building parts, the gates, walls and footbridge (${compared} close pairs tested triangle by triangle)`);
